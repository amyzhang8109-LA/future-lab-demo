// 本地大模型代理 —— 单文件游戏接真模型时，Key 只能留在这里，不能进前端
//
// 为什么必须有这一层：
//   1) life.html 是纯前端单文件，把 API Key 写进去 = 谁打开网页谁就有你的 Key；
//   2) 浏览器直连大模型厂商普遍过不了 CORS；
//   3) 换模型、改提示词、加缓存、限流，都得有个地方放。
//
// 用法：
//   有 Key（OpenAI 兼容接口都行）：
//     LLM_API_KEY=sk-xxx node llm/proxy.mjs
//   换厂商：
//     LLM_BASE_URL=https://api.deepseek.com/v1 LLM_MODEL=deepseek-chat LLM_API_KEY=... node llm/proxy.mjs
//   没有 Key，先跑通链路（返回固定内容，专门用来测前端与校验逻辑）：
//     node llm/proxy.mjs --mock
//
// 接口：
//   GET  /health            → {ok, mode, model}
//   POST /event             → {title, desc, options:[{text, result}]}   家庭/时代事件
//   POST /narrate           → {text}                                     用长期账本写回顾
//
// 前端接法（浏览器控制台里执行一次即可，不必改文件）：
//   window.LLM_EVENT_ENDPOINT = "http://127.0.0.1:8787/event";
import http from 'node:http';
import fs0 from 'node:fs';
import path0 from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

// 先读 llm/.env.local（如果存在），省得把 Key 写进命令行历史。
// 这个文件不会被 build.py 打包（zip 里只有 life-sim/），也不该提交到任何仓库。
try {
  // 注意：不能用 new URL(import.meta.url).pathname —— 路径里有中文会被百分号编码，existsSync 直接判不存在。
  const envFile = path0.join(path0.dirname(fileURLToPath(import.meta.url)), '.env.local');
  if (fs0.existsSync(envFile)) {
    fs0.readFileSync(envFile, 'utf8').split(/\r?\n/).forEach(line => {
      const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
      if (!m || /^#/.test(line)) return;
      const k = m[1], v = m[2].replace(/^["']|["']$/g, '');
      if (!process.env[k]) process.env[k] = v;      // 命令行里给的优先
    });
    console.log('[llm-proxy] 已读取 llm/.env.local');
  }
} catch (e) { /* 读不到就当没有 */ }

const PORT = Number(process.env.PORT || 8787);
const MOCK = process.argv.includes('--mock') || !process.env.LLM_API_KEY;
const BASE = (process.env.LLM_BASE_URL || 'https://api.deepseek.com/v1').replace(/\/+$/, '');
const MODEL = process.env.LLM_MODEL || 'deepseek-chat';
const IMAGE_KEY = String(process.env.IMAGE_API_KEY || '').trim();
const IMAGE_BASE = (process.env.IMAGE_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
const IMAGE_MODEL = process.env.IMAGE_MODEL || 'gpt-image-1';

// —— 安全边界 ————————————————————————————————————————————————
//
// 原来的写法是 Access-Control-Allow-Origin: '*'，等于对全世界广播：
// "任何网页都能读这个代理的响应"。而代理手里握着 API Key、能替调用方花钱，
// 这不是"本地服务无所谓"的事 —— 你开着代理的时候随手点开任何一个网页，
// 那个网页的脚本就能拿你的额度跑它自己的提示词。
//
// 现在四道：
//   1) 来源白名单：只有 file://（Origin: null）、本机 127.0.0.1 / localhost / [::1]，
//      以及 LLM_ALLOW_ORIGIN 里显式列出的来源，才回 Access-Control-Allow-Origin。
//      其余来源一个头都不给，浏览器自己就把响应拦在门外。
//   2) 鉴权：每个请求带 x-proxy-token（或 ?llmtoken=），与 PROXY_TOKEN 比对。
//      没配 LLM_PROXY_TOKEN 就每次启动随机生成一个，打在控制台上。
//   3) 限流：同 IP 每 60 秒最多 RATE_MAX 次；全局同时最多 MAX_INFLIGHT 个上游请求。
//   4) 请求体校验：字段白名单 + 类型 + 长度。JSON.parse 只保证"是 JSON"，
//      不保证"是我们要的东西"。
const ALLOW_ORIGINS = String(process.env.LLM_ALLOW_ORIGIN || '')
  .split(',').map(s => s.trim()).filter(Boolean);

const AUTH_OFF = process.argv.includes('--no-auth');
const TOKEN_FROM_ENV = String(process.env.LLM_PROXY_TOKEN || '').trim();
const PROXY_TOKEN = AUTH_OFF ? '' : (TOKEN_FROM_ENV || crypto.randomBytes(18).toString('base64url'));

const RATE_WINDOW = 60 * 1000;
const RATE_MAX = Math.max(1, Number(process.env.LLM_RATE_MAX || 30));
const MAX_INFLIGHT = Math.max(1, Number(process.env.LLM_MAX_INFLIGHT || 4));
const MAX_BODY = 256 * 1024;

// 系统提示词：把"不许干什么"写死在这里，别指望每次请求都记得带上
const SYS_EVENT = [
  '你是一个中国社会史顾问，为人生模拟游戏生成一条家庭突发事件。',
  '硬性要求：',
  '1) 事件必须符合给定的年份、地域、家庭背景；那个年代不存在的技术、政策、身份，一个都不许出现。',
  '2) 只输出 JSON，不要解释，不要代码块。结构：{"title":"...","desc":"...","options":[{"text":"...","result":"..."}]}',
  '3) options 给 2 条，互斥，都是当时普通人真会做的选择；每条 result 一句话说清后果。',
  '4) 不要编造具体真实人物、真实机构名。',
  '5) 如果给定年份是 2031 年以后，事件只能是"模拟假设"，不得写成已经发生的历史。'
].join('\n');

// 让模型把"用了哪些年份、哪些人"自己报出来 —— 这样校验就能精确到集合包含，
// 不用靠正则去猜哪两个字是人名。这是"能测"和"测不了"的分界线。
const SYS_NARRATE = [
  '你在帮一个人回顾他这一生。下面给你的是他完整的人生账本（结构化数据）。',
  '硬性要求：',
  '1) 只能使用账本里出现的年份、人物、选择、结果。不许添加账本里没有的人、事、年份。',
  '2) 重点写"伏笔"：一条线从哪一年种下，中间经过哪几拍，最后怎么了。要写出年份与跨度。',
  '3) 第二人称，克制，不要煽情，不要总结人生道理。',
  '4) 350–600 字，纯文本，不要标题，不要 Markdown。',
  '5) 账本里标为"未来模拟"的内容不得写成历史事实。',
  '6) 只输出 JSON，不要代码块，不要解释。结构：',
  '   {"text":"正文","people_used":["账本里出现过的名字"],"years_used":[1992,2005]}',
  '   people_used 和 years_used 必须是你正文里真的写到的，且必须来自账本。',
  '',
  '关于 passings（离世记录）——这一条最容易写砸，单独说清楚：',
  '7) passings 是几十条流水，不是故事。绝对不许排成"某年某人离世"的名单，',
  '   也不许把其中大半条都写进正文。最多挑 1 个对你最重要的（配偶、父母、那条伏笔上的人），',
  '   用一句话带过；其余的都不要提。',
  '8) 如果写了某个人的离世年份，必须与 passings 里记录的年份完全一致，不许自己推。',
  '9) 账本里 marks 已压缩过（marksTotal 是全量条数），不要因为条数少就说"他一生平淡"。'
].join('\n');

// 「让 AI 写得更详细」按钮。注意它只写文字，不产生任何结果——
// 这条界线必须由提示词守住：模型一旦写了"你赚了 300 块"，
// 玩家就会以为游戏里真的多了 300 块，而实际上账本一分没动。
const SYS_EXPAND = [
  '你在为一个人生模拟游戏补写一段已经发生的生活场景，只是把它写具体。',
  '硬性要求：',
  '1) 只能写给定年份、地域当时真实存在的东西；那个年代还没有的技术、政策、说法一律不许出现。',
  '2) 第二人称"你"，120–200 字，纯文本。不要标题，不要 Markdown，不要 JSON，不要代码块。',
  '3) 不许改变任何结果：不新增人物，不写金额、分数、成败、得失。已经发生的事写成画面，不写成新的剧情。',
  '4) 不写真实人物姓名、真实机构名。',
  '5) 克制。不煽情，不总结人生道理，不用"命运""人生就是这样"这类收尾。'
].join('\n');

function originAllowed(origin) {
  if (!origin) return true;                       // curl / 同源请求本来就不带 Origin
  if (origin === 'null') return true;             // 双击打开的 file://，浏览器一律发 null
  if (/^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/i.test(origin)) return true;
  return ALLOW_ORIGINS.includes(origin);
}

function cors(req, res) {
  const origin = req.headers.origin;
  // 回显具体来源，不回 '*'。'*' 一旦写出去，第三方网页就能读响应正文。
  if (origin && originAllowed(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Proxy-Token');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  // 浏览器把 file:// 当成"公网来源"，来访问 127.0.0.1 属于 Private Network Access，
  // 预检时必须显式放行，否则双击打开的 life.html 直接被拦在门外。
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  res.setHeader('Access-Control-Max-Age', '600');
}

function send(req, res, code, obj) {
  cors(req, res);
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}

// 定长比较，别用 === —— 字符串比较会在第一个不同的字节提前返回，
// 理论上能靠计时差把口令一位一位试出来。本地代理风险低，但改起来就一行。
function sameToken(a, b) {
  const x = Buffer.from(String(a == null ? '' : a), 'utf8');
  const y = Buffer.from(String(b == null ? '' : b), 'utf8');
  if (!x.length || x.length !== y.length) return false;
  try { return crypto.timingSafeEqual(x, y); } catch (e) { return false; }
}

function authOk(req, url) {
  if (AUTH_OFF) return true;
  const got = req.headers['x-proxy-token'] || url.searchParams.get('llmtoken') || '';
  return sameToken(got, PROXY_TOKEN);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const ct = String(req.headers['content-type'] || '');
    if (!/^application\/json\b/i.test(ct)) return reject(new Error('Content-Type 必须是 application/json'));
    let size = 0, over = false;
    const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > MAX_BODY) {
        over = true;
        // 超一点点就正常读完再回 400（客户端能拿到明确原因）；
        // 超出四倍就是明显在灌，直接掐断，不陪着读完。
        if (size > MAX_BODY * 4) req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      if (over) return reject(new Error('body 超过 ' + MAX_BODY + ' 字节'));
      const s = Buffer.concat(chunks).toString('utf8');
      if (!s) return resolve({});
      try { resolve(JSON.parse(s)); } catch (e) { reject(new Error('JSON 解析失败')); }
    });
    req.on('error', reject);
  });
}

// 模型有时会套一层 ```json，或者前后多写一句话——这里只负责把 JSON 抠出来
function extractJson(text) {
  if (!text) return null;
  let s = String(text).trim();
  s = s.replace(/^```(?:json)?/i, '').replace(/```$/,'').trim();
  const i = s.indexOf('{'), j = s.lastIndexOf('}');
  if (i < 0 || j <= i) return null;
  try { return JSON.parse(s.slice(i, j + 1)); } catch (e) { return null; }
}

// 网络层会偶发失败（连接被中间设备掐断、DNS 抖动），一次性失败不该让整局崩掉。
// 只对"还没拿到响应"的错误重试——已经返回 4xx/5xx 的，重试也是同样结果，纯烧钱。
function isNetErr(e) {
  const c = e && e.cause;
  const code = (c && (c.code || c.errno)) || e.code || '';
  return /ECONNRESET|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|ECONNREFUSED|EPIPE|UND_ERR|fetch failed/i.test(String(code) + ' ' + e.message);
}
function netDetail(e) {
  const c = e && e.cause;
  return [e.message, c && c.code, c && c.message].filter(Boolean).join(' / ');
}

async function callModel(system, user) {
  const body = JSON.stringify({
    model: MODEL,
    temperature: 0.8,
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }]
  });
  let lastErr = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const r = await fetch(BASE + '/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + process.env.LLM_API_KEY,
          // 不复用长连接：本地代理是长驻进程，空闲连接容易被中间设备悄悄掐掉，
          // 复用时报 fetch failed，看起来像 Key 失效，实际只是连接死了。
          Connection: 'close'
        },
        body,
        signal: AbortSignal.timeout(90000)
      });
      if (!r.ok) throw new Error('上游返回 ' + r.status + '：' + (await r.text()).slice(0, 300));
      const data = await r.json();
      return data?.choices?.[0]?.message?.content || '';
    } catch (e) {
      lastErr = e;
      if (!isNetErr(e) || attempt === 3) break;
      const wait = 600 * attempt;
      console.log(`[llm-proxy] 第 ${attempt} 次请求失败（${netDetail(e)}），${wait}ms 后重试`);
      await new Promise(r => setTimeout(r, wait));
    }
  }
  throw new Error('连不上上游：' + netDetail(lastErr));
}

// —— 没有 Key 时的固定输出：只为把链路跑通，内容故意做成"可被校验"的样子 ——
function mockEvent(p) {
  const y = p.year || 2000;
  const era = y < 1978 ? '票证' : y < 1992 ? '个体户' : y < 2001 ? '下岗' : y < 2011 ? '进城' : '手机';
  return {
    title: `【MOCK】${y} 年 · ${era}那些事`,
    desc: `这是一条 mock 事件，用于在没有 Key 的情况下验证前端接线。年代：${y}，地域：${p.region || '未知'}。`,
    options: [
      { text: '按老办法办', result: '事情过去了，日子照旧。' },
      { text: '换个做法试试', result: '你试了一次，结果好坏各一半。' }
    ]
  };
}
function mockNarrate(p) {
  const l = p.ledger || {};
  const seeds = l.seeds || [];
  const marks = l.marks || [];
  const y0 = l.birthYear || 0;
  const parts = [`【MOCK】你生于 ${y0} 年，账本里记了 ${marks.length} 个转折、${seeds.length} 条伏笔。`];
  const people = [];
  const years = [y0];
  seeds.slice(0, 3).forEach(s => {
    const last = s.chain && s.chain.length ? s.chain[s.chain.length - 1].year : s.fromYear;
    parts.push(`${s.fromYear} 年种下的「${s.title}」${s.who ? '，牵着' + s.who : ''}，走到 ${last} 年，前后 ${last - s.fromYear} 年。`);
    if (s.who) people.push(s.who);
    years.push(s.fromYear, last);
  });
  return { text: parts.join(''), people_used: people, years_used: [...new Set(years)] };
}

function mockExpand(p) {
  return `【MOCK】${p.year || 2000} 年，${p.region || '县城'}。`
    + `这一段是 mock 文本，只用来验证「按钮 → 代理 → 叙事区」这条链路通不通，`
    + `内容本身没有意义。你要补写的场景是：${String(p.prompt || '').slice(0, 40)}。`;
}

// —— 请求体校验 ————————————————————————————————————————————————
//
// 只收这张表里的字段，多一个都拒。理由：这些字符串会原样拼进提示词发给上游，
// 而"是个 JSON"离"是我要的 JSON"差着十万八千里 —— {year:"../../etc/passwd"}
// 也能过 JSON.parse。
const INT = (min, max) => ({ t: 'int', min, max });
const STR = (max) => ({ t: 'str', max });
const ARR = (max) => ({ t: 'arr', max });
const OBJ = (max) => ({ t: 'obj', max });

const SCHEMAS = {
  '/portrait': {
    photo: Object.assign(STR(245000), { req: true }),
    age: Object.assign(INT(0, 100), { req: true })
  },
  '/event': {
    task:         STR(40),
    requestId:    INT(0, 1e9),
    lifeId:       STR(64),
    stateVersion: INT(0, 1e9),
    year:         Object.assign(INT(1900, 2100), { req: true }),
    age:          INT(0, 130),
    region:       STR(40),
    familyBg:     STR(60),
    parents:      ARR(2000),      // 数组按序列化后字节数卡，不看元素个数
    siblings:     ARR(3000),
    ledger:       OBJ(20000),
    worldMode:    STR(20),
    instruction:  STR(2000)
  },
  '/narrate': {
    task:         STR(40),
    requestId:    INT(0, 1e9),
    lifeId:       STR(64),
    stateVersion: INT(0, 1e9),
    ledger:       Object.assign(OBJ(200000), { req: true }),
    instruction:  STR(2000)
  },
  '/expand': {
    task:         STR(40),
    requestId:    INT(0, 1e9),
    lifeId:       STR(64),
    stateVersion: INT(0, 1e9),
    prompt:       Object.assign(STR(500), { req: true }),
    year:         INT(1900, 2100),
    age:          INT(0, 130),
    region:       STR(40)
  }
};

function validatePayload(route, payload) {
  const spec = SCHEMAS[route];
  const problems = [];
  const clean = {};
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, problems: ['请求体必须是 JSON 对象'], value: null };
  }
  for (const k of Object.keys(payload)) {
    if (!Object.prototype.hasOwnProperty.call(spec, k)) problems.push('未知字段 ' + k);
  }
  for (const k of Object.keys(spec)) {
    const rule = spec[k];
    const v = payload[k];
    if (v === undefined || v === null) {
      if (rule.req) problems.push('缺字段 ' + k);
      continue;
    }
    if (rule.t === 'str') {
      if (typeof v !== 'string') { problems.push(k + ' 应为字符串'); continue; }
      if (v.length > rule.max) { problems.push(k + ' 超长（' + v.length + ' > ' + rule.max + '）'); continue; }
      clean[k] = v;
    } else if (rule.t === 'int') {
      const n = typeof v === 'number' ? v : NaN;   // 不收 "1998" 这种字符串，省得两头口径不一
      if (!Number.isInteger(n)) { problems.push(k + ' 应为整数'); continue; }
      if (n < rule.min || n > rule.max) { problems.push(k + ' 超出范围 [' + rule.min + ',' + rule.max + ']'); continue; }
      clean[k] = n;
    } else if (rule.t === 'arr') {
      if (!Array.isArray(v)) { problems.push(k + ' 应为数组'); continue; }
      const s = JSON.stringify(v);
      if (s.length > rule.max) { problems.push(k + ' 序列化后超长（' + s.length + ' > ' + rule.max + '）'); continue; }
      clean[k] = v;
    } else if (rule.t === 'obj') {
      if (typeof v !== 'object' || Array.isArray(v)) { problems.push(k + ' 应为对象'); continue; }
      const s = JSON.stringify(v);
      if (s.length > rule.max) { problems.push(k + ' 序列化后超长（' + s.length + ' > ' + rule.max + '）'); continue; }
      clean[k] = v;
    }
  }
  return { ok: problems.length === 0, problems, value: clean };
}

// —— 限流 ————————————————————————————————————————————————
const rateHits = new Map();
function rateWait(ip) {
  const now = Date.now();
  let arr = rateHits.get(ip);
  if (!arr) { arr = []; rateHits.set(ip, arr); }
  while (arr.length && now - arr[0] > RATE_WINDOW) arr.shift();
  if (arr.length >= RATE_MAX) return Math.max(1, Math.ceil((RATE_WINDOW - (now - arr[0])) / 1000));
  arr.push(now);
  return 0;
}
// 本地代理是长驻进程，不清理的话这张表只增不减（每个扫端口的 IP 都会留一条）
const rateCleaner = setInterval(() => {
  const now = Date.now();
  for (const [ip, arr] of rateHits) {
    while (arr.length && now - arr[0] > RATE_WINDOW) arr.shift();
    if (!arr.length) rateHits.delete(ip);
  }
}, RATE_WINDOW);
if (rateCleaner.unref) rateCleaner.unref();

let inflight = 0;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const origin = req.headers.origin;

  // ① 来源白名单。不在名单里的连预检都不给过 —— 不回 CORS 头，浏览器就拦住了。
  if (origin && !originAllowed(origin)) {
    return send(req, res, 403, { error: 'origin not allowed' });
  }

  if (req.method === 'OPTIONS') { cors(req, res); res.writeHead(204); return res.end(); }

  if (req.method === 'GET' && url.pathname === '/health') {
    // /health 也要口令：否则它就是一个"这个端口上跑着什么、用的哪个模型"的探针
    if (!authOk(req, url)) return send(req, res, 401, { error: 'unauthorized' });
    return send(req, res, 200, { ok: true, mode: MOCK ? 'mock' : 'live', model: MOCK ? 'mock' : MODEL });
  }

  if (req.method !== 'POST') return send(req, res, 404, { error: 'not found' });

  const route = url.pathname;
  if (!Object.prototype.hasOwnProperty.call(SCHEMAS, route)) return send(req, res, 404, { error: 'not found' });

  // ② 限流。放在鉴权之前：验口令要算哈希，别让刷口令的人免费消耗 CPU。
  const ip = req.socket.remoteAddress || '?';
  const wait = rateWait(ip);
  if (wait) {
    res.setHeader('Retry-After', String(wait));
    return send(req, res, 429, { error: '请求太频繁，' + wait + ' 秒后再试' });
  }

  // ③ 鉴权
  if (!authOk(req, url)) return send(req, res, 401, { error: 'unauthorized' });

  // ④ 请求体：大小 + Content-Type + JSON
  let payload;
  try { payload = await readBody(req); }
  catch (e) { return send(req, res, 400, { error: '请求体不合法：' + e.message }); }

  // ⑤ 字段白名单 + 类型 + 长度
  const v = validatePayload(route, payload);
  if (!v.ok) return send(req, res, 400, { error: '字段校验未通过', problems: v.problems.slice(0, 8) });
  payload = v.value;

  if (inflight >= MAX_INFLIGHT) return send(req, res, 503, { error: '并发已满，稍后再试' });
  inflight++;
  try {
    if (route === '/portrait') {
      if (!IMAGE_KEY || AUTH_OFF) return send(req, res, 503, { error: 'image service unavailable' });
      const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(payload.photo);
      if (!match) return send(req, res, 400, { error: 'invalid portrait input' });
      const image = Buffer.from(match[1], 'base64');
      if (image.length < 4 || image[0] !== 0xff || image[1] !== 0xd8) return send(req, res, 400, { error: 'invalid JPEG' });
      const form = new FormData();
      form.append('model', IMAGE_MODEL);
      form.append('image', new Blob([image], { type: 'image/jpeg' }), 'portrait.jpg');
      form.append('prompt', `根据参考照片制作一张人生模拟游戏使用的插画头像，表现此人物约 ${payload.age} 岁时的想象形象。保留可辨认的五官特点，正面构图，画面仅有穿着得体的人物头肩，背景简洁。不添加文字。`);
      form.append('size', '1024x1024');
      form.append('quality', 'low');
      form.append('output_format', 'jpeg');
      const result = await fetch(IMAGE_BASE + '/images/edits', {
        method: 'POST', headers: { Authorization: 'Bearer ' + IMAGE_KEY },
        body: form, signal: AbortSignal.timeout(90000)
      }).catch(() => null);
      if (!result || !result.ok) return send(req, res, 502, { error: 'image generation failed' });
      const body = await result.json();
      const value = body?.data?.[0]?.b64_json;
      if (typeof value !== 'string' || value.length > 2000000 || !/^[A-Za-z0-9+/=]+$/.test(value))
        return send(req, res, 502, { error: 'invalid image response' });
      return send(req, res, 200, { image: 'data:image/jpeg;base64,' + value });
    }

    if (route === '/event') {
      if (MOCK) return send(req, res, 200, mockEvent(payload));
      const user = [
        `年份：${payload.year}`, `年龄：${payload.age}`, `地域：${payload.region || '县城'}`,
        `家庭背景：${payload.familyBg || '普通'}`,
        payload.parents ? `父母：${JSON.stringify(payload.parents)}` : '',
        payload.siblings ? `兄弟姐妹：${JSON.stringify(payload.siblings)}` : '',
        payload.ledger ? `他此前的经历（节选）：${JSON.stringify((payload.ledger.marks || []).slice(-6))}` : '',
        '请按系统要求输出 JSON。'
      ].filter(Boolean).join('\n');
      const raw = await callModel(SYS_EVENT, user);
      const obj = extractJson(raw);
      if (!obj || !obj.title) return send(req, res, 502, { error: '模型没给出合法 JSON', raw: String(raw).slice(0, 400) });
      return send(req, res, 200, obj);
    }

    if (route === '/narrate') {
      if (MOCK) return send(req, res, 200, mockNarrate(payload));
      const ledger = payload.ledger || {};
      const user = '人生账本：\n' + JSON.stringify(ledger) + '\n\n请按系统要求输出 JSON。';
      const raw = await callModel(SYS_NARRATE, user);
      const obj = extractJson(raw);
      if (!obj || !obj.text) return send(req, res, 502, { error: '模型没给出合法 JSON', raw: String(raw).slice(0, 400) });
      return send(req, res, 200, {
        text: String(obj.text).trim(),
        people_used: Array.isArray(obj.people_used) ? obj.people_used : [],
        years_used: Array.isArray(obj.years_used) ? obj.years_used.map(Number) : []
      });
    }

    // 只写文字，不产出结构、不参与结算。所以这里走纯文本，不用 extractJson ——
    // 让模型"输出 JSON"反而更容易被它自己加的引号、换行搞坏。
    if (route === '/expand') {
      if (MOCK) return send(req, res, 200, { text: mockExpand(payload) });
      const user = [
        `年份：${payload.year}`, `年龄：${payload.age}`, `地域：${payload.region || '县城'}`,
        `要补写的场景：${payload.prompt}`,
        '请按系统要求输出纯文本。'
      ].filter(Boolean).join('\n');
      const raw = await callModel(SYS_EXPAND, user);
      const text = String(raw || '').replace(/```[a-z]*\n?/gi, '').trim();
      if (!text) return send(req, res, 502, { error: '模型没返回内容' });
      return send(req, res, 200, { text: text.slice(0, 2000) });
    }

    return send(req, res, 404, { error: 'not found' });
  } catch (e) {
    return send(req, res, 500, { error: String(e.message || e).slice(0, 300) });
  } finally {
    inflight--;
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[llm-proxy] http://127.0.0.1:${PORT}  模式=${MOCK ? 'mock（无 Key，返回固定内容）' : 'live'}  模型=${MOCK ? 'mock' : MODEL}`);
  if (AUTH_OFF) {
    console.log('[llm-proxy] ⚠ 已用 --no-auth 关掉鉴权：本机任何程序都能拿你的额度，仅限临时调试');
  } else {
    if (!TOKEN_FROM_ENV) {
      console.log('[llm-proxy] 本次口令（每次启动都会变）：' + PROXY_TOKEN);
      console.log('[llm-proxy] 想固定下来，就在 llm/.env.local 里加一行 LLM_PROXY_TOKEN=' + PROXY_TOKEN);
    } else {
      console.log('[llm-proxy] 口令：来自 LLM_PROXY_TOKEN（已配置）');
    }
    const q = `?llm=http://127.0.0.1:${PORT}/event&llmtoken=${encodeURIComponent(PROXY_TOKEN)}`;
    console.log('[llm-proxy] 前端接法（二选一）：');
    console.log(`[llm-proxy]   ① 打开 life.html 时带上 query → life.html${q}`);
    console.log(`[llm-proxy]   ② 或在控制台依次执行      → window.LLM_EVENT_ENDPOINT="http://127.0.0.1:${PORT}/event"; window.LLM_PROXY_TOKEN="${PROXY_TOKEN}"`);
  }
  console.log(`[llm-proxy] 限流：每 IP ${RATE_MAX} 次/${RATE_WINDOW / 1000}s，全局并发上限 ${MAX_INFLIGHT}，单请求体上限 ${Math.round(MAX_BODY / 1024)}KB`);
});
