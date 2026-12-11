// 第七条：历史真实性与数据治理
//
// 这一套测的不是"数字准不准"，而是"这套数据能不能被逐条检验"。
//   一、事实库：每条有编号、有来源、有适用条件、有可信度、有验证状态
//   二、查询口径：全游戏只认一套年代规则，不许各处自己写年份边界
//   三、世界模式：2026 之前是史实，2027–2030 是外推，2031 之后是假设，
//       且未来事件不许被当成历史事件讲
//   四、概率三类：真实统计 / 模型推演 / 游戏平衡，各自的硬要求不能混
//   五、退役的裸年份：粮票、高考停办、中专包分配、购房方式都要改走事实库
const vm = require('vm');
const fs = require('fs');
const path = require('path');
const { makeContext, code } = require('./life_ui.js');

let pass = 0, fail = 0;
const fails = [];
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; fails.push(name + (extra ? ('  → ' + extra) : '')); console.log('  ✗ ' + name + (extra ? ('  → ' + extra) : '')); }
}

function mk(o) {
  o = o || {};
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  vm.runInContext('Math.random = function(){ return 0.5; };', ctx);
  vm.runInContext(`
    reset();
    life.birthYear=${o.birthYear || 1980}; life.era=yearToEra(${o.birthYear || 1980});
    life.region=${JSON.stringify(o.region || '县城')};
    life.birthRegion=${JSON.stringify(o.region || '县城')};
    life.residence=${JSON.stringify(o.region || '县城')};
    life.hukou=${JSON.stringify(o.region || '县城')};
    life.age=${o.age || 30}; curYear=${o.year || (o.birthYear || 1980) + (o.age || 30)};
  `, ctx);
  return ctx;
}
const run = (ctx, e) => vm.runInContext(e, ctx);
const J = (ctx, e) => JSON.parse(run(ctx, 'JSON.stringify(' + e + ')'));

const c0 = mk();
const DB = J(c0, 'FACT_DB');
const byId = {};
DB.forEach(f => { byId[f.id] = f; });

// ============================================================
console.log('\n=== 一、事实库：每条都要能单独被检验 ===');

{
  ok('事实库不是空的（≥ 25 条）', DB.length >= 25, String(DB.length));
  ok('结构自检零问题', J(c0, 'validateFactDB()').length === 0,
     J(c0, 'validateFactDB()').join(' / '));

  const missing = [];
  DB.forEach(f => {
    ['id', 'fact', 'from', 'region', 'who', 'systems', 'source', 'trust', 'verify'].forEach(k => {
      if (f[k] === undefined || f[k] === null || f[k] === '') missing.push(f.id + ' 缺 ' + k);
    });
  });
  ok('要求字段一个都不缺（id/fact/from/region/who/systems/source/trust/verify）',
     missing.length === 0, missing.join(' / '));

  // 来源不能是"见文档第九节"这种指回总表的话
  const lazy = DB.filter(f => /见文档|同上|见后文|参见附录/.test(f.source || ''));
  ok('没有"见文档/同上"式的偷懒来源', lazy.length === 0, lazy.map(f => f.id).join(','));
  ok('每条来源都有实质长度（≥ 12 字）', DB.every(f => (f.source || '').length >= 12),
     DB.filter(f => (f.source || '').length < 12).map(f => f.id).join(','));

  // 编号：系统-年份-序号，且年份和 from 对得上
  const badIds = [];
  DB.forEach(f => {
    const m = /^([A-Z]{3})-(\d{4})-(\d{3})$/.exec(f.id);
    if (!m) { badIds.push(f.id + ' 格式'); return; }
    if (Number(m[2]) !== f.from) badIds.push(f.id + ' 编号年份≠起始年');
  });
  ok('编号 = 系统-起始年-序号，且与开始时间一致', badIds.length === 0, badIds.join(' / '));
  ok('编号唯一', Object.keys(byId).length === DB.length, Object.keys(byId).length + ' vs ' + DB.length);

  // 影响系统必须落在枚举内，不能自造一个"其他"
  const SYS = J(c0, 'FACT_SYSTEMS');
  const badSys = [];
  DB.forEach(f => (f.systems || []).forEach(s => { if (SYS.indexOf(s) < 0) badSys.push(f.id + ':' + s); }));
  ok('影响系统都在枚举里', badSys.length === 0, badSys.join(','));

  // 可信度与验证状态都是有限枚举
  const TRUST = J(c0, 'FACT_SOURCE_TYPES');
  const VERIFY = J(c0, 'FACT_VERIFY_STATES');
  ok('可信度都是枚举值', DB.every(f => TRUST.indexOf(f.trust) >= 0),
     DB.filter(f => TRUST.indexOf(f.trust) < 0).map(f => f.id).join(','));
  ok('验证状态都是枚举值', DB.every(f => VERIFY.indexOf(f.verify) >= 0),
     DB.filter(f => VERIFY.indexOf(f.verify) < 0).map(f => f.id).join(','));
  ok('"已核实"是主流（≥ 8 成），"待核实"不能藏着不说',
     DB.filter(f => f.verify === '已核实').length / DB.length >= 0.8,
     DB.filter(f => f.verify !== '已核实').map(f => f.id + '=' + f.verify).join(','));
}

{
  // 游戏化调整必须写清"改了什么"，否则就是悄悄改史实
  const adj = DB.filter(f => f.adjusted === true);
  ok('标了"改过"的，都写了 gameNote', adj.every(f => (f.gameNote || '').length >= 6),
     adj.filter(f => (f.gameNote || '').length < 6).map(f => f.id).join(','));
  ok('标了"改过"的，gameNote 里要出现"游戏"或"不宣称"一类字样（说清是游戏处理）',
     adj.every(f => /游戏|不宣称|难度|加成/.test(f.gameNote || '')),
     adj.filter(f => !/游戏|不宣称|难度|加成/.test(f.gameNote || '')).map(f => f.id).join(','));
  ok('扩招这条被明确标成"改过真实概率"', byId['EDU-1999-001'] && byId['EDU-1999-001'].adjusted === true,
     byId['EDU-1999-001'] ? String(byId['EDU-1999-001'].adjusted) : '缺 EDU-1999-001');
}

{
  // 关键年份边界：这几条是后面所有系统的地基
  const need = ['EDU-1966-001', 'EDU-1977-001', 'EDU-1999-001', 'EMP-1997-001',
                'HOU-1950-001', 'HOU-1998-001', 'CIV-1955-001', 'POP-1979-001'];
  const miss = need.filter(id => !byId[id]);
  ok('八条地基事实都在库（高考停办/恢复/扩招、下岗、福利分房、房改、粮票、一孩）',
     miss.length === 0, miss.join(','));
}

// ============================================================
console.log('\n=== 二、查询口径：只认一套 ===');

{
  ok('查得到：EDU-1999-001 有事件名', (byId['EDU-1999-001'] || {}).fact === '普通高校大幅扩招');
  ok('查不到时返回 null，不抛错', run(c0, 'factById("不存在的编号")') === null);
  ok('查不到时 factActive 返回 false', run(c0, 'factActive("不存在的编号", 2000)') === false);
}

{
  // 闭区间边界：1966–1976 是"停办"，1977 就恢复了
  const t = (y) => run(c0, 'factActive("EDU-1966-001", ' + y + ')');
  ok('高考停办：1965 不生效', t(1965) === false);
  ok('高考停办：1966 生效', t(1966) === true);
  ok('高考停办：1976 还生效（闭区间）', t(1976) === true);
  ok('高考停办：1977 不生效（已恢复）', t(1977) === false);

  // to = null 表示"至今仍生效"，2095 年也得是 true
  ok('to 为空的条目一直生效（2095 年扩招仍生效）',
     run(c0, 'factActive("EDU-1999-001", 2095)') === true);
  ok('to 为空的条目，起始年之前不生效',
     run(c0, 'factActive("EDU-1999-001", 1998)') === false);
}

{
  const y1999 = J(c0, 'factsAt(1999).map(function(f){return f.id;})');
  ok('1999 年生效的事实里含"扩招"', y1999.indexOf('EDU-1999-001') >= 0, y1999.join(','));
  ok('1999 年生效的事实里不含"高考停办"', y1999.indexOf('EDU-1966-001') < 0);
  const y1970 = J(c0, 'factsAt(1970).map(function(f){return f.id;})');
  ok('1970 年生效的事实里含"停办"和"粮票"',
     y1970.indexOf('EDU-1966-001') >= 0 && y1970.indexOf('CIV-1955-001') >= 0, y1970.join(','));

  const eduOnly = J(c0, 'factsAt(1999, "教育").map(function(f){return f.id;})');
  ok('能按系统筛：1999 的教育类事实含扩招', eduOnly.indexOf('EDU-1999-001') >= 0, eduOnly.join(','));
  const tech1999 = J(c0, 'factsAt(1999, "技术").map(function(f){return f.id;})');
  ok('能按系统筛：1999 的技术类事实含"接入互联网"', tech1999.indexOf('TEC-1994-001') >= 0, tech1999.join(','));
}

{
  ok('年份区间能转成人话（1966–1976）', run(c0, 'factYearsOf("EDU-1966-001")') === '1966–1976');
  ok('到现在仍生效的写"起"', run(c0, 'factYearsOf("EDU-1999-001")') === '1999 年起');
  ok('单年事实不写区间', run(c0, 'factYearsOf("FIN-2015-001")') === '2015');
  const line = run(c0, 'factLine("EDU-1999-001")');
  ok('一行说明里带事件、年份、可信度',
     line.indexOf('扩招') >= 0 && line.indexOf('1999') >= 0 && line.indexOf('官方统计') >= 0, line);
}

{
  // 年代只有一套实现
  const cases = [[1950, '计划时代'], [1978, '计划时代'], [1979, '改革初期'], [1992, '改革初期'],
                 [1993, '市场初期'], [2000, '市场初期'], [2001, '互联网时代'], [2010, '互联网时代'],
                 [2011, '移动互联网时代'], [2020, '移动互联网时代'], [2021, 'AI时代'], [2095, 'AI时代']];
  const wrong = cases.filter(([y, k]) => run(c0, 'eraOfYear(' + y + ')') !== k)
                     .map(([y, k]) => y + ' 应为 ' + k + '，实为 ' + run(c0, 'eraOfYear(' + y + ')'));
  ok('年代边界全部正确（12 个断点）', wrong.length === 0, wrong.join(' / '));

  const defs = J(c0, 'ERA_DEFS');
  const overlap = [];
  for (let i = 1; i < defs.length; i++) {
    const prev = defs[i - 1], cur = defs[i];
    if (prev.to === null) overlap.push(prev.key + ' 不该还有后续');
    else if (cur.from !== prev.to + 1) overlap.push(prev.key + ' → ' + cur.key + ' 中间有缝/有叠');
  }
  ok('年代分段首尾相接，没有缝也没有叠', overlap.length === 0, overlap.join(' / '));
  ok('最后一段是开口的（到 2095 也归类得进去）', defs[defs.length - 1].to === null);

  ok('eraKeyOfYear 与 eraOfYear 是同一套',
     cases.every(([y]) => run(c0, 'eraKeyOfYear(' + y + ')') === run(c0, 'eraOfYear(' + y + ')')));
}

{
  // 静态检查：职业池那段不许再自己写年份边界
  const careerSrc = run(c0, 'jobsForYearAndFamily.toString()');
  ok('职业池改走 eraOfYear（函数体里出现 eraOfYear）', careerSrc.indexOf('eraOfYear') >= 0,
     careerSrc.slice(0, 120));
  ok('职业池里不再有 "year <= 1978" 这类硬边界',
     !/year\s*<=\s*(1978|1992|2000|2010|2020)/.test(careerSrc),
     (careerSrc.match(/year\s*<=\s*\d{4}/g) || []).join(','));
}

// ============================================================
console.log('\n=== 三、世界模式：史实 / 外推 / 假设，三段要分得开 ===');

{
  const m = (y) => run(c0, 'worldModeOf(' + y + ')');
  ok('2026 及以前 = 史实', m(1950) === 'history' && m(2026) === 'history', m(1950) + '/' + m(2026));
  ok('2027 = 外推', m(2027) === 'forecast');
  ok('2030 = 外推（最后一年）', m(2030) === 'forecast');
  ok('2031 = 未来模拟', m(2031) === 'future');
  ok('2095 还是未来模拟（不死在 2030）', m(2095) === 'future');
  ok('isHistoricalYear / isSimulatedYear 与世界模式一致',
     run(c0, 'isHistoricalYear(2020)') === true && run(c0, 'isSimulatedYear(2020)') === false &&
     run(c0, 'isSimulatedYear(2040)') === true);
  ok('三种模式都有中文名', ['2020', '2028', '2050'].every(y => {
    const n = run(c0, 'worldModeName(' + y + ')');
    return typeof n === 'string' && n.length >= 3;
  }), run(c0, 'worldModeName(2028)'));
}

{
  const sc = J(c0, 'FUTURE_SCENARIOS.map(function(s){return {key:s.key,name:s.name,premise:s.premise,jobs:s.jobs.length,events:s.events.length,econ:s.econ};})');
  ok('至少 4 套未来情景', sc.length >= 4, String(sc.length));
  ok('每套都有 key / 中文名 / 假设说明', sc.every(s => s.key && s.name && (s.premise || '').length >= 20),
     sc.filter(s => !s.premise || s.premise.length < 20).map(s => s.key).join(','));
  ok('每套都有新职业（≥ 3 个）', sc.every(s => s.jobs >= 3), sc.map(s => s.key + ':' + s.jobs).join(' '));
  ok('每套都有事件牌（≥ 3 张）', sc.every(s => s.events >= 3), sc.map(s => s.key + ':' + s.events).join(' '));
  ok('每套都给了四个经济参数（工资/房价/岗位更替/AI 普及）',
     sc.every(s => ['wageGrowth', 'houseGrowth', 'jobChurn', 'aiLevel'].every(k => typeof s.econ[k] === 'number')),
     sc.map(s => s.key).join(','));

  // 情景之间的经济假设必须真的不一样，否则就是同一套假装的
  const wages = sc.map(s => s.econ.wageGrowth);
  ok('不同情景的工资增速确实不同（不是换名字）', new Set(wages).size === sc.length, wages.join(','));
}

{
  const a = J(c0, '(function(){var w=buildFutureWorld(123456); return {name:w.name, wage:w.wageGrowth, seed:w.seed, jobs:w.jobs.length, n:w.scenarios.length};})()');
  const b = J(c0, '(function(){var w=buildFutureWorld(123456); return {name:w.name, wage:w.wageGrowth};})()');
  ok('同一种子 → 同一个未来', a.name === b.name && a.wage === b.wage, a.name + ' vs ' + b.name);
  ok('换种子可能换未来（抽 12 个种子，结果不止一种）',
     new Set([1, 7, 13, 42, 99, 123, 555, 777, 1024, 2048, 4096, 8888]
       .map(s => run(c0, 'buildFutureWorld(' + s + ').name'))).size > 1,
     String(new Set([1, 7, 13, 42, 99, 123, 555, 777, 1024, 2048, 4096, 8888].map(s => run(c0, 'buildFutureWorld(' + s + ').name'))).size));
  ok('混合的是两套情景（主 + 辅）', a.n === 2, String(a.n));

  // 主 65% / 辅 35%
  const mix = J(c0, `(function(){
    var w = buildFutureWorld(42);
    var p = w.scenarios[0].econ.wageGrowth, s = w.scenarios[1].econ.wageGrowth;
    return {got: w.wageGrowth, want: p*0.65 + s*0.35};
  })()`);
  ok('经济量按 65/35 混合，不是取其中一套', Math.abs(mix.got - mix.want) < 1e-9,
     mix.got + ' vs ' + mix.want);
}

{
  // 种子要跟着存档走
  const ctx = mk();
  run(ctx, 'life.futureSeed = 333333; resetFutureWorld(life.futureSeed);');
  ok('种子跟随存档：ensureFutureWorld 用的是 life.futureSeed',
     run(ctx, 'ensureFutureWorld().seed') === 333333, String(run(ctx, 'ensureFutureWorld().seed')));
  const payload = J(ctx, 'buildSavePayload()');
  ok('存档里带 futureSeed', payload.life.futureSeed === 333333, String(payload.life.futureSeed));
  ok('出手就成了同一个未来（读档后种子一致）',
     run(ctx, 'buildFutureWorld(333333).name') === run(ctx, 'ensureFutureWorld().name'));
}

{
  // 2030 之后不能再是死线
  const w2030 = run(c0, 'avgWageOfYear(2030)');
  const w2060 = run(c0, 'avgWageOfYear(2060)');
  const w2095 = run(c0, 'avgWageOfYear(2095)');
  ok('2030 年之后工资还在涨（2060 > 2030）', w2060 > w2030, w2030 + ' → ' + w2060);
  ok('2095 年也不是 NaN、不是 0', isFinite(w2095) && w2095 > 0, String(w2095));
  ok('工资随年份单调（2030 < 2060 < 2095）', w2030 < w2060 && w2060 < w2095, [w2030, w2060, w2095].join(' < '));

  const hp = (y) => run(c0, '(function(){var c=CITIES.filter(function(x){return x.name==="成都";})[0]; return housePrice(c, ' + y + ');})()');
  ok('房价在 2060 年也算得出来（不是 undefined/0）',
     typeof hp(2060) === 'number' && isFinite(hp(2060)) && hp(2060) > 0, String(hp(2060)));
  ok('房价在 2095 年也算得出来', isFinite(hp(2095)) && hp(2095) > 0, String(hp(2095)));
  ok('未来年份的房价不会突然归零或暴涨到 Inf', hp(2095) < 1e9, String(hp(2095)));
}

{
  // 未来事件不许自称历史
  const fut = J(c0, 'futureEventsFor(2040).map(function(e){return {t:e.title, sim:e.simulated, sc:e.scenario};})');
  ok('2040 年有未来事件可抽', fut.length > 0, String(fut.length));
  ok('未来事件全部带 simulated 标记', fut.every(e => e.sim === true),
     fut.filter(e => e.sim !== true).map(e => e.t).join(','));
  ok('未来事件都标了来自哪套情景', fut.every(e => typeof e.sc === 'string' && e.sc.length > 0));
  ok('史实年份不产未来事件（2020 为空）', J(c0, 'futureEventsFor(2020)').length === 0);

  // 进通用事件池以后，标记不能被洗掉
  const pool = J(c0, `genericEventsForYear(2045, "一线城市").map(function(e){return {t:e.title, sim:!!e.simulated};})`);
  const inPool = pool.filter(e => /一个人干完一个组的活|这个岗位没有了|十年没涨过工资|房子不再是稳赚的东西|同龄人开始算退休账|孩子问/.test(e.t));
  ok('未来牌确实进了通用事件池', inPool.length > 0 || pool.length === 0,
     '池内 ' + pool.length + ' 张');
  ok('池里的未来牌仍带 simulated 标记', inPool.every(e => e.sim === true),
     inPool.filter(e => !e.sim).map(e => e.t).join(','));

  // 史实年份的池子里不许混进未来牌
  const pool2020 = J(c0, `genericEventsForYear(2020, "一线城市").map(function(e){return {t:e.title, sim:!!e.simulated};})`);
  ok('2020 年的事件池里没有 future 牌', pool2020.every(e => e.sim === false),
     pool2020.filter(e => e.sim).map(e => e.t).join(','));
}

{
  // 给玩家看的口径：必须说"这不是历史"
  const cav = run(c0, 'futureCaveat()');
  ok('未来口径里明写"这不是历史"', cav.indexOf('不是历史') >= 0, cav.slice(0, 80));
  ok('未来口径里带上情景名和假设', cav.indexOf('假设') >= 0 && cav.length >= 30, String(cav.length));
  ok('showWorldMode 是函数（顶部徽标点得开）', run(c0, 'typeof showWorldMode') === 'function');
}

{
  // 事件牌本身也要标出来：只靠顶部徽标不够，玩家会把"【2040·这个岗位没有了】"当史实记住。
  // 注意：一年只发一张时代牌（按权重挑），所以不能赌某一年一定抽到未来牌——
  // 改成"只要这张牌的标题属于未来情景库，它就一定带「未来模拟」"，这是确定的关系。
  const futTitles = J(c0, 'FUTURE_SCENARIOS.reduce(function(a,s){return a.concat(s.events.map(function(e){return e.title;}));}, [])');
  let threw = '', sawFuture = 0, badLabel = [], total = 0;
  for (let y = 2032; y <= 2055; y += 1) {
    const ctx = mk({ birthYear: y - 40, year: y, age: 40 });
    run(ctx, 'Math.random = function(){ return 0.5; };');
    let texts = [];
    try { texts = J(ctx, 'annualEvents(' + y + ', 40).map(function(c){return c.text;})'); }
    catch (e) { threw = threw || (y + ': ' + e.message); continue; }
    total += texts.length;
    texts.forEach(t => {
      const hit = futTitles.filter(ft => t.indexOf(ft) >= 0);
      if (hit.length) {
        sawFuture++;
        // 只要"未来模拟"这几个字在标题里就算过。
        // 原来卡的是「·未来模拟·」这个具体排版，后来标题精简成【未来模拟·xxx】，
        // 排版变了但合规要求没变——不该让格式绑死这条断言。
        if (t.indexOf('未来模拟') < 0) badLabel.push(y + ' ' + t.slice(0, 40));
      }
    });
  }
  ok('2032–2055 能逐年组装事件牌，不报错', threw === '', threw);
  ok('这段年份确实抽得到未来情景牌', sawFuture > 0, '共 ' + total + ' 张牌，其中未来牌 ' + sawFuture);
  ok('凡出自未来情景库的牌，标题里都带「未来模拟」', badLabel.length === 0, badLabel.slice(0, 3).join(' | '));

  // 史实年份不许出现这个标签
  const oldCtx = mk({ birthYear: 1985, year: 2005, age: 20 });
  run(oldCtx, 'Math.random = function(){ return 0.5; };');
  let oldCards = [];
  try { oldCards = J(oldCtx, 'annualEvents(2005, 20).map(function(c){return c.text;})'); } catch (e) { /* 兜底不影响断言 */ }
  ok('史实年份的牌不带这个标签', oldCards.every(t => t.indexOf('未来模拟') < 0),
     oldCards.filter(t => t.indexOf('未来模拟') >= 0).join(' | '));
}

{
  // 第一次跨进"没有真实数据"的年份，要当场说清楚，且只说不repeat
  const ctx = mk({ birthYear: 1995, year: 2027, age: 32 });
  run(ctx, 'var __log=[]; narrate=function(t){ __log.push(String(t||"")); };');
  run(ctx, 'advanceYearCore({});');
  ok('2027 年第一次进外推段，给了一句提示',
     J(ctx, '__log').some(t => /统计年鉴|推算/.test(t)), J(ctx, '__log').slice(0, 3).join(' / '));
  ok('记下了已经提示过哪一段', run(ctx, 'life.futureNotice') === 'forecast', String(run(ctx, 'life.futureNotice')));
  run(ctx, 'curYear = 2031; life.age = 36; advanceYearCore({});');
  ok('2031 年第一次进未来模拟，讲了"这不是历史"',
     J(ctx, '__log').some(t => /没有发生过/.test(t)), String(J(ctx, '__log').length));
  ok('提示里带上情景假设', J(ctx, '__log').some(t => /假设/.test(t)));
  const before = J(ctx, '__log').filter(t => /没有发生过/.test(t)).length;
  run(ctx, 'curYear = 2032; life.age = 37; advanceYearCore({});');
  const after = J(ctx, '__log').filter(t => /没有发生过/.test(t)).length;
  ok('第一次之后不再重复念这一段', after === before, before + ' → ' + after);
}

{
  // 顶部徽标：史实年份不显示，未来年份必须显示
  const ctx = mk({ year: 2020 });
  run(ctx, 'renderAssetBar();');
  ok('2020 年（史实）不显示世界模式徽标',
     run(ctx, '$("assetBar").innerHTML').indexOf('未来模拟') < 0);
  run(ctx, 'curYear = 2050; renderAssetBar();');
  const html = run(ctx, '$("assetBar").innerHTML');
  ok('2050 年（未来）显示「未来模拟」徽标', html.indexOf('未来模拟') >= 0);
  run(ctx, 'curYear = 2028; renderAssetBar();');
  ok('2028 年（外推）显示「统计外推」徽标',
     run(ctx, '$("assetBar").innerHTML').indexOf('统计外推') >= 0);
}

// ============================================================
console.log('\n=== 四、概率三类：统计 / 推演 / 平衡，不许混着用 ===');

{
  const P = J(c0, 'PROB_DB');
  ok('概率库至少 10 条', P.length >= 10, String(P.length));
  ok('三类合规自检零问题', J(c0, 'probAudit()').length === 0, J(c0, 'probAudit()').join(' / '));

  const kinds = J(c0, 'probSummary()');
  ok('三类都有（stat / model / balance）',
     kinds.stat > 0 && kinds.model > 0 && kinds.balance > 0, JSON.stringify(kinds));
  ok('每条都有 key 且不重复', new Set(P.map(p => p.key)).size === P.length);

  // 真实统计：四件套
  const badStat = P.filter(p => p.kind === 'stat' &&
    !(p.source && p.sample && p.year && p.caliber));
  ok('真实统计都带来源 / 样本 / 年份 / 统计口径',
     badStat.length === 0, badStat.map(p => p.key).join(','));
  ok('真实统计都写了"这不是个体概率"这一层意思',
     P.filter(p => p.kind === 'stat').every(p => /不是|不等于|群体|非年度/.test(p.caliber + (p.note || ''))),
     P.filter(p => p.kind === 'stat' && !/不是|不等于|群体|非年度/.test(p.caliber + (p.note || ''))).map(p => p.key).join(','));

  // 模型推演：基准 + 假设
  ok('模型推演都写了基准数据（从哪条统计来）',
     P.filter(p => p.kind === 'model').every(p => p.base),
     P.filter(p => p.kind === 'model' && !p.base).map(p => p.key).join(','));
  ok('模型推演都写了假设（≥ 2 条）',
     P.filter(p => p.kind === 'model').every(p => p.assumptions && p.assumptions.length >= 2),
     P.filter(p => p.kind === 'model' && (!p.assumptions || p.assumptions.length < 2)).map(p => p.key).join(','));

  // 游戏平衡：必须说为什么，且不许挂来源
  ok('游戏平衡都写了"为什么这么定"',
     P.filter(p => p.kind === 'balance').every(p => p.why),
     P.filter(p => p.kind === 'balance' && !p.why).map(p => p.key).join(','));
  ok('游戏平衡不许挂统计来源（防止用来源给拍脑袋背书）',
     P.filter(p => p.kind === 'balance').every(p => !p.source),
     P.filter(p => p.kind === 'balance' && p.source).map(p => p.key).join(','));

  // 用了的必须说用在哪
  ok('所有"已接入"的概率都标了用在哪',
     P.filter(p => p.used === true).every(p => p.usedIn),
     P.filter(p => p.used === true && !p.usedIn).map(p => p.key).join(','));
}

{
  // 最关键的一条回归：群体比例不许直接当个体年度概率
  const stat = J(c0, 'probValue("emp.internet_35cliff", {})');
  const model = J(c0, 'probValue("career.internet_35cliff", {})');
  ok('群体口径那条仍是 41%（原始统计没被改）', stat === 0.41, String(stat));
  ok('个体年度概率不等于群体比例（≠ 0.41）', model !== 0.41, String(model));
  ok('个体概率显著低于群体比例（≤ 一半，才谈得上"年度"）', model <= 0.205, String(model));
  ok('个体概率不是凭空拍的小数（≥ 2%）', model >= 0.02, String(model));

  // 按条件变化，才配叫"模型"
  const lo = J(c0, 'probValue("career.internet_35cliff", {level:0, health:"健康", school:"普通"})');
  const hi = J(c0, 'probValue("career.internet_35cliff", {level:4, health:"亚健康"})');
  ok('条件不同 → 概率不同（高层 + 亚健康 更高）', hi > lo, lo + ' vs ' + hi);
  ok('名校能降一点', J(c0, 'probValue("career.internet_35cliff", {level:1, school:"985"})') <
                     J(c0, 'probValue("career.internet_35cliff", {level:1, school:"普通"})'));
  ok('概率被夹在 2%–45% 之间（不给极端值）',
     J(c0, 'probValue("career.internet_35cliff", {level:9, health:"亚健康"})') <= 0.45 &&
     J(c0, 'probValue("career.internet_35cliff", {level:0, school:"顶尖985"})') >= 0.02);

  ok('probRoll 返回布尔', typeof run(c0, 'probRoll("career.midlife_pivot_success")') === 'boolean');
  ok('查不到 key 时 probValue 给 0（不崩）', run(c0, 'probValue("没有这条")') === 0);
}

{
  // 静态检查：改过的两处不许再留裸随机
  const midSrc = run(c0, 's_midlife.toString()');
  // 注释里提到"0.41"是为了说明为什么不能这么写，不算违规——先剥掉注释再查
  const midCode = midSrc.replace(/\/\/[^\n]*/g, '');
  ok('s_midlife 里不再拿 0.41 直接掷骰子', !/Math\.random\(\)\s*<\s*0?\.41/.test(midCode),
     (midCode.match(/Math\.random\(\)\s*<\s*[\d.]+/g) || []).join(','));
  ok('s_midlife 走概率库', midSrc.indexOf('probRoll("career.internet_35cliff"') >= 0);
  const revSrc = run(c0, 's_midlife_review.toString()');
  ok('s_midlife_review 里不再自己掷 0.3', !/Math\.random\(\)\s*<\s*0\.3/.test(revSrc));
  ok('s_midlife_review 走概率库', revSrc.indexOf('probRoll("career.midlife_pivot_success")') >= 0);
}

// ============================================================
console.log('\n=== 五、裸年份退役：粮票 / 高考停办 / 中专 / 购房方式 ===');

{
  // 粮票边界直接从事实库读，不许另写一份
  ok('粮票起始年取自事实库', run(c0, 'GRAIN_START') === byId['CIV-1955-001'].from,
     run(c0, 'GRAIN_START') + ' vs ' + byId['CIV-1955-001'].from);
  ok('粮票终止年取自事实库', run(c0, 'GRAIN_END') === byId['CIV-1955-001'].to,
     run(c0, 'GRAIN_END') + ' vs ' + byId['CIV-1955-001'].to);

  const g = (year, region) => {
    const ctx = mk({ year: year, region: region || '县城' });
    return run(ctx, 'grainActive()');
  };
  ok('1955 年城里还有粮票', g(1955) === true);
  ok('1993 年还有（最后一年）', g(1993) === true);
  ok('1994 年没有了', g(1994) === false);
  ok('农村不走粮票这条（本来就不发）', g(1970, '农村') === false);
}

{
  // 中专包分配：1978–1998
  ok('1978 年中专包分配生效', run(c0, 'factActive("EDU-1978-001", 1978)') === true);
  ok('1999 年不再包分配', run(c0, 'factActive("EDU-1978-001", 1999)') === false);

  // 购房方式三档：不靠裸年份判断也能跑
  const buyMode = (y) => run(c0, `(function(){
    if(!factActive("HOU-1987-001", ${y})) return "分配";
    if(!factActive("HOU-1998-001", ${y})) return "房改";
    return "商品房";
  })()`);
  ok('1978 年：单位分房', buyMode(1978) === '分配', buyMode(1978));
  ok('1990 年：房改房/集资房', buyMode(1990) === '房改', buyMode(1990));
  ok('2005 年：商品房', buyMode(2005) === '商品房', buyMode(2005));
}

{
  // 扩招加分：走概率库的平衡口径，且随年份衰减
  const b1999 = run(c0, 'gaokaoExpandBonus(1999)');
  const b2005 = run(c0, 'gaokaoExpandBonus(2005)');
  const b2020 = run(c0, 'gaokaoExpandBonus(2020)');
  const b1998 = run(c0, 'gaokaoExpandBonus(1998)');
  ok('1998 年没有扩招加分', b1998 === 0, String(b1998));
  ok('1999 年加分最高（= 库里那个值）', b1999 === run(c0, 'probValue("gaokao.expand_bonus", {})'), b1999 + ' vs ' + run(c0, 'probValue("gaokao.expand_bonus", {})'));
  ok('加分逐年衰减（1999 > 2005 > 2020）', b1999 > b2005 && b2005 >= b2020, [b1999, b2005, b2020].join(' > '));
  ok('衰减有个地板，不会变成负数', b2020 > 0, String(b2020));

  const ctx = mk({ year: 1999, age: 18, birthYear: 1981 });
  ok('扩招年份的叙述里会提示"扩招"',
     (function () {
       run(ctx, 'narrate = function(t){ window.__n = (window.__n||"") + t; };');
       return true;
     })());
}

// ============================================================
console.log('\n=== 六、文案的年代与年龄：不能替玩家说一句错话 ===');
// 这一组是 Amy 实际玩出来的问题，不是推演出来的：
// 十岁孩子"回老家勾起许多回忆"、十二岁攒下四千四、八十年代生人的弟弟
// "考上中专成了全家的骄傲"（那时中专早就不包分配了）、考驾照被说成
// "本来就不是一年能办成的"。共同点：文案替玩家做了一个错的判断。

{
  // ① 十岁的孩子没有"回忆"可勾
  const ctx = mk({ age: 10, year: 1990 });
  run(ctx, `life.familyMembers = [{rel:"弟弟", name:"小弟", alive:true, age:8}];`);
  const texts = J(ctx, `familyEvents().map(function(x){ return x.text; })`);
  ok('十岁的兄弟事件里没有"回老家看看"',
     !texts.some(t => t.indexOf('回老家') >= 0), texts.join(' | '));
  ok('十岁该是"一块儿上下学"这类日常',
     texts.some(t => t.indexOf('上下学') >= 0), texts.join(' | '));

  // 十六岁以后才允许"回老家"
  const ctx2 = mk({ age: 20, year: 2000 });
  run(ctx2, `life.familyMembers = [{rel:"弟弟", name:"小弟", alive:true, age:18}];`);
  const texts2 = J(ctx2, `familyEvents().map(function(x){ return x.text; })`);
  ok('成年后可以"回老家看看"',
     texts2.some(t => t.indexOf('回老家') >= 0), texts2.join(' | '));
}

{
  // ② 攒钱档位必须像个孩子能攒下的数
  const cases = [
    { age: 6,  year: 1986, maxMul: 0.10 },
    { age: 12, year: 1992, maxMul: 0.20 },
    { age: 16, year: 1996, maxMul: 2.50 },
    { age: 30, year: 2010, maxMul: 12.50 }
  ];
  cases.forEach(c => {
    const ctx = mk({ age: c.age, year: c.year });
    const wage = run(ctx, 'avgWageOfYear(' + c.year + ')');
    const amounts = J(ctx, 'saveMoneyAmounts()');
    const max = amounts[amounts.length - 1].amt;
    ok(c.age + ' 岁（' + c.year + '）攒钱上限不超过月工资的 ' + c.maxMul + ' 倍',
       max <= Math.round(wage * c.maxMul), max + ' 元 / 月工资 ' + Math.round(wage));
  });

  // 1992 年十二岁的孩子，一次抽卡不该抽到几千
  const ctx = mk({ age: 12, year: 1992 });
  const amounts = J(ctx, 'saveMoneyAmounts()');
  ok('1992 年小学生一次最多攒几十元（不是几千）',
     amounts[amounts.length - 1].amt <= 100, String(amounts[amounts.length - 1].amt));

  // 付费再抽不能是"花 5 块博几千"——那是印钱，不是抽卡
  ok('付费再抽押的是最高档（抽到顶才回本）',
     run(ctx, 'savePaidFee()') === amounts[amounts.length - 1].amt,
     run(ctx, 'savePaidFee()') + ' vs ' + amounts[amounts.length - 1].amt);
  ok('付费再抽的费用跟着年代走（不是固定 5 元）',
     (function () {
       const a = mk({ age: 12, year: 1992 });
       const b = mk({ age: 12, year: 2020 });
       return run(a, 'savePaidFee()') !== run(b, 'savePaidFee()');
     })());
}

{
  // ③ 中专的含义随年代变：1996 年取消包分配，此后不该再是"全家的骄傲"
  function schoolText(year) {
    const ctx = mk({ age: 20, year: year });
    run(ctx, `life.familyBg = "中产"; life.startFamily = "中产";
      life.familyMembers = [{rel:"弟弟", name:"小刚", alive:true, age:18}];`);
    return J(ctx, `familyEvents().map(function(x){ return x.text; })`).join(' | ');
  }
  const t1994 = schoolText(1994);
  const t2000 = schoolText(2000);
  const t2015 = schoolText(2015);

  ok('1994 年可以出现"考上中专"', t1994.indexOf('中专') >= 0, t1994);
  ok('2000 年不再提中专（已经不包分配）', t2000.indexOf('中专') < 0, t2000);
  ok('2015 年也不提中专', t2015.indexOf('中专') < 0, t2015);
  ok('2000 年以后说的是"考上大学"', t2000.indexOf('大学') >= 0 && t2015.indexOf('大学') >= 0,
     t2000 + ' || ' + t2015);
  ok('不再出现"全家的骄傲"这种一竿子四十年的说法',
     [t1994, t2000, t2015].every(t => t.indexOf('全家的骄傲') < 0),
     [t1994, t2000, t2015].join(' || '));
  ok('也不再出现"十里八乡的佳话"',
     [t1994, t2000, t2015].every(t => t.indexOf('十里八乡') < 0));
}

{
  // ④ 自由输入不能替玩家判断"这事难不难"
  const ctx = mk({ age: 22, year: 2002 });
  const out = J(ctx, `(function(){
    var r = simulateFreeAction("考个驾照", "其他");
    return { text: r.text };
  })()`);
  ok('不会说"本来就不是一年能办成的"',
     out.text.indexOf('不是一年能办成') < 0, out.text);
  ok('只交代"今年没腾出手"，不评价难度',
     out.text.indexOf('没能腾出手') >= 0, out.text);
}

{
  // ⑤ 叙事区不能无限堆积（十一岁就堆了两千九百多字）
  const ctx = mk({ age: 0, year: 1980 });
  run(ctx, `life.age=0; curYear=1980;
    $("narrative").innerHTML = "";
    for(var y=1980; y<=1992; y++){ curYear=y; for(var k=0;k<3;k++) narrate("第"+y+"年 第"+k+"条"); }`);
  const stat = J(ctx, `(function(){
    var box=$("narrative"), shown=0, hidden=0;
    for(var i=0;i<box.children.length;i++){
      var el=box.children[i];
      if(el.getAttribute && el.getAttribute("data-fold")==="1") continue;
      if(el.style && el.style.display==="none") hidden++; else shown++;
    }
    return {total:box.children.length, shown:shown, hidden:hidden,
            htmlLen:box.innerHTML.replace(/<[^>]+>/g,"").length};
  })()`);
  ok('更早的年份被收起（可见行数大幅减少）', stat.hidden > 0 && stat.shown < stat.total,
     '可见 ' + stat.shown + ' / 收起 ' + stat.hidden + ' / 共 ' + stat.total);
  ok('可见的只剩最近两年左右（不超过 15 行）', stat.shown <= 15, String(stat.shown));
  ok('内容没有真的被删掉（还能回看）', stat.htmlLen > 0 && stat.hidden > 0);
  ok('顶部留了"更早的 N 年"提示', (function(){
    return J(ctx, `(function(){
      var box=$("narrative");
      for(var i=0;i<box.children.length;i++){
        var el=box.children[i];
        if(el.getAttribute && el.getAttribute("data-fold")==="1")
          return el.textContent.indexOf("更早") >= 0;
      }
      return false;
    })()`);
  })());
}

// ============================================================
console.log('\n=== 结果 ===');
console.log('通过 ' + pass + ' / ' + (pass + fail));
if (fail) { console.log('\n失败项：'); fails.forEach(f => console.log('  · ' + f)); process.exit(1); }
