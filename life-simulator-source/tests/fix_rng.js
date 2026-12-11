// 可复现随机数种子 · 回归
//
// 为什么要有这一组：
//   全文件原来 179 处直接调 Math.random()。玩家报"我 23 岁那年出了个怪事"，
//   开发者重跑一万次也撞不回那一局。有了种子 + 事件日志，才能精确重现。
//
// 三条硬规则（本组就是守着它们）：
//   ① 不给种子时，rnd() 必须等价于 Math.random()——老行为、老测试一律不许变
//   ② 给了种子，同一颗种子两遍必须一模一样；不同种子必须不一样
//   ③ 存档要存下 seed + state，读档接着走还是那条线（不能把整局重算）
const vm = require('vm');
const fs = require('fs');
const path = require('path');
const { makeContext, installUiDriver, code } = require('./life_ui.js');

let pass = 0, fail = 0;
const fails = [];
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; fails.push(name + (extra ? ('  → ' + extra) : '')); console.log('  ✗ ' + name + (extra ? ('  → ' + extra) : '')); }
}
function J(ctx, src) { return vm.runInContext(src, ctx); }

function newCtx(stub) {
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  if (stub !== undefined) J(ctx, 'Math.random = function(){ return ' + stub + '; }');
  return ctx;
}

// 跑一整局（捏人 → 童年 → 结局），驱动固定选第一个，差异只可能来自 rnd()
function runLife(seed, cfg) {
  const c = cfg || { birthYear: 1985, region: '二线城市', familyBg: '中产', gender: '女' };
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  if (seed !== null && seed !== undefined) J(ctx, 'seedRandom(' + JSON.stringify(seed) + ')');
  installUiDriver(ctx, 'first');
  J(ctx, `reset();life.startNode="x";life.birthYear=${c.birthYear};life.era=yearToEra(${c.birthYear});
   life.familyBg="${c.familyBg}";life.region="${c.region}";life.gender="${c.gender}";
   life.looks="普通";life.trait="坚韧";life.ambition="安稳";life.talent="凡人";
   life.age=0;life.education=initEducationForAge(0);curYear=yearOf(0);initStartLine();
   life.familyMembers=[];generateRandomFamily(${c.birthYear});
   life.stages=ALL_STAGES.slice(); life.stageIdx=0; enterStage("童年");`);
  for (let i = 0; i < 2000; i++) {
    if (J(ctx, 'life.age>=80 || life.diedOfIllness===true || life.diedEarly===true || !!life.deathCause')) break;
    J(ctx, '__drive(1)');
  }
  const out = JSON.parse(J(ctx, `JSON.stringify({
    age: life.age,
    edu: life.education,
    job: life.job || "",
    cash: Math.round(life.cash),
    calls: RNG_CALLS,
    seed: randomSeedOf(),
    hlen: (life.history||[]).length,
    hseq: (life.history||[]).map(function(h){ return h.year + ":" + h.title; }).join("|"),
    mlen: (life.marks||[]).length
  })`));
  return out;
}

console.log('=== 一、不给种子：行为必须和改前一样 ===');
{
  const ctx = newCtx('0.5');
  ok('初始就是无种子', J(ctx, 'randomSeedOf()') === 0);
  ok('rnd() 透传给 Math.random', J(ctx, 'rnd()') === 0.5);
  ok('连续三次都透传', J(ctx, '[rnd(),rnd(),rnd()].join(",")') === '0.5,0.5,0.5');
  ok('无种子时不记调用次数', J(ctx, 'RNG_CALLS') === 0);

  const ctx2 = newCtx('0.25');
  ok('换一个桩值也照样透传', J(ctx2, 'rnd()') === 0.25);

  // 用一次再清掉：必须干净退回原生
  const ctx3 = newCtx('0.5');
  J(ctx3, 'seedRandom(777)');
  J(ctx3, 'rnd();rnd();');
  ok('设过种子后调用次数在涨', J(ctx3, 'RNG_CALLS') === 2);
  J(ctx3, 'seedRandom(0)');
  ok('seedRandom(0) = 清除种子', J(ctx3, 'randomSeedOf()') === 0);
  ok('清除后重新透传', J(ctx3, 'rnd()') === 0.5);
  ok('清除后调用计数归零', J(ctx3, 'RNG_CALLS') === 0);

  J(ctx3, 'seedRandom("")');
  ok('空字符串等于不设种子', J(ctx3, 'randomSeedOf()') === 0);
}

console.log('=== 二、给了种子：同一颗种子必须是同一段人生 ===');
{
  const ctx = newCtx('0.5');
  ok('seedRandom(12345) 返回 12345', J(ctx, 'seedRandom(12345)') === 12345);
  ok('种子已记录', J(ctx, 'randomSeedOf()') === 12345);
  const a = J(ctx, '(function(){seedRandom(12345);var o=[];for(var i=0;i<20;i++)o.push(rnd());return o.join(",");})()');
  const b = J(ctx, '(function(){seedRandom(12345);var o=[];for(var i=0;i<20;i++)o.push(rnd());return o.join(",");})()');
  ok('同种子两遍前 20 个数完全一致', a === b);
  ok('确实不是同一个常数（不是桩死值）', a.split(',').filter((x, i, arr) => arr.indexOf(x) === i).length > 15);

  const c = J(ctx, '(function(){seedRandom(99999);var o=[];for(var i=0;i<20;i++)o.push(rnd());return o.join(",");})()');
  ok('换种子结果就不同', a !== c);

  ok('数字字符串等价于数字', J(ctx, '(function(){seedRandom("12345");return randomSeedOf();})()') === 12345);
  const s1 = J(ctx, '(function(){seedRandom("amy");var o=[];for(var i=0;i<10;i++)o.push(rnd());return randomSeedOf()+":"+o.join(",");})()');
  const s2 = J(ctx, '(function(){seedRandom("amy");var o=[];for(var i=0;i<10;i++)o.push(rnd());return randomSeedOf()+":"+o.join(",");})()');
  ok('文字种子也能用（"amy"）', s1.split(':')[0] !== '0');
  ok('文字种子同样可复现', s1 === s2);
  ok('负数种子可用', J(ctx, '(function(){return seedRandom(-42);})()') > 0);
  ok('小数种子可用', J(ctx, '(function(){return seedRandom(3.7);})()') > 0);

  const stat = JSON.parse(J(ctx, `(function(){
    seedRandom(20261203);
    var n=10000, sum=0, lo=1, hi=0, uniq={}, cnt=0;
    for(var i=0;i<n;i++){
      var v=rnd();
      if(v<lo) lo=v;
      if(v>hi) hi=v;
      sum+=v;
      if(!uniq[v]){ uniq[v]=1; cnt++; }
    }
    return JSON.stringify({avg:sum/n, lo:lo, hi:hi, uniq:cnt});
  })()`));
  ok('一万次全落在 [0,1)', stat.lo >= 0 && stat.hi < 1, JSON.stringify(stat));
  ok('均值接近 0.5（±0.02）', Math.abs(stat.avg - 0.5) < 0.02, 'avg=' + stat.avg.toFixed(4));
  ok('没有明显周期塌缩（不同值 > 9000）', stat.uniq > 9000, 'uniq=' + stat.uniq);
}

console.log('=== 三、快照续跑：读档要从中间那一年接着走 ===');
{
  const ctx = newCtx('0.5');
  const r = JSON.parse(J(ctx, `(function(){
    seedRandom(888);
    for(var i=0;i<5;i++) rnd();
    var snap = rngSnapshot();
    var a=[]; for(var j=0;j<5;j++) a.push(rnd());
    rngRestore(snap);
    var b=[]; for(var k=0;k<5;k++) b.push(rnd());
    return JSON.stringify({snap:snap, same: a.join(",")===b.join(","), calls:RNG_CALLS, seed:randomSeedOf()});
  })()`));
  ok('快照里有 seed / state / calls', r.snap && r.snap.seed === 888 && r.snap.state >= 0 && r.snap.calls === 5, JSON.stringify(r.snap));
  ok('回滚快照后掷出的数完全一致', r.same);
  ok('回滚后调用计数也回到快照点', r.calls === 10, 'calls=' + r.calls);
  ok('回滚后种子不变', r.seed === 888);

  const e = JSON.parse(J(ctx, `(function(){
    seedRandom(888);
    rngRestore(null);
    return JSON.stringify({seed: randomSeedOf(), v: rnd()});
  })()`));
  ok('rngRestore(null) 退回无种子', e.seed === 0 && e.v === 0.5, JSON.stringify(e));
}

console.log('=== 四、存档：种子必须跟着一起存 ===');
{
  const ctx = newCtx('0.5');
  J(ctx, 'reset();life.startNode="x";life.birthYear=1985;life.age=20;');
  const p0 = JSON.parse(J(ctx, 'JSON.stringify(buildSavePayload(false).rng)'));
  ok('没设种子时存档里是 seed:0', p0.seed === 0, JSON.stringify(p0));

  J(ctx, 'seedRandom(4242);rnd();rnd();rnd();saveGame(true);');
  const p1 = JSON.parse(J(ctx, 'JSON.stringify(buildSavePayload(false).rng)'));
  ok('设了种子后存档带上 seed', p1.seed === 4242, JSON.stringify(p1));
  ok('存档带上已消耗次数', p1.calls === 3, JSON.stringify(p1));
  ok('存档带上当前 state', p1.state > 0);

  // 读档：从存档恢复，继续掷出来的数要接得上
  const r = JSON.parse(J(ctx, `(function(){
    var raw = localStorage.getItem(SAVE_KEY);
    var data = migrateSave(JSON.parse(raw));
    resumeGame(data);
    return JSON.stringify({seed: randomSeedOf(), calls: RNG_CALLS, v: rnd()});
  })()`));
  ok('读档后种子一致', r.seed === 4242, JSON.stringify(r));
  // 真问题：读档后掷出的第一个数，要等于「直接从存档快照续跑」的那个数。
  // 只检查 seed 相等是不够的——状态没接上，种子一样也会跑出另一条命。
  const expect = J(ctx, `(function(){ rngRestore(${JSON.stringify(p1)}); return rnd(); })()`);
  ok('读档后接着掷的数 = 快照续跑的数', Math.abs(r.v - expect) < 1e-12, r.v + ' vs ' + expect);

  // 老存档：没有 rng 字段，读回来要安静退回原生随机
  J(ctx, 'reset();life.startNode="x";life.age=30;saveGame(true);');
  const r2 = JSON.parse(J(ctx, `(function(){
    var data = migrateSave(JSON.parse(localStorage.getItem(SAVE_KEY)));
    delete data.rng;
    seedRandom(4242);
    resumeGame(data);
    return JSON.stringify({seed: randomSeedOf(), v: rnd()});
  })()`));
  ok('老存档（无 rng 字段）不报错', true);
  ok('老存档读回来退回原生随机', r2.seed === 0 && r2.v === 0.5, JSON.stringify(r2));
}

console.log('=== 五、整局可复现：同一颗种子跑出同一段人生 ===');
{
  const a = runLife(20261203);
  const b = runLife(20261203);
  ok('同种子：终龄一致', a.age === b.age, a.age + ' vs ' + b.age);
  ok('同种子：学历一致', a.edu === b.edu, a.edu + ' vs ' + b.edu);
  ok('同种子：现金一致', a.cash === b.cash, a.cash + ' vs ' + b.cash);
  ok('同种子：关键转折条数一致', a.hlen === b.hlen, a.hlen + ' vs ' + b.hlen);
  ok('同种子：关键转折逐年逐条一致', a.hseq === b.hseq, (a.hseq || '').slice(0, 120) + ' vs ' + (b.hseq || '').slice(0, 120));
  ok('同种子：账本转折条数一致', a.mlen === b.mlen);
  ok('一局里确实接管了几百次随机（不是摆设）', a.calls > 200, 'calls=' + a.calls);
  ok('局终种子没被改掉', a.seed === 20261203);

  const c = runLife(777);
  ok('换种子：人生确实不一样', a.hseq !== c.hseq || a.cash !== c.cash || a.age !== c.age,
    a.age + '/' + a.cash + ' vs ' + c.age + '/' + c.cash);
}

console.log('=== 六、代码卫生：随机源只有一个口子 ===');
{
  const raw = fs.readFileSync(path.join(__dirname, '..', 'life.html'), 'utf8');
  const lines = raw.split('\n');
  let s = -1, e = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].indexOf('// ============ 统一随机层') === 0) s = i;
    if (s >= 0 && lines[i].indexOf('// ============ 大模型兜底接口') === 0) { e = i; break; }
  }
  ok('找得到统一随机层', s >= 0 && e > s, s + ' / ' + e);
  // 先把注释剥掉再数，否则「注释里提到 Math.random」会被当成真调用。
  // 块注释要保留换行，不然行号会整体前移，下面按行号切段就切错了。
  const stripped = raw.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ''))
    .split('\n').map(l => l.replace(/\/\/.*$/, ''));
  let outside = 0, inside = 0, assign = 0;
  for (let i = 0; i < stripped.length; i++) {
    const n = (stripped[i].match(/Math\.random/g) || []).length;
    if (n) {
      if (i >= s && i < e) inside += n;
      else outside += n;
    }
    if (/Math\.random\s*=/.test(stripped[i])) assign++;
  }
  ok('随机层之外没有残留 Math.random', outside === 0, '残留 ' + outside + ' 处');
  ok('随机层里只有 rnd() 那一处透传', inside === 1, '层内 ' + inside + ' 处');
  ok('没有别处给 Math.random 赋值', assign === 0, assign + ' 处');

  // 测试里的 DOM 是「要什么 id 就给什么 id」的桩，元素不存在也能过。
  // 所以这里必须回到真文件里查一遍：输入框真的写在页面上，而且写在捏人表单里。
  const boxS = raw.indexOf('id="createBox"');
  const boxE = raw.indexOf('/createBox');
  const iSeed = raw.indexOf('id="seedInput"');
  ok('页面上真有种子输入框', iSeed > 0);
  ok('种子输入框在捏人表单之内', iSeed > boxS && iSeed < boxE, iSeed + ' / ' + boxS + '-' + boxE);
  ok('种子行默认是收起的', raw.indexOf('class="seed-box hidden" id="seedBox"') > 0);
  ok('有三个入口函数', raw.indexOf('function applySeedFromInput') > 0
    && raw.indexOf('function toggleSeedBox') > 0
    && raw.indexOf('function seedFromUrl') > 0);
}

console.log('=== 七、结局与归档：种子要能被玩家看到 ===');
{
  const ctx = newCtx('0.5');
  J(ctx, `reset();life.startNode="x";life.birthYear=1985;life.age=60;life.familyBg="中产";
    life.era="90年代";life.region="二线城市";life.gender="女";life.looks="普通";life.trait="坚韧";
    life.ambition="安稳";life.wishTag="安稳";life.rebirth="18";`);
  J(ctx, 'seedRandom(555666);endLife();');
  const html1 = J(ctx, 'document.getElementById("endSummary").innerHTML');
  ok('设了种子：结局页写出本局种子', html1.indexOf('555666') >= 0, html1.slice(-160));
  ok('结局页说了怎么复现', html1.indexOf('复现某一局') >= 0 || html1.indexOf('原样再走一遍') >= 0);

  const ctx2 = newCtx('0.5');
  J(ctx2, `reset();life.startNode="x";life.birthYear=1985;life.age=60;life.familyBg="中产";
    life.era="90年代";life.region="二线城市";life.gender="女";life.looks="普通";life.trait="坚韧";
    life.ambition="安稳";life.wishTag="安稳";life.rebirth="18";`);
  J(ctx2, 'endLife();');
  const html2 = J(ctx2, 'document.getElementById("endSummary").innerHTML');
  ok('没设种子：结局页不多写这一行', html2.indexOf('本局种子') < 0);

  const arr = JSON.parse(J(ctx, 'localStorage.getItem(ARCHIVE_KEY) || "[]"'));
  ok('归档记录带 rngSeed', arr.length > 0 && arr[0].rngSeed === '555666', JSON.stringify(arr[0] && arr[0].rngSeed));
}

console.log('=== 八、界面入口：填了要真生效 ===');
{
  const ctx = newCtx('0.5');
  J(ctx, 'reset();life.startNode="x";life.birthYear=1985;life.age=20;');
  ok('默认没有种子', J(ctx, 'randomSeedOf()') === 0);
  ok('空输入不生效', J(ctx, '(function(){document.getElementById("seedInput").value="";return applySeedFromInput();})()') === false);
  ok('空输入后仍无种子', J(ctx, 'randomSeedOf()') === 0);

  const applied = J(ctx, '(function(){var i=document.getElementById("seedInput");i.value="31415";return applySeedFromInput();})()');
  ok('填了数字就生效', applied === true);
  ok('种子记下来了', J(ctx, 'randomSeedOf()') === 31415);
  ok('界面上给了回执', J(ctx, 'document.getElementById("seedHint").textContent').indexOf('31415') >= 0,
     J(ctx, 'document.getElementById("seedHint").textContent'));

  ok('切换按钮能展开', J(ctx, '(function(){var b=document.getElementById("seedBox");b.className="seed-box hidden";toggleSeedBox();return b.className.indexOf("hidden")<0;})()'));
  ok('再点一次收起', J(ctx, '(function(){var b=document.getElementById("seedBox");toggleSeedBox();return b.className.indexOf("hidden")>=0;})()'));

  // 清空 = 退回原生随机
  ok('清掉输入后可以退回随机', J(ctx, '(function(){document.getElementById("seedInput").value="";applySeedFromInput();seedRandom(0);return randomSeedOf();})()') === 0);

  // 地址栏 ?seed= 能被读出来
  const u = J(ctx, '(function(){location.search="?llm=1&seed=abc123";var v=seedFromUrl();location.search="";return v;})()');
  ok('从地址栏读得到 seed', u === 'abc123', u);
}

console.log('\n=== 结果 ===');
console.log('通过 ' + pass + ' / ' + (pass + fail));
if (fail) { console.log('失败项：'); fails.forEach(f => console.log('  · ' + f)); process.exit(1); }
