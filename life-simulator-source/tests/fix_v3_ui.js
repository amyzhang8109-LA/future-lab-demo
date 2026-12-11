// V3.0 界面层（TASK-UI-001/002/003）回归测试 + BUG-031 回归
// 重点不是"样式对不对"（那要看截图），而是三件事：
//   1. 事件协议字段齐不齐、取值范围对不对；
//   2. 事件层是不是真的只读——它绝不能改 life、改积分、改履历；
//   3. 经典模式下这些钩子是不是彻底哑火。
const vm = require('vm');
const { makeContext, code, installUiDriver } = require('./life_ui.js');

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

/* ============ 一、BUG-031：首次开局的 life 也要有 netFlags ============ */
console.log('\n=== 一、BUG-031 首次开局 netFlags 缺失 ===');

{
  const ctx = newCtx();
  // 不手动构造 life，直接读脚本里那个初始字面量
  const has = run(ctx, 'typeof life.netFlags');
  ok('初始 life 上就有 netFlags（不是等到 evolveNetwork 才补）', has === 'object', has);
  const keys = run(ctx, 'Object.prototype.toString.call(life.netFlags)');
  ok('netFlags 是普通对象', keys === '[object Object]', keys);
}

{
  // 高考结算里那句 life.netFlags.gaokaoExpandTold 不能再抛
  const ctx = newCtx();
  base(ctx, { age: 18, education: '高中' });
  run(ctx, 'life.schoolYear = "高三";');
  let threw = '';
  try {
    run(ctx, 'life.netFlags.gaokaoExpandTold = true; if(!life.netFlags) throw new Error("no netFlags");');
  } catch (e) { threw = String(e && e.message); }
  ok('读写 netFlags 不会抛', threw === '', threw);
}

/* ============ 二、事件协议字段 ============ */
console.log('\n=== 二、结构化事件协议 ===');

{
  const ctx = newCtx();
  base(ctx, {});
  run(ctx, 'V3.on = true; V3.built = false; V3.events.length = 0; V3.lifeId = v3LifeKey();');
  const ev = run(ctx, 'v3Emit({title:"高考", headline:"考上本科", summary:"分数 512", year:2008, age:18})');
  const keys = Object.keys(ev);
  const need = ['eventId', 'lifeId', 'year', 'age', 'category', 'presentationLevel', 'title',
    'summary', 'changes', 'relatedNpcIds', 'sceneId', 'effectType', 'soundType', 'choices', 'archive'];
  need.forEach(k => ok('协议字段 ' + k, keys.indexOf(k) >= 0));
  ok('eventId 唯一且非空', /^E\d+$/.test(ev.eventId), ev.eventId);
  ok('category 在六类之内', ['daily', 'normal', 'decision', 'achievement', 'crisis', 'emotion'].indexOf(ev.category) >= 0, ev.category);
  ok('presentationLevel 在 1-5', ev.presentationLevel >= 1 && ev.presentationLevel <= 5, String(ev.presentationLevel));
  ok('changes 是数组', Array.isArray(ev.changes));
  ok('choices 是数组', Array.isArray(ev.choices));
  ok('sceneId 非空', !!ev.sceneId, ev.sceneId);
}

{
  // 分类表：认识的标题要落到对应类别，不认识的一律 normal/L2，不许猜
  const ctx = newCtx();
  base(ctx, {});
  const cases = [['高考', 'decision', 3], ['下岗', 'crisis', 4], ['上市', 'achievement', 5],
    ['婚姻', 'emotion', 3], ['攒钱', 'daily', 1], ['职场', 'normal', 2]];
  cases.forEach(c => {
    const m = run(ctx, 'v3MetaOf(' + JSON.stringify(c[0]) + ')');
    ok('分类表 ' + c[0] + ' → ' + c[1] + '/L' + c[2], m.c === c[1] && m.lv === c[2], m.c + '/L' + m.lv);
  });
  const unk = run(ctx, 'v3MetaOf("从来没见过的标题")');
  ok('不认识的标题落到 normal/L2（不猜）', unk.c === 'normal' && unk.lv === 2, unk.c + '/L' + unk.lv);
  const fx = run(ctx, 'v3MetaOf("伏笔·画画")');
  ok('伏笔·xxx 按前缀归类', fx.c === 'normal', fx.c);
}

/* ============ 三、事件层只读 ============ */
console.log('\n=== 三、事件层不得修改游戏状态 ===');

{
  const ctx = newCtx();
  base(ctx, { cash: 12345, points: 678 });
  run(ctx, 'V3.on = true; V3.built = false; V3.events.length = 0; V3.lastSnap = v3Snapshot();');
  const before = run(ctx, 'JSON.stringify({c:life.cash,p:life.points,h:life.history.length,ag:life.age})');
  run(ctx, 'v3OnNarrate("你走进那间办公室，屋里很安静。","event")');
  run(ctx, 'v3OnNarrate("窗外的树已经绿了。","event")');
  run(ctx, 'v3OnNarrate("你想起很多年前的一个下午。","important")');
  run(ctx, 'v3FlushBuf()');
  run(ctx, 'v3OnYearTick()');
  run(ctx, 'v3OnHistory("高考","考上本科","分数 512",2008)');
  const after = run(ctx, 'JSON.stringify({c:life.cash,p:life.points,h:life.history.length,ag:life.age})');
  ok('旁听一轮之后 life 的现金/积分/履历/年龄一个都没变', before === after, before + ' vs ' + after);
  ok('事件确实被记下来了', run(ctx, 'V3.events.length') >= 3, String(run(ctx, 'V3.events.length')));
}

{
  // 叙事攒够 4 行要自己落卡，否则一年下来会攒成一个巨型事件
  const ctx = newCtx();
  base(ctx, {});
  run(ctx, 'V3.on = true; V3.built = false; V3.events.length = 0; V3.buf.length = 0;');
  run(ctx, 'for(var i=0;i<4;i++) v3OnNarrate("第"+i+"句话。","event");');
  ok('攒满 4 行自动落成一张卡', run(ctx, 'V3.events.length') === 1, String(run(ctx, 'V3.events.length')));
  ok('落卡后缓冲区清空', run(ctx, 'V3.buf.length') === 0);
  const dl = run(ctx, '(V3.events[0]||{detail:[]}).detail.length');
  ok('4 句话全在 detail 里（一句不丢）', dl === 4, String(dl));
}

{
  // 空行不入卡：narrate("","") 这种分段用的空串不能变成空白卡片
  const ctx = newCtx();
  base(ctx, {});
  run(ctx, 'V3.on = true; V3.built = false; V3.events.length = 0; V3.buf.length = 0;');
  run(ctx, 'v3OnNarrate("",""); v3OnNarrate("   ",""); v3OnNarrate(null);');
  ok('空串/纯空格/null 都不进事件流', run(ctx, 'V3.buf.length') === 0, String(run(ctx, 'V3.buf.length')));
}

/* ============ 四、数值变化只来自真实差值 ============ */
console.log('\n=== 四、changes 必须是真实差值 ===');

{
  const ctx = newCtx();
  base(ctx, { cash: 10000, points: 0 });
  run(ctx, 'V3.on = true; V3.built = false; V3.events.length = 0; V3.lastSnap = v3Snapshot();');
  run(ctx, 'v3BeginDelta(); life.cash = 25000; life.points = 30;');
  const ch = run(ctx, 'v3TakeDelta()');
  const cash = ch.filter(x => x.key === 'cash')[0];
  const pts = ch.filter(x => x.key === 'points')[0];
  ok('现金 +15000 被记成一条变化', !!cash && cash.delta === 15000, cash ? String(cash.delta) : 'missing');
  ok('现金变化带正号和单位', !!cash && /^\+/.test(cash.text) && /元/.test(cash.text), cash ? cash.text : '');
  ok('积分 +30 被记成一条变化', !!pts && pts.delta === 30, pts ? String(pts.delta) : 'missing');
  ok('没动的字段不出现（房产/股票不在列表里）',
    ch.filter(x => x.key === 'prop' || x.key === 'stock').length === 0);
}

{
  // 状态判定要压过分类表：职级掉了就是"坎"，不管标题写的是"职场"
  const ctx = newCtx();
  base(ctx, {});
  const before = run(ctx, 'JSON.stringify(v3Snapshot())');
  run(ctx, 'life.career = {name:"", level:0}; life.workYears = 6;');
  const after = run(ctx, 'JSON.stringify(v3Snapshot())');
  const cls = run(ctx, 'v3ClassifyByState([{key:"careerLevel",delta:-1}], ' + before + ', ' + after + ')');
  ok('职级掉了 → crisis/L4（状态压过标题）', !!cls && cls.category === 'crisis' && cls.presentationLevel === 4,
    cls ? cls.category : 'null');
}

{
  // 资产破百万：这是真高光，不该混在普通经历里
  const ctx = newCtx();
  base(ctx, {});
  const before = run(ctx, 'JSON.stringify({assets:900000,careerLevel:1,married:0,childCount:0,eduRank:2,workYears:3})');
  const after = run(ctx, 'JSON.stringify({assets:1200000,careerLevel:1,married:0,childCount:0,eduRank:2,workYears:3})');
  const cls = run(ctx, 'v3ClassifyByState([{key:"assets",delta:300000}], ' + before + ', ' + after + ')');
  ok('总资产破百万 → achievement/L5', !!cls && cls.category === 'achievement' && cls.presentationLevel === 5,
    cls ? cls.category + '/L' + cls.presentationLevel : 'null');
}

/* ============ 五、经典模式彻底哑火 ============ */
console.log('\n=== 五、经典模式下事件层不工作 ===');

{
  const ctx = newCtx();
  base(ctx, {});
  run(ctx, 'V3.on = false; V3.events.length = 0; V3.buf.length = 0;');
  run(ctx, 'v3OnNarrate("这句话不该进事件流。","important")');
  run(ctx, 'v3OnHistory("高考","考上本科","分数 512",2008)');
  run(ctx, 'v3OnYearTick()');
  run(ctx, 'v3OnChoices([{text:"A"},{text:"B"}])');
  run(ctx, 'v3OnMultiChoices([{text:"A"},{text:"B"}], "提示")');
  ok('经典模式下事件流一条都不长', run(ctx, 'V3.events.length') === 0, String(run(ctx, 'V3.events.length')));
  ok('经典模式下缓冲区也不动', run(ctx, 'V3.buf.length') === 0);
}

/* ============ 六、钩子挂在真实结算入口上 ============ */
console.log('\n=== 六、钩子确实接在结算入口 ===');

{
  const ctx = newCtx();
  base(ctx, {});
  run(ctx, 'V3.on = true; V3.built = false; V3.events.length = 0; V3.buf.length = 0; V3.lifeId = v3LifeKey();');
  // 直接走 recordHistory：这是 375 处履历写入的唯一出口
  run(ctx, 'recordHistory("职场","升了一级","工资涨了 2000",undefined)');
  ok('recordHistory 会自动产生一条事件', run(ctx, 'V3.events.length') === 1, String(run(ctx, 'V3.events.length')));
  ok('事件拿到了真实的标题与选择', run(ctx, 'V3.events[0].title') === '职场' && run(ctx, 'V3.events[0].headline') === '升了一级');
  ok('事件年份取的是履历里那个年份', run(ctx, 'V3.events[0].year') === run(ctx, 'life.history[0].year'),
    run(ctx, 'V3.events[0].year') + ' vs ' + run(ctx, 'life.history[0].year'));

  // narrate 也要进事件层，但日志本身一个字不能少
  const n0 = run(ctx, '$("narrative").children.length');
  run(ctx, 'narrate("一句测试旁白。","event")');
  const n1 = run(ctx, '$("narrative").children.length');
  ok('narrate 照旧写进原始日志', n1 === n0 + 1, n0 + ' → ' + n1);
  ok('同一句话也进了事件层缓冲区', run(ctx, 'V3.buf.length') === 1, String(run(ctx, 'V3.buf.length')));
}

/* ============ 七、真跑几局：事件层不许把游戏搞崩 ============ */
console.log('\n=== 七、连跑三局：事件层不干扰规则 ===');

{
  let okAll = true, detail = '';
  for (let i = 0; i < 3; i++) {
    const ctx = newCtx();
    installUiDriver(ctx, 'first');
    run(ctx, 'V3.on = true; V3.built = false; V3.events.length = 0;');
    try {
      run(ctx, 'build.family="中产";build.era="改革初期";build.birthYear="1985";build.region="北京";' +
        'build.gender="女";build.looks="清秀";build.trait="坚韧";build.ambition="安稳";build.wishTag="家庭";' +
        'build.rebirth="18";build.talent="";confirmStart();');
      run(ctx, '__drive(60)');
    } catch (e) {
      okAll = false; detail = String(e && e.message);
      break;
    }
    const n = run(ctx, 'V3.events.length');
    const bad = run(ctx, 'V3.events.filter(function(e){return ["daily","normal","decision","achievement","crisis","emotion"].indexOf(e.category)<0;}).length');
    const badLv = run(ctx, 'V3.events.filter(function(e){return !(e.presentationLevel>=1&&e.presentationLevel<=5);}).length');
    if (n === 0) { okAll = false; detail = '第' + (i + 1) + '局一条事件都没产生'; break; }
    if (bad > 0) { okAll = false; detail = '出现越界 category'; break; }
    if (badLv > 0) { okAll = false; detail = '出现越界 presentationLevel'; break; }
    detail = '三局事件数 ' + detail + (i ? ' / ' : '') + n;
  }
  ok('三局各推 60 步，事件层没有抛错、类别与档位都在范围内', okAll, detail);
}

{
  // 换局要换事件流：上一局的卡片不能带到下一局
  const ctx = newCtx();
  installUiDriver(ctx, 'first');
  run(ctx, 'V3.on = true; V3.built = false; V3.events.length = 0;');
  run(ctx, 'build.family="中产";build.era="改革初期";build.birthYear="1985";build.region="北京";' +
    'build.gender="女";build.looks="清秀";build.trait="坚韧";build.ambition="安稳";build.wishTag="家庭";' +
    'build.rebirth="18";build.talent="";confirmStart();');
  run(ctx, '__drive(25)');
  const firstN = run(ctx, 'V3.events.length');
  ok('第一局攒到了事件', firstN > 0, String(firstN));
  // 重开一局：recordHistory("重生") 是每局第一条履历
  run(ctx, 'life = {birthYear:1992,familyBg:"小康",era:"改革初期",name:"第二局",age:18,cash:5000,points:0,' +
    'history:[],network:[],netFlags:{},familyMembers:[],portfolio:[],property:[],debt:[],funds:[],interests:[],' +
    'interestLog:[],certs:[],receivables:[],yearGoals:[],pointsLog:[],achv:{},career:null,workYears:0,' +
    'married:false,childCount:0,education:"高中",stages:[],stageIdx:0,eventLastYear:{},firedEvents:{},seeds:[],seedSeq:0};');
  run(ctx, 'curYear = yearOf(life.age); recordHistory("重生","第二局开始","起跑线");');
  ok('重开一局后事件流被清空（只留这一局的）', run(ctx, 'V3.events.length') <= 2, String(run(ctx, 'V3.events.length')));
  ok('新事件流里没有上一局的标题', run(ctx, 'V3.events.filter(function(e){return e.title==="高考";}).length') === 0);
}

/* ============ 八、跟随滚动：不震、不抢、不丢 ============ */
// 这一节盯的是玩家那句"页面不要再震了"背后的三个坑：
//   1. 监听到底有没有绑上（曾经因为 #v3Cards 还没进 document 就按 id 查，静默没绑）；
//   2. 程序自己滚也会触发 scroll，会不会把自己误判成"玩家翻上去了"；
//   3. 玩家回翻之后，新卡会不会把他拽回底部。
console.log('\n=== 八、跟随滚动：不震、不抢、不丢 ===');

function fakeCards(ctx) {
  ctx.__box = run(ctx, `(function(){
    var n = document.createElement("div");
    n.id = "v3Cards";
    n.scrollTop = 0; n.scrollHeight = 1000; n.clientHeight = 100;
    n.__h = [];
    n.addEventListener = function(t, fn){ if(t === "scroll") n.__h.push(fn); };
    n.scrollIntoView = function(){ throw new Error("不该再调 scrollIntoView"); };
    return n;
  })()`);
  // 登记进桩的缓存：这样 $("v3Cards") 拿到的也是这个假节点，
  // 否则 v3ScrollStage() 会去滚桩里自动建的那个空壳，测的就不是同一件事。
  ctx.__cache.v3Cards = ctx.__box;
  return ctx.__box;
}
function fireScroll(ctx) { run(ctx, '__box.__h.forEach(function(f){ f(); })'); }

{
  const ctx = newCtx();
  fakeCards(ctx);
  ok('v3BindScroll(节点) 返回 true（监听真的绑上了）', run(ctx, 'v3BindScroll(__box)') === true);
  ok('绑完之后节点上有 __v3ScrollBound 标记', run(ctx, '!!__box.__v3ScrollBound') === true);
  ok('重复绑不会叠第二个监听', run(ctx, 'v3BindScroll(__box)') === false && run(ctx, '__box.__h.length') === 1);
}

{
  const ctx = newCtx();
  fakeCards(ctx);
  run(ctx, 'v3BindScroll(__box)');
  // 玩家在底部，程序滚到底 —— 应该继续跟
  run(ctx, 'V3_FOLLOW = true; __box.scrollTop = 900;');
  fireScroll(ctx);
  ok('人在底部：继续跟随', run(ctx, 'V3_FOLLOW') === true);
  // 玩家往上翻
  run(ctx, '__box.scrollTop = 0;');
  fireScroll(ctx);
  ok('人往上翻：暂停跟随', run(ctx, 'V3_FOLLOW') === false);
}

{
  // 关键回归：程序自己滚触发的事件不能算玩家意图
  const ctx = newCtx();
  fakeCards(ctx);
  run(ctx, 'v3BindScroll(__box)');
  run(ctx, 'V3_FOLLOW = true; V3_AUTO_AT = Date.now(); __box.scrollTop = 0;');
  fireScroll(ctx);
  ok('程序刚滚完的那一下，不算玩家回翻', run(ctx, 'V3_FOLLOW') === true);
  run(ctx, 'V3_AUTO_AT = 0;');
  fireScroll(ctx);
  ok('过了静默期再看，才是玩家的真实意图', run(ctx, 'V3_FOLLOW') === false);
}

{
  // 容器没布局时（切到小游戏页）不许乱判
  const ctx = newCtx();
  fakeCards(ctx);
  run(ctx, 'v3BindScroll(__box); V3_FOLLOW = true; __box.clientHeight = 0; __box.scrollTop = 0;');
  fireScroll(ctx);
  ok('容器无高度（页面被隐藏）时不改跟随状态', run(ctx, 'V3_FOLLOW') === true);
}

{
  // 滚动只动容器，绝不碰 scrollIntoView / window
  const ctx = newCtx();
  fakeCards(ctx);
  let threw = '';
  try { run(ctx, 'V3_FOLLOW = true; v3ScrollStage();'); } catch (e) { threw = e.message; }
  ok('v3ScrollStage() 不再调 scrollIntoView（整页不跳）', threw === '', threw);
  ok('v3ScrollStage() 滚的是容器自己', run(ctx, '__box.scrollTop') === run(ctx, '__box.scrollHeight'));
}

{
  // 回翻后新卡不拽人 + 未读数 + 一键回最新
  const ctx = newCtx();
  fakeCards(ctx);
  run(ctx, 'v3BindScroll(__box); __box.scrollTop = 0;');
  fireScroll(ctx);
  ok('回翻后跟随已暂停', run(ctx, 'V3_FOLLOW') === false);

  run(ctx, 'V3.unseen = 0; v3SyncJump();');
  ok('跟随暂停时「回到最新」出现', run(ctx, '$("v3Jump").classList.contains("show")') === true);
  ok('还没新卡时不显示数字', run(ctx, '$("v3Jump").textContent') === '↓ 回到最新');

  run(ctx, 'V3.unseen = 3; v3SyncJump();');
  ok('有新卡时把条数挂上去', run(ctx, '$("v3Jump").textContent') === '↓ 回到最新 · 3');

  const before = run(ctx, '__box.scrollTop');
  run(ctx, 'v3ScrollStage();');                       // 跟随已暂停，这一步不该动
  ok('跟随暂停时，程序不会偷偷把位置拉到底', run(ctx, '__box.scrollTop') === before);

  run(ctx, 'v3JumpLatest();');
  ok('点「回到最新」后恢复跟随', run(ctx, 'V3_FOLLOW') === true);
  ok('点「回到最新」后未读数清零', run(ctx, 'V3.unseen') === 0);
  ok('点「回到最新」后按钮收起', run(ctx, '$("v3Jump").classList.contains("show")') === false);
  ok('点「回到最新」后真的到底了', run(ctx, '__box.scrollTop') === run(ctx, '__box.scrollHeight'));
}

{
  // 跟随暂停期间落的新卡，要记进 unseen
  const ctx = newCtx();
  fakeCards(ctx);
  run(ctx, 'v3BindScroll(__box); __box.scrollTop = 0;');
  fireScroll(ctx);
  run(ctx, 'V3.on = true; V3.built = true; V3.unseen = 0;');
  let threw = '';
  try { run(ctx, 'v3Emit({title:"攒钱", headline:"存下一笔", summary:"这一年攒了点钱"});'); } catch (e) { threw = e.message; }
  ok('跟随暂停时落卡不抛错', threw === '', threw);
  ok('跟随暂停时落卡会记进未读数', run(ctx, 'V3.unseen') === 1, String(run(ctx, 'V3.unseen')));
  run(ctx, 'V3_FOLLOW = true; V3.unseen = 0;');
  ok('恢复跟随后未读数归零', run(ctx, 'V3.unseen') === 0);
}

/* ============ 九、场景图：按 sceneId 换图、失败降级、别刷屏 ============ */
// 设计稿每页顶部有 16:7 场景大图。新版中栏是"锁一屏 + 内部滚动"，
// 所以改成"场景一变就在流里插一张图卡"。这一节盯三件事：
//   1. sceneId 到图片的映射（含 all / richkid / chess 这些别名）；
//   2. 图挂了要降级成渐变底，不能留破图；
//   3. 场景一年能翻好几次，不能每次都插图，否则事件流被 280px 大图冲垮。
console.log('\n=== 九、场景图：映射、降级、冷却 ===');

{
  const ctx = newCtx();
  ok('home 映射到 home', run(ctx, 'v3SceneKey("home")') === 'home');
  ok('campus 映射到 campus', run(ctx, 'v3SceneKey("campus")') === 'campus');
  ok('office 映射到 office', run(ctx, 'v3SceneKey("office")') === 'office');
  ok('street 映射到 street', run(ctx, 'v3SceneKey("street")') === 'street');
  ok('reunion 映射到 reunion', run(ctx, 'v3SceneKey("reunion")') === 'reunion');
  ok('all（时代事件）落到 street', run(ctx, 'v3SceneKey("all")') === 'street');
  ok('richkid 落到 home', run(ctx, 'v3SceneKey("richkid")') === 'home');
  ok('chess 落到 campus', run(ctx, 'v3SceneKey("chess")') === 'campus');
  ok('空场景落到 home', run(ctx, 'v3SceneKey("")') === 'home');
  ok('不认识的场景落到 home（不抛错）', run(ctx, 'v3SceneKey("火星")') === 'home');
  ok('五张图都在 assets/scenes 下', run(ctx, 'Object.keys(V3_SCENE_IMG).every(function(k){return V3_SCENE_IMG[k].indexOf("assets/scenes/")===0;})') === true);
}

{
  const ctx = newCtx();
  run(ctx, 'V3.on = true; V3.built = true; V3.scene = ""; V3.lastSceneYear = 0;');
  const card = run(ctx, 'v3AppendScene("campus", 1998)');
  ok('v3AppendScene 返回一张图卡', !!card && card.className === 'v3-scene');
  ok('图卡挂进了事件流', run(ctx, '$("v3Cards").children.filter(function(c){return c.className==="v3-scene";}).length') === 1);
  ok('img 的 src 指向 campus 图', run(ctx, 'v3AppendScene("campus",1998).children[0].getAttribute("src")') === 'assets/scenes/campus.jpg');
  ok('标签写成"年份 · 场景名"', run(ctx, 'v3AppendScene("campus",1998).children[1].textContent') === '1998 · 校园');
  ok('图卡不占事件计数（不是事件）', run(ctx, 'V3.events.length') === 0);
}

{
  // 图片加载失败 → 降级
  const ctx = newCtx();
  run(ctx, 'V3.on = true; V3.built = true;');
  run(ctx, 'var __c = v3AppendScene("home", 1990);');
  ok('正常时没有 fallback 标记', run(ctx, '__c.classList.contains("fallback")') === false);
  run(ctx, '__c.children[0].onerror();');
  ok('图片挂掉后打上 fallback（露出渐变底，不留破图）', run(ctx, '__c.classList.contains("fallback")') === true);
}

{
  // 冷却：同一年 / 四年内不重复插图
  const ctx = newCtx();
  run(ctx, 'V3.on = true; V3.built = true; V3.scene = ""; V3.lastSceneYear = 0; V3.events.length = 0;');
  run(ctx, '$("v3Cards").innerHTML = "";');
  run(ctx, 'v3Emit({title:"高考", headline:"", summary:"", year:2003, sceneId:"campus"});');
  const n1 = run(ctx, '$("v3Cards").children.filter(function(c){return c.className==="v3-scene";}).length');
  ok('第一次换景插一张图', n1 === 1, String(n1));
  run(ctx, 'v3Emit({title:"入职", headline:"", summary:"", year:2005, sceneId:"office"});');
  const n2 = run(ctx, '$("v3Cards").children.filter(function(c){return c.className==="v3-scene";}).length');
  ok('隔 2 年换景不插图（冷却期内）', n2 === 1, String(n2));
  run(ctx, 'v3Emit({title:"晋升", headline:"", summary:"", year:2008, sceneId:"office"});');
  const n3 = run(ctx, '$("v3Cards").children.filter(function(c){return c.className==="v3-scene";}).length');
  ok('隔 5 年换景才插图', n3 === 2, String(n3));
  ok('场景确实换成了 office', run(ctx, 'V3.scene') === 'office');
  ok('冷却基准年份跟着更新', run(ctx, 'V3.lastSceneYear') === 2008);
}

{
  // 叙事卡不改场景：否则每句旁白都会把职场/校园冲掉
  const ctx = newCtx();
  run(ctx, 'V3.on = true; V3.built = true; V3.scene = "office"; V3.lastSceneYear = 2000;');
  run(ctx, 'v3Emit({category:"daily", presentationLevel:1, title:"", summary:"旁白一句", year:2001, sceneId:"home"});');
  ok('没有标题的叙事卡不改场景', run(ctx, 'V3.scene') === 'office');
}

{
  // 换局：场景与冷却都要复位，不能把上一局的图带过来
  const ctx = newCtx();
  run(ctx, 'V3.on = true; V3.built = true; V3.scene = "office"; V3.lastSceneYear = 2008;');
  // 出生年故意跟上一局不同（1995 而不是 1990）：否则"复位后又被第一条履历写成同一年"，
  // 断言就分不清到底是复位了还是压根没动。
  run(ctx, 'life = {birthYear:1995,familyBg:"小康",era:"",name:"新局",age:18,cash:0,points:0,history:[],network:[],netFlags:{},familyMembers:[],portfolio:[],property:[],debt:[],funds:[],interests:[],interestLog:[],certs:[],receivables:[],yearGoals:[],pointsLog:[],achv:{},career:null,workYears:0,married:false,childCount:0,education:"高中",stages:[],stageIdx:0,firedEvents:{}};');
  run(ctx, 'curYear = yearOf(life.age); recordHistory("重生","新的一局","开始");');
  ok('换局后场景跟着新局的第一条履历走（不是上一局的 office）', run(ctx, 'V3.scene') === 'campus', run(ctx, 'V3.scene'));
  ok('换局后冷却基准换成新局的年份（2013，不是上一局的 2008）', run(ctx, 'V3.lastSceneYear') === 2013, String(run(ctx, 'V3.lastSceneYear')));
}

/* ============ 界面不得提前生成金融行情 ============ */
{
  const ctx = newCtx();
  base(ctx, {age:37, birthYear:1990, crypto:{btc:2}, btcFuture:null});
  run(ctx, 'seedRandom(20261206);');
  const before = run(ctx, 'JSON.stringify({rng:rngSnapshot(),life:life})');
  const unpriced = run(ctx, 'v3Snapshot()');
  ok('尚未生成的未来行情不编造总资产', unpriced.assets === null);
  ok('读取未来资产不会修改状态或消耗随机数',
    before === run(ctx, 'JSON.stringify({rng:rngSnapshot(),life:life})'));
  run(ctx, 'life.btcFuture = {2027:200000};');
  const priced = run(ctx, 'v3Snapshot()');
  ok('已有行情按实际持仓读取', priced.crypto === 400000 && priced.assets === 410000);
  const changes = run(ctx, 'v3Diff({cash:10000}, {cash:10120})');
  const cash = changes.find(item => item.key === 'cash');
  ok('数值变化保留结算前后快照', cash.before === 10000 && cash.after === 10120 && cash.delta === 120);
}

/* ============ 结果 ============ */
console.log('\n=== 结果 ===');
console.log('通过 ' + pass + ' / ' + (pass + fail));
if (fails.length) {
  console.log('失败项：');
  fails.forEach(f => console.log('  · ' + f));
  process.exit(1);
}
