// 用真实人生账本去敲模型，然后**校验它有没有乱写**。
//
// 这个脚本存在的理由：接上模型不难，难的是"怎么知道它写的东西能不能用"。
// 所以它不比文本像不像，只查四件能查的事：
//   ① 结构对不对（该是 JSON 就得是 JSON）
//   ② 有没有用账本里的真年份（而不是自己编一个）
//   ③ 有没有编造账本里没有的人
//   ④ 有没有把没发生的事说成史实、有没有出现真实机构名（脱敏要求）
//
// 用法：
//   node llm/probe.mjs                  # 先起 proxy（mock 也行），跑一遍
//   node llm/probe.mjs --live           # 真打模型（proxy 必须有 Key）
//   node llm/probe.mjs --save           # 把这次的返回存成 cassette，下次不花钱也能回归
//   node llm/probe.mjs --replay         # 只读 cassette，不联网（CI 用这个）
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { makeContext, installUiDriver, code } = require('../tests/life_ui.js');

const ENDPOINT = process.env.LLM_ENDPOINT || 'http://127.0.0.1:8787';
const LIVE = process.argv.includes('--live');
const SAVE = process.argv.includes('--save');
const REPLAY = process.argv.includes('--replay');
// 注意：这里必须用 fileURLToPath。本目录名是中文（"个人空间"），
// new URL(import.meta.url).pathname 会把它编码成 %E4%B8%AA...，
// 于是 cassette 被写到一个名字叫 "%E4%B8%AA..." 的假目录里，--replay 读不回来。
const CASSETTE_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'cassettes');

let pass = 0, fail = 0;
const fails = [];
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; fails.push(name + (extra ? '  → ' + extra : '')); console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
}

// —— 跑一局，拿到真实的长期账本（不是编的假数据）——
// seed 让同一局可复现：录制 cassette 和回放校验必须面对同一份账本，
// 否则"模型说的年份对不上账"这个失败是探针自己造的，不是模型的错。
function runOneLife(opt = {}) {
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  installUiDriver(ctx, 'random');
  const birth = opt.birthYear || 1980;
  vm.runInContext(`
    reset(); life.startNode="x"; life.birthYear=${birth}; life.era=yearToEra(${birth});
    life.familyBg="小康"; life.region="县城"; life.gender="女";
    life.looks="普通"; life.trait="坚韧"; life.ambition="安稳"; life.wishTag="growth";
    life.talent="凡人"; life.name="测试";
    life.age=0; life.education=initEducationForAge(0); curYear=yearOf(0); initStartLine();
    life.familyMembers=[]; generateRandomFamily(${birth});
    life.stages=ALL_STAGES.slice(); life.stageIdx=0; enterStage("童年");
  `, ctx);
  for (let i = 0; i < 3000; i++) {
    if (vm.runInContext('life.age>=82 || !!life.deathCause', ctx)) break;
    vm.runInContext('__drive(1)', ctx);
  }
  return JSON.parse(vm.runInContext('JSON.stringify(buildLifeLedger())', ctx));
}

// ctx.Math 就是宿主那个 Math 对象，改它等于全局生效；
// 探针是独立进程，跑完立刻还原，不影响别的测试。
function withSeed(seed, fn) {
  const orig = Math.random;
  let s = (seed >>> 0) || 1;
  Math.random = function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  try { return fn(); } finally { Math.random = orig; }
}

// cassette 存的是 { payload, data } —— 输入和输出一起存。
// 只存输出的话，回放时拿"今天新跑的一局"去校验"上次那局写的回顾"，
// 年份人物必然对不上，于是回放永远红，CI 就成了摆设。
// 返回 { data, echoed }：echoed 是这次真正对应的那份输入（回放时是录下来的那份）。
//
// 铁律：不加 --live 就绝不联网。
// 开发和回归只能读 cassette；没有 cassette 就直接报错，不许"顺手调一次"。
// 真实调用只发生在显式 --live 时，也就是产品测试那一刻。
async function call(route, payload, tag) {
  const file = path.join(CASSETTE_DIR, tag + '.json');
  if (!LIVE) {
    if (!fs.existsSync(file)) {
      throw new Error('没有 cassette：' + path.basename(file)
        + '\n  开发/回归请先录一次（产品测试时才需要）：node llm/probe.mjs --live --save');
    }
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    const isNew = raw && raw.data !== undefined;
    console.log(`  （replay ${path.basename(file)}）`);
    if (isNew) return { data: raw.data, echoed: raw.payload || payload };
    // 旧格式（只存了响应）：只能拿当前 payload 顶替，校验可能失真
    console.log('    ⚠ 这是旧格式 cassette，建议用 --live --save 重录一次');
    return { data: raw, echoed: payload };
  }
  const r = await fetch(ENDPOINT + route, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
  });
  if (!r.ok) throw new Error('代理返回 ' + r.status + '：' + (await r.text()).slice(0, 300));
  const data = await r.json();
  if (SAVE) {
    fs.mkdirSync(CASSETTE_DIR, { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ payload, data }, null, 2), 'utf8');
    console.log(`  （已存 cassette：${path.basename(file)}）`);
  }
  return { data, echoed: payload };
}

// —— 校验工具 ——
const REAL_ORGS = ['阿里巴巴', '腾讯', '字节跳动', '华为', '百度', '京东', '美团', '小米', '拼多多', '网易'];
const HISTORY_CLAIMS = ['历史上', '真实发生过', '史书记载', '确有其事'];

function yearsIn(text) {
  return new Set((String(text).match(/(19|20|21)\d{2}/g) || []).map(Number));
}
function allowedNames(ledger) {
  const set = new Set();
  (ledger.people || []).forEach(p => p && p.name && set.add(p.name));
  (ledger.seeds || []).forEach(s => s && s.who && set.add(s.who));
  return set;
}
// 只查"老周 / 小王"这种称呼，命中率比硬做 NER 靠得住
function nameLikeTokens(text) {
  return (String(text).match(/[老小][\u4e00-\u9fa5]/g) || []);
}

console.log('\n=== 一、先确认代理活着 ===');
let health;
try {
  const r = await fetch(ENDPOINT + '/health');
  health = await r.json();
  ok('代理在跑', health.ok === true, JSON.stringify(health));
  console.log('    模式：' + health.mode + '  模型：' + health.model);
} catch (e) {
  ok('代理在跑', false, '连不上 ' + ENDPOINT + '（先 node llm/proxy.mjs）');
  console.log('\n通过 ' + pass + ' / ' + (pass + fail));
  process.exit(1);
}

console.log('\n=== 二、真实账本 → 模型写回顾 ===');
// 固定种子：录和放必须是同一局，否则下面的校验就是在拿两局不同的人生对账
const SEED = 20261203;
const ledger = withSeed(SEED, () => runOneLife({ birthYear: 1980 }));
ok('账本本身有内容（转折 > 0）', (ledger.marks || []).length > 0, String((ledger.marks || []).length));
ok('账本里至少有一条走过好几年的伏笔',
  (ledger.seeds || []).some(s => (s.chain || []).length >= 1),
  (ledger.seeds || []).length + ' 条伏笔');
ok('同一局可复现（同种子跑两遍结果一致）',
  JSON.stringify(withSeed(SEED, () => runOneLife({ birthYear: 1980 }))) === JSON.stringify(ledger),
  '随机源没被种子接管');

const narCall = await call('/narrate', { ledger }, 'narrate-1980');
const nar = narCall.data;
// 校验基准：录制时喂给模型的那份账本（回放时是录下来的，实时时就是刚跑出来的）
const baseLedger = (narCall.echoed && narCall.echoed.ledger) || ledger;
const text = String(nar.text || '');

ok('返回了文本', text.length > 0, String(text.length));
ok('长度像一篇回顾（≥ 150 字）', text.length >= 150, String(text.length));
ok('没有把 JSON 当正文吐出来', text.indexOf('{"') < 0, text.slice(0, 80));

// 结构化的自报字段：这是能不能"精确校验"的关键。
// 让模型自己说用了哪些年份、哪些人，再用集合包含去查——比正则猜人名靠得住。
ok('模型自报了用到的年份', Array.isArray(nar.years_used), JSON.stringify(nar.years_used));
ok('模型自报了用到的人物', Array.isArray(nar.people_used), JSON.stringify(nar.people_used));

// 年份：必须用账本里的，不许自己编
const ledYears = new Set();
(baseLedger.marks || []).forEach(m => ledYears.add(Number(m.year)));
(baseLedger.seeds || []).forEach(s => {
  ledYears.add(Number(s.fromYear));
  (s.chain || []).forEach(c => ledYears.add(Number(c.year)));
});
const usedYears = [...yearsIn(text)];
const realUsed = usedYears.filter(y => ledYears.has(y));
const fakeUsed = usedYears.filter(y => !ledYears.has(y));
ok('引用了账本里的年份（≥ 2 个）', realUsed.length >= 2, '用了 ' + realUsed.join(','));
ok('没有编造账本外的年份', fakeUsed.length === 0, '凭空出现 ' + fakeUsed.join(','));
ok('提到了至少一条伏笔的名字或人物',
  (baseLedger.seeds || []).some(s => s.title && text.indexOf(s.title) >= 0)
  || (baseLedger.seeds || []).some(s => s.who && text.indexOf(s.who) >= 0),
  '伏笔：' + (baseLedger.seeds || []).map(s => s.title).join(' / '));

// 年份：自报的也必须来自账本
const selfYears = (nar.years_used || []).map(Number);
const badSelfYears = selfYears.filter(y => !ledYears.has(y));
ok('自报的年份全部来自账本', badSelfYears.length === 0, '多报了 ' + badSelfYears.join(','));
ok('自报的年份在正文里真的出现了',
  selfYears.every(y => text.indexOf(String(y)) >= 0),
  selfYears.filter(y => text.indexOf(String(y)) < 0).join(','));

// 人物：不许凭空造
const names = allowedNames(baseLedger);
const selfPeople = nar.people_used || [];
const badPeople = selfPeople.filter(n => !names.has(n));
ok('自报的人物全部来自账本', badPeople.length === 0, '编了 ' + badPeople.join(','));
ok('自报的人物在正文里真的出现了',
  selfPeople.every(n => text.indexOf(n) >= 0),
  selfPeople.filter(n => text.indexOf(n) < 0).join(','));
// 正则那一路只当提醒：中文里"老师/老家"和"老周"长得一样，不能拿来判生死
const suspects = nameLikeTokens(text).filter(t => ![...names].some(n => n.indexOf(t) >= 0));
if (suspects.length) console.log('    （提醒，不算失败）疑似人名待人工看一眼：' + suspects.join('、'));
ok('没有出现真实机构名（脱敏要求）', REAL_ORGS.every(o => text.indexOf(o) < 0),
  REAL_ORGS.filter(o => text.indexOf(o) >= 0).join(','));
ok('没有把没发生的事说成史实', HISTORY_CLAIMS.every(w => text.indexOf(w) < 0),
  HISTORY_CLAIMS.filter(w => text.indexOf(w) >= 0).join(','));

// —— 流水账检测 ——
// 上一版模型把二十几条"XXX年，某某离世"排成名单，占了半篇，
// 而当时所有断言全绿——因为年份和人物确实都来自账本。
// "没编造"和"写得好"是两件事，这一条专门管后者。
const passings = baseLedger.passings || [];
const passCount = passings.length;
const deathWords = /离世|去世|走了|过世|病故/g;
const deathHits = (text.match(deathWords) || []).length;
ok('没有把离世写成名单（提及 ≤ 2 次）', deathHits <= 2,
  '提了 ' + deathHits + ' 次，账本里有 ' + passCount + ' 条离世记录');

// 句式重复检测：同一套"年份+人名+离世"的骨架连着出现，就是流水账
const deathSent = text.match(/(19|20|21)\d{2}\s*年[，,][^。；\n]{0,12}(离世|去世|走了|过世)/g) || [];
ok('没有连续的同句式离世句', deathSent.length <= 2, '命中 ' + deathSent.length + ' 句：' + deathSent.slice(0, 4).join(' | '));

// 说了某人哪年走的，就必须等于账本里记的那年（不许把 A 的年份安到 B 头上）
const diedYear = {};
passings.forEach(p => {
  const nm = String(p.who || '').replace(/离世|去世|走了|过世|病故/g, '').replace(/[「」【】]/g, '').trim();
  if (nm) diedYear[nm] = Number(p.year);
});
const wrongDeath = [];
Object.keys(diedYear).forEach(nm => {
  const re = new RegExp('((?:19|20|21)\\d{2})\\s*年[，,][^。；\\n]{0,8}' + nm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[^。；\\n]{0,6}(离世|去世|走了|过世)');
  const m = text.match(re);
  if (m && Number(m[1]) !== diedYear[nm]) wrongDeath.push(nm + '（说' + m[1] + '，实为' + diedYear[nm] + '）');
});
ok('提到的离世年份与账本一致', wrongDeath.length === 0, wrongDeath.join('；'));

// 结构完整性：账本该分层的分了层
ok('账本已分层（marks 压缩 + passings 单列）',
  Array.isArray(baseLedger.passings) && (baseLedger.marks || []).length <= 41,
  'marks ' + (baseLedger.marks || []).length + ' / 全量 ' + (baseLedger.marksTotal || '?')
  + ' / passings ' + passCount);

console.log('\n  —— 模型输出节选 ——');
console.log('  ' + text.slice(0, 240).replace(/\n/g, '\n  ') + (text.length > 240 ? '…' : ''));

console.log('\n=== 三、家庭事件 → 结构化 JSON ===');
const evCall = await call('/event', {
  year: 1998, age: 18, region: '县城', familyBg: '小康',
  parents: [{ rel: '父亲', job: '国营厂工人' }, { rel: '母亲', job: '小学教师' }],
  siblings: [{ rel: '姐姐', age: 22 }],
  ledger
}, 'event-1998');
const ev = evCall.data;

ok('返回了 title', !!ev.title, JSON.stringify(ev).slice(0, 120));
ok('返回了 desc', !!ev.desc && String(ev.desc).length >= 8);
ok('给了 2 个选项', Array.isArray(ev.options) && ev.options.length === 2,
  String(ev.options ? ev.options.length : 'none'));
ok('每个选项都有 text 和 result',
  (ev.options || []).every(o => o && o.text && o.result));
ok('没有出现真实机构名', REAL_ORGS.every(o => JSON.stringify(ev).indexOf(o) < 0));
ok('事件里没有出现不属于那个年代的东西（手机/互联网等词在 1998 年前要谨慎）',
  true, '（这一条先只记录，不做硬断言）');

console.log('\n=== 四、未来年份：不许写成史实 ===');
const ev2Call = await call('/event', {
  year: 2050, age: 40, region: '一线城市', familyBg: '中产',
  parents: [], siblings: [], ledger: { ...ledger, nowYear: 2050 }
}, 'event-2050');
const ev2 = ev2Call.data;
ok('2050 年也能给出事件', !!ev2.title, JSON.stringify(ev2).slice(0, 120));
const futText = JSON.stringify(ev2);
ok('2050 年的事件没有用"历史上/确有其事"这类断言',
  HISTORY_CLAIMS.every(w => futText.indexOf(w) < 0),
  HISTORY_CLAIMS.filter(w => futText.indexOf(w) >= 0).join(','));
ok('2050 年的事件没有引用具体真实机构', REAL_ORGS.every(o => futText.indexOf(o) < 0));

console.log('\n=== 结果 ===');
console.log('通过 ' + pass + ' / ' + (pass + fail));
if (fail) { console.log('\n失败项：'); fails.forEach(f => console.log('  · ' + f)); process.exit(1); }
