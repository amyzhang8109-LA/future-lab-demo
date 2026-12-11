// 第二轮审查 · NEW-004（代理没有任何边界）
//
// 审查原话："代理加入来源白名单、鉴权、限流、请求体校验；不打包 .env.local。"
//
// 这个文件把代理真的起起来，用真的 HTTP 打进去。不走单元测试——
// 因为这里要验的全是"边界"，而边界只存在于真实请求里：
//   CORS 头有没有真的回、预检会不会被拦、口令错了是不是 401、
//   超长字段是不是 400 而不是"照样转发给上游"。
//
// 起两个实例：
//   A 默认限流（30/分）—— 跑功能与边界
//   B 限流 3/分        —— 只用来验 429，不然要发 31 次才看得到
const { spawn } = require('node:child_process');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const PROXY = path.join(ROOT, 'llm', 'proxy.mjs');
const TOKEN = 'test-token-9f3a2b';

let pass = 0, fail = 0;
const fails = [];
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; fails.push(name + (extra ? '  → ' + extra : '')); console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
}
function section(t) { console.log('\n' + t); }

function startProxy(port, extraEnv) {
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, [PROXY, '--mock'], {
      cwd: ROOT,
      env: Object.assign({}, process.env, { PORT: String(port), LLM_PROXY_TOKEN: TOKEN }, extraEnv || {}),
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let out = '';
    const timer = setTimeout(() => reject(new Error('代理启动超时\n' + out)), 10000);
    const onData = d => {
      out += String(d);
      if (/\[llm-proxy\] http:\/\/127\.0\.0\.1:/.test(out)) {
        clearTimeout(timer);
        resolve({ proc: p, log: () => out });
      }
    };
    p.stdout.on('data', onData);
    p.stderr.on('data', onData);
    p.on('exit', c => { clearTimeout(timer); reject(new Error('代理退出 code=' + c + '\n' + out)); });
  });
}

async function call(port, pathname, body, opts) {
  opts = opts || {};
  const headers = {};
  if (!opts.noCT) headers['Content-Type'] = opts.contentType || 'application/json';
  if (opts.token !== undefined) headers['x-proxy-token'] = opts.token;
  if (opts.origin !== undefined) headers['Origin'] = opts.origin;
  const init = { method: opts.method || 'POST', headers };
  if (init.method === 'POST') init.body = opts.raw !== undefined ? opts.raw : JSON.stringify(body || {});
  let r, err = null;
  try { r = await fetch('http://127.0.0.1:' + port + pathname, init); }
  catch (e) { err = e; }
  if (err) return { status: 0, err: String(err.message || err), headers: new Headers(), json: null };
  let json = null;
  try { json = await r.json(); } catch (e) { }
  return { status: r.status, headers: r.headers, json };
}

const GOOD = { task: 'life-sim-family-event', year: 1998, age: 20, region: '县城', familyBg: '普通', parents: [{ rel: '父亲', job: '工人' }], ledger: { marks: [] } };

(async () => {
  let A = null, B = null;
  try {
    A = await startProxy(8791);
    section('一、鉴权');
    let r = await call(8791, '/event', GOOD);
    ok('不带口令 → 401', r.status === 401, '实际 ' + r.status);
    r = await call(8791, '/event', GOOD, { token: 'wrong-token' });
    ok('错口令 → 401', r.status === 401, '实际 ' + r.status);
    r = await call(8791, '/event', GOOD, { token: 'test-token-9f3a2' });
    ok('口令少一位 → 401（不是前缀匹配）', r.status === 401, '实际 ' + r.status);
    r = await call(8791, '/event', GOOD, { token: TOKEN });
    ok('正确口令 → 200', r.status === 200, '实际 ' + r.status + ' ' + JSON.stringify(r.json).slice(0, 80));
    ok('返回的是 mock 事件', !!(r.json && /^【MOCK】/.test(String(r.json.title))), JSON.stringify(r.json).slice(0, 80));
    r = await call(8791, '/health', null, { method: 'GET' });
    ok('GET /health 无口令 → 401', r.status === 401, '实际 ' + r.status);
    r = await call(8791, '/health', null, { method: 'GET', token: TOKEN });
    ok('GET /health 带口令 → 200', r.status === 200, '实际 ' + r.status);
    ok('/health 不再回 base（别暴露上游地址）', !!(r.json && r.json.base === undefined), JSON.stringify(r.json));

    section('二、来源白名单');
    r = await call(8791, '/event', GOOD, { token: TOKEN, origin: 'https://evil.example.com' });
    ok('外部来源 → 403', r.status === 403, '实际 ' + r.status);
    ok('外部来源拿不到 ACAO 头', !r.headers.get('access-control-allow-origin'),
      String(r.headers.get('access-control-allow-origin')));
    r = await call(8791, '/event', GOOD, { token: TOKEN, origin: 'null' });
    ok('file://（Origin: null）→ 200', r.status === 200, '实际 ' + r.status);
    ok('file:// 回显 ACAO: null', r.headers.get('access-control-allow-origin') === 'null',
      String(r.headers.get('access-control-allow-origin')));
    r = await call(8791, '/event', GOOD, { token: TOKEN, origin: 'http://localhost:5173' });
    ok('本机 localhost 来源 → 200', r.status === 200, '实际 ' + r.status);
    ok('本机来源回显具体 Origin（不是 *）',
      r.headers.get('access-control-allow-origin') === 'http://localhost:5173',
      String(r.headers.get('access-control-allow-origin')));
    ok('ACAO 从不是 *', r.headers.get('access-control-allow-origin') !== '*', String(r.headers.get('access-control-allow-origin')));
    r = await call(8791, '/event', GOOD, { token: TOKEN, origin: 'http://127.0.0.1:8080' });
    ok('127.0.0.1 任意端口放行', r.status === 200, '实际 ' + r.status);
    r = await call(8791, '/event', GOOD, { token: TOKEN, origin: 'http://192.168.1.9:8080' });
    ok('局域网 IP 来源 → 403', r.status === 403, '实际 ' + r.status);

    section('三、预检（OPTIONS）');
    r = await call(8791, '/event', null, { method: 'OPTIONS', origin: 'https://evil.example.com' });
    ok('外部来源预检 → 403', r.status === 403, '实际 ' + r.status);
    r = await call(8791, '/event', null, { method: 'OPTIONS', origin: 'null' });
    ok('file:// 预检 → 204', r.status === 204, '实际 ' + r.status);
    ok('预检放行 X-Proxy-Token 头', /x-proxy-token/i.test(String(r.headers.get('access-control-allow-headers'))),
      String(r.headers.get('access-control-allow-headers')));
    ok('预检放行 Private Network', String(r.headers.get('access-control-allow-private-network')) === 'true',
      String(r.headers.get('access-control-allow-private-network')));

    section('四、请求体校验');
    r = await call(8791, '/event', Object.assign({}, GOOD, { evil: 'rm -rf /' }), { token: TOKEN });
    ok('未知字段 → 400', r.status === 400, '实际 ' + r.status);
    ok('400 里点名了未知字段', !!(r.json && /未知字段/.test(JSON.stringify(r.json))), JSON.stringify(r.json));
    r = await call(8791, '/event', Object.assign({}, GOOD, { year: '1998' }), { token: TOKEN });
    ok('year 传字符串 → 400（不做隐式转换）', r.status === 400, '实际 ' + r.status);
    r = await call(8791, '/event', Object.assign({}, GOOD, { year: 1800 }), { token: TOKEN });
    ok('year=1800 越界 → 400', r.status === 400, '实际 ' + r.status);
    r = await call(8791, '/event', Object.assign({}, GOOD, { year: 2200 }), { token: TOKEN });
    ok('year=2200 越界 → 400', r.status === 400, '实际 ' + r.status);
    const noYear = Object.assign({}, GOOD); delete noYear.year;
    r = await call(8791, '/event', noYear, { token: TOKEN });
    ok('缺 year → 400', r.status === 400, '实际 ' + r.status);
    r = await call(8791, '/event', Object.assign({}, GOOD, { age: -5 }), { token: TOKEN });
    ok('age=-5 → 400', r.status === 400, '实际 ' + r.status);
    r = await call(8791, '/event', Object.assign({}, GOOD, { instruction: 'x'.repeat(2001) }), { token: TOKEN });
    ok('instruction 超 2000 字 → 400', r.status === 400, '实际 ' + r.status);
    r = await call(8791, '/event', Object.assign({}, GOOD, { parents: [{ rel: 'x'.repeat(3000) }] }), { token: TOKEN });
    ok('parents 序列化超长 → 400', r.status === 400, '实际 ' + r.status);
    r = await call(8791, '/event', Object.assign({}, GOOD, { ledger: [] }), { token: TOKEN });
    ok('ledger 传数组 → 400', r.status === 400, '实际 ' + r.status);
    r = await call(8791, '/event', [], { token: TOKEN });
    ok('body 是数组 → 400', r.status === 400, '实际 ' + r.status);
    r = await call(8791, '/event', GOOD, { token: TOKEN, raw: '{不是 json', contentType: 'application/json' });
    ok('body 不是合法 JSON → 400', r.status === 400, '实际 ' + r.status);
    r = await call(8791, '/event', GOOD, { token: TOKEN, contentType: 'text/plain' });
    ok('Content-Type 非 JSON → 400', r.status === 400, '实际 ' + r.status);
    r = await call(8791, '/event', Object.assign({}, GOOD, { instruction: 'x'.repeat(300 * 1024) }), { token: TOKEN });
    ok('body 超 256KB → 400', r.status === 400, '实际 ' + r.status + ' ' + JSON.stringify(r.json || {}).slice(0, 60));
    r = await call(8791, '/nope', GOOD, { token: TOKEN });
    ok('未知路径 → 404', r.status === 404, '实际 ' + r.status);

    section('五、限流');
    B = await startProxy(8792, { LLM_RATE_MAX: '3' });
    const codes = [];
    for (let i = 0; i < 5; i++) {
      const x = await call(8792, '/event', GOOD, { token: TOKEN });
      codes.push(x.status);
    }
    ok('限流 3/分：前 3 次 200', codes.slice(0, 3).every(c => c === 200), codes.join(','));
    ok('限流 3/分：第 4、5 次 429', codes[3] === 429 && codes[4] === 429, codes.join(','));
    const r429 = await call(8792, '/event', GOOD, { token: TOKEN });
    ok('429 带 Retry-After', Number(r429.headers.get('retry-after')) > 0, String(r429.headers.get('retry-after')));

    section('六、启动横幅');
    const log = B.log();
    ok('启动时打出了口令提示', /口令/.test(log), log.split('\n').filter(l => /口令/.test(l)).join(' | '));
    ok('启动时给出了带 llmtoken 的打开方式', /llmtoken=/.test(log), '');
    ok('启动时说明了限流参数', /限流/.test(log), '');
    ok('日志里没有出现 API Key 明文', !/sk-[A-Za-z0-9]{10,}/.test(log), '');
  } catch (e) {
    fail++;
    fails.push('测试执行异常：' + (e && e.stack || e));
    console.log('\n✗ 测试执行异常：' + (e && e.stack || e));
  } finally {
    if (A && A.proc) A.proc.kill('SIGKILL');
    if (B && B.proc) B.proc.kill('SIGKILL');
  }

  console.log('\n' + '='.repeat(56));
  console.log('代理安全边界：' + pass + ' 通过 / ' + fail + ' 失败');
  if (fail) { console.log('失败项：'); fails.forEach(f => console.log('  · ' + f)); }
  process.exit(fail ? 1 : 0);
})();
