// 问题8 回归：晚年阶段的时间推进必须和中年用同一个引擎
// 规则：
//   ① 65 → 80 岁，家人、配偶、人脉都必须跟着长 15 岁
//   ② 晚年照样有基金到期结算、公司年报、年度积分、成就
//   ③ 批量推进（一次好几年）不能弹交互窗，也不能留下空屏
//   ④ 人老了，朋友会走、配偶会走——这是这段时间本身的样子，不是"数值不动"
const vm = require('vm');
const { makeContext, code, installUiDriver } = require('./life_ui.js');

let pass = 0, fail = 0;
const fails = [];
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; fails.push(name + (extra ? ('  → ' + extra) : '')); console.log('  ✗ ' + name + (extra ? ('  → ' + extra) : '')); }
}

function newCtx(age, randomVal) {
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  vm.runInContext('Math.random = function(){ return ' + (randomVal === undefined ? 0.5 : randomVal) + '; };', ctx);
  vm.runInContext(`
    reset();
    life.startNode="x"; life.birthYear=${1955}; life.era=yearToEra(1955);
    life.familyBg="中产"; life.region="一线城市"; life.gender="女";
    life.looks="普通"; life.trait="坚韧"; life.ambition="安稳"; life.talent="凡人";
    life.name="测试"; life.age=${age}; curYear=yearOf(${age}); life.cash=2000000;
    life.familyMembers=[{rel:"哥哥",name:"大哥",age:${age + 3},alive:true,occupation:"退休",health:"健康"}];
  `, ctx);
  return ctx;
}
const run = (ctx, e) => vm.runInContext(e, ctx);
const J = (ctx, e) => JSON.parse(run(ctx, 'JSON.stringify(' + e + ')'));

console.log('\n=== 一、65 → 80：谁都得跟着老 ===');

{
  const ctx = newCtx(65);
  run(ctx, 'makeSpouse();');
  run(ctx, `life.network = []; life.networkSeq = 0;
    addContact({archetype:"classmate", rel:"老同学", name:"老李"});
    life.network[0].age = 68; life.network[0].birthYear = curYear - 68;`);
  const before = J(ctx, '{fam: life.familyMembers[0].age, sp: life.spouse.age, net: life.network[0].age, age: life.age, points: life.points}');
  run(ctx, 'latePassYears(15, "");');
  const after = J(ctx, '{fam: life.familyMembers[0].age, sp: life.spouse.age, net: life.network[0].age, age: life.age, points: life.points}');

  ok('年龄推进了 15 年', after.age - before.age === 15, before.age + '→' + after.age);
  ok('家人跟着长了 15 岁', after.fam - before.fam === 15, before.fam + '→' + after.fam);
  ok('配偶跟着长了 15 岁', after.sp - before.sp === 15, before.sp + '→' + after.sp);
  ok('人脉跟着长了 15 岁', after.net - before.net === 15, before.net + '→' + after.net);
  ok('晚年照样有积分进账', after.points > before.points, before.points + '→' + after.points);
  ok('晚年也要给明年定事（至少一件）', run(ctx, '(life.yearGoals||[]).length') >= 1, String(run(ctx, '(life.yearGoals||[]).length')));
}

console.log('\n=== 二、晚年该结算的都得结算 ===');

{
  const ctx = newCtx(66);
  run(ctx, `life.funds = [{type:"bond", name:"债券基金", rate:0.045, vol:0.03, fee:0.004,
            principal:50000, value:50000, buyYear: curYear-3, lock:2, years:0}];`);
  const cash0 = run(ctx, 'life.cash');
  run(ctx, 'latePassYears(3, "");');
  ok('基金不会在晚年"冻结"', run(ctx, 'life.funds.length') === 0);
  ok('到期赎回到账', run(ctx, 'life.cash') > cash0, cash0 + '→' + run(ctx, 'life.cash'));
}

{
  const ctx = newCtx(66);
  // 公司开在晚年：每年也要出年报
  run(ctx, `bizDraft={ind:"餐饮",model:"渠道",size:0}; bizCreate(bizDraft);`);
  const yrs0 = run(ctx, 'life.biz.years');
  run(ctx, 'latePassYears(4, "");');
  ok('晚年公司照样一年一年走', run(ctx, 'life.biz.years') - yrs0 === 4, yrs0 + '→' + run(ctx, 'life.biz.years'));
}

{
  const ctx = newCtx(64);
  run(ctx, 'life.achv = {}; life.points = 0;');
  run(ctx, 'latePassYears(20, "");');
  ok('活到 80 有成就', run(ctx, '!!life.achv.age80') === true, JSON.stringify(run(ctx, 'Object.keys(life.achv)')));
}

console.log('\n=== 三、批量推进不能弹窗、不能留空屏 ===');

{
  const ctx = newCtx(66);
  run(ctx, `life.familyMembers.push({rel:"妹妹",name:"小妹",age:60,alive:true,occupation:"教师",health:"健康"});
            life.receivables = [{name:"表哥", amount:30000, year: curYear-5}];`);
  run(ctx, 'latePassYears(10, "");');
  ok('跑完没有异常', true);
  ok('累计推进 10 年', run(ctx, 'life.age') === 76);
  // 批量推进时 familyEconomyEvent 必须静默：否则它会往 choices 里塞按钮，把整屏覆盖掉
  ok('没在批量推进里塞交互按钮', run(ctx, '($("choices").children||[]).length') === 0);
  ok('借出去的钱照样有结果', run(ctx, 'life.receivables.length') === 0);
}

console.log('\n=== 四、人老了，人会走 ===');

{
  // Math.random = 0 → 所有概率判定都成立，用来验证"确实会走"
  const ctx = newCtx(72, 0);
  run(ctx, `life.network = []; life.networkSeq = 0;
    addContact({archetype:"classmate", rel:"老同学", name:"老李"});
    life.network[0].age = 74; life.network[0].birthYear = curYear - 74;`);
  run(ctx, 'evolveNetwork();');
  ok('高龄人脉会离世', run(ctx, 'life.network[0].alive') === false);
  ok('离世有交代', /走了|离世/.test(run(ctx, '$("narrative").innerHTML')));
  ok('活着的人不到 2 个 → 记成孤独晚年', run(ctx, 'life.lonelyOld') === true);
}

{
  const ctx = newCtx(86, 0);
  run(ctx, 'makeSpouse(); life.spouse.age = 87;');
  run(ctx, 'ageFamily(1);');
  ok('配偶会在晚年先走', run(ctx, 'life.spouse.alive') === false);
  ok('留下了丧偶的记录', run(ctx, 'life.widowed') === true);
  ok('写了履历', /配偶离世/.test(run(ctx, 'JSON.stringify(life.history)')));
}

{
  // 反向确认：不该走的时候不能乱走（random=0.5 时概率条件不成立）
  const ctx = newCtx(68);
  run(ctx, `life.network = []; life.networkSeq = 0;
    addContact({archetype:"classmate", rel:"老同学", name:"老李"});
    life.network[0].age = 68; life.network[0].birthYear = curYear - 68;`);
  run(ctx, 'evolveNetwork();');
  ok('68 岁的老同学不会莫名其妙走', run(ctx, 'life.network[0].alive') === true);
}

console.log('\n=== 五、55 → 60 那五年也不是空白 ===');

{
  const ctx = newCtx(52);
  run(ctx, 'makeSpouse();');
  const fam0 = run(ctx, 'life.familyMembers[0].age');
  const sp0 = run(ctx, 'life.spouse.age');
  const p0 = run(ctx, 'life.points');
  run(ctx, 'lateWorkYears(8);');
  ok('年龄推到 60', run(ctx, 'life.age') === 60);
  ok('这八年家人也长了 8 岁', run(ctx, 'life.familyMembers[0].age') - fam0 === 8);
  ok('这八年配偶也长了 8 岁', run(ctx, 'life.spouse.age') - sp0 === 8);
  ok('这八年积分没有停', run(ctx, 'life.points') > p0);
}

console.log('\n=== 四之二、走了的人不该继续变老 ===');

{
  const ctx = newCtx(66);
  run(ctx, `life.familyMembers[0].alive = false; life.familyMembers[0].age = 80;`);
  run(ctx, 'latePassYears(10, "");');
  ok('已故家人的年龄停在走的那一年', run(ctx, 'life.familyMembers[0].age') === 80, String(run(ctx, 'life.familyMembers[0].age')));
}

{
  // 一百岁的父母，在 realism 上就该走：概率随年龄陡增，不能挂着 105 岁
  const ctx = newCtx(74, 0.3);
  run(ctx, `life.familyMembers[0].rel = "父亲"; life.familyMembers[0].age = 100; life.familyMembers[0].alive = true;`);
  run(ctx, 'ageFamily(1);');
  ok('百岁父母会离世', run(ctx, 'life.familyMembers[0].alive') === false);
}

console.log('\n=== 六、正常年度循环没被打乱 ===');
{
  const ctx = newCtx(40);
  run(ctx, 'makeSpouse();');
  const fam0 = run(ctx, 'life.familyMembers[0].age');
  const net0 = run(ctx, '(life.network||[]).length');
  const p0 = run(ctx, 'life.points');
  run(ctx, 'settleOneYear();');
  ok('职场年份：家人 +1', run(ctx, 'life.familyMembers[0].age') - fam0 === 1);
  ok('职场年份：人脉演化照跑', run(ctx, '(life.network||[]).length') >= net0);
  ok('职场年份：积分照进', run(ctx, 'life.points') > p0);
  ok('职场年份：两件小事重新抽了', run(ctx, '(life.yearGoals||[]).length') === 2);
}

{
  // 子女的年龄是算出来的，必须跟着你一起长
  const ctx = newCtx(50);
  run(ctx, 'life.hasChild = true; life.childCount = 2; life.childBirthAge = 26;');
  const a1 = run(ctx, 'childAgeOf(0)');
  const a2 = run(ctx, 'childAgeOf(1)');
  ok('一胎 24 岁', a1 === 24, String(a1));
  ok('二胎差三岁', a2 === 21, String(a2));
  run(ctx, 'latePassYears(10, "");');
  ok('十年后孩子也跟着长', run(ctx, 'childAgeOf(0)') === 34, String(run(ctx, 'childAgeOf(0)')));
}

console.log('\n=== 七、整局跑下来，一年就是一岁 ===');

{
  // 这条是防回归的关键：阶段函数会先加年龄，nextStage 再把年退回去、一年一年补结算。
  // 一旦有人在剧情屏里"顺手"又推一次时间引擎，就会一年当两年——所以从整局结果倒着验。
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  installUiDriver(ctx, 'first');
  vm.runInContext(`
    reset();
    life.startNode="x"; life.birthYear=1985; life.era=yearToEra(1985);
    life.familyBg="中产"; life.region="二线城市"; life.gender="女";
    life.looks="普通"; life.trait="坚韧"; life.ambition="安稳"; life.talent="凡人";
    life.age=0; life.education=initEducationForAge(0); curYear=yearOf(0); initStartLine();
    life.familyMembers=[]; generateRandomFamily(1985);
    life.stages=ALL_STAGES.slice(); life.stageIdx=0; enterStage("童年");
  `, ctx);
  // 挑最年轻的那个家人当标尺（最不容易中途离世）
  const pick = JSON.parse(run(ctx, `(function(){
    var best=null;
    for(var i=0;i<life.familyMembers.length;i++){
      var f=life.familyMembers[i];
      if(!f.alive) continue;
      if(!best || f.age < best.age) best = {rel:f.rel, age:f.age};
    }
    return JSON.stringify(best);
  })()`));
  for (let i = 0; i < 2500; i++) {
    if (run(ctx, 'life.age>=45 || life.ended===true || life.diedEarly===true')) break;
    try { run(ctx, '__drive(1)'); } catch (e) { break; }
  }
  const age = run(ctx, 'life.age');
  const famNow = JSON.parse(run(ctx, `(function(){
    for(var i=0;i<life.familyMembers.length;i++){
      var f=life.familyMembers[i];
      if(f.rel===${JSON.stringify(pick ? pick.rel : '')}) return JSON.stringify({age:f.age, alive:f.alive});
    }
    return "null";
  })()`));
  ok('跑到了 45 岁左右', age >= 44, String(age));
  // BUG-028 已修（s_xiaoshengchu 把年龄硬写回 12，导致 13 岁结算两次）。
  // 修完这里不再留容差：家人增龄必须和玩家增龄**完全相等**，差 1 岁也是缺陷。
  // 容差一放开，晚年"另一套时钟"那种系统性漂移就再也测不出来了。
  const diff = pick && famNow ? (famNow.age - pick.age) - age : 99;
  ok('家人增龄与玩家增龄完全一致（误差 = 0）', diff === 0,
     pick ? (pick.rel + ' ' + pick.age + '→' + famNow.age + '，玩家到 ' + age + '，差 ' + diff) : '没找到标尺家人');
}

console.log('\n=== 结果 ===');
console.log('通过 ' + pass + ' / ' + (pass + fail));
if (fail > 0) { console.log('失败项：'); fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
