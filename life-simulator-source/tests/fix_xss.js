// HTML 注入（XSS）回归（问题5）
// 规则：玩家写进去的字，永远只能是字。
//   ① 叙事区走 textContent，任何标签都不会被当标签解析
//   ② 必须拼 HTML 的地方（按钮、侧栏、图谱、履历、结局摘要）一律先转义
//   ③ escapeHtml 连引号一起转 —— 有些位置是拼进属性里的
const vm = require('vm');
const { makeContext, code } = require('./life_ui.js');

let pass = 0, fail = 0;
const fails = [];
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; fails.push(name + (extra ? ('  → ' + extra) : '')); console.log('  ✗ ' + name + (extra ? ('  → ' + extra) : '')); }
}

const XSS = '<img src=x onerror=alert(1)>';
const QUOTE = '" onmouseover="alert(1)" x="';

function newCtx() {
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  vm.runInContext('Math.random = function(){ return 0.5; }', ctx);
  return ctx;
}
const run = (ctx, e) => vm.runInContext(e, ctx);

function base(ctx, cfg) {
  run(ctx, 'life = {name:"测",gender:"女",birthYear:1990,region:"二线城市",era:"",familyBg:"工薪",circle:"工薪",age:30,' +
    'startNode:"x",education:"本科",school:"985",schoolYear:"",schoolEnrolled:false,preschool:false,health:"健康",talent:"",cash:200000,' +
    'salaryYear:120000,career:null,lastCareer:null,careerTrack:"",workYears:5,insuredYearsTotal:5,retired:false,' +
    'married:false,hasChild:false,childCount:0,childBirthAge:0,spouse:null,' +
    'network:[],netFlags:{},networkSeq:0,friends:[],familyMembers:[],property:[],businessValue:0,' +
    'history:[],portfolio:[],debt:[],lotteryTickets:[],lotteryHistory:[],interests:[],interestLog:[],certs:[],' +
    'receivables:[],corruptLog:[],pendingBacklash:[],firedEvents:{},marriedSibs:[],crypto:null,btcFuture:null,' +
    'cryptoTrades:{},actions:[],actionFails:{},actionFailYear:{},lifeline:null,points:120,studyEffort:0,grain:0,' +
    'hungryYears:0,rustic:null,stayedRural:false,hobbyArc:null,hobbySettled:false,moves:[],policy:{},pensionYear:0,' +
    'pensionRatio:0,salaryWageMonth:0,pensionWageMonth:0,stageStartAge:0,yearQueue:0,schoolYearIdx:0,stageIdx:0,' +
    'stages:[],residence:"",hukou:"",parentsFund:null,replayIncome:null,stageBeginIncome:null,grandchildren:0,lateSick:false,' +
    'industry:"制造",job:"工程师",city:"杭州",deathCause:""};');
  if (cfg) Object.keys(cfg).forEach(k => run(ctx, 'life.' + k + ' = ' + JSON.stringify(cfg[k])));
  run(ctx, 'curYear = yearOf(life.age);');
}

// 叙事区最后一条
function lastLine(ctx) {
  return run(ctx, '(function(){ var b=$("narrative"); var n=b.children.length; return n ? b.children[n-1] : null; })()');
}
// 某个容器里、className 含 cls 的那些节点：既收集"用 HTML 画出来"的部分，
// 也收集纯文本（用 textContent 画的节点 _html 是空的 —— 那本来就是安全的画法）
function partsOf(ctx, boxId, cls) {
  const e = JSON.stringify(boxId), c = JSON.stringify(cls);
  return JSON.parse(run(ctx,
    '(function(){var b=$(' + e + ');var o=[];for(var i=0;i<b.children.length;i++){' +
    'var x=b.children[i];if(String(x.className||"").indexOf(' + c + ')>=0)' +
    'o.push({html:String(x._html||""), text:String(x.textContent||"")});}' +
    'return JSON.stringify(o);})()'));
}
const htmlOf = (ctx, boxId, cls) => partsOf(ctx, boxId, cls).map(x => x.html).join('\n');
const textOf = (ctx, boxId, cls) => partsOf(ctx, boxId, cls).map(x => x.text).join('\n');

console.log('\n=== 一、叙事区只认字 ===');

// 1. 正常文字
{
  const ctx = newCtx(); base(ctx);
  run(ctx, 'narrate("你今天心情不错。")');
  const d = lastLine(ctx);
  ok('写进去了一个节点', !!d);
  ok('内容是原文', d.textContent === '你今天心情不错。');
  ok('没有子节点（不是标签）', d.children.length === 0);
  ok('class 是 nline', /^nline\b/.test(d.className));
}

// 2. 玩家写一句标签：必须原样当字
{
  const ctx = newCtx(); base(ctx);
  run(ctx, 'narrate(' + JSON.stringify(XSS) + ')');
  const d = lastLine(ctx);
  ok('标签没被解析成元素', d.children.length === 0);
  ok('一个字的差别都没有', d.textContent === XSS);
  ok('没有走 innerHTML 赋值', d._html === '');
}

// 3. class 也是可控的：只留白名单里的那几个词
{
  const ctx = newCtx(); base(ctx);
  run(ctx, 'narrate("x", "important")');
  ok('合法 class 保留', lastLine(ctx).className === 'nline important');
  run(ctx, 'narrate("x", "event")');
  ok('event 保留', lastLine(ctx).className === 'nline event');
  run(ctx, 'narrate("x", ' + JSON.stringify(QUOTE) + ')');
  ok('注入式 class 被丢掉', lastLine(ctx).className === 'nline', lastLine(ctx).className);
  run(ctx, 'narrate("x", "big red")');
  ok('多词 class 也保留', lastLine(ctx).className === 'nline big red');
  run(ctx, 'narrate("x", "<script>")');
  ok('尖括号 class 被丢掉', lastLine(ctx).className === 'nline', lastLine(ctx).className);
}

// 4. 空值不该写出一句 "undefined"
{
  const ctx = newCtx(); base(ctx);
  run(ctx, 'narrate(null); narrate(undefined); narrate();');
  ok('null 变成空行', lastLine(ctx).textContent === '');
  const d = lastLine(ctx);
  ok('不是 "undefined"', d.textContent.indexOf('undefined') < 0);
}

console.log('\n=== 二、escapeHtml ===');

{
  const ctx = newCtx(); base(ctx);
  const esc = (s) => run(ctx, 'escapeHtml(' + JSON.stringify(s) + ')');
  ok('尖括号', esc('<b>') === '&lt;b&gt;');
  ok('& 先转，不会转成双重实体', esc('&lt;') === '&amp;lt;');
  ok('双引号', esc('a"b') === 'a&quot;b');
  ok('单引号', esc("a'b") === 'a&#39;b');
  ok('null 空串', esc(null) === '');
  ok('undefined 空串', esc(undefined) === '');
  ok('数字也能转', esc(123) === '123');
  ok('一整条 payload', esc(XSS) === '&lt;img src=x onerror=alert(1)&gt;');
}

console.log('\n=== 三、人脉：玩家自己填的名字 ===');

// 5. 侧栏
{
  const ctx = newCtx(); base(ctx);
  run(ctx, 'addContact({name:' + JSON.stringify(XSS) + ', rel:"朋友", fixed:true, age:32, origin:"健身房认识的", since:yearOf(life.age)})');
  ok('人加进去了', run(ctx, 'life.network.length') === 1);
  run(ctx, 'renderNetworkSide(0)');
  const h = run(ctx, '$("networkSide").innerHTML');
  ok('侧栏里没有裸标签', h.indexOf('<img') < 0);
  ok('侧栏里是转义后的字', h.indexOf('&lt;img') >= 0);
}

// 6. 图谱 SVG
{
  const ctx = newCtx(); base(ctx);
  run(ctx, 'addContact({name:' + JSON.stringify(XSS) + ', rel:' + JSON.stringify(QUOTE) + ', fixed:true, age:32, origin:"健身房认识的", since:yearOf(life.age)})');
  run(ctx, 'renderNetworkGraph()');
  const svg = run(ctx, '$("networkGraph").innerHTML');
  ok('图谱里没有裸标签', svg.indexOf('<img') < 0);
  ok('名字被转义', svg.indexOf('&lt;img') >= 0);
  ok('关系里的引号也被转义', svg.indexOf('&quot;') >= 0);
}

// 7. 已故分支
{
  const ctx = newCtx(); base(ctx);
  run(ctx, 'addContact({name:' + JSON.stringify(XSS) + ', rel:"朋友", fixed:true, age:32, origin:"健身房认识的", since:yearOf(life.age)})');
  run(ctx, 'life.network[0].alive = false; renderNetworkSide(0);');
  const h = run(ctx, '$("networkSide").innerHTML');
  ok('已故分支里同样转义', h.indexOf('<img') < 0 && h.indexOf('&lt;img') >= 0);
}

// 8. 圈子一览（真认你的人里会列名字）
{
  const ctx = newCtx(); base(ctx);
  run(ctx, 'addContact({name:' + JSON.stringify(XSS) + ', rel:"朋友", fixed:true, age:32, origin:"健身房认识的", since:yearOf(life.age), bond:70})');
  run(ctx, 'openCirclePanel()');
  const h = run(ctx, '$("networkSide").innerHTML');
  ok('圈子面板里没有裸标签', h.indexOf('<img') < 0);
}

console.log('\n=== 四、履历 / 结局摘要 ===');

// 9. 履历面板
{
  const ctx = newCtx(); base(ctx);
  run(ctx, 'life.history.push({age:22, year:2012, title:"自由行动", choice:' + JSON.stringify(XSS) + ', result:' + JSON.stringify(QUOTE) + '})');
  run(ctx, 'renderHistory()');
  const h = run(ctx, '$("historyPanel").innerHTML');
  ok('履历里没有裸标签', h.indexOf('<img') < 0);
  ok('履历里是转义后的字', h.indexOf('&lt;img') >= 0);
  ok('结果里的引号也转义', h.indexOf('&quot;') >= 0);
}

// 10. 归档详情摘要
{
  const ctx = newCtx(); base(ctx);
  const rec = {
    id: 1, endDate: '2026-12-03', startNode: XSS, age: 80, endYear: 2070,
    deathCause: XSS, familyBg: XSS, era: 'x', region: 'x', gender: '女',
    looks: '普通', trait: '坚韧', ambition: '安稳', education: '本科', school: 'x',
    industry: XSS, job: XSS, city: 'x', married: true, childCount: 1, health: '健康',
    cash: 1000, totalAssets: 2000,
    score: 6000, grade: 'C', gradeName: XSS, quote: XSS,
    dims: {}, pct: {}, regretNotes: [XSS], fameNote: XSS, wealthNote: XSS, mobilityNote: XSS,
    history: [{ age: 20, title: XSS, choice: XSS }]
  };
  run(ctx, 'localStorage.setItem(ARCHIVE_KEY, ' + JSON.stringify(JSON.stringify([rec])) + ');');
  run(ctx, 'viewArchiveDetail(0, 1)');
  const h = run(ctx, '$("archiveDetailSummary").innerHTML');
  ok('归档摘要里没有裸标签', h.indexOf('<img') < 0, h.slice(0, 160));
  ok('归档摘要里是转义后的字', h.indexOf('&lt;img') >= 0);
}

// 11. 归档列表
{
  const ctx = newCtx(); base(ctx);
  const rec = {
    id: 1, endDate: '2026-12-03', startNode: XSS, age: 80, endYear: 2070, deathCause: XSS,
    familyBg: XSS, industry: XSS, married: true, totalAssets: 100, score: 6000, grade: 'C', gradeName: XSS
  };
  run(ctx, 'localStorage.setItem(ARCHIVE_KEY, ' + JSON.stringify(JSON.stringify([rec])) + ');');
  run(ctx, 'showLifeArchive()');
  const h = run(ctx, '$("archiveList").innerHTML');
  ok('归档列表里没有裸标签', h.indexOf('<img') < 0);
}

console.log('\n=== 五、选项按钮 ===');

// 12. 两个选项才会真的画按钮；按钮字里带着玩家写的东西
{
  const ctx = newCtx(); base(ctx);
  run(ctx, 'showChoices([{text:' + JSON.stringify(XSS) + ', fn:function(){}},{text:"算了", fn:function(){}}])');
  const rows = partsOf(ctx, 'choices', 'choice-btn');
  ok('画出了两个按钮', rows.length === 2, String(rows.length));
  ok('按钮里没有裸标签', htmlOf(ctx, 'choices', 'choice-btn').indexOf('<img') < 0);
  // 不带成本标签的按钮走 textContent，文字原样保留
  ok('按钮字是原文', rows.some(r => r.text.indexOf(XSS) >= 0), JSON.stringify(rows[0] || {}));
  ok('那条没走 innerHTML', rows.some(r => r.html === '' && r.text.indexOf(XSS) >= 0));
}

// 13. 带成本的按钮（走的是另一条拼接分支）
{
  const ctx = newCtx(); base(ctx);
  run(ctx, 'showChoices([{text:' + JSON.stringify(XSS) + ', cost:100, fn:function(){}},{text:"算了", fn:function(){}}])');
  const h = htmlOf(ctx, 'choices', 'choice-btn');
  ok('带成本标签时也不漏', h.indexOf('<img') < 0, h.slice(0, 240));
  ok('带成本标签时同一句话被转义', h.indexOf('&lt;img') >= 0, h.slice(0, 240));
  ok('成本标签还在', h.indexOf('choice-cost') >= 0);
}

// 14. 锁住的按钮（第三条分支）
{
  const ctx = newCtx(); base(ctx);
  run(ctx, 'showChoices([{text:' + JSON.stringify(XSS) + ', needCash:99999999, fn:function(){}},{text:"算了", fn:function(){}}])');
  const h = htmlOf(ctx, 'choices', 'choice-btn');
  ok('锁住的按钮也不漏', h.indexOf('<img') < 0, h.slice(0, 240));
  ok('锁的提示还在', h.indexOf('choice-lock') >= 0);
}

// 15. 多选按钮
{
  const ctx = newCtx(); base(ctx);
  run(ctx, 'showMultiChoices([{text:' + JSON.stringify(XSS) + ', costPoints:50},{text:"算了"}], function(){}, 2)');
  const h = htmlOf(ctx, 'choices', 'choice-btn');
  ok('多选按钮也不漏', h.indexOf('<img') < 0, h.slice(0, 240));
  ok('多选的成本标签还在', h.indexOf('choice-cost') >= 0);
}

// 16. 只有一个选项时合并成"输入框 + 下一步"，那句话走的是 textContent
{
  const ctx = newCtx(); base(ctx);
  run(ctx, 'showChoices([{text:' + JSON.stringify(XSS) + ', fn:function(){}}])');
  const t = run(ctx, '(function(){var b=$("choices");for(var i=0;i<b.children.length;i++){var w=b.children[i];for(var j=0;j<w.children.length;j++){if(w.children[j].className==="act-title")return w.children[j];}}return null;})()');
  ok('标题用的是纯文本', !!t && t._html === '');
  // 单选项会把括号去掉（"（花 100 元）"这种成本注记的括号），所以只比对前半段
  ok('标题里是原文', !!t && t.textContent.indexOf('<img src=x onerror=alert') >= 0, t && t.textContent);
}

console.log('\n=== 六、自由行动整条链路 ===');

// 17. 在自由行动里写一句标签，看它落到叙事区是什么
{
  const ctx = newCtx(); base(ctx);
  run(ctx, 'doFreeActionText(' + JSON.stringify(XSS + ' 我想发财') + ')');
  const kids = run(ctx, '(function(){ var b=$("narrative"); var o=[]; for(var i=0;i<b.children.length;i++){ o.push({n:b.children[i].children.length, t:b.children[i].textContent}); } return JSON.stringify(o); })()');
  const list = JSON.parse(kids);
  ok('叙事区有内容', list.length > 0);
  ok('每一条都是纯文本节点', list.every(x => x.n === 0));
  ok('原文一字不差地在里面', list.some(x => x.t.indexOf(XSS) >= 0));
}

// 18. 换一个更阴的：闭合标签 + 事件
{
  const ctx = newCtx(); base(ctx);
  const evil = '"><script>alert(1)</script><b onmouseover="alert(2)">';
  run(ctx, 'doFreeActionText(' + JSON.stringify(evil) + ')');
  const kids = run(ctx, '(function(){ var b=$("narrative"); var o=[]; for(var i=0;i<b.children.length;i++){ o.push({n:b.children[i].children.length, t:b.children[i].textContent}); } return JSON.stringify(o); })()');
  const list = JSON.parse(kids);
  ok('仍然全是纯文本', list.every(x => x.n === 0));
  ok('原文完整保留', list.some(x => x.t.indexOf('<script>') >= 0));
}

// 19. 人脉表单里写的东西也不该变成标签
{
  const ctx = newCtx(); base(ctx);
  run(ctx, 'addContact({name:' + JSON.stringify(XSS) + ', rel:"朋友", fixed:true, age:32, origin:"健身房认识的", since:yearOf(life.age)})');
  run(ctx, 'life.network[0].job = ' + JSON.stringify(QUOTE) + '; life.network[0].status = ' + JSON.stringify(XSS) + ';');
  run(ctx, 'renderNetworkSide(0)');
  const h = run(ctx, '$("networkSide").innerHTML');
  ok('现在做的工作里也没有裸标签', h.indexOf('<img') < 0);
  ok('引号被转成实体', h.indexOf('&quot;') >= 0);
}

console.log('\n=== 结果 ===');
console.log('通过 ' + pass + ' / ' + (pass + fail));
if (fail) { console.log('\n未通过：'); fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
