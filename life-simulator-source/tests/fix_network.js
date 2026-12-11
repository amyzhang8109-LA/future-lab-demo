// 自动结识人脉的资格判断回归测试
// 核心命题：年龄只决定"可能参与哪些活动"，不决定"一定认识什么人"。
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
  // 这一套测试只关心"谁被加进来"，把随机都不确定化
  vm.runInContext('Math.random = function(){ return 0.5; }', ctx);
  return ctx;
}
function run(ctx, e) { return vm.runInContext(e, ctx); }

function base(ctx, cfg) {
  run(ctx, 'life = {name:"测试",gender:"男",birthYear:1955,region:"县城",era:"",familyBg:"工薪",circle:"工薪",age:0,' +
    'education:"",school:"",schoolYear:"",schoolEnrolled:false,preschool:false,health:"健康",talent:"",cash:50000,' +
    'salaryYear:0,career:null,lastCareer:null,careerTrack:"",workYears:0,insuredYearsTotal:0,retired:false,' +
    'married:false,hasChild:false,childCount:0,childBirthAge:0,spouse:null,' +
    'network:[],netFlags:{},networkSeq:0,friends:[],familyMembers:[],property:[],businessValue:0,' +
    'history:[],portfolio:[],debt:[],lotteryTickets:[],interests:[],interestLog:[],certs:[],receivables:[],' +
    'corruptLog:[],pendingBacklash:[],firedEvents:{},marriedSibs:[],crypto:null,btcFuture:null,cryptoTrades:{},' +
    'actions:[],actionFails:{},points:0,studyEffort:0,grain:0,hungryYears:0,rustic:null,stayedRural:false,' +
    'hobbyArc:null,hobbySettled:false,moves:[],policy:{},pensionYear:0,pensionRatio:0,salaryWageMonth:0,' +
    'pensionWageMonth:0,stageStartAge:0,yearQueue:0,schoolYearIdx:0,stageIdx:0,stages:[],residence:"",hukou:""}');
  if (cfg) Object.keys(cfg).forEach(k => run(ctx, 'life.' + k + ' = ' + JSON.stringify(cfg[k])));
}
function tick(ctx, age) {
  run(ctx, 'life.age = ' + age + '; curYear = yearOf(' + age + '); evolveNetwork();');
}
function has(ctx, rel) {
  const arr = JSON.parse(run(ctx, 'JSON.stringify(life.network.map(function(p){return p.rel;}))'));
  return arr.indexOf(rel) >= 0;
}
function rels(ctx) {
  return JSON.parse(run(ctx, 'JSON.stringify(life.network.map(function(p){return p.rel;}))')).join(',');
}

console.log('\n=== 一、网友：得先有网 ===');

// 1955 年生，1969 年 14 岁 —— 1969 年的中国没有论坛
{
  const ctx = newCtx();
  base(ctx);
  tick(ctx, 14);
  ok('1969 年 14 岁不会认识网友', !has(ctx, '网友'), rels(ctx));
  ok('网友那张牌没有被消耗掉（flag 未占）', run(ctx, '!life.netFlags.w1'));
}

// 同一个人活到 1996 年 —— 这才会认识网友，且"认识年份"不能倒退成 1969
{
  const ctx = newCtx();
  base(ctx);
  tick(ctx, 14);
  tick(ctx, 41);           // 1955 + 41 = 1996
  ok('1996 年才认识网友', has(ctx, '网友'), rels(ctx));
  const since = JSON.parse(run(ctx, 'JSON.stringify(life.network.filter(function(p){return p.rel==="网友";}).map(function(p){return p.since;}))'));
  ok('网友的认识年份是 1996，不是 1969', since[0] === 1996, String(since[0]));
}

// 农村 + 1998 年：那年头上网得去县城网吧
{
  const ctx = newCtx();
  base(ctx, { region: '农村', birthYear: 1984 });
  tick(ctx, 14);           // 1998
  ok('1998 年农村 14 岁没有网友', !has(ctx, '网友'), rels(ctx));
}
// 农村 + 2010 年：手机上网普及了
{
  const ctx = newCtx();
  base(ctx, { region: '农村', birthYear: 1996 });
  tick(ctx, 14);           // 2010
  ok('2010 年农村也有网友', has(ctx, '网友'), rels(ctx));
}

console.log('\n=== 二、校友/导师：得真上过大学 ===');

// 高中学历、没上大学
{
  const ctx = newCtx();
  base(ctx, { birthYear: 1980, education: '高中', school: '普通高中' });
  tick(ctx, 19);  // 1999
  tick(ctx, 20);
  ok('没上大学不会有"校友"', !has(ctx, '校友'), rels(ctx));
  ok('没上大学不会有大学导师', !has(ctx, '师长') || JSON.parse(run(ctx, 'JSON.stringify(life.network.filter(function(p){return p.rel==="师长";}).map(function(p){return p.origin;}))')).every(o => String(o).indexOf('大学') < 0), rels(ctx));
}
// 本科
{
  const ctx = newCtx();
  base(ctx, { birthYear: 1980, education: '本科', school: '985' });
  tick(ctx, 19);
  tick(ctx, 20);
  ok('上过大学就有"校友"', has(ctx, '校友'), rels(ctx));
  ok('上过大学就有大学导师', has(ctx, '师长'), rels(ctx));
}

console.log('\n=== 三、社区干部：得真有个上学的孩子 ===');

// 没孩子
{
  const ctx = newCtx();
  base(ctx, { birthYear: 1970, hasChild: false, childCount: 0 });
  tick(ctx, 36);
  ok('没孩子不会认识社区干部', !has(ctx, '社区干部'), rels(ctx));
}
// 孩子还小（2 岁）
{
  const ctx = newCtx();
  base(ctx, { birthYear: 1970, hasChild: true, childCount: 1, childBirthAge: 34 });
  tick(ctx, 36);   // 孩子 2 岁
  ok('孩子才 2 岁，还不用上学，不会认识社区干部', !has(ctx, '社区干部'), rels(ctx));
}
// 孩子 8 岁
{
  const ctx = newCtx();
  base(ctx, { birthYear: 1970, hasChild: true, childCount: 1, childBirthAge: 28 });
  tick(ctx, 36);   // 孩子 8 岁
  ok('孩子上小学了，才会因为开证明认识社区干部', has(ctx, '社区干部'), rels(ctx));
}

console.log('\n=== 四、客户：得干客户型的活 ===');

// 技术岗
{
  const ctx = newCtx();
  base(ctx, { birthYear: 1980 });
  run(ctx, 'careerStart({nature:"民营",role:"tech",level:1,insured:true})');
  tick(ctx, 26);
  ok('技术岗不会"跑成第一个大客户"', !has(ctx, '客户'), rels(ctx));
}
// 销售岗
{
  const ctx = newCtx();
  base(ctx, { birthYear: 1980 });
  run(ctx, 'careerStart({nature:"民营",role:"sales",level:1,insured:true})');
  tick(ctx, 26);
  ok('销售岗会认识客户', has(ctx, '客户'), rels(ctx));
}
// 待业
{
  const ctx = newCtx();
  base(ctx, { birthYear: 1980, careerTrack: '待业' });
  tick(ctx, 23);
  ok('没工作不会有"同事"', !has(ctx, '同事'), rels(ctx));
}
// 有工作
{
  const ctx = newCtx();
  base(ctx, { birthYear: 1980 });
  run(ctx, 'careerStart({nature:"民营",role:"tech",level:1,insured:true})');
  tick(ctx, 23);
  ok('有工作才会有"同事"', has(ctx, '同事'), rels(ctx));
}

console.log('\n=== 五、律师：得手头有合同要审 ===');

{
  const ctx = newCtx();
  base(ctx, { birthYear: 1970, careerTrack: '待业' });
  tick(ctx, 33);
  ok('没单位没生意没房子，不会认识律师', !has(ctx, '律师'), rels(ctx));
}
{
  const ctx = newCtx();
  base(ctx, { birthYear: 1970 });
  run(ctx, 'careerStart({nature:"民营",role:"ops",level:2,insured:true})');
  tick(ctx, 33);
  ok('有单位就会认识律师', has(ctx, '律师'), rels(ctx));
}

console.log('\n=== 六、资格后补：条件齐了还能补上 ===');

// 技术岗 26 岁没客户；30 岁转销售，之后应该补上
{
  const ctx = newCtx();
  base(ctx, { birthYear: 1980 });
  run(ctx, 'careerStart({nature:"民营",role:"tech",level:1,insured:true})');
  tick(ctx, 26);
  ok('26 岁技术岗：没有客户', !has(ctx, '客户'), rels(ctx));
  run(ctx, 'careerMoveTo("民营","sales",2,"转岗")');
  tick(ctx, 30);
  ok('转销售后补上了客户这张牌', has(ctx, '客户'), rels(ctx));
}

console.log('\n=== 七、整体：一局下来人脉数量合理 ===');

{
  const ctx = newCtx();
  base(ctx, { birthYear: 1955, education: '本科', school: '985' });
  run(ctx, 'careerStart({nature:"民营",role:"sales",level:1,insured:true}); life.hasChild = true; life.childCount = 1; life.childBirthAge = 30;');
  for (let a = 5; a <= 60; a++) tick(ctx, a);
  const n = run(ctx, 'life.network.length');
  ok('60 年下来人脉没有爆表（<= 22）', n <= 22, String(n));
  ok('也不是一个人都没有（>= 8）', n >= 8, String(n));
  console.log('    人脉：' + rels(ctx));
}

console.log('\n=== 结果 ===');
console.log('通过 ' + pass + ' / ' + (pass + fail));
if (fail) { console.log('失败项：'); fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
