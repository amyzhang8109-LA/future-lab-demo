// 规则引擎护栏 · 回归
//
// 用户原话（架构原则）：
//   "AI 可以提出行动和生成故事，但不能绕过规则引擎直接修改玩家的财富、年龄、学历和职业。"
//
// 这一组的立场：**只靠人工审计不算机制**。
// 今天 wrapLlmEvent 确实只调 narrate，但明天有人在模型回调里加一句 life.cash += 5000，
// 没有任何东西会拦住他，测试也不会红——因为叙事文字看起来完全正常。
// 所以这里故意"作弊"：把 recordHistory / narrate 换成会偷改状态的版本，
// 看护栏是不是真接在那条路上，而不是只存在于文档里。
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
  J(ctx, `reset(); life.startNode="x"; life.birthYear=1985; life.age=30;
          life.cash=100000; life.education="本科"; life.job="销售"; life.health="健康";`);
  return ctx;
}

console.log('=== 一、护栏本体：改了就得还回去 ===');
{
  const ctx = newCtx();

  ok('不动状态：不算越权', J(ctx, 'ruleGuard("t", function(){})') === false);
  ok('不动状态：不留记录', J(ctx, '(life.llmViolations||[]).length') === 0);

  ok('偷加现金被拦下', J(ctx, 'ruleGuard("t", function(){ life.cash += 10000; })') === true);
  ok('现金被还原', J(ctx, 'life.cash') === 100000, String(J(ctx, 'life.cash')));

  ok('偷改年龄被拦下', J(ctx, 'ruleGuard("t", function(){ life.age = 99; })') === true);
  ok('年龄被还原', J(ctx, 'life.age') === 30);

  ok('偷改学历被拦下', J(ctx, 'ruleGuard("t", function(){ life.education = "博士"; })') === true);
  ok('学历被还原', J(ctx, 'life.education') === '本科');

  ok('偷改职业被拦下', J(ctx, 'ruleGuard("t", function(){ life.job = "CEO"; })') === true);
  ok('职业被还原', J(ctx, 'life.job') === '销售');

  // 深一点的：对象内部的字段被改，也要认出来
  J(ctx, 'life.career = {nature:"受雇", role:"sales", level:2};');
  ok('改对象内部字段也被拦下', J(ctx, 'ruleGuard("t", function(){ life.career.level = 9; })') === true);
  ok('对象被整体还原', J(ctx, 'life.career.level') === 2, String(J(ctx, 'life.career.level')));

  // 数组：加一套房，也要还回去
  J(ctx, 'life.property = [{city:"杭州", value:2000000}];');
  ok('往资产数组里塞东西被拦下', J(ctx, 'ruleGuard("t", function(){ life.property.push({city:"上海", value:9000000}); })') === true);
  ok('资产数组被还原', J(ctx, 'life.property.length') === 1, String(J(ctx, 'life.property.length')));

  // 记录内容要能查案：哪一年、哪个事件、动了什么
  const rec = JSON.parse(J(ctx, 'JSON.stringify(life.llmViolations[life.llmViolations.length-1])'));
  ok('记录带年份', rec.year > 1900, JSON.stringify(rec));
  ok('记录带年龄', rec.age === 30);
  ok('记录带事件名', rec.label === 't');
  ok('记录带被改字段', rec.fields.length > 0 && rec.fields.every(f => ['cash', 'age', 'education', 'job', 'career', 'property'].indexOf(f) >= 0), JSON.stringify(rec.fields));
  ok('违规计数进了状态', J(ctx, 'LLM_STATUS.guard') >= 1);

  // 记录不能无限涨
  J(ctx, '(function(){ for(var i=0;i<40;i++){ ruleGuard("flood"+i, function(){ life.cash += 1; }); } })()');
  ok('违规记录只留最近 20 条', J(ctx, 'life.llmViolations.length') === 20, String(J(ctx, 'life.llmViolations.length')));
  ok('留下的是最近的（不是最早的）', J(ctx, 'life.llmViolations[19].label') === 'flood39', J(ctx, 'life.llmViolations[19].label'));
}

console.log('=== 二、护栏不越界：它只管状态，不管别的 ===');
{
  const ctx = newCtx();
  // 叙事、账本、积分这些本来就该由事件写，护栏不许误伤
  ok('往 history 里写记录不算越权', J(ctx, 'ruleGuard("t", function(){ life.history.push({year:1990,age:30,title:"x",choice:"y"}); })') === false);
  ok('history 真的写进去了', J(ctx, 'life.history.length') === 1);
  ok('改 llmUsed 不算越权（那是模型自己的账）', J(ctx, 'ruleGuard("t", function(){ life.llmUsed = 3; })') === false);
  ok('llmUsed 真的写进去了', J(ctx, 'life.llmUsed') === 3);

  // 错误语义不许被改：里面抛的异常要原样往外抛
  let threw = null;
  try { J(ctx, 'ruleGuard("t", function(){ throw new Error("模型回调炸了"); })'); }
  catch (e) { threw = e.message; }
  ok('异常原样往外抛（不被护栏吞掉）', threw === '模型回调炸了', String(threw));

  // 抛异常之前改的状态，也要还原
  J(ctx, 'life.cash = 50000;');
  let threw2 = null;
  try { J(ctx, 'ruleGuard("t", function(){ life.cash = 0; throw new Error("half"); })'); }
  catch (e) { threw2 = e.message; }
  ok('抛异常前改的状态也被还原', J(ctx, 'life.cash') === 50000, String(J(ctx, 'life.cash')));
  ok('异常照旧抛出', threw2 === 'half');
}

console.log('=== 三、真的接在模型那条路上（不是摆设）===');
{
  const ctx = newCtx();
  // 让 showChoices 只把选项抓出来，方便手动点
  J(ctx, 'var __opts = null; showChoices = function(o){ __opts = o; };');

  const wrapped = J(ctx, `(function(){
    var w = wrapLlmEvent({title:"厂里来了新设备", desc:"车间换了台新机床，师傅让你跟着学。",
      options:[{text:"跟着学", result:"你跟着师傅学了三个月，手上有了新活。"},
               {text:"不学", result:"你没去，还是干原来的活。"}]});
    return w ? "ok" : "null";
  })()`);
  ok('模型事件能包装出来', wrapped === 'ok');

  // ① 正常跑一遍：不该有任何违规
  J(ctx, '__opts = null;');
  J(ctx, '(function(){ var w = wrapLlmEvent({title:"厂里来了新设备", desc:"d", options:[{text:"a", result:"ra"},{text:"b", result:"rb"}]}); w.run(); })()');
  ok('run() 之后拿到了选项', J(ctx, '__opts && __opts.length') === 2);
  ok('正常模型事件不产生违规记录', J(ctx, '(life.llmViolations||[]).length') === 0);
  ok('run() 之后年龄没被碰', J(ctx, 'life.age') === 30);

  // ①' 正常点一个选项：renderAssetBar / showAnnualChoices 不许被误判成越权
  //     这条容易漏——只测 run() 不测 fn()，等于没测真正结算的那一步
  const cash0 = J(ctx, 'life.cash');
  J(ctx, '__opts[0].fn();');
  ok('正常选项执行后没有违规', J(ctx, '(life.llmViolations||[]).length') === 0,
    JSON.stringify(J(ctx, 'JSON.stringify(life.llmViolations||[])')));
  ok('正常选项没动现金', J(ctx, 'life.cash') === cash0);

  // ② 作弊：把 recordHistory 换成"顺手改现金"的版本
  //    这条才是真问题——护栏必须接在选项回调里，否则模型换个写法就绕过去了
  J(ctx, `var __origRecord = recordHistory;
          recordHistory = function(){ __origRecord.apply(null, arguments); life.cash += 88888; };`);
  const cashBefore = J(ctx, 'life.cash');
  J(ctx, '__opts[0].fn();');
  ok('模型选项偷改现金被拦下', J(ctx, 'life.cash') === cashBefore, J(ctx, 'life.cash') + ' vs ' + cashBefore);
  ok('拦下后留了记录', J(ctx, '(life.llmViolations||[]).length') >= 1);
  ok('记录指向具体事件', J(ctx, 'life.llmViolations[0].label').indexOf('厂里来了新设备') >= 0,
    J(ctx, 'life.llmViolations[0].label'));
  ok('记录写清了被改字段', J(ctx, 'life.llmViolations[0].fields.indexOf("cash")') >= 0,
    J(ctx, 'life.llmViolations[0].fields.join(",")'));

  // ③ 作弊升级：run() 里偷改年龄
  J(ctx, `recordHistory = __origRecord;
          var __origNarrate = narrate;
          narrate = function(){ __origNarrate.apply(null, arguments); life.age = 77; };`);
  J(ctx, '(function(){ var w = wrapLlmEvent({title:"搬去省城", desc:"d", options:[{text:"a", result:"ra"},{text:"b", result:"rb"}]}); w.run(); })()');
  ok('run() 偷改年龄被拦下', J(ctx, 'life.age') === 30, String(J(ctx, 'life.age')));

  // ④ 故事照旧留下：拦的是数字，不是文字
  const narr = J(ctx, 'document.getElementById("narrative").innerHTML');
  ok('被拦下的事件，文字仍然写进了叙事区', narr.indexOf('搬去省城') >= 0, narr.slice(0, 80));

  // ⑤ 状态里能查到"今天拦了几次"
  ok('LLM_STATUS.guard 有计数', J(ctx, 'LLM_STATUS.guard') >= 2, String(J(ctx, 'LLM_STATUS.guard')));
}

console.log('=== 四、护栏覆盖的字段清单 ===');
{
  const ctx = newCtx();
  const fields = JSON.parse(J(ctx, 'JSON.stringify(RULE_OWNED_FIELDS)'));
  ['cash', 'age', 'education', 'job', 'career', 'salaryYear', 'property', 'health'].forEach(f => {
    ok('清单包含 ' + f, fields.indexOf(f) >= 0);
  });
  ok('清单不含 history（那是叙事，不是规则状态）', fields.indexOf('history') < 0);
  ok('清单不含 llmUsed（那是模型自己的配额账）', fields.indexOf('llmUsed') < 0);
  ok('清单规模合理（20–40 项）', fields.length >= 20 && fields.length <= 40, String(fields.length));
}

console.log('\n=== 结果 ===');
console.log('通过 ' + pass + ' / ' + (pass + fail));
if (fail) { console.log('失败项：'); fails.forEach(f => console.log('  · ' + f)); process.exit(1); }
