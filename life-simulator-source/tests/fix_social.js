// 社会网络 v2 回归：NPC 是"人"，不是会自己更新的数值卡
// 规则：
//   ① 每个人有独立档案：性格、价值观、人生目标、所在地、学历、家庭、计划、共同经历
//   ② 玩家只知道自己"打听过"的版本——十年不联系，不该自动知道他/她升职、离婚、搬了城市
//   ③ NPC 之间也有独立关系：可以同窗、同行、合伙、成夫妻、闹翻
//   ④ 人自己会往前走：目标一年一步，成不成看性格和运气
//   ⑤ 老存档要能迁移，不能因为加了字段就读不出来
const vm = require('vm');
const { makeContext, code } = require('./life_ui.js');

let pass = 0, fail = 0;
const fails = [];
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; fails.push(name + (extra ? ('  → ' + extra) : '')); console.log('  ✗ ' + name + (extra ? ('  → ' + extra) : '')); }
}

function newCtx(age, rand) {
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  vm.runInContext('Math.random = function(){ return ' + (rand === undefined ? 0.5 : rand) + '; };', ctx);
  vm.runInContext(`
    reset();
    life.startNode="x"; life.birthYear=1980; life.era=yearToEra(1980);
    life.familyBg="中产"; life.region="二线城市"; life.gender="女"; life.city="南京";
    life.looks="普通"; life.trait="坚韧"; life.ambition="安稳"; life.talent="凡人";
    life.name="测试"; life.age=${age}; curYear=yearOf(${age}); life.cash=1000000;
    life.network = []; life.networkSeq = 0;
  `, ctx);
  return ctx;
}
const run = (ctx, e) => vm.runInContext(e, ctx);
const J = (ctx, e) => JSON.parse(run(ctx, 'JSON.stringify(' + e + ')'));

console.log('\n=== 一、每个人得先有个人样 ===');

{
  const ctx = newCtx(30);
  run(ctx, `addContact({archetype:"classmate", rel:"同学", name:"陈浩", origin:"初中同学"});
            addContact({archetype:"xueba", rel:"同学", name:"林晓雨", origin:"高中同学"});`);
  const a = J(ctx, 'life.network[0]');
  ok('有性格', !!a.persona && !!a.persona.temper && !!a.persona.values, JSON.stringify(a.persona));
  ok('有自己的人生目标', typeof a.goal === 'string' && a.goal.length > 0, a.goal);
  ok('有所在地', typeof a.place === 'string' && a.place.length > 0, a.place);
  ok('有学历', typeof a.edu === 'string' && a.edu.length > 0, a.edu);
  ok('有家庭结构', !!a.family && a.family.married === false && a.family.kids === 0);
  ok('有待完成的计划', Array.isArray(a.plans) && a.plans.length >= 1);
  ok('有共同经历容器', Array.isArray(a.memories));
  ok('有"玩家知道的版本"', !!a.known && a.known.year === run(ctx, 'curYear'));
  ok('认识之初，知道的就是真实的', a.known.job === a.job && a.known.place === a.place);

  // 种子必须稳定：反复播种不会把人换一个性格
  const p0 = J(ctx, 'life.network[0].persona'), g0 = run(ctx, 'life.network[0].goal');
  run(ctx, 'seedNpcProfile(life.network[0]); seedNpcProfile(life.network[0]);');
  ok('性格不会每次打开都变', JSON.stringify(J(ctx, 'life.network[0].persona')) === JSON.stringify(p0));
  ok('目标也不会被重抽', run(ctx, 'life.network[0].goal') === g0);
}

{
  // 不同的人，性格/目标应该有差别，不能全是一个模子
  const ctx = newCtx(30);
  for (let i = 0; i < 8; i++) {
    run(ctx, `addContact({archetype:"classmate", rel:"同学", name:"路人${i}", origin:"初中同学"});`);
  }
  const ps = J(ctx, 'life.network.map(function(p){return p.persona.temper;})');
  const goals = J(ctx, 'life.network.map(function(p){return p.goal;})');
  ok('性格不是千篇一律', new Set(ps).size >= 3, ps.join(','));
  ok('目标不是千篇一律', new Set(goals).size >= 2, goals.join(','));
}

console.log('\n=== 二、十年不联系，你就不该知道他过得怎么样 ===');

{
  const ctx = newCtx(30);
  run(ctx, `addContact({archetype:"classmate", rel:"老同学", name:"老王", origin:"初中同学"});`);
  // 后台悄悄变了：升职、离婚、搬城市
  run(ctx, `var w = life.network[0];
            w.job = "分公司总经理"; w.status = "混出来了，开上了好车。"; w.place = "上海";`);
  const ky = run(ctx, 'knowledgeYears(life.network[0])');
  ok('没联系过 → 认知年限是 0（当年认识时就听过）', ky === 0, String(ky));

  // 时间过去十年
  run(ctx, 'curYear += 10; life.age += 10;');
  ok('十年后认知已经过期', run(ctx, 'knowledgeYears(life.network[0])') === 10);
  ok('玩家知道的还是旧版本', run(ctx, 'life.network[0].known.job') !== "分公司总经理", run(ctx, 'life.network[0].known.job'));

  // 侧栏不该泄露真实状态
  run(ctx, 'renderNetworkSide(0);');
  const html = run(ctx, '$("networkSide").innerHTML');
  ok('侧栏写着"你上次听说"', /你上次听说/.test(html));
  ok('侧栏提示"并不清楚"', /并不清楚|没怎么联系/.test(html));
  ok('侧栏没有泄露他现在是总经理', html.indexOf("分公司总经理") < 0);
  ok('侧栏没有泄露他搬去了上海', html.indexOf("上海") < 0);

  // 打个电话，才刷新
  run(ctx, 'contactCatchUp(0);');
  ok('打电话后知道了他现在做什么', run(ctx, 'life.network[0].known.job') === "分公司总经理");
  ok('打电话后知道了他搬去了哪儿', run(ctx, 'life.network[0].known.place') === "上海");
  ok('认知年限清零', run(ctx, 'knowledgeYears(life.network[0])') === 0);
  ok('联系留下了一笔共同经历', run(ctx, 'life.network[0].memories.length') >= 1);
}

{
  // 联系过一次，之后又过五年，仍然会重新过期
  const ctx = newCtx(30);
  run(ctx, `addContact({archetype:"client", rel:"客户", name:"老李"}); contactCatchUp(0);`);
  run(ctx, 'curYear += 5; life.age += 5;');
  ok('联系过也会重新过期', run(ctx, 'knowledgeYears(life.network[0])') === 5);
}

console.log('\n=== 三、NPC 之间也有自己的关系 ===');

{
  const ctx = newCtx(30);
  run(ctx, `addContact({archetype:"classmate", rel:"同学", name:"陈浩", origin:"初中同学"});
            addContact({archetype:"classmate", rel:"同学", name:"林晓雨", origin:"初中同学"});`);
  const t = J(ctx, 'life.network[0].ties');
  const ids = Object.keys(t);
  ok('同过窗的人，本来就该认识', ids.length >= 1, JSON.stringify(t));
  const back = J(ctx, `life.network[1].ties["${run(ctx, 'life.network[0].id')}"]`);
  ok('关系是双向的', !!back && back.with === "陈浩", JSON.stringify(back));
  ok('关系有性质（同窗）', !!back && back.kind === "同窗", back && back.kind);
  ok('关系有亲疏', !!back && typeof back.closeness === 'number');
}

{
  // 走得太近：一年之后可能成了夫妻或合伙人
  const ctx = newCtx(30, 0);
  run(ctx, `addContact({archetype:"classmate", rel:"同学", name:"陈浩", origin:"初中同学"});
            addContact({archetype:"classmate", rel:"同学", name:"林晓雨", origin:"初中同学"});
            var A=life.network[0], B=life.network[1];
            A.age=30; B.age=29;
            A.ties[String(B.id)].closeness = 80; A.ties[String(B.id)].kind = "同窗";
            B.ties[String(A.id)].closeness = 80; B.ties[String(A.id)].kind = "同窗";`);
  run(ctx, 'evolveTiesYear();');
  const kind = run(ctx, `life.network[0].ties["${run(ctx, 'life.network[1].id')}"].kind`);
  ok('关系会自己往前走（夫妻 / 合伙人）', kind === "夫妻" || kind === "合伙人", kind);
  ok('成家的写进了家庭结构', run(ctx, 'life.network[0].family.married') === true || kind === "合伙人");
  ok('伴侣互相指向', run(ctx, 'life.network[0].family.partner') === run(ctx, 'life.network[1].id') || kind === "合伙人");
}

{
  // 闹翻：关系变对头
  const ctx = newCtx(30, 0.03);
  run(ctx, `addContact({archetype:"classmate", rel:"同学", name:"陈浩", origin:"初中同学"});
            addContact({archetype:"classmate", rel:"同学", name:"林晓雨", origin:"初中同学"});
            life.network[0].age=30; life.network[1].age=29;`);
  run(ctx, 'evolveTiesYear();');
  const kind = run(ctx, `life.network[0].ties["${run(ctx, 'life.network[1].id')}"].kind`);
  ok('价值观不同会闹翻', kind === "对头", kind);
}

{
  // 每个人的关系网有上限，不能变成"所有人都互相认识的村"
  const ctx = newCtx(30);
  for (let i = 0; i < 10; i++) {
    run(ctx, `addContact({archetype:"classmate", rel:"同学", name:"同学${i}", origin:"初中同学"});`);
  }
  const maxTies = J(ctx, 'life.network.map(function(p){return Object.keys(p.ties||{}).length;})').reduce((a, b) => Math.max(a, b), 0);
  ok('关系网有上限（不超过 6 条边）', maxTies <= 6, String(maxTies));
  ok('但确实长出了第二层关系', maxTies >= 1, String(maxTies));
}

console.log('\n=== 四、十年后可能通过一个人重新遇到另一个人 ===');

{
  const ctx = newCtx(40);
  run(ctx, `addContact({archetype:"classmate", rel:"同学", name:"陈浩", origin:"初中同学"});
            addContact({archetype:"classmate", rel:"同学", name:"林晓雨", origin:"初中同学"});
            var A=life.network[0], B=life.network[1];
            A.ties[String(B.id)].closeness = 70;
            B.ties[String(A.id)].closeness = 70;
            B.job = "自己开了家店"; B.status = "总算安稳下来了。";
            B.lastContactYear = curYear - 10;`);
  const hit = run(ctx, 'meetAgainThroughTie()');
  ok('触发了"重新遇见"', hit === true);
  ok('见到了才知道他/她现在什么样', run(ctx, 'life.network[1].known.job') === "自己开了家店");
  ok('重新联系上了', run(ctx, 'curYear - life.network[1].lastContactYear') === 0);
  ok('叙事里点了中间人的名字', /组了个局/.test(run(ctx, '$("narrative").innerHTML')));
  ok('记下了这次重逢', /重逢/.test(run(ctx, 'JSON.stringify(life.network[1].memories)')));
}

console.log('\n=== 五、人自己在往前走 ===');

{
  const ctx = newCtx(30, 0);
  run(ctx, `addContact({archetype:"classmate", rel:"同学", name:"小张"});
            life.network[0].goal = "创业"; life.network[0].job = "公司职员";
            life.network[0].age = 30;`);
  const p0 = run(ctx, 'life.network[0].power');
  run(ctx, 'npcGoalStep(life.network[0]);');
  ok('朝自己的目标走了一步', run(ctx, 'life.network[0].power') > p0, p0 + '→' + run(ctx, 'life.network[0].power'));
  ok('想创业的人真的去创业了', /创业|公司/.test(run(ctx, 'life.network[0].job')), run(ctx, 'life.network[0].job'));
  ok('计划标记完成', run(ctx, 'life.network[0].plans[0].done') === true);
  ok('这一步不自动通知玩家', run(ctx, 'life.network[0].known.job') !== "自己开了个小公司" || run(ctx, 'knowledgeYears(life.network[0])') > 0);
}

{
  const ctx = newCtx(70, 0);
  run(ctx, `addContact({archetype:"classmate", rel:"老同学", name:"老赵"}); life.network[0].age = 70;`);
  const s0 = run(ctx, 'life.network[0].status');
  run(ctx, 'npcGoalStep(life.network[0]);');
  ok('退休以后不再推进事业目标', run(ctx, 'life.network[0].status') === s0);
}

console.log('\n=== 六、老存档要能读进来 ===');

{
  const ctx = newCtx(30);
  run(ctx, `var old = {version:2, life:{network:[{id:1,name:"旧人",rel:"同学",archetype:"classmate"}]}};
            old = migrateSave(old);`);
  ok('版本升到 3', run(ctx, 'migrateSave({version:2,life:{network:[]}}).version') === 3);
  const c = J(ctx, 'migrateSave({version:2,life:{network:[{id:1,name:"旧人",rel:"同学",archetype:"classmate"}]}}).life.network[0]');
  ok('补了关系网容器', !!c.ties && typeof c.ties === 'object');
  ok('补了共同经历容器', Array.isArray(c.memories));
  ok('认知版本先置空，等打开时惰性补', c.known === null);
  ok('没有凭空给人编性格', c.persona === undefined);
}

console.log('\n=== 七、整局跑下来，人脉还是活的 ===');

{
  const ctx = newCtx(25);
  run(ctx, `for(var i=0;i<6;i++){ addContact({archetype:"classmate", rel:"同学", name:"同窗"+i, origin:"初中同学"}); }`);
  const before = J(ctx, 'life.network.map(function(p){return {age:p.age, ties:Object.keys(p.ties||{}).length};})');
  for (let y = 0; y < 15; y++) {
    run(ctx, 'curYear++; life.age++; evolveNetwork();');
  }
  const after = J(ctx, 'life.network.map(function(p){return {age:p.age, ties:Object.keys(p.ties||{}).length, known:!!p.known};})');
  ok('十五年里人确实变老了', after[0].age - before[0].age >= 15, before[0].age + '→' + after[0].age);
  ok('每个人始终带着档案', after.every(p => p.known === true));
  ok('关系网没有炸开', after.every(p => p.ties <= 6), JSON.stringify(after.map(p => p.ties)));
}

console.log('\n=== 结果 ===');
console.log('通过 ' + pass + ' / ' + (pass + fail));
if (fail > 0) { console.log('失败项：'); fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
