// 第九条：人生伏笔系统
//
// 这一套测的不是"文案好不好看"，而是"这条线记不记得住自己"。
//   一、六个字段：触发原因 / 涉及人物 / 最早兑现年份 / 兑现条件 / 失效条件 / 后续影响
//   二、条件必须是纯数据（能进存档），不许是函数闭包 —— 否则读档之后伏笔全丢，
//       又变回"只记得上一轮剧情"
//   三、多拍链路：18 岁通信 → 25 岁邀请 → 35 岁再联系，每一拍都接着上一拍
//   四、失效：人没了、年限到了、窗口过了，各有各的说法，不许无声消失
//   五、长期人生账本：buildLifeLedger 能把整段人生给出来，不是只给最后一轮
//   六、回顾：一条线走了多少年、每一拍选了什么，都要说得出来
const vm = require('vm');
const { makeContext, code } = require('./life_ui.js');

let pass = 0, fail = 0;
const fails = [];
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; fails.push(name + (extra ? ('  → ' + extra) : '')); console.log('  ✗ ' + name + (extra ? ('  → ' + extra) : '')); }
}

// 第二轮审查之后，缓存条目换了形状：不再是裸事件，而是带四张身份证的信封
//   { payload, gen, lifeId, year, requestId, stateVersion }
// 裸事件直接 push 会被当成"没有 gen / 没有 lifeId / 没有年份"，静默丢掉 ——
// 这正是修 NEW-001 想要的行为，所以夹具必须跟着换形状，而不是放宽断言。
const CACHE_PUSH = (payloadSrc) => `llmEventCache.push({
  payload: ${payloadSrc},
  gen: LLM_GEN, lifeId: llmCurrentLifeId(), year: curYear,
  requestId: 1, stateVersion: (life && life.stateVersion) || 0 });`;

function mk(o) {
  o = o || {};
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  vm.runInContext('Math.random = function(){ return 0.5; };', ctx);
  vm.runInContext(`
    reset();
    life.startNode = "x";
    life.birthYear = ${o.birthYear || 1980};
    life.era = yearToEra(${o.birthYear || 1980});
    life.familyBg = "小康"; life.startFamily = "小康";
    life.region = ${JSON.stringify(o.region || '县城')};
    life.birthRegion = ${JSON.stringify(o.region || '县城')};
    life.residence = ${JSON.stringify(o.region || '县城')};
    life.hukou = ${JSON.stringify(o.region || '县城')};
    life.gender = "女"; life.looks = "普通"; life.trait = "坚韧";
    life.ambition = "安稳"; life.wishTag = "growth"; life.talent = "凡人";
    life.name = "测试"; life.education = ${JSON.stringify(o.education || '高中')};
    life.age = ${o.age || 12};
    curYear = ${o.year || 1992};
  `, ctx);
  return ctx;
}
const run = (ctx, e) => vm.runInContext(e, ctx);
const J = (ctx, e) => JSON.parse(run(ctx, 'JSON.stringify(' + e + ')'));

// ============================================================
console.log('\n=== 一、一条伏笔必须写清六件事 ===');

const c0 = mk();
const defKeys = J(c0, 'Object.keys(SEED_DEFS)');

{
  ok('牌库不是空的（≥ 6 条线）', defKeys.length >= 6, defKeys.join(','));
  const bad = [];
  defKeys.forEach(k => {
    const d = J(c0, 'SEED_DEFS[' + JSON.stringify(k) + ']');
    if (!d.kind) bad.push(k + ' 缺 kind');
    if (!d.title) bad.push(k + ' 缺标题');
    if (!d.trigger || d.trigger.length < 10) bad.push(k + ' 缺触发原因');
    if (!d.beats || !d.beats.length) bad.push(k + ' 缺拍子');
    if (!d.expire || !d.expire.why) bad.push(k + ' 缺失效条件');
    (d.beats || []).forEach((b, i) => {
      if (!b.text) bad.push(k + '#b' + i + ' 缺场景');
      if (!b.choices || !b.choices.length) bad.push(k + '#b' + i + ' 缺选项');
      (b.choices || []).forEach((ch, j) => {
        if (!ch.text) bad.push(k + '#b' + i + '#' + j + ' 选项没字');
        if (!ch.result) bad.push(k + '#b' + i + '#' + j + ' 没有结果');
      });
    });
  });
  ok('每条线都有 kind / 标题 / 触发原因 / 拍子 / 失效条件', bad.length === 0, bad.slice(0, 5).join(' / '));

  const kinds = J(c0, 'Object.keys(SEED_KINDS)');
  const usedKinds = J(c0, 'Object.keys(SEED_DEFS).map(function(k){return SEED_DEFS[k].kind;})');
  const dead = kinds.filter(k => usedKinds.indexOf(k) < 0);
  ok('类型表里没有"空挂着没人用"的类型', dead.length === 0, dead.join(','));
}

{
  // 种下：六个字段全部落到实例上
  const ctx = mk({ age: 12, year: 1992 });
  const s = J(ctx, 'plantSeed("computer_classmate", {year:1992})');
  ok('种下时记了触发原因', typeof s.trigger === 'string' && s.trigger.length >= 10, s.trigger);
  ok('种下时记了年份与年龄', s.fromYear === 1992 && s.fromAge === 12, s.fromYear + '/' + s.fromAge);
  ok('最早兑现年份 = 种下年 + 这一拍的最短间隔', s.dueFrom === 1992 + 4, String(s.dueFrom));
  ok('有一个兑现窗口（不是"永远等着"）', s.dueTo > s.dueFrom, s.dueFrom + '→' + s.dueTo);
  ok('记了兑现条件对象', s.cond && typeof s.cond === 'object', JSON.stringify(s.cond));
  ok('记了失效条件（含年限和原因）', s.expire && s.expire.years > 0 && !!s.expire.why, JSON.stringify(s.expire));
  ok('初始状态是"还开着"', s.status === 'open', s.status);
  ok('链路一开始是空的，等着往后记', Array.isArray(s.chain) && s.chain.length === 0);
}

{
  // 关键：条件必须是纯数据，能进存档
  const ctx = mk();
  run(ctx, 'plantSeed("computer_classmate", {year:1992});');
  const raw = J(ctx, 'ensureSeeds()');
  const s = raw[0];
  const hasFn = (o) => {
    if (typeof o === 'function') return true;
    if (!o || typeof o !== 'object') return false;
    return Object.keys(o).some(k => hasFn(o[k]));
  };
  ok('伏笔实例里不含任何函数（否则存不进存档）', !hasFn(s), '有函数字段');
  const round = JSON.parse(JSON.stringify(s));
  ok('序列化再解析之后字段不丢', round.trigger === s.trigger && round.cond && round.expire);
  ok('拍子本身也不含函数', !hasFn(s.beats));
}

// ============================================================
console.log('\n=== 二、兑现条件与失效：什么时候回来、什么时候断 ===');

{
  // 条件不满足：不端出来
  const ctx = mk({ age: 14, year: 1994 });
  run(ctx, 'plantSeed("computer_classmate", {year:1992});');
  ok('还没到最早兑现年份：不端出来', run(ctx, 'seedRipe(seedById(1), 1994)') === false);
  ok('到了窗口但年龄不够：也不端出来（这一拍要求 16 岁）',
     run(ctx, 'life.age=15; seedRipe(seedById(1), 1996)') === false);
  ok('年龄到了、年份也到了：端出来',
     run(ctx, 'life.age=16; seedRipe(seedById(1), 1996)') === true);
  ok('窗口过了：不再端出来',
     run(ctx, 'life.age=30; seedRipe(seedById(1), 2001)') === false);
}

{
  // 条件里的每一项都要真的起作用（不能写了不判）
  const ctx = mk({ age: 30, year: 2010 });
  run(ctx, `life.seeds=[];
    var s = plantSeed("computer_classmate", {year:2000});
    s.dueFrom=2010; s.dueTo=2012; s.stage=0; s.cond={minAge:25, industry:["互联网/IT"], minCash:100000};`);
  ok('行业不对：不端出来', run(ctx, 'life.industry="制造业"; life.cash=500000; seedRipe(seedById(1), 2010)') === false);
  ok('行业对了、钱不够：不端出来', run(ctx, 'life.industry="互联网/IT"; life.cash=50000; seedRipe(seedById(1), 2010)') === false);
  ok('三样都对了：端出来', run(ctx, 'life.cash=200000; seedRipe(seedById(1), 2010)') === true);

  run(ctx, 'var s2=seedById(1); s2.cond={flags:["joinedOldFriend"]};');
  ok('flag 条件：没这个标记就不端', run(ctx, 'seedRipe(seedById(1), 2010)') === false);
  run(ctx, 'life.joinedOldFriend = true;');
  ok('flag 条件：有了就端', run(ctx, 'seedRipe(seedById(1), 2010)') === true);
}

{
  // 失效三种：人没了 / 年限到了 / 窗口过了
  const ctx = mk({ age: 40, year: 2020 });
  run(ctx, `life.seeds=[];
    var s = plantSeed("computer_classmate", {year:1990, whoId: 0});
    var p = addContact({archetype:"classmate", rel:"同学", bond:70});
    s.whoId = p.id; s.whoName = p.name; s.cond = {whoAlive:true};
    s.dueFrom = 1994; s.dueTo = 1998;`);
  const id = run(ctx, 'life.seeds[0].whoId');
  run(ctx, 'findContactById(' + id + ').alive = false; settleSeeds(2020);');
  ok('人没了：这条线判为断了', run(ctx, 'life.seeds[0].status') === 'expired', run(ctx, 'life.seeds[0].status'));
  ok('断了要给说法，不许无声消失',
     (run(ctx, 'life.seeds[0].closeWhy') || '').length >= 4, run(ctx, 'life.seeds[0].closeWhy'));

  const ctx2 = mk({ age: 60, year: 2050 });
  run(ctx2, `life.seeds=[]; plantSeed("hobby_to_trade", {year:2000});`);
  run(ctx2, 'settleSeeds(2050);');
  ok('年限到了（超过 expire.years）：断了', run(ctx2, 'life.seeds[0].status') === 'expired');
  ok('而且说清为什么断', (run(ctx2, 'life.seeds[0].closeWhy') || '').length >= 4);

  const ctx3 = mk({ age: 30, year: 2015 });
  run(ctx3, `life.seeds=[]; plantSeed("hobby_to_trade", {year:2000});`);
  ok('窗口过了但还有下一拍：先不判死', (function () {
    run(ctx3, 'life.seeds[0].dueTo = 2010; settleSeeds(2015);');
    return run(ctx3, 'life.seeds[0].status') === 'open';
  })());
}

// ============================================================
console.log('\n=== 三、多拍链路：18 岁 → 25 岁 → 35 岁，每一拍接着上一拍 ===');

{
  const ctx = mk({ age: 18, year: 1998 });
  run(ctx, 'plantSeed("computer_classmate", {year:1992, whoName:"老周", whoRel:"同学"});');
  // 第 1 拍：选"一封一封写"（outcome = next）
  run(ctx, `var s=seedById(1);
    var b=seedBundleOf(s, 1998);
    applySeedPick({seedId:s.id, seedOpt:0});`);
  const s1 = J(ctx, 'seedById(1)');
  ok('第一拍记进链路', s1.chain.length === 1, String(s1.chain.length));
  ok('链路里有年份、年龄、第几拍、选了什么、结果',
     s1.chain[0].year === 1998 && s1.chain[0].age === 18 && s1.chain[0].beat === 1
     && !!s1.chain[0].choice && !!s1.chain[0].result, JSON.stringify(s1.chain[0]));
  ok('选"接着往下走"：这条线还开着', s1.status === 'open', s1.status);
  ok('下一拍的窗口从这一次往后顺延', s1.dueFrom === 1998 + 5, s1.dueFrom + '→' + s1.dueTo);
  ok('拍子往前推进了一格', s1.stage === 1, String(s1.stage));

  // 第 2 拍：选"家里正需要人，这次去不了"
  run(ctx, 'life.age=25; curYear=2005; applySeedPick({seedId:1, seedOpt:1});');
  const s2 = J(ctx, 'seedById(1)');
  ok('第二拍也记进去了（不是覆盖第一拍）', s2.chain.length === 2, String(s2.chain.length));
  ok('两拍之间年份是接得上的', s2.chain[1].year === 2005, String(s2.chain[1].year));
  ok('这一拍带了自己的结果', s2.chain[1].result.length > 0);

  // 第 3 拍：选"坐下来认真谈"（outcome = close）
  run(ctx, 'life.age=35; curYear=2015; applySeedPick({seedId:1, seedOpt:0});');
  const s3 = J(ctx, 'seedById(1)');
  ok('第三拍记完，这条线收口了', s3.status === 'paid', s3.status);
  ok('收口要写清结局', (s3.closeWhy || '').length >= 4, s3.closeWhy);
  ok('整条线一共三拍', s3.chain.length === 3, String(s3.chain.length));
  ok('跨度 = 最后一拍 - 种下年', s3.chain[2].year - s3.fromYear === 23,
     String(s3.chain[2].year - s3.fromYear));
}

{
  // 选"这条线断了"：状态必须是 expired，不能还挂着。
  // 注意：'说改天' 是第 3 拍的选项，得先走过前两拍才轮得到它。
  const ctx = mk({ age: 18, year: 1998 });
  run(ctx, 'plantSeed("computer_classmate", {year:1992});');
  run(ctx, `life.age=18; curYear=1998; applySeedPick({seedId:1, seedOpt:0});
    life.age=25; curYear=2005; applySeedPick({seedId:1, seedOpt:1});
    life.age=35; curYear=2015; applySeedPick({seedId:1, seedOpt:2});`);
  ok('选"说改天"：判为断了', run(ctx, 'seedById(1).status') === 'expired',
     run(ctx, 'seedById(1).status'));
  ok('断的时候三拍都还在（不是把前面擦掉）', J(ctx, 'seedById(1).chain').length === 3,
     String(J(ctx, 'seedById(1).chain').length));
  ok('断的时候写了为什么断', (run(ctx, 'seedById(1).closeWhy') || '').length >= 4,
     run(ctx, 'seedById(1).closeWhy'));
}

{
  // 走到最后一拍自动收口
  const ctx = mk({ age: 40, year: 2015 });
  run(ctx, `plantSeed("favor_debt", {year:2000});
    life.age=40; curYear=2015;
    applySeedPick({seedId:1, seedOpt:0});`);
  const s = J(ctx, 'seedById(1)');
  ok('只有一拍就选完：直接算兑现', s.status === 'paid', s.status);
  ok('兑现后不再端出来', run(ctx, 'seedRipe(seedById(1), 2016)') === false);
}

{
  // 兑现要真的落到人生账上（后续影响）
  const ctx = mk({ age: 40, year: 2015 });
  run(ctx, 'plantSeed("favor_debt", {year:2000}); life.cash = 100000;');
  run(ctx, 'life.age=40; curYear=2015; applySeedPick({seedId:1, seedOpt:0});');
  ok('"还人情"这条路扣了钱（后续影响真的生效）', run(ctx, 'life.cash') < 100000,
     String(run(ctx, 'life.cash')));
  ok('兑现记进了人生履历', J(ctx, 'life.history').some(h => /伏笔/.test(h.title)),
     J(ctx, 'life.history').map(h => h.title).join(','));
}

// ============================================================
console.log('\n=== 四、存档：伏笔必须跟着人走 ===');

{
  const ctx = mk({ age: 20, year: 2000 });
  run(ctx, 'plantSeed("computer_classmate", {year:1992}); life.age=20; curYear=2000;');
  run(ctx, 'applySeedPick({seedId:1, seedOpt:0});');
  const before = J(ctx, 'seedById(1)');
  const payload = J(ctx, 'buildSavePayload()');
  ok('存档里带着伏笔', payload.life.seeds && payload.life.seeds.length === 1,
     JSON.stringify(payload.life.seeds ? payload.life.seeds.length : 'none'));
  ok('存档里带着链路（不是只存个标题）', payload.life.seeds[0].chain.length === 1);

  // 读回来
  run(ctx, `var __noop=function(){};
    renderStageBar=__noop; renderAvatarByAge=__noop; renderLifeTimeline=__noop;
    renderFamilyBar=__noop; renderAssetBar=__noop; enterStage=__noop; saveGame=__noop;
    startSalaryTimer=__noop; updateSalaryHint=__noop; narrateOpening=__noop;
    showChoices=__noop; narrate=__noop; renderHistoryPanel=__noop;`);
  let threw = '';
  try { run(ctx, 'resumeGame(' + JSON.stringify(payload) + ');'); } catch (e) { threw = e.message; }
  ok('读档不报错', threw === '', threw);
  const after = J(ctx, 'seedById(1)');
  ok('读档后这条线还在', !!after);
  ok('读档后链路一条不少', after && after.chain.length === 1, after ? String(after.chain.length) : 'null');
  // 条件本身要还在（读档后 cond 不能变成 undefined）
  ok('读档后兑现条件还在', !!run(ctx, 'seedById(1).cond') && typeof run(ctx, 'seedById(1).cond') === 'object',
     JSON.stringify(run(ctx, 'seedById(1).cond')));
  // 条件判得动：把年龄推到这一拍的门槛之上，就该成立
  ok('读档后条件还能判定（说明存的是数据不是函数）',
     run(ctx, 'life.age = 25; seedCondMet(seedById(1))') === true,
     String(run(ctx, 'seedById(1).cond.minAge')));
  ok('读档后状态没被重置', after && after.status === before.status, after ? after.status : 'null');
}

{
  // 老存档：没有 seeds 字段
  const ctx = mk({ age: 40, year: 2020 });
  run(ctx, `life.seeds = undefined;
    var __noop=function(){};
    renderStageBar=__noop; renderAvatarByAge=__noop; renderLifeTimeline=__noop;
    renderFamilyBar=__noop; renderAssetBar=__noop; enterStage=__noop; saveGame=__noop;
    startSalaryTimer=__noop; updateSalaryHint=__noop; narrateOpening=__noop;
    showChoices=__noop; narrate=__noop; renderHistoryPanel=__noop;`);
  let threw = '';
  try {
    const payload = J(ctx, 'buildSavePayload()');
    run(ctx, 'resumeGame(' + JSON.stringify(payload) + ');');
  } catch (e) { threw = e.message; }
  ok('老存档没有伏笔字段也能读，不报错', threw === '', threw);
  ok('读回来是空数组，不是 undefined', Array.isArray(run(ctx, 'life.seeds')) === true,
     typeof run(ctx, 'life.seeds'));
  ok('空伏笔时账本不炸', run(ctx, 'seedBookHTML().length') > 0);
  ok('空伏笔时回顾返回空串，不是 undefined',
     run(ctx, 'seedRetrospective()') === '', String(run(ctx, 'seedRetrospective()')));
}

// ============================================================
console.log('\n=== 五、长期人生账本：给"会读旧账的东西"用 ===');

{
  const ctx = mk({ age: 46, year: 2026 });
  run(ctx, `life.history = [];
    life.age=12; curYear=1992; plantSeed("computer_classmate", {year:1992, whoName:"老周", whoRel:"同学"});
    life.age=18; curYear=1998; applySeedPick({seedId:1, seedOpt:0});
    life.age=25; curYear=2005; applySeedPick({seedId:1, seedOpt:1});
    life.age=35; curYear=2015; applySeedPick({seedId:1, seedOpt:0});
    life.age=46; curYear=2026;`);
  const led = J(ctx, 'buildLifeLedger()');
  ok('账本有版本号', led.version === run(ctx, 'SEED_VERSION'), String(led.version));
  ok('账本带出生年 / 当前年 / 年龄', led.birthYear === 1980 && led.nowYear === 2026 && led.age === 46,
     led.birthYear + '/' + led.nowYear + '/' + led.age);
  ok('账本里有关键转折（marks）', Array.isArray(led.marks) && led.marks.length > 0, String(led.marks.length));
  ok('转折按年份排好序', (function () {
    for (let i = 1; i < led.marks.length; i++) if ((led.marks[i].year || 0) < (led.marks[i - 1].year || 0)) return false;
    return true;
  })());
  ok('账本里有伏笔（seeds）', led.seeds.length === 1, String(led.seeds.length));
  const sd = led.seeds[0];
  ok('每条伏笔带起因', !!sd.trigger && sd.trigger.length >= 10);
  ok('每条伏笔带涉及人物', sd.who === '老周', sd.who);
  ok('每条伏笔带兑现窗口', sd.dueFrom > 0 && sd.dueTo > sd.dueFrom);
  ok('每条伏笔带失效条件', !!sd.expire && !!sd.expire.why);
  ok('每条伏笔带每一拍的记录（3 拍）', sd.chain.length === 3, String(sd.chain.length));
  ok('每条伏笔带跨度（走了多少年）', sd.span === 23, String(sd.span));
  ok('每条伏笔带结局', !!sd.status, sd.status);
  ok('账本里有人（people）', Array.isArray(led.people), typeof led.people);
  ok('账本统计对得上', led.totals.seedsDone === 1, JSON.stringify(led.totals));
  ok('账本能直接 JSON 序列化（可以喂给别的系统）',
     (function () { try { JSON.parse(JSON.stringify(led)); return true; } catch (e) { return false; } })());
}

// ============================================================
console.log('\n=== 六、回顾与界面：一条线走了多少年，要说得出来 ===');

{
  const ctx = mk({ age: 46, year: 2026 });
  run(ctx, `life.history = [];
    life.age=12; curYear=1992; plantSeed("computer_classmate", {year:1992, whoName:"老周", whoRel:"同学"});
    life.age=18; curYear=1998; applySeedPick({seedId:1, seedOpt:0});
    life.age=25; curYear=2005; applySeedPick({seedId:1, seedOpt:1});
    life.age=35; curYear=2015; applySeedPick({seedId:1, seedOpt:0});
    life.age=46; curYear=2026;`);
  const txt = run(ctx, 'seedRetrospective()');
  ok('回顾里写了种下年份', txt.indexOf('1992') >= 0, txt.slice(0, 60));
  ok('回顾里写了跨度（前后 N 年）', /前后\s*23\s*年/.test(txt), txt.slice(0, 80));
  ok('回顾里写了起因', txt.indexOf('起因') >= 0);
  ok('回顾里三拍都有年份（1998 / 2005 / 2015）',
     txt.indexOf('1998') >= 0 && txt.indexOf('2005') >= 0 && txt.indexOf('2015') >= 0);
  ok('回顾里写了结局', txt.indexOf('结局') >= 0, txt.slice(-80));
  ok('回顾里没有 undefined / NaN', txt.indexOf('undefined') < 0 && txt.indexOf('NaN') < 0);
}

{
  // 账本界面
  const ctx = mk({ age: 40, year: 2020 });
  run(ctx, `life.seeds=[];
    plantSeed("computer_classmate", {year:1992, whoName:"老周"});
    plantSeed("favor_debt", {year:2010});
    life.seeds[1].status = "expired"; life.seeds[1].closedYear = 2018; life.seeds[1].closeWhy = "这笔账没还，人也就散了";`);
  const html = run(ctx, 'seedBookHTML()');
  ok('账本显示了"还开着"的条数', html.indexOf('还开着') >= 0);
  ok('账本显示了"断了"的条数', html.indexOf('断了') >= 0);
  ok('账本里每条的起因都写出来了', html.indexOf('起因') >= 0);
  ok('账本里断了的那条有说法', html.indexOf('这笔账没还') >= 0);
  ok('账本没有 undefined', html.indexOf('undefined') < 0);
  ok('showSeedBook 是函数（徽标点得开）', run(ctx, 'typeof showSeedBook') === 'function');
}

{
  // 顶部徽标
  const ctx = mk({ age: 40, year: 2020 });
  run(ctx, 'life.seeds=[]; renderAssetBar();');
  ok('没有伏笔时不显示徽标', run(ctx, '$("assetBar").innerHTML').indexOf('伏笔') < 0);
  run(ctx, 'plantSeed("computer_classmate", {year:1992}); renderAssetBar();');
  ok('有伏笔时显示「伏笔 · N 条还开着」',
     run(ctx, '$("assetBar").innerHTML').indexOf('伏笔 · 1 条还开着') >= 0,
     run(ctx, '$("assetBar").innerHTML').slice(0, 120));
}

// ============================================================
console.log('\n=== 七、自动种下：什么时候埋线，由生活决定 ===');

{
  // 12 岁、城里、1992 年、random 固定 → 应该种下"一起学电脑的同学"
  const ctx = mk({ age: 12, year: 1992, region: '县城' });
  run(ctx, 'Math.random = function(){ return 0.1; }; maybeAutoSeeds(1992);');
  ok('1992 年城里 12 岁的孩子，会埋下电脑班那条线',
     J(ctx, 'life.seeds').some(s => s.defKey === 'computer_classmate'),
     J(ctx, 'life.seeds').map(s => s.defKey).join(','));
  ok('自动种下时会顺手给这条线配一个人',
     J(ctx, 'life.seeds')[0].whoId > 0, String(J(ctx, 'life.seeds')[0].whoId));

  // 农村不该有电脑班
  const rural = mk({ age: 12, year: 1992, region: '农村' });
  run(rural, 'Math.random = function(){ return 0.1; }; maybeAutoSeeds(1992);');
  ok('农村孩子不会凭空埋下"少年宫电脑班"',
     !J(rural, 'life.seeds').some(s => s.defKey === 'computer_classmate'),
     J(rural, 'life.seeds').map(s => s.defKey).join(','));

  // 年代不对也不该有
  const early = mk({ age: 12, year: 1975, region: '县城' });
  run(early, 'Math.random = function(){ return 0.1; }; maybeAutoSeeds(1975);');
  ok('1975 年没有电脑班这条线',
     !J(early, 'life.seeds').some(s => s.defKey === 'computer_classmate'));

  // 同一条线不许种两遍
  const dup = mk({ age: 12, year: 1992, region: '县城' });
  run(dup, 'Math.random = function(){ return 0.1; }; maybeAutoSeeds(1992); maybeAutoSeeds(1992); maybeAutoSeeds(1993);');
  ok('同一条线不会被种两次',
     J(dup, 'life.seeds').filter(s => s.defKey === 'computer_classmate').length === 1,
     String(J(dup, 'life.seeds').filter(s => s.defKey === 'computer_classmate').length));
}

{
  // 一条真实跑出来的线：从种下到兑现，跨了二十年
  const ctx = mk({ age: 12, year: 1992, region: '县城' });
  run(ctx, 'Math.random = function(){ return 0.1; }; maybeAutoSeeds(1992);');
  const s0 = J(ctx, 'life.seeds')[0];
  ok('种下的年份就是当时那一年', s0.fromYear === 1992 && s0.fromAge === 12);
  // 直接把时间推到窗口里，看它会不会自己冒出来
  run(ctx, 'life.age=17; curYear=1997; settleSeeds(1997);');
  ok('到点之后会被端出来（seedEvents 非空）', J(ctx, 'seedEvents(1997, 17)').length === 1,
     String(J(ctx, 'seedEvents(1997, 17)').length));
  const bundle = J(ctx, 'seedEvents(1997, 17)[0]');
  ok('端出来的牌上写着"隔了多少年"', /隔了\s*5\s*年/.test(bundle.opts[0].text), bundle.opts[0].text);
  ok('端出来的牌带"伏笔"字样，玩家知道这是旧账', bundle.opts[0].text.indexOf('伏笔') >= 0);
}

// ============================================================
console.log('\n=== 八、接模型时喂进去的那一份 ===');

{
  // 模型看到的不能只是"上一轮剧情"，得是这一生的账本摘要
  const ctx = mk({ age: 30, year: 2010 });
  run(ctx, `life.seeds=[];
    life.age=12; curYear=1992; plantSeed("computer_classmate", {year:1992, whoName:"老周"});
    life.age=18; curYear=1998; applySeedPick({seedId:1, seedOpt:0});
    life.age=30; curYear=2010;`);
  const brief = J(ctx, 'ledgerBrief()');
  ok('摘要里有出生年 / 当前年 / 年龄', brief.birthYear > 0 && brief.nowYear === 2010 && brief.age === 30,
     JSON.stringify([brief.birthYear, brief.nowYear, brief.age]));
  ok('摘要里带伏笔（而且是整条线，不是只有标题）',
     brief.seeds.length === 1 && brief.seeds[0].chain.length === 1,
     JSON.stringify(brief.seeds.map(s => s.chain.length)));
  ok('摘要里带转折', Array.isArray(brief.marks));
  ok('摘要能 JSON 序列化（要发出去的东西）',
     (function () { try { JSON.parse(JSON.stringify(brief)); return true; } catch (e) { return false; } })());
  ok('摘要不会把整本账都塞进去（转折最多 12 条）', brief.marks.length <= 12, String(brief.marks.length));
}

{
  // 模型回来的东西要过一遍校验，缺胳膊少腿的直接丢
  const ctx = mk({ age: 30, year: 2010 });
  run(ctx, 'reset(); life.birthYear=1980; life.age=30; curYear=2010; life.region="县城";');
  ok('好的返回能包成事件', run(ctx, `(function(){
    var ev = wrapLlmEvent({title:"测试事件", desc:"一段描述",
      options:[{text:"A",result:"a"},{text:"B",result:"b"}]});
    return !!ev && ev.name === "测试事件" && typeof ev.run === "function";
  })()`) === true);
  ok('没有 title 的丢掉', run(ctx, 'wrapLlmEvent({desc:"x",options:[{text:"A",result:"a"},{text:"B",result:"b"}]})') === null);
  ok('没有 desc 的丢掉', run(ctx, 'wrapLlmEvent({title:"x",options:[{text:"A",result:"a"},{text:"B",result:"b"}]})') === null);
  ok('选项不足两条的丢掉', run(ctx, 'wrapLlmEvent({title:"x",desc:"y",options:[{text:"A",result:"a"}]})') === null);
  ok('options 不是数组的丢掉', run(ctx, 'wrapLlmEvent({title:"x",desc:"y",options:"nope"})') === null);
}

{
  // 预取回来的事件必须真的被用上（原来只 push 不 shift，等于白调）
  // 注意：缓存的消费点已经移到 dispatchFamilyEvent 主路径（那里才知道配额和分工），
  // 所以这里测分发，不再测 llmFamilyEventFallback。
  const ctx = mk({ age: 30, year: 2010 });
  run(ctx, `reset(); life.birthYear=1980; life.age=30; curYear=2010; life.region="县城";
    life.familyMembers = [
      {rel:"父亲", name:"父", alive:true, age:58, occupation:"工人", health:"健康"},
      {rel:"母亲", name:"母", alive:true, age:56, occupation:"工人", health:"健康"}
    ];
    LLM_EVENT_ENDPOINT = "http://127.0.0.1:8787/event";
    LLM_STATUS.inflight = false;`);
  const r = J(ctx, `(function(){
    llmEventCache.length = 0;
    life.llmUsed = 0;
    life.lastFamilyEventYear = 0;
    var saved = FAMILY_EVENT_DB.slice();
    FAMILY_EVENT_DB.length = 0;              // 数据库无命中，逼到模型那条路
    Math.random = function(){ return 0.1; }; // 越过 22% 的触发门槛
    ${CACHE_PUSH('{title:"模型给的事件", desc:"d", options:[{text:"A",result:"a"},{text:"B",result:"b"}]}')}
    var okRun = dispatchFamilyEvent();
    var left = llmEventCache.length;
    var used = life.llmUsed;
    FAMILY_EVENT_DB.push.apply(FAMILY_EVENT_DB, saved);
    return {ran: okRun, left: left, used: used};
  })()`);
  ok('缓存里的事件被取出来用了', r.ran === true && r.left === 0, JSON.stringify(r));
  ok('用过就从队列里去掉（不会年年重复同一条）', r.left === 0, String(r.left));
  ok('用掉一条就记一次配额', r.used === 1, String(r.used));
}

// ============================================================
console.log('\n=== 九、账本分层：流水账不能当转折喂给模型 ===');
// 背景：接上真模型跑第一版时，模型把二十几条"某某离世"排成名单占了半篇，
// 而当时所有断言全绿——因为年份人物确实都来自账本。
// 根因是账本把生老病死和真正的转折混在一个数组里，模型挑不出重点。

{
  // 造一段混杂的历史：5 条真转折 + 30 条离世
  const ctx = mk({ age: 60, year: 2040 });
  run(ctx, `life.history = [];
    for(var i=0;i<5;i++){
      recordHistory("职业", "换工作第"+i+"次", "你辞了职，去了另一家");
    }
    for(var j=0;j<30;j++){
      recordHistory("人脉", "某甲"+j+"离世", "通讯录里没删的号码");
    }
  `);
  const led = J(ctx, 'buildLifeLedger()');
  ok('离世记录被单独拆出来（不进 marks）',
     (led.passings || []).length === 30 && led.marks.every(m => !/离世/.test(m.title || '')),
     'marks ' + led.marks.length + ' / passings ' + (led.passings || []).length);
  ok('passings 带年份（模型不用自己编）',
     (led.passings || []).every(p => typeof p.year === 'number' && p.year > 1900));
  ok('marks 只留真转折', led.marks.length === 5, String(led.marks.length));
  ok('账本自报全量条数（marksTotal）', led.marksTotal === 5, String(led.marksTotal));
  ok('totals 里能看出分了多少条',
     led.totals.passings === 30 && led.totals.marks === 5, JSON.stringify(led.totals));
}

{
  // 转折多到几百条时必须压缩，否则模型会挑最容易写的
  const ctx = mk({ age: 80, year: 2060 });
  run(ctx, `life.history = [];
    for(var i=0;i<300;i++){
      var y = 1980 + Math.floor(i/6);
      life.history.push({year:y, age:y-1980, title:"小事"+i, choice:"选"+i, result:"结果"+i});
    }
  `);
  const led = J(ctx, 'buildLifeLedger()');
  ok('转折超过上限时被压缩（≤ 40 条）', led.marks.length <= 40, String(led.marks.length));
  ok('压缩后仍保留首尾年份（早年晚年都有）',
     led.marks[0].year <= 1985 && led.marks[led.marks.length - 1].year >= 2025,
     led.marks[0].year + ' – ' + led.marks[led.marks.length - 1].year);
  ok('压缩是采样不是截断（中间年份也有）',
     led.marks.some(m => m.year > 2000 && m.year < 2030),
     led.marks.map(m => m.year).join(','));
  ok('全量条数仍然报给模型（不能让它以为人生很平淡）',
     led.marksTotal === 300, String(led.marksTotal));
  ok('压缩后仍按年份有序', (function () {
    for (let i = 1; i < led.marks.length; i++) if (led.marks[i].year < led.marks[i - 1].year) return false;
    return true;
  })());
}

{
  // 人物死亡年份必须落进账本：不给年份，模型只能编
  const ctx = mk({ age: 50, year: 2030 });
  run(ctx, `reset(); life.birthYear=1980; life.age=50; curYear=2030;
    life.network = [
      {name:"在世的人", rel:"朋友", since:2000, bond:60, alive:true},
      {name:"走了的人", rel:"朋友", since:2000, bond:60, alive:false, diedYear:2022}
    ];`);
  const led = J(ctx, 'buildLifeLedger()');
  const alive = led.people.filter(p => p.alive).map(p => p.name);
  const dead = led.people.filter(p => !p.alive).map(p => p.name);
  ok('活着的人 diedYear 为 null', led.people.find(p => p.name === '在世的人').diedYear === null);
  ok('已故的人带出死亡年份', led.people.find(p => p.name === '走了的人').diedYear === 2022,
     String(led.people.find(p => p.name === '走了的人').diedYear));
}

{
  // 摘要里也要带上 passings，但只带最近几条
  const ctx = mk({ age: 60, year: 2040 });
  run(ctx, `life.history = [];
    for(var j=0;j<20;j++){ recordHistory("人脉", "某乙"+j+"离世", "x"); }
    life.age=60; curYear=2040;`);
  const brief = J(ctx, 'ledgerBrief()');
  ok('摘要带 passings', Array.isArray(brief.passings) && brief.passings.length > 0,
     String((brief.passings || []).length));
  ok('摘要只带最近 6 条离世（给全量模型就会想全写）',
     brief.passings.length <= 6, String(brief.passings.length));
}

// ============================================================
console.log('\n=== 十、浏览器怎么接上模型（不把 Key 放进页面） ===');
// 单文件游戏会被随手分享出去，Key 只能留在本地代理的 .env.local 里。
// 前端只认地址，认法有三种，这里把三种都钉死。

function endpointWith(search) {
  const ctx = makeContext();
  if (search !== null) ctx.location.search = search;
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return vm.runInContext('LLM_EVENT_ENDPOINT', ctx);
}

ok('不带参数时不接模型（默认离线，保证断网也能玩）', endpointWith('') === '', endpointWith(''));
ok('?llm=1 自动连本机代理', endpointWith('?llm=1') === 'http://127.0.0.1:8787/event', endpointWith('?llm=1'));
ok('?llm=on 同样连本机', endpointWith('?llm=on') === 'http://127.0.0.1:8787/event');
ok('?llm=<自建地址> 用给定地址', endpointWith('?llm=http%3A%2F%2F10.0.0.5%3A9000%2Fevent') === 'http://10.0.0.5:9000/event',
   endpointWith('?llm=http%3A%2F%2F10.0.0.5%3A9000%2Fevent'));
ok('参数里混着别的键也能认出来', endpointWith('?a=1&llm=1&b=2') === 'http://127.0.0.1:8787/event');
ok('非 http 开头的值不认（防止被塞奇怪的东西）', endpointWith('?llm=javascript%3Aalert(1)') === '');
ok('页面里事先设好的 window.LLM_EVENT_ENDPOINT 优先', (function () {
  const ctx = makeContext();
  ctx.location.search = '?llm=1';
  ctx.window.LLM_EVENT_ENDPOINT = 'http://custom:1/event';
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return vm.runInContext('LLM_EVENT_ENDPOINT', ctx) === 'http://custom:1/event';
})());

{
  // 失败要能说清为什么，不能像以前那样 catch 里什么都不做
  const ctx = mk({ age: 30, year: 2010 });
  ok('状态初始为 idle', run(ctx, 'LLM_STATUS.state') === 'idle', String(run(ctx, 'LLM_STATUS.state')));
  ok('没配地址时不发请求（离线优先）', run(ctx, `(function(){
    LLM_EVENT_ENDPOINT = "";
    globalThis.__n = 0;
    globalThis.fetch = function(){ globalThis.__n++; return Promise.resolve({ok:true, json:function(){return {};}}); };
    requestLlmEvent({year:2010,age:30,region:"县城",bg:"小康",parents:[],sibs:[]});
    return globalThis.__n === 0;
  })()`) === true);
  ok('配了地址就会真的发出去', run(ctx, `(function(){
    LLM_EVENT_ENDPOINT = "http://127.0.0.1:8787/event";
    globalThis.__n = 0;
    globalThis.fetch = function(){ globalThis.__n++; return Promise.resolve({ok:true, json:function(){return {};}}); };
    requestLlmEvent({year:2010,age:30,region:"县城",bg:"小康",parents:[],sibs:[]});
    return globalThis.__n === 1;
  })()`) === true);
  // 浏览器没有 fetch（很老的浏览器 / 被策略禁用）时不能把游戏带崩
  ok('没有 fetch 也不崩，只记一次失败', run(ctx, `(function(){
    LLM_EVENT_ENDPOINT = "http://127.0.0.1:8787/event";
    LLM_STATUS.inflight = false; LLM_STATUS.inflightAt = 0;
    try{ delete globalThis.fetch; }catch(e){ globalThis.fetch = undefined; }
    var before = LLM_STATUS.fail;
    requestLlmEvent({year:2010,age:30,region:"县城",bg:"小康",parents:[],sibs:[]});
    return LLM_STATUS.fail === before + 1;
  })()`) === true);
  // 请求挂死时 inflight 不能永久为 true，否则模型从此再也调不到且没有任何报错
  ok('请求挂死会超时自愈（inflight 不会永久卡住）', run(ctx, `(function(){
    LLM_STATUS.inflight = true;
    LLM_STATUS.inflightAt = Date.now() - LLM_INFLIGHT_TIMEOUT - 1000;
    return llmBusy() === false;
  })()`) === true);
  ok('超时窗口内仍然认作在跑（不会重复发）', run(ctx, `(function(){
    LLM_STATUS.inflight = true;
    LLM_STATUS.inflightAt = Date.now();
    return llmBusy() === true;
  })()`) === true);
}

// ============================================================
console.log('\n=== 十一、分工与配额：史实归数据库，叙事归模型 ===');
// 设计意图：数据库管"说错就是硬伤"的（下岗潮、非典、超生罚款），
// 模型管"千人千面"的（家里那些事）。配额 12 条，落在"明显参与"的区间。
// 原来只在数据库完全没命中时才调模型，实测一生只有 0–4 次，等于没接。

function mkCtxWithParents() {
  const ctx = mk({ age: 30, year: 2010 });
  run(ctx, `reset(); life.birthYear=1980; life.age=30; curYear=2010; life.region="县城";
    life.familyMembers = [
      {rel:"父亲", name:"父", alive:true, age:58, occupation:"工人", health:"健康"},
      {rel:"母亲", name:"母", alive:true, age:56, occupation:"工人", health:"健康"}
    ];
    LLM_EVENT_ENDPOINT = "http://127.0.0.1:8787/event";
    LLM_STATUS.inflight = false; LLM_STATUS.inflightAt = 0;
    Math.random = function(){ return 0.1; };`);
  return ctx;
}

{
  const ctx = mkCtxWithParents();
  const cap = run(ctx, 'LLM_QUOTA_CAP');
  ok('配额上限落在 10–15 区间（用户定的"明显参与"）', cap >= 10 && cap <= 15, String(cap));
  ok('没用过时配额是满的', run(ctx, 'life.llmUsed = 0; llmQuotaLeft()') === cap, String(cap));
  ok('用掉 5 条后剩 cap-5', run(ctx, 'life.llmUsed = 5; llmQuotaLeft()') === cap - 5, String(cap - 5));
  ok('用完就不再调（不会无限烧）', run(ctx, `life.llmUsed = ${cap}; llmQuotaLeft()`) === 0);
  ok('没配代理时配额为 0（离线不预取）', run(ctx, 'LLM_EVENT_ENDPOINT=""; life.llmUsed=0; llmQuotaLeft()') === 0);
}

{
  // 抽中的是史实类 → 必须由数据库讲，模型有货也不许插队
  const ctx = mkCtxWithParents();
  const r = J(ctx, `(function(){
    var saved = FAMILY_EVENT_DB.slice();
    FAMILY_EVENT_DB.length = 0;
    globalThis.__ranDb = false;
    FAMILY_EVENT_DB.push({id:"t_fact", factual:true, name:"测试史实", years:[2010,2010],
      ages:[0,90], regions:"all", bg:"all", weight:1,
      run:function(){ globalThis.__ranDb = true; }});
    life.llmUsed = 0; life.lastFamilyEventYear = 0;
    llmEventCache.length = 0;
    ${CACHE_PUSH('{title:"模型想插队", desc:"d", options:[{text:"A",result:"a"},{text:"B",result:"b"}]}')}
    var ran = dispatchFamilyEvent();
    var out = {ran:ran, dbRan:globalThis.__ranDb, cacheLeft:llmEventCache.length, used:life.llmUsed};
    FAMILY_EVENT_DB.length = 0;
    FAMILY_EVENT_DB.push.apply(FAMILY_EVENT_DB, saved);
    return out;
  })()`);
  ok('史实类事件由数据库执行', r.ran === true && r.dbRan === true, JSON.stringify(r));
  ok('史实类不会被模型替代（缓存原封不动）', r.cacheLeft === 1, String(r.cacheLeft));
  ok('史实类不消耗模型配额', r.used === 0, String(r.used));
}

{
  // 抽中的是叙事类 + 模型有货 → 让模型写
  const ctx = mkCtxWithParents();
  const r = J(ctx, `(function(){
    var saved = FAMILY_EVENT_DB.slice();
    FAMILY_EVENT_DB.length = 0;
    globalThis.__ranDb = false;
    FAMILY_EVENT_DB.push({id:"t_story", name:"测试叙事", years:[2010,2010],
      ages:[0,90], regions:"all", bg:"all", weight:1,
      run:function(){ globalThis.__ranDb = true; }});
    life.llmUsed = 0; life.lastFamilyEventYear = 0;
    llmEventCache.length = 0;
    ${CACHE_PUSH('{title:"模型写的家常", desc:"d", options:[{text:"A",result:"a"},{text:"B",result:"b"}]}')}
    var ran = dispatchFamilyEvent();
    var out = {ran:ran, dbRan:globalThis.__ranDb, cacheLeft:llmEventCache.length, used:life.llmUsed};
    FAMILY_EVENT_DB.length = 0;
    FAMILY_EVENT_DB.push.apply(FAMILY_EVENT_DB, saved);
    return out;
  })()`);
  ok('叙事类事件交给模型写', r.ran === true && r.dbRan === false, JSON.stringify(r));
  ok('模型用掉一条，队列清空', r.cacheLeft === 0, String(r.cacheLeft));
  ok('记一次配额', r.used === 1, String(r.used));
}

{
  // 叙事类但模型没货 → 退回数据库，不能这一年空着
  const ctx = mkCtxWithParents();
  const r = J(ctx, `(function(){
    var saved = FAMILY_EVENT_DB.slice();
    FAMILY_EVENT_DB.length = 0;
    globalThis.__ranDb = false;
    FAMILY_EVENT_DB.push({id:"t_story2", name:"测试叙事2", years:[2010,2010],
      ages:[0,90], regions:"all", bg:"all", weight:1,
      run:function(){ globalThis.__ranDb = true; }});
    life.llmUsed = 0; life.lastFamilyEventYear = 0;
    llmEventCache.length = 0;
    var ran = dispatchFamilyEvent();
    var out = {ran:ran, dbRan:globalThis.__ranDb, used:life.llmUsed};
    FAMILY_EVENT_DB.length = 0;
    FAMILY_EVENT_DB.push.apply(FAMILY_EVENT_DB, saved);
    return out;
  })()`);
  ok('模型没货时退回数据库（不空着）', r.ran === true && r.dbRan === true, JSON.stringify(r));
  ok('没用到模型就不占配额', r.used === 0, String(r.used));
}

{
  // 配额用完 → 即使有货也不用，改走数据库
  const ctx = mkCtxWithParents();
  const r = J(ctx, `(function(){
    var saved = FAMILY_EVENT_DB.slice();
    FAMILY_EVENT_DB.length = 0;
    globalThis.__ranDb = false;
    FAMILY_EVENT_DB.push({id:"t_story3", name:"测试叙事3", years:[2010,2010],
      ages:[0,90], regions:"all", bg:"all", weight:1,
      run:function(){ globalThis.__ranDb = true; }});
    life.llmUsed = LLM_QUOTA_CAP; life.lastFamilyEventYear = 0;
    llmEventCache.length = 0;
    ${CACHE_PUSH('{title:"配额之外", desc:"d", options:[{text:"A",result:"a"},{text:"B",result:"b"}]}')}
    var ran = dispatchFamilyEvent();
    var out = {ran:ran, dbRan:globalThis.__ranDb, cacheLeft:llmEventCache.length, used:life.llmUsed};
    FAMILY_EVENT_DB.length = 0;
    FAMILY_EVENT_DB.push.apply(FAMILY_EVENT_DB, saved);
    return out;
  })()`);
  ok('配额用完后改走数据库', r.ran === true && r.dbRan === true, JSON.stringify(r));
  ok('配额用完后不再消费模型结果', r.cacheLeft === 1, String(r.cacheLeft));
}

{
  // 模型给的东西不合格 → 退回数据库，且不占配额
  const ctx = mkCtxWithParents();
  const r = J(ctx, `(function(){
    var saved = FAMILY_EVENT_DB.slice();
    FAMILY_EVENT_DB.length = 0;
    globalThis.__ranDb = false;
    FAMILY_EVENT_DB.push({id:"t_story4", name:"测试叙事4", years:[2010,2010],
      ages:[0,90], regions:"all", bg:"all", weight:1,
      run:function(){ globalThis.__ranDb = true; }});
    life.llmUsed = 0; life.lastFamilyEventYear = 0;
    llmEventCache.length = 0;
    ${CACHE_PUSH('{desc:"缺 title 的坏数据"}')}
    var ran = dispatchFamilyEvent();
    var out = {ran:ran, dbRan:globalThis.__ranDb, used:life.llmUsed};
    FAMILY_EVENT_DB.length = 0;
    FAMILY_EVENT_DB.push.apply(FAMILY_EVENT_DB, saved);
    return out;
  })()`);
  ok('坏数据退回数据库', r.ran === true && r.dbRan === true, JSON.stringify(r));
  ok('坏数据不占配额', r.used === 0, String(r.used));
}

{
  // 史实/叙事的标记必须真的存在，而且比例合理
  const ctx = mk({ age: 30, year: 2010 });
  const stat = J(ctx, `(function(){
    var f = 0, n = 0;
    for(var i=0;i<FAMILY_EVENT_DB.length;i++){
      if(FAMILY_EVENT_DB[i].factual) f++; else n++;
    }
    return {factual:f, narrative:n, total:FAMILY_EVENT_DB.length};
  })()`);
  ok('数据库里有史实类事件（带 factual 标记）', stat.factual >= 10, JSON.stringify(stat));
  ok('数据库里还有叙事类事件（可与模型分工）', stat.narrative >= 10, JSON.stringify(stat));
  ok('两类加起来等于全部', stat.factual + stat.narrative === stat.total, JSON.stringify(stat));
}

{
  // 配额要进存档、进重置
  const ctx = mk({ age: 30, year: 2010 });
  ok('reset 后配额归零', run(ctx, 'reset(); life.llmUsed') === 0, String(run(ctx, 'reset(); life.llmUsed')));
  const payload = J(ctx, `(function(){
    reset(); life.llmUsed = 7;
    return JSON.parse(JSON.stringify(buildSavePayload(false))).life.llmUsed;
  })()`);
  ok('配额会写进存档（读档后不会白刷一遍）', payload === 7, String(payload));
}

// ============================================================
console.log('\n=== 结果 ===');
console.log('通过 ' + pass + ' / ' + (pass + fail));
if (fail) { console.log('\n失败项：'); fails.forEach(f => console.log('  · ' + f)); process.exit(1); }
