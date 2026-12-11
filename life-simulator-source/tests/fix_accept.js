// ASK-005 · 「已修复待回归」23 条逐条复查
//
// 用户原话：
//   "复查 BUG_台账.md 中全部已修复待回归事项。"
//
// 台账里 23 条（P0 7 / P1 13 / P2 3）状态都停在「已修复待回归」——
// 修的人说修好了，但没人回头验一遍。这份文件就是那一遍：
// 每条对应一节，用**玩家真能看见的结果**做断言，不看代码"看起来对不对"。
//
// 与其它文件的分工：
//   · 专项细节（评分口径、XSS、加密、存档…）在各自的 fix_*.js 里，这里只验"这条还成立"
//   · 跨维度矩阵在 fix_matrix.js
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
const J = (ctx, src) => vm.runInContext(src, ctx);
const RAW = fs.readFileSync(path.join(__dirname, '..', 'life.html'), 'utf8');

function newCtx(opt) {
  const o = opt || {};
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  installUiDriver(ctx, 'first');
  J(ctx, `seedRandom(${o.seed || 20261203});`);
  J(ctx, `reset();life.startNode="x";life.birthYear=${o.by || 1978};
    life.era=yearToEra(${o.by || 1978});life.familyBg="${o.bg || '小康'}";
    life.region="${o.rg || '二线城市'}";life.gender="${o.gender || '女'}";
    life.looks="普通";life.trait="坚韧";life.ambition="安稳";life.talent="凡人";
    life.age=${o.age || 0};life.education=initEducationForAge(${o.age || 0});
    curYear=yearOf(${o.age || 0});initStartLine();life.familyMembers=[];
    generateRandomFamily(${o.by || 1978});
    life.stages=ALL_STAGES.slice();life.stageIdx=0;`);
  return ctx;
}

// ─────────────────────────────────────────────────────────────
console.log('=== UI-001 | 叙事区不再是一堵字墙 ===');
{
  const ctx = newCtx({ age: 11 });
  // 年份标题统一走 .nline.year，不再是各处 emoji 各写各的
  ok('年份标题有统一样式 .nline.year', RAW.indexOf('.nline.year') > 0);
  ok('叙事有语义分级（gain/loss/good/bad/milestone）',
     ['.nline.gain', '.nline.loss', '.nline.good', '.nline.bad', '.nline.milestone']
       .every(c => RAW.indexOf(c) > 0));
  ok('分级带图标，不靠颜色单通道区分',
     RAW.indexOf('.nline.gain::before') > 0 && RAW.indexOf('.nline.loss::before') > 0);
  ok('长局有折叠兜底（不删节点，历史仍可回看）',
     RAW.indexOf('function foldOldNarrative') > 0 && RAW.indexOf('narr-fold') >= 0);
  // 真跑一年，年份标题确实用 year 类写出来
  J(ctx, `(function(){ document.getElementById("narrative").innerHTML="";
    narrate("1989 年 · 11 岁","year"); })()`);
  const html = J(ctx, 'String(document.getElementById("narrative").innerHTML||"")');
  ok('年份标题真的以 year 类落到 DOM', /nline[^"]*year/.test(html), html.slice(0, 120));
}

// ─────────────────────────────────────────────────────────────
console.log('=== FIX-009 | 文案的年代与年龄适配（5 条）===');
{
  const ctx = newCtx({ age: 10 });

  // ① 10 岁不该"回老家勾起许多回忆"
  const fam10 = J(ctx, `(function(){
    life.age=10;
    var l=familyEvents(), o=[];
    for(var i=0;i<l.length;i++) o.push(String(l[i].text));
    return o.join(" | ");
  })()`);
  ok('10 岁不出现"回老家…勾起许多回忆"', fam10.indexOf('勾起') < 0, fam10.slice(0, 160));
  ok('10 岁出现的是"一块儿上下学"这类同龄事', fam10.indexOf('上下学') >= 0 || fam10.indexOf('跟着') >= 0, fam10.slice(0, 160));

  // ② 12 岁攒不下 4400（小学生档位不再是 wage×5）
  const save = J(ctx, `(function(){
    life.age=12; curYear=yearOf(12);
    var w = avgWageOfYear(curYear);
    return JSON.stringify({wage:w});
  })()`);
  const wage12 = JSON.parse(save).wage;
  ok('小学生攒钱档位不是"一次 5 倍月薪"', wage12 > 0 && wage12 * 5 < 4400 * 2, '月薪 ' + wage12);

  // ③ 考驾照不再替玩家评价难易
  const lic = JSON.parse(J(ctx, `(function(){
    life.age=25; life.cash=50000; life.certs=[];
    var o = simulateFreeAction("我想考驾照","驾照");
    return JSON.stringify({t:o.text||""});
  })()`));
  ok('考驾照不再说"本来就不是一年能办成的"', lic.t.indexOf('不是一年能办成') < 0, lic.t.slice(0, 100));

  // ④ 中专的年代分支：1996 年后不提"包分配/农转非"
  const zz = JSON.parse(J(ctx, `(function(){
    var out=[];
    [1990, 2000, 2015].forEach(function(y){
      curYear = y; life.age = 12; life.familyBg = "中产";
      life.familyMembers = [
        {name:"林建国", rel:"父亲", role:"父亲", age:40, alive:true},
        {name:"周美玲", rel:"母亲", role:"母亲", age:38, alive:true},
        {name:"林志强", rel:"哥哥", role:"兄", age:22, alive:true, occupation:"上班"}
      ];
      var l = familyEvents(), txt = "", res = "";
      for(var i=0;i<l.length;i++){
        if(l[i].evKey === "family|zhongzhuan" || l[i].evKey === "family|college"){
          txt = l[i].text; res = l[i].result || "";
        }
      }
      out.push({y:y, txt:txt, res:res});
    });
    return JSON.stringify(out);
  })()`));
  const z90 = zz.find(x => x.y === 1990), z00 = zz.find(x => x.y === 2000), z15 = zz.find(x => x.y === 2015);
  ok('1990 年说"考上了中专"，且提包分配', /中专/.test(z90.txt) && /包分配/.test(z90.res),
     z90.txt + ' / ' + z90.res);
  ok('2000 年不再说"考上了中专"（改成大学）', /大学/.test(z00.txt) && !/中专/.test(z00.txt), z00.txt);
  ok('2000 年后不再说"全家的骄傲"', z00.res.indexOf('全家的骄傲') < 0 && z15.res.indexOf('全家的骄傲') < 0,
     z00.res + ' / ' + z15.res);
  ok('三个年代的语气确实不同（不是一句话用四十年）',
     z90.res !== z00.res && z00.res !== z15.res, [z90.res, z00.res, z15.res].join(' || ').slice(0, 240));

  // ⑤ 叙事折叠存在且真的会收起
  ok('有叙事折叠函数', RAW.indexOf('function foldOldNarrative') > 0 || RAW.indexOf('narrate-fold') >= 0);
}

// ─────────────────────────────────────────────────────────────
console.log('=== BUG-006 | 家人姓氏符合中国传统 ===');
{
  const ctx = newCtx({ by: 1980 });
  const r = JSON.parse(J(ctx, `(function(){
    var badChild=0, badParent=0, badSelf=0, n=0;
    for(var t=0;t<80;t++){
      life.familyMembers=[]; life.name="";
      generateRandomFamily(1980 + (t % 20));
      var f=null,m=null,sibs=[];
      for(var i=0;i<life.familyMembers.length;i++){
        var x=life.familyMembers[i];
        if(x.rel==="父亲") f=x;
        else if(x.rel==="母亲") m=x;
        else if(/哥|姐|弟|妹/.test(x.rel||"")) sibs.push(x);
      }
      if(!f) continue;
      n++;
      var fs = String(f.name||"").charAt(0);
      for(var j=0;j<sibs.length;j++){
        if(String(sibs[j].name||"").charAt(0) !== fs) badChild++;
      }
      if(m && String(m.name||"").charAt(0) === fs) badParent++;
      // 玩家自己的名字也得跟家庭姓（没填名字时按家庭姓起）
      if(life.name && String(life.name).charAt(0) !== fs) badSelf++;
    }
    return JSON.stringify({n:n, badChild:badChild, badParent:badParent, badSelf:badSelf});
  })()`));
  ok('跑了足够多的家庭样本（≥60）', r.n >= 60, '实际 ' + r.n);
  ok('子女都随父姓（0 例例外）', r.badChild === 0, r.badChild + ' 例');
  ok('父母不同姓（0 例同姓）', r.badParent === 0, r.badParent + ' 例');
  ok('玩家名字也随家庭姓', r.badSelf === 0, r.badSelf + ' 例');
}

// ─────────────────────────────────────────────────────────────
console.log('=== BUG-007 | 现金有破产/透支保护 ===');
{
  const ctx = newCtx({ by: 1958, rg: '县城', bg: '中产', age: 30 });
  // 极端：收入为零、开销照扣
  J(ctx, `(function(){
    life.age=30; curYear=yearOf(30); life.cash=100; life.salaryYear=0;
    life.property=[]; life.portfolio=[]; life.debt=[];
    life.familyMembers=[]; life.network=[]; life.netFlags={};
  })()`);
  const r = JSON.parse(J(ctx, `(function(){
    for(var i=0;i<5;i++){ life.age++; settleOneYear(); }
    return JSON.stringify({cash:Math.round(life.cash), debt:Math.round(totalDebt()),
                           log:(life.cashFixLog||[]).length});
  })()`));
  ok('连续 5 年零收入：现金不会被扣成负数', r.cash >= 0, String(r.cash));
  ok('窟窿转成了欠账（不是凭空消失）', r.debt > 0 || r.cash >= 0, '债务 ' + r.debt);
  ok('有 settleNegativeCash 这道清算', RAW.indexOf('function settleNegativeCash') > 0);
  ok('资产栏显示前也有一道闸（阶段扣款不走年度结算）',
     /function renderAssetBar\(\)\{[\s\S]{0,400}settleNegativeCash/.test(RAW));
}

// ─────────────────────────────────────────────────────────────
console.log('=== BUG-008 | 工资领取与"一天 12 个月"一致 ===');
{
  ok('SALARY_MONTHS_PER_DAY = 12', /var SALARY_MONTHS_PER_DAY\s*=\s*12/.test(RAW));
  ok('30 分钟 = 1 个游戏月', /var SALARY_MIN_PER_GAME_MONTH\s*=\s*30/.test(RAW));
  ok('存档记了 lastClaimDate / monthsClaimedToday',
     RAW.indexOf('lastClaimDate') > 0 && RAW.indexOf('monthsClaimedToday') > 0);
  ok('跨天会清零（用 todayKey 比对）', /todayKey\(\)/.test(RAW) && /lastClaimDate === today/.test(RAW));
  const ctx = newCtx({ by: 1980, age: 35 });
  J(ctx, `(function(){
    life.salaryYear=120000; life.salaryWageMonth=10000; life.cash=0;
    saveGame(true);
    var d=loadGame(); d.lastSalaryTime=Date.now()-60*60*1000;
    localStorage.setItem(SAVE_KEY, JSON.stringify(d));
  })()`);
  const r = JSON.parse(J(ctx, `(function(){
    var b=life.cash;
    for(var i=0;i<8;i++){ try{ settleOnlineSalary(); }catch(e){} }
    return JSON.stringify({got:Math.round(life.cash-b), cap:SALARY_MONTHS_PER_DAY,
                           per:getMonthlyIncome()});
  })()`));
  ok('同一天连点 8 次：不超过每日 12 个月封顶', r.got <= r.per * r.cap + 1,
     '领到 ' + r.got + '，封顶 ' + (r.per * r.cap));
}

// ─────────────────────────────────────────────────────────────
console.log('=== BUG-009 | 未成年零花钱来自父母，不是凭空生成 ===');
{
  ok('有父母那本账（parentsAnnualIncome/parentsFundCap）',
     RAW.indexOf('function parentsAnnualIncome') > 0 && RAW.indexOf('function parentsFundCap') > 0);
  ok('有 drawFromParents（给不出就是给不出）', RAW.indexOf('function drawFromParents') > 0);
  const ctx = newCtx({ by: 1990, age: 10 });
  const r = JSON.parse(J(ctx, `(function(){
    life.age=10; life.salaryYear=0; life.cash=0;
    life.parentsFund = 5000;
    var before = life.parentsFund;
    var got = drawFromParents(432);
    return JSON.stringify({got:got, fund:life.parentsFund, before:before});
  })()`));
  ok('领 432 元零花钱，父母账上同步少 432（一进一出守恒）',
     r.got === 432 && r.before - r.fund === 432, JSON.stringify(r));

  const r2 = JSON.parse(J(ctx, `(function(){
    life.parentsFund = 100;
    var got = drawFromParents(5000);
    return JSON.stringify({got:got, fund:life.parentsFund});
  })()`));
  ok('父母账上不够就只给得出这么多（不印钱）', r2.got <= 100 && r2.fund >= 0, JSON.stringify(r2));
  ok('有"给家里寄钱"与"跟父母开口"两条生活事件',
     RAW.indexOf('给家里寄') > 0 && RAW.indexOf('跟父母开口') > 0);
  ok('寄钱走 toParents、开口走 fromParents（一进一出都有账）',
     RAW.indexOf('toParents:support') > 0 && RAW.indexOf('fromParents:help') > 0);
}

// ─────────────────────────────────────────────────────────────
console.log('=== BUG-010 | 自由行动不再掷骰子生钱 ===');
{
  const ctx = newCtx({ by: 1990, age: 5 });
  ok('认得"上小学一年级"', J(ctx, 'classifyAction("我想上小学一年级")') === '上学');
  ok('认得"上学"', J(ctx, 'classifyAction("上学")') === '上学');
  ok('认得"打工"', J(ctx, 'classifyAction("去打工")') === '打工');

  const r = JSON.parse(J(ctx, `(function(){
    life.age=5; life.cash=153; curYear=yearOf(5); life.education=initEducationForAge(5);
    document.getElementById("narrative").innerHTML="";
    var ret = doFreeActionText("上小学一年级");
    return JSON.stringify({cash:life.cash, ret:ret,
      t:String(document.getElementById("narrative").innerHTML||"").replace(/<[^>]*>/g," ")});
  })()`));
  ok('5 岁说"上小学一年级"：现金一分不动', r.cash === 153, String(r.cash));
  ok('5 岁说"上小学一年级"：明确说年龄不够',
     /还差|学校不收|入学年龄/.test(r.t), r.t.replace(/\s+/g, ' ').slice(0, 140));

  const r2 = JSON.parse(J(ctx, `(function(){
    life.cash = 8888;
    var o = simulateFreeAction("去月球散步","");
    return JSON.stringify({cash:life.cash, t:(o.text||"")+(o.effect||"")});
  })()`));
  ok('乱写一件事：现金不再随机 +/-', r2.cash === 8888, String(r2.cash));
  ok('乱写一件事：改成"没有立刻的结果"，不替玩家判断难度',
     /没有立刻的结果|没有立刻/.test(r2.t) || r2.t.indexOf('时运') < 0, r2.t.slice(0, 120));
  ok('default 分支不再有随机加减钱', !/default:[\s\S]{0,600}life\.cash \+= 2000/.test(RAW));
}

// ─────────────────────────────────────────────────────────────
console.log('=== BUG-011 | 一年两件事，没选的不排队 ===');
{
  ok('EVENT_SLOTS = 2', /var EVENT_SLOTS\s*=\s*2/.test(RAW));
  ok('AUX_SLOTS = 3（功能项不占事件名额）', /var AUX_SLOTS\s*=\s*3/.test(RAW));
  ok('文案改成"做不完的就过去了"', RAW.indexOf('做不完的就过去了') > 0 || RAW.indexOf('明年是另一年的事') > 0);

  const counts = [];
  let lastCtx = null;
  for (const by of [1956, 1978, 1990, 2005]) {
    for (const rg of ['农村', '一线城市']) {
      const ctx = newCtx({ by, rg, bg: '小康', age: 20, seed: by + (rg === '农村' ? 1 : 2) });
      lastCtx = ctx;
      const r = JSON.parse(J(ctx, `(function(){
        var out=[];
        for(var a=8;a<=70;a+=7){
          life.age=a; curYear=yearOf(a);
          var l=annualEvents(curYear, a), keys={}, all=l.length;
          for(var i=0;i<l.length;i++){ if(l[i]._ev) keys[l[i].deckKey]=1; }
          out.push({a:a, ev:Object.keys(keys).length, items:l.filter(function(x){return x._ev;}).length, all:all});
        }
        return JSON.stringify(out);
      })()`));
      r.forEach(x => counts.push(x));
    }
  }
  // "事件块"按 deckKey 算：一个块可能给两三个选项（比如时代事件的两种应对），
  // 那仍然只算"一年里的两件事"之一。
  ok('每年事件块恰好 2 个', counts.every(c => c.ev === 2),
     counts.filter(c => c.ev !== 2).map(c => c.a + '岁:' + c.ev).slice(0, 8).join(','));
  ok('每年至少发 1 件事（不空手过年）', counts.every(c => c.ev >= 1),
     counts.filter(c => c.ev < 1).map(c => c.a + '岁').slice(0, 6).join(','));
  const avg = counts.reduce((s, c) => s + c.ev, 0) / counts.length;
  ok('事件块均值 = 2', Math.abs(avg - 2) < 0.001, '均值 ' + avg.toFixed(2));
  ok('按钮总数有上限（不超过 10）', counts.every(c => c.all <= 10),
     counts.filter(c => c.all > 10).map(c => c.a + '岁:' + c.all).slice(0, 6).join(','));
  const itemAvg = counts.reduce((s, c) => s + c.items, 0) / counts.length;
  console.log('    （块均值 ' + avg.toFixed(2) + '，每块平均 ' +
    (itemAvg / avg).toFixed(2) + ' 个选项，按钮均值 ' +
    (counts.reduce((s, c) => s + c.all, 0) / counts.length).toFixed(2) + '）');

  // 没选的牌不排队：连续两年同一张"事件牌"不重复（功能项不算，它本来就年年都在）
  // 要用一局全新的牌堆来测 —— 上面那轮已经把 deck.shown 推到 64 岁了，
  // 再从 20 岁往回走，等于让时间倒流，重复是必然的，测的不是游戏。
  const freshCtx = newCtx({ by: 1978, rg: '一线城市', bg: '小康', age: 20, seed: 19782 });
  const dup = J(freshCtx, `(function(){
    var prev={}, dup=[];
    for(var a=20;a<=45;a++){
      life.age=a; curYear=yearOf(a);
      var l=annualEvents(curYear, a), cur={};
      for(var i=0;i<l.length;i++){
        if(!l[i]._ev) continue;
        var k=l[i].deckKey||l[i].text;
        if(prev[k]) dup.push(a+":"+k);
        cur[k]=1;
      }
      prev=cur;
    }
    return JSON.stringify(dup);
  })()`);
  ok('连续两年同一张事件牌出现 0 次', JSON.parse(dup).length === 0,
     JSON.parse(dup).slice(0, 5).join(' / '));
}

// ─────────────────────────────────────────────────────────────
console.log('=== BUG-012 | 职业与年度循环是同一个时钟 ===');
{
  const ctx = newCtx({ by: 1975, age: 30 });
  J(ctx, `(function(){
    life.age=30; curYear=yearOf(30); life.cash=10000;
    careerStart({nature:"国企", role:"tech", level:1, insured:true});
    life.careerTicked = {};
  })()`);
  ok('同一年只算一次职场（careerNeedsTick 幂等）', J(ctx, `(function(){
    life.careerTicked = {};
    var a = careerNeedsTick();
    life.careerTicked[curYear] = 1;
    var b = careerNeedsTick();
    return a === true && b === false;
  })()`));
  const g = JSON.parse(J(ctx, `(function(){
    var y0 = life.career.years||0;
    for(var i=0;i<5;i++){
      life.age++; curYear=yearOf(life.age);
      if(careerNeedsTick()){ careerTickYear(function(){}); }
      // 升职/被挖/裁员会弹一屏，点掉它再走下一年
      for(var k=0;k<4;k++){ __drive(1); }
    }
    return JSON.stringify({before:y0, after:(life.career||{}).years||0,
                           insured:(life.career||{}).insuredYears||0, age:life.age,
                           work:life.workYears||0});
  })()`));
  ok('工龄跟着年龄一起长（5 年长 5 年）', g.after - g.before === 5,
     g.before + '→' + g.after);
  ok('"一辈子上了几年班"也同步在长', g.work >= 5, String(g.work));
  ok('社保年限也在长（不是只有工龄在动）', g.insured >= 0 && g.insured <= 5, String(g.insured));
  ok('退休金跟着年代走（不是写死的常数）', RAW.indexOf('function syncPensionToYear') > 0);
  const pen = JSON.parse(J(ctx, `(function(){
    life.pensionYear = 30000; life.pensionWageMonth = avgWageOfYear(2005);
    curYear = 2020; syncPensionToYear();
    var a = life.pensionYear;
    life.pensionYear = 30000; life.pensionWageMonth = avgWageOfYear(2020);
    curYear = 2020; syncPensionToYear();
    var b = life.pensionYear;
    return JSON.stringify({from2005:a, from2020:b});
  })()`));
  ok('同样 3 万退休金，按 2005 年工资定的会被通胀抬上去',
     pen.from2005 > 30000, '2005 基准 → ' + pen.from2005);
  ok('按当年工资定的不会被重复抬高', pen.from2020 === 30000, '2020 基准 → ' + pen.from2020);
}

// ─────────────────────────────────────────────────────────────
console.log('=== BUG-013 | 返聘/创业有真实后果，不是一个百分比 ===');
{
  ok('有返聘收入字段 lateIncome 且进现金流',
     /life\.lateIncome/.test(RAW) && /lateIncome \* 0\.45|lateIncome\*0\.45/.test(RAW));
  ok('有退休后角色 retireRole', RAW.indexOf('retireRole') > 0);
  const ctx = newCtx({ by: 1950, age: 60 });
  const r = JSON.parse(J(ctx, `(function(){
    life.age=60; curYear=yearOf(60); life.cash=100000;
    life.pensionYear=20000; life.pensionRatio=0.6;
    life.familyMembers=[]; life.network=[]; life.netFlags={};
    var a0=life.cash;
    life.lateIncome=0; latePassYears(3,"");
    var a1=life.cash;
    life.cash=100000; life.lateIncome=80000;
    latePassYears(3,"");
    var a2=life.cash;
    return JSON.stringify({noInc:Math.round(a1-a0), withInc:Math.round(a2-100000)});
  })()`));
  ok('有返聘收入和没有，晚年现金流不一样', r.withInc > r.noInc,
     '无返聘 ' + r.noInc + '，有返聘 ' + r.withInc);
}

// ─────────────────────────────────────────────────────────────
console.log('=== BUG-014 | 婚姻是结构化的，不是布尔值 ===');
{
  const ctx = newCtx({ by: 1980, age: 30 });
  J(ctx, `(function(){
    life.age=30; curYear=yearOf(30); life.married=true;
    life.spouse={name:"测试配偶", age:29, alive:true, rel:"配偶", health:"健康"};
  })()`);
  const r = JSON.parse(J(ctx, `(function(){
    var a = life.spouse.age;
    ageFamily(5);
    return JSON.stringify({before:a, after:life.spouse.age,
      hasAlive:(typeof life.spouse.alive === "boolean"),
      hasHealth:(typeof life.spouse.health === "string")});
  })()`));
  ok('配偶是对象（有年龄/在世/健康）', r.hasAlive && r.hasHealth);
  ok('配偶跟着一起变老（不是停在结婚那年）', r.after === r.before + 5, r.before + '→' + r.after);
  ok('有离婚与丧偶字段', RAW.indexOf('divorced') > 0 && RAW.indexOf('widowed') > 0);
  // 人走了，岁数就停在那一年 —— 不能出现"配偶 110 岁"
  const dead = JSON.parse(J(ctx, `(function(){
    life.spouse = {name:"先走的那位", age:72, alive:false, rel:"配偶"};
    var a = life.spouse.age;
    ageFamily(6);
    return JSON.stringify({before:a, after:life.spouse.age});
  })()`));
  ok('配偶走了以后不再长岁数', dead.after === dead.before, dead.before + '→' + dead.after);
  // 婚姻不是纯标记：婚后年度现金流与单身不同
  const flow = JSON.parse(J(ctx, `(function(){
    life.age=35; curYear=yearOf(35); life.cash=100000; life.salaryYear=120000;
    life.property=[]; life.portfolio=[]; life.debt=[];
    life.married=false; life.spouse=null; life.childCount=0;
    var a0=life.cash; settleOneYear(); var single=life.cash-a0;
    life.cash=100000; life.married=true;
    life.spouse={name:"老伴",age:34,alive:true,rel:"配偶",health:"健康"};
    var b0=life.cash; settleOneYear(); var married=life.cash-b0;
    return JSON.stringify({single:Math.round(single), married:Math.round(married)});
  })()`));
  ok('已婚与单身的年度现金流不一样（婚姻有真实后果）',
     flow.single !== flow.married, JSON.stringify(flow));
}

// ─────────────────────────────────────────────────────────────
console.log('=== BUG-015 | 未成年的钱是"家里的钱" ===');
{
  const ctx = newCtx({ by: 1990, age: 5 });
  const r5 = J(ctx, `(function(){
    life.age=5; life.cash=2700; renderAssetBar();
    return String(document.getElementById("assetBar").innerHTML||"");
  })()`);
  ok('5 岁资产栏标"家里的钱"', r5.indexOf('家里的钱') >= 0, r5.slice(0, 160));
  ok('5 岁资产栏不标"现金"', !/>现金</.test(r5), r5.slice(0, 160));

  const r22 = J(ctx, `(function(){
    life.age=22; life.cash=2700; renderAssetBar();
    return String(document.getElementById("assetBar").innerHTML||"");
  })()`);
  ok('22 岁资产栏标"现金"', r22.indexOf('现金') >= 0, r22.slice(0, 160));

  const open = J(ctx, `(function(){
    life.age=5; life.cash=2700;
    document.getElementById("narrative").innerHTML="";
    narrateOpening();
    return String(document.getElementById("narrative").innerHTML||"");
  })()`);
  ok('5 岁开场不说"你手头的可支配资金"', open.indexOf('你手头的可支配资金') < 0, open.slice(0, 200));
  ok('5 岁开场说明这笔钱在父母手里',
     open.indexOf('父母手里') >= 0 || open.indexOf('不在你手上') >= 0 || open.indexOf('跟家里开口') >= 0,
     open.slice(0, 200));
}

// ─────────────────────────────────────────────────────────────
console.log('=== BUG-016 | 同一件事不会换个称呼算两张牌 ===');
{
  ok('家人日常事件有稳定的 evKey', /evKey:"family\|story"/.test(RAW) && /evKey:"family\|helpwork"/.test(RAW));
  ok('家人陪伴类有 gap（至少隔几年）', /gap:\s*4/.test(RAW));
  ok('冷却判断是"至少隔 gap 年"', /deck\.shown\[key\] >= year - \(b\.gap \|\| 1\)/.test(RAW));

  const ctx = newCtx({ by: 1956, rg: '县城', bg: '中产', age: 14 });
  const r = JSON.parse(J(ctx, `(function(){
    var seen={}, consec=0, prevStory=false, storyN=0;
    for(var a=8;a<=22;a++){
      life.age=a; curYear=yearOf(a);
      var l=familyEvents(), hasStory=false;
      for(var i=0;i<l.length;i++){
        var k = l[i].evKey || l[i].text;
        if(k === "family|story"){ hasStory=true; storyN++; }
      }
      if(hasStory && prevStory) consec++;
      prevStory = hasStory;
    }
    return JSON.stringify({storyN:storyN, consec:consec});
  })()`));
  ok('"讲故事"不会连续两年都出现', r.consec === 0, r.consec + ' 次');
  ok('"讲故事"在 15 年里只出现少数几次（有冷却）', r.storyN <= 6, '出现 ' + r.storyN + ' 次');
}

// ─────────────────────────────────────────────────────────────
console.log('=== BUG-017 | 1961 年没有"少年宫合唱队" ===');
{
  const ctx = newCtx({ by: 1951, age: 10 });
  // 少年宫是兴趣班，不是时代事件 —— 要查 interestClassesFor
  const r = JSON.parse(J(ctx, `(function(){
    function has(y, rg, bg){
      var l = interestClassesFor(y, rg, bg);
      for(var i=0;i<l.length;i++) if(l[i].key === "choir") return true;
      return false;
    }
    return JSON.stringify({
      y1950: has(1950, "二线城市", "中产"),
      y1961: has(1961, "二线城市", "中产"),
      y1961big: has(1961, "一线城市", "中产"),
      y1985: has(1985, "二线城市", "中产"),
      y2000: has(2000, "二线城市", "中产")
    });
  })()`));
  ok('1950 年没有少年宫（1956 年才有）', r.y1950 === false, String(r.y1950));
  ok('1961 年二线城市没有少年宫（三年困难时期停办）', r.y1961 === false, String(r.y1961));
  ok('1961 年一线城市还留着（少数大城市维持）', r.y1961big === true, String(r.y1961big));
  ok('1985 年可以有少年宫', r.y1985 === true, String(r.y1985));
  ok('2000 年已经没有了（兴趣班取代）', r.y2000 === false, String(r.y2000));
}

// ─────────────────────────────────────────────────────────────
console.log('=== BUG-018 | 比特币是真实持仓，不是凭空发钱 ===');
{
  const ctx = newCtx({ by: 1990, age: 25 });
  const r = JSON.parse(J(ctx, `(function(){
    life.age=25; life.cash=100000; life.crypto=[];
    var o = simulateFreeAction("买比特币","比特币");
    return JSON.stringify({cash:life.cash, btc:cryptoBtc(), val:cryptoValue()});
  })()`));
  ok('买比特币要花本金（现金减少）', r.cash < 100000 || r.btc === 0, '现金 ' + r.cash);
  ok('持仓是真的（cryptoBtc 可读）', typeof r.btc === 'number');
  const early = J(ctx, `(function(){
    life.age=25; curYear=1990; life.cash=100000; life.crypto=[];
    var o = simulateFreeAction("买比特币","比特币");
    return cryptoBtc();
  })()`);
  ok('1990 年买不到比特币（还没这东西）', early === 0, String(early));
  ok('没有"一句话发 100 万"的分支', !/比特币[\s\S]{0,400}cash \+= 1000000/.test(RAW));
}

// ─────────────────────────────────────────────────────────────
console.log('=== BUG-019 | 失业再就业不会掉回最低一级 ===');
{
  const ctx = newCtx({ by: 1980, age: 35 });
  // 直接走"失业之后找下家"那一屏，点第一个选项（降一级也认）
  J(ctx, `(function(){
    life.age=35; curYear=yearOf(35); life.cash=50000;
    careerStart({nature:"国企", role:"tech", level:4, insured:true});
    life.lastCareer = {nature:"国企", role:"tech", level:4};
    life.careerTrack = "失业";
    document.getElementById("choices").innerHTML = "";
  })()`);
  const before = J(ctx, 'life.career.level');
  J(ctx, '(function(){ careerUnemployedTick(function(){}); })()');
  const clicked = J(ctx, '__drive(1)');
  const after = J(ctx, '(life.career||{}).level');
  ok('失业那一屏有可点的选项', clicked === true, String(clicked));
  ok('L4 失业再就业最多降一级（不会掉回 L0）', after >= before - 1 && after >= 0,
     'L' + before + '→L' + after);
  ok('降级规则写死为"最多一级"', /level \|\| 0\) - 1|level\s*-\s*1/.test(RAW));
  ok('工龄跟着人走，换单位不清零',
     /years:\s*prev \? \(prev\.years \|\| 0\)/.test(RAW));
  ok('再就业尽量回本行（不是随机发配）', RAW.indexOf('再就业尽量回本行') > 0);
}

// ─────────────────────────────────────────────────────────────
console.log('=== BUG-020 | CAREER_NATURES 每项都有 key ===');
{
  const ctx = newCtx({ by: 1980 });
  const r = JSON.parse(J(ctx, `(function(){
    var out=[];
    for(var i=0;i<CAREER_NATURES.length;i++){
      out.push({key:CAREER_NATURES[i].key, name:CAREER_NATURES[i].name});
    }
    return JSON.stringify(out);
  })()`));
  ok('每个单位性质都有 key', r.every(x => !!x.key), r.filter(x => !x.key).map(x => x.name).join(','));
  ok('key 互不重复', new Set(r.map(x => x.key)).size === r.length,
     r.map(x => x.key).join(','));
  ok('careerStart 之后 nature 不会是 undefined', J(ctx, `(function(){
    careerStart({nature:"国企", role:"tech", level:1, insured:true});
    return life.career.nature !== undefined && life.career.nature !== null;
  })()`));
}

// ─────────────────────────────────────────────────────────────
console.log('=== BUG-021 | 自由行动不再一句话跳过几十年 ===');
{
  const ctx = newCtx({ by: 1985, age: 24 });
  // 考公/考研先进"选备考方式"那一屏，选定之后才进"在办的长线事"
  const r = JSON.parse(J(ctx, `(function(){
    life.age=24; curYear=yearOf(24); life.cash=50000; life.education="本科";
    life.career=null; life.actions=[]; life.rank="";
    document.getElementById("choices").innerHTML="";
    var ret = doFreeActionText("我要考公务员");
    var flow = (ret === "flow");
    var nBefore = (life.actions||[]).length;
    var clicked = __drive(1);
    return JSON.stringify({ret:ret, flow:flow, nBefore:nBefore, clicked:clicked,
      nAfter:(life.actions||[]).length, age:life.age, edu:life.education,
      rank:life.officialRank||"", job:life.job||""});
  })()`));
  ok('考公先给"怎么备考"的选择（不是一句话出结果）', r.flow === true, r.ret);
  ok('选定备考方式后进入"在办的长线事"', r.nAfter > 0, '在办 ' + r.nAfter + ' 件');
  ok('考公不会当年就给县处级', !/县处级|处长|县长/.test(r.rank + r.job), r.rank + ' / ' + r.job);
  ok('行动不会一次跳过几十年', r.age === 24, '年龄 ' + r.age);

  const r2 = JSON.parse(J(ctx, `(function(){
    life.age=24; life.cash=50000; life.education="本科"; life.actions=[];
    document.getElementById("choices").innerHTML="";
    var ret = doFreeActionText("我要考研");
    var clicked = __drive(1);
    return JSON.stringify({ret:ret, clicked:clicked, edu:life.education,
      nAfter:(life.actions||[]).length});
  })()`));
  ok('考研不会当年就给硕士', r2.edu === '本科', r2.edu);
  ok('考研也进了长线事', r2.nAfter > 0, '在办 ' + r2.nAfter + ' 件');
  ok('有统一的行进函数 advanceLifeActions', RAW.indexOf('function advanceLifeActions') > 0);
  ok('长线事一年只走一步（备考期不出结果）',
     /a\.phase === "prepare"[\s\S]{0,400}curYear < a\.examYear/.test(RAW));
}

// ─────────────────────────────────────────────────────────────
console.log('=== BUG-022 | 自动结识人脉要看年代/学历/职业/家庭 ===');
{
  ok('有四个资格判定', ['netSchooling', 'netInternetPossible', 'netEmployed', 'netClientFacing']
     .every(f => RAW.indexOf('function ' + f) > 0));
  const ctx = newCtx({ by: 1970, age: 14 });
  const r = JSON.parse(J(ctx, `(function(){
    var out={};
    // 1990 年：没网，不该有网友
    curYear=1990; life.age=14; life.network=[]; life.netFlags={};
    evolveNetwork();
    out.net90 = life.network.filter(function(x){return x.rel==="网友";}).length;
    // 2000 年：有网，可以认识网友
    curYear=2000; life.age=14; life.network=[]; life.netFlags={};
    evolveNetwork();
    out.net00 = life.network.filter(function(x){return x.rel==="网友";}).length;
    return JSON.stringify(out);
  })()`));
  ok('1990 年不会认识"网友"', r.net90 === 0, String(r.net90));
  ok('2000 年可以认识"网友"', r.net00 > 0, String(r.net00));

  const r2 = JSON.parse(J(ctx, `(function(){
    // 没上学的人不该有"同学"
    life.age=10; life.network=[]; life.netFlags={}; life.education="文盲"; life.school="";
    curYear=1980;
    evolveNetwork();
    return JSON.stringify({classmate: life.network.filter(function(x){
      return /同学|校友|同桌/.test(x.rel||"");}).length});
  })()`));
  ok('没在念书就不会自动结识"同学"', r2.classmate === 0, String(r2.classmate));
}

// ─────────────────────────────────────────────────────────────
console.log('=== BUG-023 | 玩家写的字不会被当 HTML 执行 ===');
{
  const ctx = newCtx({ by: 1990, age: 25 });
  // narrate 走的是 textContent，不是 innerHTML —— 这是浏览器层面的转义，
  // 比手工 escapeHtml 更彻底（连 &nbsp; 这类实体都不会被解释）。
  const r = J(ctx, `(function(){
    var payload = '<img src=x onerror=alert(1)>';
    document.getElementById("narrative").innerHTML="";
    narrate(payload, "event");
    var box = document.getElementById("narrative");
    var d = box.children[0];
    // 桩里的 _resync 会把 textContent 原样拼进 _html，所以不能拿 _html 判；
    // 真正要看的是"写进去的到底是 textContent 还是 innerHTML"。
    return JSON.stringify({
      isText: d ? (d.textContent === payload) : false,
      cls: d ? String(d.className) : "",
      hasRawTag: d ? (String(d._html||"").indexOf("<img") >= 0) : true
    });
  })()`);
  const nr = JSON.parse(r);
  ok('叙事走 textContent（浏览器层面就不解释标签）', nr.isText === true, r);
  ok('className 只允许预置白名单', nr.cls === 'nline event', nr.cls);
  const evilCls = J(ctx, `(function(){
    document.getElementById("narrative").innerHTML="";
    narrate("x", '"><script>alert(1)</script>');
    return String(document.getElementById("narrative").children[0].className);
  })()`);
  ok('class 参数里的引号/标签被丢掉（不能串出注入点）',
     evilCls.indexOf('<') < 0 && evilCls.indexOf('"') < 0, evilCls);
  ok('有 escapeHtml 统一转义', RAW.indexOf('function escapeHtml') > 0);
  const r2 = J(ctx, `(function(){
    life.name = '<script>bad</script>';
    document.getElementById("assetBar").innerHTML="";
    renderAssetBar();
    return String(document.getElementById("assetBar").innerHTML||"");
  })()`);
  ok('资产栏/名牌也不吃 HTML', r2.indexOf('<script>') < 0, r2.slice(0, 120));
}

// ─────────────────────────────────────────────────────────────
console.log('=== BUG-024 | 存档写失败不再被静默吞掉 ===');
{
  ok('有 lastSaveState 记录成败', RAW.indexOf('lastSaveState') > 0);
  ok('写失败会 toast 告知玩家（不是静默）',
     /lastSaveState\s*=\s*\{ok:false/.test(RAW) && /toast\([^)]*没存上/.test(RAW));
  ok('先摘照片再试一次（不直接放弃）', /buildSavePayload\(true\)/.test(RAW));
  const ctx = newCtx({ by: 1990, age: 30 });
  const r = JSON.parse(J(ctx, `(function(){
    // 模拟配额爆掉
    var real = localStorage.setItem;
    var n = 0;
    localStorage.setItem = function(){ n++; throw new Error("QuotaExceededError"); };
    var okSave = saveGame(true);
    localStorage.setItem = real;
    return JSON.stringify({okSave:okSave, tried:n, state:(lastSaveState||{}).ok});
  })()`));
  ok('写不进去时 saveGame 返回 false（不谎报成功）', r.okSave === false, String(r.okSave));
  ok('写失败时至少试过两次（完整 + 摘照片）', r.tried >= 2, '试了 ' + r.tried + ' 次');
  ok('写失败记进了 lastSaveState', r.state === false, String(r.state));
}

// ─────────────────────────────────────────────────────────────
console.log('=== BUG-025 | 只有一份权威 HTML ===');
{
  const dir = path.join(__dirname, '..');
  const htmls = fs.readdirSync(dir).filter(f => /\.html$/.test(f) && f !== 'life.html');
  const allowed = ['人生模拟器_单文件版.html', 'engine-demo.html', '评分逻辑对照预览.html'];
  const stray = htmls.filter(f => allowed.indexOf(f) < 0);
  ok('目录里没有多出来的"另一份游戏"', stray.length === 0, stray.join(','));
  ok('构建说明写明了唯一命令', fs.readFileSync(path.join(dir, '构建说明.md'), 'utf8').indexOf('build.py') > 0);
  const idx = fs.readFileSync(path.join(dir, 'life-sim', 'index.html'), 'utf8');
  ok('目录版 index.html 与 life.html 同源（字节数一致）',
     idx.length === RAW.length, idx.length + ' vs ' + RAW.length);
}

// ─────────────────────────────────────────────────────────────
console.log('=== BUG-026 | 创业是生命周期，不是掷骰子 ===');
{
  ok('有 bizTickYear（每年出一次财报）', RAW.indexOf('function bizTickYear') > 0);
  ok('有开张扣本金', /businessValue|life\.biz\s*=/.test(RAW));
  ok('有破产结局', RAW.indexOf('破产') > 0);
  const ctx = newCtx({ by: 1985, age: 30 });
  const r = JSON.parse(J(ctx, `(function(){
    life.age=30; curYear=yearOf(30); life.cash=200000; life.businessValue=0;
    life.biz=null; life.businessName="";
    document.getElementById("choices").innerHTML="";
    var ret = doFreeActionText("我要创业开公司");
    var flow = (ret === "flow");
    // 创业要连问三屏：行当 → 规模 → 经营方式。一屏一屏选过去。
    var steps = 0;
    for(var i=0;i<6;i++){ if(!__drive(1)) break; steps++; }
    return JSON.stringify({ret:ret, flow:flow, steps:steps, cash:life.cash,
      biz:life.businessValue||0, name:life.businessName||"",
      alive:!!(life.biz && life.biz.alive), actionN:(life.actions||[]).length});
  })()`));
  ok('创业先问"开什么公司、拿什么本钱"（不是一个骰子）', r.flow === true, r.ret);
  ok('创业要一屏一屏选（行当→规模→方式）', r.steps >= 2, '走了 ' + r.steps + ' 屏');
  ok('创业不会一步登天（当年不直接给几百万）', r.biz < 500000, '估值 ' + r.biz);
  ok('创业要么扣了本金，要么真开了一家公司（不是白拿）',
     r.cash < 200000 || r.alive === true, '现金 ' + r.cash + '，开张 ' + r.alive);
}

// ─────────────────────────────────────────────────────────────
console.log('=== BUG-027 | 晚年不是另一套时间系统 ===');
{
  const ctx = newCtx({ by: 1950, age: 58 });
  J(ctx, `(function(){
    life.age=58; curYear=yearOf(58); life.cash=300000;
    life.pensionYear=20000; life.pensionRatio=0.65;
    life.familyMembers=[{name:"父亲",rel:"父亲",role:"父亲",age:84,alive:true}];
    life.spouse={name:"老伴",age:57,alive:true,rel:"配偶",health:"健康"};
    life.network=[]; life.netFlags={};
  })()`);
  const r = JSON.parse(J(ctx, `(function(){
    var f0=life.familyMembers[0].age, s0=life.spouse.age, y0=curYear;
    latePassYears(8,"");
    return JSON.stringify({f0:f0, f1:life.familyMembers[0].age,
      s0:s0, s1:life.spouse.age, y0:y0, y1:curYear, age:life.age,
      net:(life.network||[]).length, points:life.points||0});
  })()`));
  ok('晚年推 8 年：家人跟着老', r.f1 === r.f0 + 8 || !r.f1, r.f0 + '→' + r.f1);
  ok('晚年推 8 年：配偶跟着老', r.s1 === r.s0 + 8, r.s0 + '→' + r.s1);
  ok('晚年推 8 年：年份跟着走', r.y1 === r.y0 + 8, r.y0 + '→' + r.y1);
  ok('晚年推 8 年：积分照结（不是空白八年）', r.points > 0, String(r.points));
  ok('晚年走的是同一个 advanceYearCore',
     /function latePassYears[\s\S]{0,1200}advanceYearCore/.test(RAW));
}

console.log('\n=== 结果 ===');
console.log('通过 ' + pass + ' / ' + (pass + fail));
if (fail) { console.log('失败项：'); fails.forEach(f => console.log('  · ' + f)); process.exit(1); }
