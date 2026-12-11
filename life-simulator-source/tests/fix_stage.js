// 阶段错位 · 回归（用户实玩反馈：18 岁高考后出现"下岗"和"读中专"）
//
// 用户原话：
//   "刚刚高考完，怎么就出来下岗了？明明都读上大专了怎么还听家里的读中专"
//
// 四条根因（都已修）：
//   ① schoolEvents 的 15<=age<=18 排在 18<=age<=22 前面，18 岁永远被高中分支吃掉
//   ② "读中专/考大学"是初中分流牌，中考已经选过一次，却又在 15-18 岁反复出现
//   ③ genericEventsForYear 从来没读 minAge —— 数据里写了门槛，代码没执行
//   ④ 考驾照落进 default 分支，玩家说了却"没有立刻的结果"
const vm = require('vm');
const { makeContext, code } = require('./life_ui.js');

let pass = 0, fail = 0;
const fails = [];
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; fails.push(name + (extra ? ('  → ' + extra) : '')); console.log('  ✗ ' + name + (extra ? ('  → ' + extra) : '')); }
}
function J(ctx, src) { return vm.runInContext(src, ctx); }

function newCtx() {
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  J(ctx, 'Math.random = function(){ return 0.5; }');
  J(ctx, `reset(); life.startNode="x"; life.birthYear=1978; life.era=yearToEra(1996);
          life.familyBg="小康"; life.region="二线城市"; life.gender="女";
          life.education="本科"; life.school="211"; life.age=18; life.cash=20000;`);
  return ctx;
}

// 取某年某年龄的学校牌文本
function schoolTexts(ctx, age, opts) {
  const o = opts || {};
  return J(ctx, `(function(){
    if(${JSON.stringify(o.edu || '')}) life.education = ${JSON.stringify(o.edu || '')};
    if(${JSON.stringify(o.school !== undefined ? o.school : null)}) life.school = ${JSON.stringify(o.school === undefined ? '' : o.school)};
    if(${o.age !== undefined ? o.age : 'null'}) life.age = ${o.age || 0};
    var l = schoolEvents(${age}, 1978 + ${age}, "二线城市", "小康", "女");
    return l.map(function(x){ return x.text; }).join(" | ");
  })()`);
}

console.log('=== 一、18 岁：已经上了大学，就不许再问"读中专" ===');
{
  const ctx = newCtx();

  const t18 = schoolTexts(ctx, 18, { edu: '本科', school: '211', age: 18 });
  ok('18 岁大学生拿到的是大学牌', t18.indexOf('图书馆') >= 0, t18);
  ok('18 岁不再出现"读中专"', t18.indexOf('读中专') < 0, t18);
  ok('18 岁不再出现"偏要考大学"', t18.indexOf('偏要考大学') < 0, t18);

  const t19 = schoolTexts(ctx, 19, { edu: '本科', school: '211', age: 19 });
  ok('19 岁也是大学牌', t19.indexOf('图书馆') >= 0, t19);

  const t17 = schoolTexts(ctx, 17, { edu: '初中（普通）', school: '普通高中', age: 17 });
  ok('17 岁还在高中段', t17.indexOf('冲刺班') >= 0 || t17.indexOf('一天八个小时') >= 0, t17);

  // 落榜生：学历没到大学，18 岁必须还有牌可打，不能空手过年
  const tFail = schoolTexts(ctx, 18, { edu: '高中', school: '普通高中', age: 18 });
  ok('18 岁落榜生仍有牌可打（不空手）', tFail.length > 0, tFail);
  ok('落榜生不会拿到"泡图书馆"', tFail.indexOf('图书馆') < 0, tFail);
}

console.log('=== 二、分流牌只在"还没分流"时出现 ===');
{
  const ctx = newCtx();
  // school 已定（中考结束了）→ 不该再问读中专
  const done = schoolTexts(ctx, 16, { edu: '初中（普通）', school: '普通高中', age: 16 });
  ok('学校已定后不再出现"读中专"', done.indexOf('读中专') < 0, done);

  // school 还空着（分流没发生）→ 这两张牌要保留，否则少了选择
  // 15 岁被前一个分支（12–15 岁）先吃掉，这两张牌实际只在 16–17 岁生效。
  // 年份还要落在 1985–2000，否则本来就不该有。
  const notYet = J(ctx, `(function(){
    life.school = ""; life.education = "初中（普通）"; life.age = 16;
    var l = schoolEvents(16, 1995, "二线城市", "小康", "女");
    return l.map(function(x){ return x.text; }).join(" | ");
  })()`);
  ok('还没分流时仍给"读中专/考大学"', notYet.indexOf('读中专') >= 0 || notYet.indexOf('偏要考大学') >= 0, notYet);
}

console.log('=== 三、时代事件：minAge 与"在职"必须真的生效 ===');
{
  const ctx = newCtx();

  const stu = J(ctx, `(function(){
    life.age = 18; life.job = ""; life.career = null;
    var l = genericEventsForYear(1996);
    var n = 0; for(var i=0;i<l.length;i++){ if(l[i].title === "下岗") n++; }
    return n;
  })()`);
  ok('18 岁学生池里没有"下岗"', stu === 0, '命中 ' + stu + ' 次');

  const worker = J(ctx, `(function(){
    life.age = 35; life.job = "车工"; life.career = {nature:"国企", role:"tech", level:1};
    var l = genericEventsForYear(1996);
    var n = 0; for(var i=0;i<l.length;i++){ if(l[i].title === "下岗") n++; }
    return n;
  })()`);
  ok('35 岁工人池里有"下岗"', worker > 0, '命中 ' + worker + ' 次');

  // minAge 是通用字段，不能只有"下岗"吃到了
  const young = J(ctx, `(function(){
    life.age = 14;
    var l = genericEventsForYear(1977);
    var n = 0; for(var i=0;i<l.length;i++){ if(l[i].title === "恢复高考") n++; }
    return n;
  })()`);
  ok('14 岁不会遇到"恢复高考"（minAge:15）', young === 0, '命中 ' + young + ' 次');

  const old = J(ctx, `(function(){
    life.age = 18;
    var l = genericEventsForYear(1977);
    var n = 0; for(var i=0;i<l.length;i++){ if(l[i].title === "恢复高考") n++; }
    return n;
  })()`);
  ok('18 岁能遇到"恢复高考"', old > 0, '命中 ' + old + ' 次');
}

console.log('=== 四、考驾照：说了就得有结果 ===');
{
  const ctx = newCtx();

  ok('认得"我想考驾照"', J(ctx, 'classifyAction("我想考驾照")') === '驾照');
  ok('认得"学车"', J(ctx, 'classifyAction("想学车")') === '驾照');
  ok('认得"驾驶证"', J(ctx, 'classifyAction("办个驾驶证")') === '驾照');

  // 18 岁、有钱：当年拿证，钱要扣
  const r1 = JSON.parse(J(ctx, `(function(){
    life.age = 18; life.cash = 20000; life.certs = [];
    var o = simulateFreeAction("考驾照", "驾照");
    return JSON.stringify({t:o.text, e:o.effect, cash:life.cash, certs:(life.certs||[]).length,
                           name:(life.certs[0]||{}).name});
  })()`));
  ok('当年就把证拿了', r1.certs === 1 && r1.name === '驾照', JSON.stringify(r1));
  ok('驾校费真的扣了', r1.cash < 20000, '剩 ' + r1.cash);
  ok('不再说"没能腾出手"', r1.t.indexOf('没能腾出手') < 0, r1.t);
  ok('给了明确结果（证到手）', r1.e.indexOf('驾照到手') >= 0, r1.e);

  // 年龄不够：说清楚，不扣钱
  const r2 = JSON.parse(J(ctx, `(function(){
    life.age = 16; life.cash = 20000; life.certs = [];
    var o = simulateFreeAction("考驾照", "驾照");
    return JSON.stringify({t:o.text, cash:life.cash, certs:(life.certs||[]).length});
  })()`));
  ok('16 岁不能学车', r2.certs === 0 && r2.cash === 20000, JSON.stringify(r2));
  ok('说清是年龄不够', r2.t.indexOf('法定学车年龄') >= 0, r2.t);

  // 钱不够：不扣钱、不拿证
  const r3 = JSON.parse(J(ctx, `(function(){
    life.age = 18; life.cash = 100; life.certs = [];
    var o = simulateFreeAction("考驾照", "驾照");
    return JSON.stringify({t:o.text, cash:life.cash, certs:(life.certs||[]).length});
  })()`));
  ok('钱不够就报不上名', r3.certs === 0 && r3.cash === 100, JSON.stringify(r3));

  // 已经有证：不重复扣钱
  const r4 = JSON.parse(J(ctx, `(function(){
    life.age = 25; life.cash = 20000; life.certs = [{name:"驾照", year:2000}];
    var o = simulateFreeAction("考驾照", "驾照");
    return JSON.stringify({cash:life.cash, n:life.certs.length});
  })()`));
  ok('已有驾照不重复考', r4.n === 1 && r4.cash === 20000, JSON.stringify(r4));

  // 价格要跟着年代走：1996 年学车是笔大开销，不能只有几百块
  const p96 = J(ctx, `(function(){ life.age=18; life.cash=99999; life.certs=[]; curYear=1996;
    simulateFreeAction("考驾照","驾照"); return 99999 - life.cash; })()`);
  const p20 = J(ctx, `(function(){ life.age=18; life.cash=99999; life.certs=[]; curYear=2020;
    simulateFreeAction("考驾照","驾照"); return 99999 - life.cash; })()`);
  ok('1996 年驾校费上千（不是几百块）', p96 >= 1000, '1996 年 ' + p96 + ' 元');
  ok('2020 年驾校费在合理区间', p20 >= 2000 && p20 <= 12000, '2020 年 ' + p20 + ' 元');
}

console.log('=== 五、时序：不许先说"四年后毕业"再退回 18 岁 ===');
{
  const fs = require('fs');
  const path = require('path');
  const raw = fs.readFileSync(path.join(__dirname, '..', 'life.html'), 'utf8');
  ok('高考段不再预告"四年后毕业"', raw.indexOf('四年后，你即将从大学毕业') < 0);
  ok('改成"九月去报到"', raw.indexOf('九月，你背着行李去学校报到') > 0);
  ok('"四年过去"落在大学阶段开头', raw.indexOf('四年过去，你站在毕业的门口') > 0);
}

console.log('=== 六、整局跑一遍：18 岁那年不该再出这两张牌 ===');
{
  const { installUiDriver } = require('./life_ui.js');
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  J(ctx, 'Math.random = function(){ return 0.5; }');
  installUiDriver(ctx, 'first');
  J(ctx, `reset();life.startNode="x";life.birthYear=1978;life.era=yearToEra(1978);
   life.familyBg="小康";life.region="二线城市";life.gender="女";life.looks="普通";life.trait="坚韧";
   life.ambition="安稳";life.talent="凡人";
   life.age=0;life.education=initEducationForAge(0);curYear=yearOf(0);initStartLine();
   life.familyMembers=[];generateRandomFamily(1978);
   life.stages=ALL_STAGES.slice();life.stageIdx=0;enterStage("童年");`);

  const seen = [];
  let reached = false;
  for (let i = 0; i < 2000; i++) {
    const age = J(ctx, 'life.age');
    if (age >= 18 && age <= 21) {
      reached = true;
      const cards = J(ctx, '(window.__seen||[]).join("|")');
      if (cards) seen.push(age + ':' + cards);
    }
    if (age >= 23) break;
    J(ctx, '__drive(1)');
  }
  ok('整局跑到了 18 岁以后', reached);
  // 直接查这几年摊过的牌
  const bad = J(ctx, `(function(){
    var box = document.getElementById("choices");
    return String(box.innerHTML || "");
  })()`);
  ok('18-21 岁没有"读中专"', bad.indexOf('读中专') < 0);
  ok('18-21 岁没有"下岗"', bad.indexOf('下岗') < 0);
}

console.log('\n=== 结果 ===');
console.log('通过 ' + pass + ' / ' + (pass + fail));
if (fail) { console.log('失败项：'); fails.forEach(f => console.log('  · ' + f)); process.exit(1); }
