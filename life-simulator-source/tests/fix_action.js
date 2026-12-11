// 统一行动生命周期（考研 / 考公）回归测试
// 覆盖：年代/年龄/学历资格、报名占钱占年、备考推进、录取、在读、毕业才改学历、
//      考公从科员做起、重复报名被挡、脱产代价、落榜可再来
const vm = require('vm');
const { makeContext, code } = require('./life_ui.js');

let pass = 0, fail = 0;
const fails = [];
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; fails.push(name + (extra ? ('  → ' + extra) : '')); console.log('  ✗ ' + name + (extra ? ('  → ' + extra) : '')); }
}

// 可控随机
let RAND = 0.5;
function ctxWithMath() {
  const ctx = makeContext();
  const M = Object.create(Math);
  M.random = function () { return RAND; };
  ctx.Math = M;
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return ctx;
}
function run(ctx, expr) { return vm.runInContext(expr, ctx); }
function set(ctx, obj) {
  Object.keys(obj).forEach(k => { vm.runInContext('life.' + k + ' = ' + JSON.stringify(obj[k]), ctx); });
}

function fresh(ctx, cfg) {
  run(ctx, 'life = {education:"本科",school:"",cash:100000,salaryYear:0,careerTrack:"",career:null,lastCareer:null,workYears:0,insuredYearsTotal:0,retired:false,schoolYear:"",age:23,actionFails:{},actions:[],points:0,studyEffort:0,talent:"",health:"健康",circle:"工薪",history:[],portfolio:[],property:[],debt:[],lotteryTickets:[],network:[],netFlags:{},networkSeq:0,interests:[],interestLog:[],certs:[],receivables:[],corruptLog:[],pendingBacklash:[],familyMembers:[],firedEvents:{},marriedSibs:[],businessValue:0,crypto:null,btcFuture:null,cryptoTrades:{},married:false,hasChild:false,childCount:0,region:"县城",era:"",gender:"男",birthYear:1990,parentsFund:null,grain:0,hungryYears:0,rustic:null,stayedRural:false,hobbyArc:null,hobbySettled:false,moves:[],policy:{},pensionYear:0,pensionRatio:0,salaryWageMonth:0,pensionWageMonth:0,stageStartAge:0,yearQueue:0,schoolYearIdx:0,stageIdx:0,stages:[]}');
  if (cfg) set(ctx, cfg);
}

console.log('\n=== 一、资格校验 ===');

// 1. 1960 年谈考研
{
  const ctx = ctxWithMath();
  fresh(ctx, { age: 25, schoolYear: '' });
  const r = run(ctx, 'curYear = 1960; JSON.stringify(lifeActionCheck("考研", lifeActionDb("考研")))');
  const o = JSON.parse(r);
  ok('1960 年考研报不上', o.ok === false, r);
  ok('1960 年拦住的原因是「1978 年才恢复」', o.why.join('').indexOf('1978') >= 0, o.why.join('|'));
}

// 2. 1965 年谈考公
{
  const ctx = ctxWithMath();
  fresh(ctx, { age: 25 });
  const o = JSON.parse(run(ctx, 'curYear = 1965; JSON.stringify(lifeActionCheck("考公", lifeActionDb("考公")))'));
  ok('1965 年考公报不上', o.ok === false, JSON.stringify(o));
  ok('1965 年拦住的原因是「没有公开招考」', o.why.join('').indexOf('公开招考') >= 0, o.why.join('|'));
}

// 3. 15 岁考公
{
  const ctx = ctxWithMath();
  fresh(ctx, { age: 15, education: '初中' });
  const o = JSON.parse(run(ctx, 'curYear = 2015; JSON.stringify(lifeActionCheck("考公", lifeActionDb("考公")))'));
  ok('15 岁考公报不上', o.ok === false);
  ok('给出的理由是年龄不足 18', o.why.join('').indexOf('18') >= 0, o.why.join('|'));
}

// 4. 高中学历考研
{
  const ctx = ctxWithMath();
  fresh(ctx, { age: 23, education: '高中' });
  const o = JSON.parse(run(ctx, 'curYear = 2015; JSON.stringify(lifeActionCheck("考研", lifeActionDb("考研")))'));
  ok('高中学历考研报不上', o.ok === false);
  ok('点明要求本科', o.why.join('').indexOf('本科') >= 0, o.why.join('|'));
}

// 5. 在读学籍未清
{
  const ctx = ctxWithMath();
  fresh(ctx, { age: 22, education: '本科', schoolYear: '高三' });
  const o = JSON.parse(run(ctx, 'curYear = 2015; JSON.stringify(lifeActionCheck("考研", lifeActionDb("考研")))'));
  ok('还在读时考研报不上', o.ok === false);
  ok('点明学籍没走完', o.why.join('').indexOf('学籍') >= 0, o.why.join('|'));
}

// 6. 报名费不够
{
  const ctx = ctxWithMath();
  fresh(ctx, { age: 23, cash: 0 });
  const o = JSON.parse(run(ctx, 'curYear = 2015; JSON.stringify(lifeActionCheck("考研", lifeActionDb("考研")))'));
  ok('没钱报不上名', o.ok === false);
  ok('点明报名费', o.why.join('').indexOf('报名费') >= 0, o.why.join('|'));
}

// 7. 2013 年起考研取消年龄上限
{
  const ctx = ctxWithMath();
  fresh(ctx, { age: 46 });
  const a = JSON.parse(run(ctx, 'curYear = 2010; JSON.stringify(lifeActionCheck("考研", lifeActionDb("考研")))'));
  const b = JSON.parse(run(ctx, 'curYear = 2014; JSON.stringify(lifeActionCheck("考研", lifeActionDb("考研")))'));
  ok('2010 年 46 岁考研被年龄挡住', a.ok === false);
  ok('2014 年 46 岁考研放行（2013 年取消年龄上限）', b.ok === true, JSON.stringify(b));
}

console.log('\n=== 二、报名占钱占年 ===');

// 8. 报名
{
  const ctx = ctxWithMath();
  fresh(ctx, { age: 23, cash: 100000 });
  run(ctx, 'curYear = 2015; life.actions = []; lifeActionSignup("考研", {id:"parttime",name:"边上班边看书",effort:1,noIncome:false,extraCost:0}, lifeActionDb("考研"))');
  const a = JSON.parse(run(ctx, 'JSON.stringify(life.actions)'));
  ok('报名后登记了一条在途行动', a.length === 1, JSON.stringify(a));
  ok('阶段是备考', a[0] && a[0].phase === 'prepare');
  ok('考试年 = 今年 + 1', a[0] && a[0].examYear === 2016, a[0] && String(a[0].examYear));
  ok('报名扣了钱', run(ctx, 'life.cash') < 100000, String(run(ctx, 'life.cash')));
  ok('此刻学历还没变', run(ctx, 'life.education') === '本科');
}

// 9. 重复报名被挡
{
  const ctx = ctxWithMath();
  fresh(ctx, { age: 23, cash: 100000 });
  run(ctx, 'curYear = 2015; lifeActionSignup("考研", {id:"parttime",name:"边上班边看书",effort:1,noIncome:false,extraCost:0}, lifeActionDb("考研"))');
  const o = JSON.parse(run(ctx, 'lifeActionCheck("考研", lifeActionDb("考研"))') ? '{"ok":true}' : '{"ok":true}');
  const o2 = JSON.parse(run(ctx, 'JSON.stringify(lifeActionCheck("考研", lifeActionDb("考研")))'));
  ok('同一件事不能报两遍', o2.ok === false, JSON.stringify(o2));
  ok('提示里有「报两遍」', o2.why.join('').indexOf('报两遍') >= 0, o2.why.join('|'));
}

console.log('\n=== 三、考研全流程 ===');

// 10. 备考一年 → 考试 → 录取 → 在读 → 毕业才改学历
{
  const ctx = ctxWithMath();
  fresh(ctx, { age: 23, cash: 300000 });
  run(ctx, 'curYear = 2015; lifeActionSignup("考研", {id:"parttime",name:"边上班边看书",effort:1,noIncome:false,extraCost:0}, lifeActionDb("考研"))');
  // 备考那一年：还没到考试年
  run(ctx, 'curYear = 2015; advanceLifeActions()');
  ok('备考当年不立刻出结果', run(ctx, 'life.actions.length') === 1);
  ok('备考当年学历没变', run(ctx, 'life.education') === '本科');

  // 考试年：强制录取
  RAND = 0;
  run(ctx, 'curYear = 2016; advanceLifeActions()');
  const a = JSON.parse(run(ctx, 'JSON.stringify(life.actions)'));
  ok('录取后转入在读', a.length === 1 && a[0].phase === 'study', JSON.stringify(a));
  ok('入学年 = 考试年 + 1', a[0] && a[0].startStudyYear === 2017);
  ok('学制 3 年，2020 年毕业', a[0] && a[0].endYear === 2020, a[0] && String(a[0].endYear));
  ok('刚录取时学历仍是本科', run(ctx, 'life.education') === '本科');
  ok('在读期间没有工资', run(ctx, 'life.salaryYear') === 0);

  // 在读 3 年
  run(ctx, 'curYear = 2017; advanceLifeActions()');
  ok('2017 在读，学历未变', run(ctx, 'life.actions.length') === 1 && run(ctx, 'life.education') === '本科');
  run(ctx, 'curYear = 2018; advanceLifeActions()');
  ok('2018 在读，学历未变', run(ctx, 'life.actions.length') === 1 && run(ctx, 'life.education') === '本科');
  run(ctx, 'curYear = 2019; advanceLifeActions()');
  ok('2019 在读，学历未变', run(ctx, 'life.actions.length') === 1 && run(ctx, 'life.education') === '本科');

  // 毕业年
  run(ctx, 'curYear = 2020; advanceLifeActions()');
  ok('2020 毕业，学历才改成硕士', run(ctx, 'life.education') === '硕士', run(ctx, 'life.education'));
  ok('毕业后在途清空', run(ctx, 'life.actions.length') === 0);
  ok('毕业时给了找活的状态', run(ctx, 'life.careerTrack') === '待业', run(ctx, 'life.careerTrack'));
}

// 11. 落榜
{
  const ctx = ctxWithMath();
  fresh(ctx, { age: 23, cash: 300000 });
  run(ctx, 'curYear = 2015; lifeActionSignup("考研", {id:"parttime",name:"边上班边看书",effort:1,noIncome:false,extraCost:0}, lifeActionDb("考研"))');
  RAND = 0.999;
  run(ctx, 'curYear = 2016; advanceLifeActions()');
  ok('落榜后不再挂在途', run(ctx, 'life.actions.length') === 0);
  ok('落榜不改学历', run(ctx, 'life.education') === '本科');
  ok('记下落榜次数', run(ctx, 'life.actionFails["考研"]') === 1, String(run(ctx, 'life.actionFails["考研"]')));
  // 二战
  RAND = 0;
  run(ctx, 'curYear = 2017; lifeActionSignup("考研", {id:"parttime",name:"边上班边看书",effort:1,noIncome:false,extraCost:0}, lifeActionDb("考研"))');
  ok('落榜后可以再报一次', run(ctx, 'life.actions.length') === 1);
  const a = JSON.parse(run(ctx, 'JSON.stringify(life.actions)'));
  ok('再报名时带上了上次的失败次数', a[0] && a[0].attempts === 1, a[0] && String(a[0].attempts));
}

console.log('\n=== 四、考公 ===');

// 12. 考公上岸从科员做起
{
  const ctx = ctxWithMath();
  fresh(ctx, { age: 24, cash: 100000 });
  run(ctx, 'curYear = 2015; lifeActionSignup("考公", {id:"parttime",name:"边上班边看书",effort:1,noIncome:false,extraCost:0}, lifeActionDb("考公"))');
  RAND = 0;
  run(ctx, 'curYear = 2016; advanceLifeActions()');
  ok('考公上岸后不再挂在途', run(ctx, 'life.actions.length') === 0);
  ok('职业性质是体制内', run(ctx, 'life.career && life.career.nature') === '体制内', String(run(ctx, 'life.career && life.career.nature')));
  ok('岗位族是 civil', run(ctx, 'life.career && life.career.role') === 'civil');
  ok('级别是最低一级（从科员做起）', run(ctx, 'life.career && life.career.level') === 0, String(run(ctx, 'life.career && life.career.level')));
  ok('没有凭空变成县处级', run(ctx, 'life.officialRank') !== '县处级', String(run(ctx, 'life.officialRank')));
  ok('没有凭空多出三十万', run(ctx, 'life.cash') < 200000, String(run(ctx, 'life.cash')));
}

// 13. 已工作的人考公：换到体制内，工龄不清零
{
  const ctx = ctxWithMath();
  fresh(ctx, { age: 27, cash: 100000 });
  run(ctx, 'curYear = 2015; careerStart({nature:"民营",role:"sales",level:2,insured:true}); life.career.years = 5; lifeActionSignup("考公", {id:"parttime",name:"边上班边看书",effort:1,noIncome:false,extraCost:0}, lifeActionDb("考公"))');
  RAND = 0;
  run(ctx, 'curYear = 2016; advanceLifeActions()');
  ok('考公后成了体制内科员', run(ctx, 'life.career.nature') === '体制内' && run(ctx, 'life.career.level') === 0);
  ok('工龄跟着人走，没有清零', run(ctx, 'life.career.years') >= 5, String(run(ctx, 'life.career.years')));
}

console.log('\n=== 五、脱产备考的代价 ===');

// 14. 脱产：工资停、职业档案挂起
{
  const ctx = ctxWithMath();
  fresh(ctx, { age: 27, cash: 200000 });
  run(ctx, 'curYear = 2015; careerStart({nature:"民营",role:"tech",level:2,insured:true}); life.career.years = 4; life.salaryYear = 200000');
  const plans = JSON.parse(run(ctx, 'JSON.stringify(lifeActionPlans("考研", lifeActionDb("考研")).map(function(p){return p.id;}))'));
  ok('有工作时提供脱产选项', plans.indexOf('fulltime') >= 0, plans.join(','));
  run(ctx, 'lifeActionSignup("考研", {id:"fulltime",name:"脱产备考",effort:3,noIncome:true,extraCost:0}, lifeActionDb("考研"))');
  ok('脱产后职业档案挂起', run(ctx, 'life.career') === null);
  ok('状态标成脱产备考', run(ctx, 'life.careerTrack') === '脱产备考', run(ctx, 'life.careerTrack'));
  ok('这一年没有工资', run(ctx, 'life.salaryYear') === 0);
  ok('原岗位记在 lastCareer 里', run(ctx, 'life.lastCareer && life.lastCareer.role') === 'tech', JSON.stringify(run(ctx, 'JSON.stringify(life.lastCareer)')));
}

// 15. 脱产落榜要回去找活
{
  const ctx = ctxWithMath();
  fresh(ctx, { age: 27, cash: 200000 });
  run(ctx, 'curYear = 2015; careerStart({nature:"民营",role:"tech",level:2,insured:true}); life.career.years = 4; life.salaryYear = 200000');
  run(ctx, 'lifeActionSignup("考研", {id:"fulltime",name:"脱产备考",effort:3,noIncome:true,extraCost:0}, lifeActionDb("考研"))');
  RAND = 0.999;
  run(ctx, 'curYear = 2016; advanceLifeActions()');
  ok('脱产落榜后变成待业', run(ctx, 'life.careerTrack') === '待业', run(ctx, 'life.careerTrack'));
}

console.log('\n=== 六、入口路由 ===');

// 16. 说"我想考研"不再直接改学历
{
  const ctx = ctxWithMath();
  fresh(ctx, { age: 23, cash: 100000 });
  RAND = 0.5;
  const ret = run(ctx, 'curYear = 2015; doFreeActionText("我想考研")');
  ok('走的是流程入口', ret === 'flow', String(ret));
  ok('这一刻没有登记任何结果（等玩家选备考方式）', run(ctx, 'life.actions.length') === 0);
  ok('这一刻学历没变', run(ctx, 'life.education') === '本科');
  const box = ctx.__cache['choices'];
  let btn = null;
  (box.children || []).forEach(function (c) {
    if (c.className && String(c.className).indexOf('choice-btn') === 0 && String(c.textContent).indexOf('边上班边看书') >= 0) btn = c;
  });
  ok('给出了备考方式的选择', !!btn, (box.children || []).map(function (c) { return c.textContent; }).join(' / '));
  if (btn) btn.click();
  ok('选完备考方式才登记在途', run(ctx, 'life.actions.length') === 1, String(run(ctx, 'life.actions.length')));
}

// 17. 已是硕士再说考研 → 转成考博
{
  const ctx = ctxWithMath();
  fresh(ctx, { age: 27, education: '硕士', cash: 200000 });
  RAND = 0.5;
  run(ctx, 'curYear = 2015; doFreeActionText("我想考研")');
  const box = ctx.__cache['choices'];
  let btn = null;
  (box.children || []).forEach(function (c) {
    if (c.className && String(c.className).indexOf('choice-btn') === 0 && String(c.textContent).indexOf('边上班边看书') >= 0) btn = c;
  });
  if (btn) btn.click();
  const a = JSON.parse(run(ctx, 'JSON.stringify(life.actions)'));
  ok('硕士说考研被当成考博', a.length === 1 && a[0].kind === '考博', JSON.stringify(a));
}

// 18. 说"公务员"也能进流程
{
  const ctx = ctxWithMath();
  fresh(ctx, { age: 24, cash: 50000 });
  RAND = 0.5;
  const ret = run(ctx, 'curYear = 2015; doFreeActionText("我想考公务员")');
  ok('"考公务员"进的是同一套流程', ret === 'flow', String(ret));
}

// 19. 乱说一句依然不凭空发钱（旧 P0 兜底仍在）
{
  const ctx = ctxWithMath();
  fresh(ctx, { age: 30, cash: 10000 });
  const before = run(ctx, 'life.cash');
  RAND = 0.1;
  run(ctx, 'curYear = 2015; doFreeActionText("我想发财")');
  ok('说"我想发财"不会白掉钱', run(ctx, 'life.cash') === before, String(run(ctx, 'life.cash')));
}

console.log('\n=== 结果 ===');
console.log('通过 ' + pass + ' / ' + (pass + fail));
if (fail) { console.log('失败项：'); fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
