// 积分四轨（年度成长分 / 年度目标 / 里程碑成就 / 大事件结算）回归测试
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
    'education:"高中",school:"",schoolYear:"",schoolEnrolled:false,preschool:false,health:"健康",talent:"",cash:10000,' +
    'salaryYear:0,career:null,lastCareer:null,careerTrack:"",workYears:0,insuredYearsTotal:0,retired:false,' +
    'married:false,hasChild:false,childCount:0,childBirthAge:0,spouse:null,' +
    'network:[],netFlags:{},networkSeq:0,friends:[],familyMembers:[],property:[],businessValue:0,' +
    'history:[],portfolio:[],debt:[],lotteryTickets:[],lotteryHistory:[],interests:[],interestLog:[],certs:[],' +
    'receivables:[],corruptLog:[],pendingBacklash:[],firedEvents:{},marriedSibs:[],crypto:null,btcFuture:null,' +
    'cryptoTrades:{},actions:[],actionFails:{},actionFailYear:{},lifeline:null,pointsLog:[],achv:{},yearGoals:[],' +
    'yearSnap:null,yearGoalsDone:[],hadDebt:false,points:0,studyEffort:0,grain:0,hungryYears:0,rustic:null,' +
    'stayedRural:false,hobbyArc:null,hobbySettled:false,moves:[],policy:{},pensionYear:0,pensionRatio:0,' +
    'salaryWageMonth:0,pensionWageMonth:0,stageStartAge:0,yearQueue:0,schoolYearIdx:0,stageIdx:0,stages:[],' +
    'residence:"",hukou:"",parentsFund:null,replayIncome:null,stageBeginIncome:null,grandchildren:0,lateSick:false}');
  if (cfg) Object.keys(cfg).forEach(k => run(ctx, 'life.' + k + ' = ' + JSON.stringify(cfg[k])));
  run(ctx, 'curYear = yearOf(life.age);');
}

console.log('\n=== 一、统一入口 ===');

// 1. grantPoints 记账
{
  const ctx = newCtx(); base(ctx);
  run(ctx, 'grantPoints(50, "测试", "一笔测试分")');
  ok('积分加上了', run(ctx, 'life.points') === 50);
  ok('流水记了一笔', run(ctx, 'life.pointsLog.length') === 1);
  const e = JSON.parse(run(ctx, 'JSON.stringify(life.pointsLog[0])'));
  ok('流水里有来源', e.s === '测试', JSON.stringify(e));
  ok('流水里有年份和年龄', e.y === 2019 || typeof e.y === 'number');
  run(ctx, 'grantPoints(0, "测试"); grantPoints(-10, "测试")');
  ok('0 和负数不入账', run(ctx, 'life.points') === 50);
}

// 2. 流水有上限，不会把存档撑爆
{
  const ctx = newCtx(); base(ctx);
  run(ctx, 'for(var i=0;i<900;i++) grantPoints(1,"压测");');
  ok('流水条数被封顶', run(ctx, 'life.pointsLog.length') <= 500, String(run(ctx, 'life.pointsLog.length')));
  ok('但积分照常累加', run(ctx, 'life.points') === 900, String(run(ctx, 'life.points')));
}

console.log('\n=== 二、年度成长分 ===');

// 3. 各档位
{
  const ctx = newCtx(); base(ctx, { age: 20, schoolYear: '高二', health: '健康' });
  const p = run(ctx, 'grantYearPoints()');
  ok('学生健康年 15 分（5+3+4+3）', p === 15, String(p));

  base(ctx, { age: 35, schoolYear: '', health: '健康' });
  run(ctx, 'careerStart({nature:"民营",role:"tech",level:1,insured:true})');
  const p2 = run(ctx, 'grantYearPoints()');
  ok('上班健康年 13 分（5+5+3）', p2 === 13, String(p2));

  base(ctx, { age: 70, schoolYear: '', health: '亚健康', retired: true });
  const p3 = run(ctx, 'grantYearPoints()');
  ok('退休亚健康年 7 分（5+2）', p3 === 7, String(p3));
}

console.log('\n=== 三、里程碑成就 ===');

// 4. 一次性，不重复
{
  const ctx = newCtx(); base(ctx, { married: true });
  run(ctx, 'checkAchievements()');
  const p1 = run(ctx, 'life.points');
  ok('结婚解锁成就', run(ctx, '!!life.achv.marry') === true);
  ok('结婚至少给了 80 分', p1 >= 80, String(p1));
  run(ctx, 'checkAchievements(); checkAchievements();');
  ok('同一成就不会重复给分', run(ctx, 'life.points') === p1, String(run(ctx, 'life.points')));
}

// 5. 学历链
{
  const ctx = newCtx(); base(ctx, { education: '博士' });
  run(ctx, 'checkAchievements()');
  ok('博士一次性把高中/大学/本科/硕士/博士五档全解锁',
    !!run(ctx, 'life.achv.edu_senior && life.achv.edu_college && life.achv.edu_bachelor && life.achv.edu_master && life.achv.edu_phd'));
  ok('五档合计 60+140+100+220+320=840', run(ctx, 'life.points') === 840, String(run(ctx, 'life.points')));
}

// 6. 职级 / 工龄 / 社保
{
  const ctx = newCtx(); base(ctx, { age: 45 });
  run(ctx, 'careerStart({nature:"民营",role:"tech",level:4,insured:true}); life.career.years=22; life.workYears=22; life.insuredYearsTotal=16;');
  run(ctx, 'checkAchievements()');
  ok('做到总监解锁', run(ctx, '!!life.achv.lvl4') === true);
  ok('工龄十年解锁', run(ctx, '!!life.achv.work10') === true);
  ok('社保十五年解锁', run(ctx, '!!life.achv.insure15') === true);
  ok('高管没解锁（还没到 L5）', run(ctx, '!!life.achv.lvl5') === false);
}

// 7. 财富 + 还清债
{
  const ctx = newCtx(); base(ctx, { cash: 120000 });
  run(ctx, 'checkAchievements()');
  ok('总资产破十万解锁', run(ctx, '!!life.achv.asset10') === true);
  ok('破百万没解锁', run(ctx, '!!life.achv.asset100') === false);
  ok('没背过债就不给"还清债"成就', run(ctx, '!!life.achv.debt_free') === false);
}
{
  const ctx = newCtx(); base(ctx, { cash: 0 });
  run(ctx, 'life.debt=[{type:"欠款",principal:50000,rate:0.05,startYear:curYear}]; checkAchievements();');
  ok('背债时记下 hadDebt', run(ctx, 'life.hadDebt') === true);
  ok('背债时不给还清成就', run(ctx, '!!life.achv.debt_free') === false);
  run(ctx, 'life.debt=[]; checkAchievements();');
  ok('还清后解锁', run(ctx, '!!life.achv.debt_free') === true);
}

// 8. 成就总数与分值
{
  const ctx = newCtx(); base(ctx);
  ok('成就表有 30 项左右', run(ctx, 'ACHIEVEMENTS.length') >= 28, String(run(ctx, 'ACHIEVEMENTS.length')));
  const dup = JSON.parse(run(ctx, 'JSON.stringify((function(){var m={},d=[];for(var i=0;i<ACHIEVEMENTS.length;i++){if(m[ACHIEVEMENTS[i].key])d.push(ACHIEVEMENTS[i].key);m[ACHIEVEMENTS[i].key]=1;}return d;})())'));
  ok('成就 key 不重复', dup.length === 0, dup.join(','));
}

console.log('\n=== 四、年度目标 ===');

// 9. 抽两个不重复
{
  const ctx = newCtx(); base(ctx, { age: 35 });
  run(ctx, 'careerStart({nature:"民营",role:"tech",level:1,insured:true}); life.salaryYear=100000;');
  const gs = JSON.parse(run(ctx, 'JSON.stringify(pickYearGoals())'));
  ok('每年抽两件小事', gs.length === 2, String(gs.length));
  ok('两件事不重复', gs[0].key !== gs[1].key, gs.map(g => g.key).join(','));
  ok('每件事都带年初快照', !!gs[0].from && typeof gs[0].from.cash === 'number');
  ok('每件事都有可读文案', typeof gs[0].text === 'string' && gs[0].text.length > 0, gs[0] && gs[0].text);
}

// 10. 存钱目标结算
{
  const ctx = newCtx(); base(ctx, { age: 35, cash: 50000 });
  run(ctx, 'careerStart({nature:"民营",role:"tech",level:1,insured:true}); life.salaryYear=100000;');
  run(ctx, 'life.yearGoals=[{key:"save",text:"存钱",target:10000,from:{cash:50000,debt:0,net:0,study:0,health:"健康"}}]');
  run(ctx, 'life.cash = 65000; settleYearGoals();');
  ok('只有一件目标时不发连击奖励（+25）', run(ctx, 'life.points') === 25, String(run(ctx, 'life.points')));
  ok('目标标记为完成', run(ctx, 'life.yearGoals[0].done') === true);
}
{
  const ctx = newCtx(); base(ctx, { age: 35, cash: 50000 });
  run(ctx, 'life.yearGoals=[{key:"save",text:"存钱",target:10000,from:{cash:50000,debt:0,net:0,study:0,health:"健康"}}]');
  run(ctx, 'life.cash = 52000; settleYearGoals();');
  ok('没存够 → 不给分', run(ctx, 'life.points') === 0, String(run(ctx, 'life.points')));
}

// 11. 两件都做到有连击奖励
{
  const ctx = newCtx(); base(ctx, { age: 35, cash: 50000, studyEffort: 0 });
  run(ctx, 'life.yearGoals=[' +
    '{key:"save",text:"存钱",target:10000,from:{cash:50000,debt:0,net:0,study:0,health:"健康"}},' +
    '{key:"study",text:"学点东西",target:2,from:{cash:50000,debt:0,net:0,study:0,health:"健康"}}]');
  run(ctx, 'life.cash = 70000; life.studyEffort = 3; settleYearGoals();');
  ok('两件都做到 = 25+25+25 = 75', run(ctx, 'life.points') === 75, String(run(ctx, 'life.points')));
}
{
  const ctx = newCtx(); base(ctx, { age: 35, cash: 50000, studyEffort: 0 });
  run(ctx, 'life.yearGoals=[' +
    '{key:"save",text:"存钱",target:10000,from:{cash:50000,debt:0,net:0,study:0,health:"健康"}},' +
    '{key:"study",text:"学点东西",target:2,from:{cash:50000,debt:0,net:0,study:0,health:"健康"}}]');
  run(ctx, 'life.cash = 70000; settleYearGoals();');
  ok('只做到一件 = 25，没有连击奖励', run(ctx, 'life.points') === 25, String(run(ctx, 'life.points')));
}

// 12. 健康目标：生病不算过
{
  const ctx = newCtx(); base(ctx, { health: '健康' });
  run(ctx, 'life.yearGoals=[{key:"health",text:"身体没垮",target:0,from:{cash:0,debt:0,net:0,study:0,health:"健康"}}]');
  run(ctx, 'life.health="重病"; settleYearGoals();');
  ok('病倒了不算"身体没垮"', run(ctx, 'life.points') === 0, String(run(ctx, 'life.points')));
}

// 13. 目标池按人生阶段收窄
{
  const ctx = newCtx(); base(ctx, { age: 6 });
  const keys = JSON.parse(run(ctx, 'JSON.stringify((function(){var a=[];for(var k in YEAR_GOAL_DB){if(YEAR_GOAL_DB[k].avail())a.push(k);}return a;})())'));
  ok('6 岁不会抽到"存钱"', keys.indexOf('save') < 0, keys.join(','));
  ok('6 岁也不抽"读书"（还没上学）', keys.indexOf('study') < 0, keys.join(','));
}
{
  const ctx = newCtx(); base(ctx, { age: 35, cash: 0 });
  run(ctx, 'life.debt=[{type:"欠款",principal:100000,rate:0.05,startYear:curYear}]');
  const keys = JSON.parse(run(ctx, 'JSON.stringify((function(){var a=[];for(var k in YEAR_GOAL_DB){if(YEAR_GOAL_DB[k].avail())a.push(k);}return a;})())'));
  ok('有债时才会出现"还债"目标', keys.indexOf('debt') >= 0, keys.join(','));
}

console.log('\n=== 五、账簿与兜底 ===');

// 14. 账簿能打开
{
  const ctx = newCtx(); base(ctx, { age: 32 });
  run(ctx, 'grantPoints(100,"成就","测试"); grantPoints(13,"年度","在上班"); life.yearGoals=[{key:"save",text:"存下 2 万",target:20000,from:{cash:0,debt:0,net:0,study:0,health:"健康"}}];');
  let err = null;
  try { run(ctx, 'openPointsBook()'); } catch (e) { err = e.message; }
  ok('账簿能打开不报错', err === null, String(err));
  const body = String(ctx.__cache['pointsBookBody'].innerHTML);
  ok('账簿是浮层，不写进主叙事', String(ctx.__cache['narrative'].innerHTML).indexOf('积分账簿') < 0);
  ok('浮层已显示', run(ctx, '$("pointsHelp").classList.contains("hidden")') === false);
  ok('账簿里能看到来源汇总', body.indexOf('积分从哪儿来') >= 0 && body.indexOf('成就') >= 0, body.slice(0, 120));
  ok('账簿里能看到今年的两件小事', body.indexOf('今年定的两件小事') >= 0);
  ok('账簿里能看到成就墙', body.indexOf('里程碑成就') >= 0);
  ok('账簿里能看到最近流水', body.indexOf('最近十笔') >= 0);
}

// 15. 兜底四选项已换
{
  const ctx = newCtx(); base(ctx, { points: 900 });
  run(ctx, 'lifelineBuy()');
  const box = ctx.__cache['choices'];
  const txt = (box.children || []).map(c => String(c.textContent)).join('|');
  ok('选项里有男神', txt.indexOf('男神') >= 0, txt);
  ok('选项里有女神', txt.indexOf('女神') >= 0, txt);
  ok('选项里有白月光', txt.indexOf('白月光') >= 0, txt);
  ok('选项里有"一个朋友"', txt.indexOf('一个朋友') >= 0, txt);
  ok('旧选项已清掉', txt.indexOf('老同学') < 0 && txt.indexOf('远房亲戚') < 0, txt);
  run(ctx, 'lifelineSetWho("白月光")');
  ok('白月光的叙事接得住', String(run(ctx, 'lifelineWhoLine()')).indexOf('白月光') >= 0 || String(run(ctx, 'lifelineWhoLine()')).indexOf('最干净') >= 0);
}

console.log('\n=== 六、真跑一局，看积分够不够花 ===');

// 16. 用真实的年度循环跑完整人生，统计积分与成就
{
  const { installUiDriver } = require('./life_ui.js');
  const cfgs = [[1975, '县城', '小康'], [1990, '二线城市', '中产'], [2000, '一线城市', '中产']];
  const got = [];
  for (const [b, reg, fam] of cfgs) {
    const ctx = makeContext();
    vm.createContext(ctx);
    vm.runInContext(code, ctx);
    installUiDriver(ctx, 'first');
    vm.runInContext(`reset();life.startNode="x";life.birthYear=${b};life.era=yearToEra(${b});
     life.familyBg="${fam}";life.region="${reg}";life.gender="男";life.looks="普通";life.trait="坚韧";life.ambition="安稳";life.talent="凡人";
     life.age=0;life.education=initEducationForAge(0);curYear=yearOf(0);initStartLine();
     life.familyMembers=[];generateRandomFamily(${b});
     life.stages=ALL_STAGES.slice(); life.stageIdx=0; enterStage("童年");`, ctx);
    let err = null;
    try {
      for (let i = 0; i < 2500; i++) {
        if (vm.runInContext('life.ended===true || life.age>=80 || life.diedOfIllness===true || life.diedEarly===true', ctx)) break;
        vm.runInContext('__drive(1)', ctx);
      }
    } catch (e) { err = e.message; }
    const pts = vm.runInContext('life.points||0', ctx);
    const ac = vm.runInContext('Object.keys(life.achv||{}).length', ctx);
    const ag = vm.runInContext('life.age', ctx);
    got.push({ b, pts, ac, ag, err });
    console.log('    ' + b + ' ' + reg + '：' + ag + '岁　积分 ' + pts + '　成就 ' + ac + ' 项' + (err ? ('  ERR ' + err) : ''));
    ok(b + ' 局没有跑崩', err === null, String(err));
  }
  const avgPts = got.reduce((a, x) => a + x.pts, 0) / got.length;
  const avgA = got.reduce((a, x) => a + x.ac, 0) / got.length;
  ok('一辈子的积分在 1500–9000 之间（够花，也不是随便花）', avgPts >= 1500 && avgPts <= 9000, String(Math.round(avgPts)));
  ok('至少解锁 8 个成就', avgA >= 8, String(Math.round(avgA)));
  ok('能买得起兜底（600）', avgPts >= 600, String(Math.round(avgPts)));
}

console.log('\n=== 结果 ===');
console.log('通过 ' + pass + ' / ' + (pass + fail));
if (fail) { console.log('失败项：'); fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
