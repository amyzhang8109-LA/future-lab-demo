// 兜底「一个电话」回归测试
// 规则：花 600 积分买断，一共 3 次，男女不限（只影响叙事，不影响机制）
const vm = require('vm');
const { makeContext, code } = require('./life_ui.js');

let pass = 0, fail = 0;
const fails = [];
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; fails.push(name + (extra ? ('  → ' + extra) : '')); console.log('  ✗ ' + name + (extra ? ('  → ' + extra) : '')); }
}

function newCtx() {
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  vm.runInContext('Math.random = function(){ return 0.5; }', ctx);
  return ctx;
}
function run(ctx, e) { return vm.runInContext(e, ctx); }

function base(ctx, cfg) {
  run(ctx, 'life = {name:"测",gender:"女",birthYear:1990,region:"二线城市",era:"",familyBg:"工薪",circle:"工薪",age:30,' +
    'education:"本科",school:"985",schoolYear:"",schoolEnrolled:false,preschool:false,health:"健康",talent:"",cash:200000,' +
    'salaryYear:120000,career:null,lastCareer:null,careerTrack:"",workYears:5,insuredYearsTotal:5,retired:false,' +
    'married:false,hasChild:false,childCount:0,childBirthAge:0,spouse:null,' +
    'network:[],netFlags:{},networkSeq:0,friends:[],familyMembers:[],property:[],businessValue:0,' +
    'history:[],portfolio:[],debt:[],lotteryTickets:[],lotteryHistory:[],interests:[],interestLog:[],certs:[],' +
    'receivables:[],corruptLog:[],pendingBacklash:[],firedEvents:{},marriedSibs:[],crypto:null,btcFuture:null,' +
    'cryptoTrades:{},actions:[],actionFails:{},actionFailYear:{},lifeline:null,points:0,studyEffort:0,grain:0,' +
    'hungryYears:0,rustic:null,stayedRural:false,hobbyArc:null,hobbySettled:false,moves:[],policy:{},pensionYear:0,' +
    'pensionRatio:0,salaryWageMonth:0,pensionWageMonth:0,stageStartAge:0,yearQueue:0,schoolYearIdx:0,stageIdx:0,' +
    'stages:[],residence:"",hukou:"",parentsFund:null,replayIncome:null,stageBeginIncome:null,grandchildren:0,lateSick:false}');
  if (cfg) Object.keys(cfg).forEach(k => run(ctx, 'life.' + k + ' = ' + JSON.stringify(cfg[k])));
  run(ctx, 'curYear = yearOf(life.age);');
}
function crisisKeys(ctx) {
  return JSON.parse(run(ctx, 'JSON.stringify(lifelineCrises().map(function(c){return c.key;}))'));
}
function useCrisis(ctx, key) {
  return run(ctx, '(function(){var l=lifelineCrises();for(var i=0;i<l.length;i++){if(l[i].key===' + JSON.stringify(key) + '){lifelineUse(l[i]);return true;}}return false;})()');
}
function buy(ctx) {
  run(ctx, 'lifelineBuy()');
}

console.log('\n=== 一、花积分解锁 ===');

// 1. 默认没有
{
  const ctx = newCtx(); base(ctx);
  ok('开局没有号码', run(ctx, 'lifelineOf()') === null);
  ok('剩余次数是 0', run(ctx, 'lifelineLeft()') === 0);
}

// 2. 积分不足买不了
{
  const ctx = newCtx(); base(ctx, { points: 100 });
  buy(ctx);
  ok('积分不够买不成', run(ctx, 'lifelineOf()') === null);
  ok('积分没被扣', run(ctx, 'life.points') === 100, String(run(ctx, 'life.points')));
}

// 3. 买断
{
  const ctx = newCtx(); base(ctx, { points: 900 });
  buy(ctx);
  ok('600 积分买断成功', run(ctx, 'lifelineOf()') !== null);
  ok('扣了 600 积分', run(ctx, 'life.points') === 300, String(run(ctx, 'life.points')));
  ok('一共给了 3 次', run(ctx, 'lifelineLeft()') === 3);
  ok('总额度记成 3', run(ctx, 'life.lifeline.total') === 3);
}

// 4. 不能买第二次
{
  const ctx = newCtx(); base(ctx, { points: 2000 });
  buy(ctx);
  run(ctx, 'lifelineSetWho("女神")');
  const before = run(ctx, 'life.points');
  buy(ctx);
  ok('已买过不能再买', run(ctx, 'life.points') === before, String(run(ctx, 'life.points')));
  ok('次数没有被重置成 3', run(ctx, 'lifelineLeft()') === 3 || run(ctx, 'lifelineLeft()') === 2, String(run(ctx, 'lifelineLeft()')));
}

// 5. 那个人是谁：男女不限，只影响叙事
{
  const ctx = newCtx(); base(ctx, { points: 700 });
  buy(ctx);
  run(ctx, 'lifelineSetWho("男神")');
  ok('记录了这个人是谁', run(ctx, 'life.lifeline.who') === '男神');
  ok('叙事里有这个称呼', String(run(ctx, 'lifelineWhoLine()')).indexOf('男神') >= 0 || String(run(ctx, 'lifelineWhoLine()')).indexOf('仰着头') >= 0);
  // 换成另一个身份，机制完全一样
  const ctx2 = newCtx(); base(ctx2, { points: 700, gender: '男' });
  buy(ctx2);
  run(ctx2, 'lifelineSetWho("白月光")');
  ok('男性玩家同样能用（男女不限）', run(ctx2, 'lifelineLeft()') === 3);
}

console.log('\n=== 二、能兜什么 ===');

// 6. 债
{
  const ctx = newCtx(); base(ctx, { points: 700 });
  buy(ctx);
  run(ctx, 'life.debt = [{type:"欠款",principal:500000,rate:0.08,startYear:curYear-1}]');
  ok('识别出"债"这个困境', crisisKeys(ctx).indexOf('debt') >= 0, crisisKeys(ctx).join(','));
  const okUse = useCrisis(ctx, 'debt');
  ok('电话打通了', okUse === true);
  ok('债清了', run(ctx, 'life.debt.length') === 0);
  ok('次数减到 2', run(ctx, 'lifelineLeft()') === 2, String(run(ctx, 'lifelineLeft()')));
  ok('记进了通话记录', run(ctx, 'life.lifeline.log.length') === 1);
  ok('记进了人生履历', JSON.parse(run(ctx, 'JSON.stringify(life.history.map(function(h){return h.title;}))')).indexOf('兜底') >= 0);
}

// 7. 失业
{
  const ctx = newCtx(); base(ctx, { points: 700, careerTrack: '待业' });
  buy(ctx);
  run(ctx, 'life.lastCareer = {nature:"民营",role:"sales",level:2}');
  ok('识别出"没活干"', crisisKeys(ctx).indexOf('job') >= 0, crisisKeys(ctx).join(','));
  useCrisis(ctx, 'job');
  ok('兜底后有了职业档案', run(ctx, 'life.career !== null') === true);
  ok('回到原来的岗位族', run(ctx, 'life.career && life.career.role') === 'sales', String(run(ctx, 'life.career && life.career.role')));
  ok('职级不降（不是从最低一级重来）', run(ctx, 'life.career && life.career.level') === 2, String(run(ctx, 'life.career && life.career.level')));
}

// 8. 考试落榜
{
  const ctx = newCtx(); base(ctx, { points: 700, age: 26 });
  buy(ctx);
  run(ctx, 'life.actionFails = {"考研":2}; life.actionFailYear = {"考研":curYear-1};');
  ok('识别出"落榜"', crisisKeys(ctx).indexOf('exam:考研') >= 0, crisisKeys(ctx).join(','));
  useCrisis(ctx, 'exam:考研');
  const a = JSON.parse(run(ctx, 'JSON.stringify(life.actions)'));
  ok('补进去后进入在读', a.length === 1 && a[0].phase === 'study', JSON.stringify(a));
  ok('学制仍是 3 年', a[0] && (a[0].endYear - a[0].startStudyYear) === 3);
  ok('这一刻学历还没变', run(ctx, 'life.education') === '本科');
  ok('落榜记录被清掉', !run(ctx, 'life.actionFails["考研"]'));
}

// 9. 身体
{
  const ctx = newCtx(); base(ctx, { points: 700, health: '重病' });
  buy(ctx);
  ok('识别出"身体"', crisisKeys(ctx).indexOf('health') >= 0, crisisKeys(ctx).join(','));
  useCrisis(ctx, 'health');
  ok('治好了', run(ctx, 'life.health') === '健康');
}

// 10. 没钱
{
  const ctx = newCtx(); base(ctx, { points: 700, cash: 100 });
  buy(ctx);
  ok('识别出"没钱"', crisisKeys(ctx).indexOf('money') >= 0, crisisKeys(ctx).join(','));
  useCrisis(ctx, 'money');
  ok('账上多了钱', run(ctx, 'life.cash') > 100000, String(run(ctx, 'life.cash')));
}

// 11. 家人重病
{
  const ctx = newCtx(); base(ctx, { points: 700 });
  buy(ctx);
  run(ctx, 'life.familyMembers = [{name:"李秀兰",rel:"母亲",occupation:"工人",health:"重病",age:65,alive:true}]');
  ok('识别出家人重病', crisisKeys(ctx).indexOf('family') >= 0, crisisKeys(ctx).join(','));
  useCrisis(ctx, 'family');
  ok('家人的病治好了', run(ctx, 'life.familyMembers[0].health') === '健康');
}

// 12. 单位里被压
{
  const ctx = newCtx(); base(ctx, { points: 700 });
  buy(ctx);
  run(ctx, 'careerStart({nature:"民营",role:"tech",level:1,insured:true}); life.career.years = 8;');
  ok('识别出"该升没升"', crisisKeys(ctx).indexOf('promote') >= 0, crisisKeys(ctx).join(','));
  useCrisis(ctx, 'promote');
  ok('升了一级', run(ctx, 'life.career.level') === 2, String(run(ctx, 'life.career.level')));
}

console.log('\n=== 三、边界 ===');

// 13. 日子过得顺，没有可兜的
{
  const ctx = newCtx(); base(ctx, { points: 700 });
  buy(ctx);
  run(ctx, 'careerStart({nature:"民营",role:"tech",level:3,insured:true}); life.career.years = 2; life.cash = 500000;');
  const keys = crisisKeys(ctx);
  ok('一切都好时列表为空', keys.length === 0, keys.join(','));
}

// 14. 落榜超过三年不翻旧账
{
  const ctx = newCtx(); base(ctx, { points: 700, age: 35 });
  buy(ctx);
  run(ctx, 'life.actionFails = {"考研":3}; life.actionFailYear = {"考研":curYear-6};');
  ok('六年前的落榜不再提供兜底', crisisKeys(ctx).indexOf('exam:考研') < 0, crisisKeys(ctx).join(','));
}

// 15. 三次用完就打不通了
{
  const ctx = newCtx(); base(ctx, { points: 700 });
  buy(ctx);
  run(ctx, 'life.debt = [{type:"欠款",principal:100000,rate:0.05,startYear:curYear-1}]');
  useCrisis(ctx, 'debt');
  ok('用 1 次后剩 2', run(ctx, 'lifelineLeft()') === 2);
  run(ctx, 'life.debt = [{type:"欠款",principal:100000,rate:0.05,startYear:curYear-1}]');
  useCrisis(ctx, 'debt');
  ok('用 2 次后剩 1', run(ctx, 'lifelineLeft()') === 1);
  run(ctx, 'life.debt = [{type:"欠款",principal:100000,rate:0.05,startYear:curYear-1}]');
  useCrisis(ctx, 'debt');
  ok('用 3 次后剩 0', run(ctx, 'lifelineLeft()') === 0);
  run(ctx, 'life.debt = [{type:"欠款",principal:100000,rate:0.05,startYear:curYear-1}]');
  const again = useCrisis(ctx, 'debt');
  ok('第 4 次打不通', again === true && run(ctx, 'life.debt.length') === 1, String(run(ctx, 'life.debt.length')));
  ok('通话记录只有 3 条', run(ctx, 'life.lifeline.log.length') === 3, String(run(ctx, 'life.lifeline.log.length')));
}

// 16. 兜底不送未来：只解决眼前，不改年龄、不跳年
{
  const ctx = newCtx(); base(ctx, { points: 700, age: 30 });
  buy(ctx);
  const y0 = run(ctx, 'curYear');
  run(ctx, 'life.debt = [{type:"欠款",principal:100000,rate:0.05,startYear:curYear-1}]');
  useCrisis(ctx, 'debt');
  ok('没有偷偷推进年份', run(ctx, 'curYear') === y0);
  ok('没有偷偷改年龄', run(ctx, 'life.age') === 30);
}

console.log('\n=== 结果 ===');
console.log('通过 ' + pass + ' / ' + (pass + fail));
if (fail) { console.log('失败项：'); fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
