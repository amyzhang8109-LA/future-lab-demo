// 创业 / 基金 / 股票周期回归
// 规则：
//   ① 创业不是一句话出结果：开局要选行当、本钱、靠什么拿单；之后每年开一次经营会
//   ② 经营会上的每个决定都要真的改数：营收、毛利、现金、负债、股权、合规、关系
//   ③ 结局只有四种：上市、被收购、破产、一直开着；上市后股份变成股票
//   ④ 基金有锁定期，到期才结算赔赚；提前赎回要付违约金
//   ⑤ 股票买卖有手续费，"今天买明天卖"不该白玩
const vm = require('vm');
const { makeContext, code } = require('./life_ui.js');

let pass = 0, fail = 0;
const fails = [];
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; fails.push(name + (extra ? ('  → ' + extra) : '')); console.log('  ✗ ' + name + (extra ? ('  → ' + extra) : '')); }
}
const near = (a, b, tol) => Math.abs(a - b) <= (tol || 1);

function newCtx(cash) {
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  vm.runInContext('Math.random = function(){ return 0.5; };', ctx);
  vm.runInContext(`
    reset();
    life.startNode = "x"; life.birthYear = 1995; life.era = yearToEra(1995);
    life.familyBg = "中产"; life.region = "一线城市"; life.gender = "女";
    life.looks = "普通"; life.trait = "坚韧"; life.ambition = "安稳"; life.talent = "凡人";
    life.age = 30; life.education = "硕士"; life.school = "985";
    curYear = yearOf(30); life.cash = ${cash || 3000000}; life.salaryYear = 0;
  `, ctx);
  return ctx;
}
const run = (ctx, e) => vm.runInContext(e, ctx);

function makeBiz(ctx, ind, model, size) {
  run(ctx, 'bizDraft = {ind:' + JSON.stringify(ind || '制造') + ', model:' + JSON.stringify(model || '关系') + ', size:' + (size === undefined ? 1 : size) + '}; bizCreate(bizDraft);');
}
function optTexts(ctx) {
  return JSON.parse(run(ctx, 'JSON.stringify(bizOptions(life.biz, function(){}).map(function(o){return o.text;}))'));
}
function chooseOpt(ctx, kw) {
  return run(ctx, '(function(){var o=bizOptions(life.biz, function(){});for(var i=0;i<o.length;i++){if(o[i].text.indexOf(' + JSON.stringify(kw) + ')>=0){o[i].fn();return true;}}return false;})()');
}
function hasOpt(ctx, kw) {
  return optTexts(ctx).some(t => t.indexOf(kw) >= 0);
}

console.log('\n=== 一、开局的门槛 ===');

{
  const ctx = newCtx(3000000);
  run(ctx, 'life.age = 16;');
  const r = run(ctx, 'bizStartFlow()');
  ok('未成年开不了公司', r === 'done');
  ok('给了说明', /还没到|执照|年纪/.test(run(ctx, '$("narrative").innerHTML')));
  ok('没有生成公司', run(ctx, 'life.biz') === null);
}

{
  const ctx = newCtx(3000000);
  run(ctx, 'life.schoolYear = "研一";');
  const r = run(ctx, 'bizStartFlow()');
  ok('在读开不了公司', r === 'done' && run(ctx, 'life.biz') === null);
}

{
  const ctx = newCtx(1000);
  const r = run(ctx, 'bizStartFlow()');
  ok('本钱不够开不了', r === 'done' && run(ctx, 'life.biz') === null);
  ok('说清了差多少', /起步约需/.test(run(ctx, '$("narrative").innerHTML')));
}

{
  const ctx = newCtx(3000000);
  const r = run(ctx, 'bizStartFlow()');
  ok('够本钱能进流程', r === 'flow');
  const texts = JSON.parse(run(ctx, 'JSON.stringify($("choices").children.map(function(c){return c.innerHTML||c.textContent;}))'));
  ok('给了行当选项', texts.some(t => /制造|贸易|餐饮|科技/.test(t)));
}

{
  const ctx = newCtx(3000000);
  run(ctx, 'curYear = 1986;');
  const texts = run(ctx, 'bizStartFlow(), JSON.stringify($("choices").children.map(function(c){return c.innerHTML||c.textContent;}))');
  ok('1986 年没有互联网这个行当', texts.indexOf('互联网') < 0);
  ok('1986 年有制造/贸易', /制造|贸易/.test(texts));
}

console.log('\n=== 二、开张 ===');

{
  const ctx = newCtx(3000000);
  const before = run(ctx, 'life.cash');
  makeBiz(ctx, '制造', '关系', 1);
  const b = JSON.parse(run(ctx, 'JSON.stringify({name:life.biz.name,cap:life.biz.capital,cash:life.biz.cash,rev:life.biz.revenue,staff:life.biz.staff,eq:life.biz.equity})'));
  ok('公司建起来了', !!b.name);
  ok('本金从现金里扣了', run(ctx, 'life.cash') === before - b.cap);
  ok('账上留了周转的钱', b.cash > 0 && b.cash < b.cap);
  ok('第一年有营收', b.rev > 0);
  ok('至少一个人', b.staff >= 1);
  ok('一开始 100% 是你自己的', b.eq === 1);
  ok('生意估值进总资产', run(ctx, 'life.businessValue') > 0);
  ok('总资产里算进了公司', run(ctx, 'totalAssets()') > run(ctx, 'life.cash'));
}

console.log('\n=== 三、每年一次经营会 ===');

{
  const ctx = newCtx(3000000);
  makeBiz(ctx, '科技', '技术', 2);
  ok('当年就该开会', run(ctx, 'bizNeedsMeeting()') === true);
  run(ctx, 'bizYearMeeting(function(){});');
  ok('开完会这一年不再问', run(ctx, 'bizNeedsMeeting()') === false);
  ok('会前讲了账面（营收/净利/现金）', /账面：营收/.test(run(ctx, '$("narrative").innerHTML')));
  ok('给了决定项', run(ctx, '$("choices").children.length') >= 3);
}

// 一年过去，账要按公式走
{
  const ctx = newCtx(3000000);
  makeBiz(ctx, '制造', '技术', 1);
  const b0 = JSON.parse(run(ctx, 'JSON.stringify({rev:life.biz.revenue,cash:life.biz.cash,staff:life.biz.staff})'));
  run(ctx, 'curYear++; bizTickYear();');
  const b1 = JSON.parse(run(ctx, 'JSON.stringify({rev:life.biz.revenue,net:life.biz.profit,cash:life.biz.cash,staff:life.biz.staff})'));
  ok('营收变了', b1.rev !== b0.rev);
  ok('出了净利', typeof b1.net === 'number' && !isNaN(b1.net));
  ok('现金跟着净利与投入走', b1.cash !== b0.cash);
  ok('人头跟着营收走', b1.staff >= 1);
}

// 每个决定都真的改数
{
  const ctx = newCtx(3000000);
  makeBiz(ctx, '制造', '技术', 1);
  const g0 = run(ctx, 'life.biz.guanxi'), c0 = run(ctx, 'life.biz.compliance');
  ok('有"托关系拿单"这个选项', hasOpt(ctx, '托关系') === true);
  chooseOpt(ctx, '托关系');
  ok('关系被用掉一截', run(ctx, 'life.biz.guanxi') === g0 - 8);
  ok('合规也付了代价', run(ctx, 'life.biz.compliance') === c0 - 9);
}

{
  const ctx = newCtx(3000000);
  makeBiz(ctx, '制造', '技术', 1);
  const p0 = run(ctx, 'life.biz.product'), c0 = run(ctx, 'life.biz.cash');
  chooseOpt(ctx, '投研发');
  ok('产品硬了一档（+8）', run(ctx, 'life.biz.product') === p0 + 8);
  ok('研发花了钱', run(ctx, 'life.biz.cash') < c0);
}

{
  const ctx = newCtx(3000000);
  makeBiz(ctx, '制造', '技术', 1);
  const c0 = run(ctx, 'life.biz.cash'), r0 = run(ctx, 'life.biz.revenue');
  chooseOpt(ctx, '砸钱抢市场');
  ok('抢市场先花钱', run(ctx, 'life.biz.cash') < c0);
  ok('毛利被压薄', run(ctx, 'life.biz.priceWar') > 0);
  ok('给了增长加成', run(ctx, 'life.biz.boost') > 0.05);
}

{
  const ctx = newCtx(3000000);
  makeBiz(ctx, '制造', '关系', 1);
  run(ctx, 'life.biz.guanxi = 10;');
  ok('关系不够就没有这条门路', hasOpt(ctx, '托关系') === false);
}

console.log('\n=== 四、钱从哪来：贷款 / 融资 ===');

{
  const ctx = newCtx(3000000);
  makeBiz(ctx, '制造', '技术', 1);
  const cap1 = run(ctx, 'bizLoanCap(life.biz)');
  ok('算得出授信额度', cap1 > 0);
  ok('有贷款这个选项', hasOpt(ctx, '银行贷款') === true);
  const cash0 = run(ctx, 'life.biz.cash');
  chooseOpt(ctx, '银行贷款');
  ok('钱到账了', run(ctx, 'life.biz.cash') > cash0);
  ok('负债记上了', run(ctx, 'life.biz.debt') > 0);
  const cap2 = run(ctx, 'bizLoanCap(life.biz)');
  ok('借过的要从额度里扣', cap2 < cap1);
}

{
  const ctx = newCtx(3000000);
  makeBiz(ctx, '科技', '技术', 1);
  run(ctx, 'life.biz.years = 2; life.biz.growthLast = 0.3;');
  ok('高增长的科技公司能融资', run(ctx, 'bizCanRaise(life.biz)') === true);
  const eq0 = run(ctx, 'life.biz.equity'), cash0 = run(ctx, 'life.biz.cash');
  ok('有融资选项', hasOpt(ctx, '融资') === true);
  chooseOpt(ctx, '融资');
  ok('股份被稀释', run(ctx, 'life.biz.equity') < eq0);
  ok('钱进来了', run(ctx, 'life.biz.cash') > cash0);
  ok('记了融资轮次', run(ctx, 'life.biz.rounds.length') === 1);
}

{
  const ctx = newCtx(3000000);
  makeBiz(ctx, '科技', '技术', 1);
  run(ctx, 'life.biz.equity = 0.25; life.biz.growthLast = 0.3; life.biz.years = 3;');
  ok('股份快没了就不能再融', run(ctx, 'bizCanRaise(life.biz)') === false);
}

{
  const ctx = newCtx(3000000);
  makeBiz(ctx, '制造', '技术', 1);
  run(ctx, 'life.biz.years = 5; life.biz.growthLast = 0.5;');
  ok('制造业不靠融资', run(ctx, 'bizCanRaise(life.biz)') === false);
}

console.log('\n=== 五、上市 ===');

{
  const ctx = newCtx(3000000);
  makeBiz(ctx, '科技', '技术', 1);
  run(ctx, 'life.biz.years = 2;');
  ok('成立不满三年不给上', run(ctx, 'bizIpoCheck(life.biz).ok') === false);
}

{
  const ctx = newCtx(3000000);
  makeBiz(ctx, '科技', '技术', 1);
  run(ctx, 'life.biz.years = 5; life.biz.cleanYears = 3; life.biz.profit = 6000000; life.biz.revenue = 80000000;');
  ok('合规 70 以上、净利 500 万以上，够得着北交所', run(ctx, 'bizIpoCheck(life.biz).ok') === true);
  ok('营收 8000 万的科技公司走科创板', run(ctx, 'bizIpoCheck(life.biz).board') === '科创板');
  run(ctx, 'life.biz.compliance = 55;');
  ok('合规不达标就上不了', run(ctx, 'bizIpoCheck(life.biz).ok') === false);
}

// 辅导两年 → 上会 → 上市 → 股份变股票
{
  const ctx = newCtx(3000000);
  makeBiz(ctx, '科技', '技术', 1);
  run(ctx, `life.biz.years = 5; life.biz.cleanYears = 3; life.biz.profit = 6000000; life.biz.revenue = 80000000;`);
  ok('满足条件时出现"上市辅导"选项', hasOpt(ctx, '上市辅导') === true);
  chooseOpt(ctx, '上市辅导');
  ok('进入辅导期', run(ctx, 'life.biz.ipo && life.biz.ipo.applyYear') === run(ctx, 'curYear'));
  ok('辅导期内不再问上市', hasOpt(ctx, '上市辅导') === false);

  run(ctx, 'curYear += 2; bizTickYear();');
  ok('过会了', run(ctx, 'life.biz.listed') === true);
  ok('有了一只自己的股票', run(ctx, '(life.portfolio||[]).some(function(p){return p.name===life.biz.name;})') === true);
  ok('公司价值不再重复算进生意估值', run(ctx, 'life.businessValue') === 0);
  ok('上市后不再开经营会', run(ctx, 'bizNeedsMeeting()') === false);
  ok('记了在哪个板上市', /科创板/.test(String(run(ctx, 'life.biz.ipoBoard'))));
}

// 上市后股价跟着经营走
{
  const ctx = newCtx(3000000);
  makeBiz(ctx, '科技', '技术', 1);
  run(ctx, `life.biz.years = 5; life.biz.cleanYears = 3; life.biz.profit = 6000000; life.biz.revenue = 80000000;
           life.biz.ipo = {applyYear: curYear - 2, board: "北交所", done: false}; bizTickYear();`);
  const px0 = run(ctx, '(life.portfolio||[]).filter(function(p){return p.name===life.biz.name;})[0].curPrice');
  run(ctx, 'life.biz.profit = 9000000; life.biz.growthLast = 0.4; for(var i=0;i<3;i++){curYear++; bizTickYear();}');
  const px1 = run(ctx, '(life.portfolio||[]).filter(function(p){return p.name===life.biz.name;})[0].curPrice');
  ok('公司长得好，股价跟着涨', px1 > px0, px0 + ' → ' + px1);
}

// 上会被否
{
  const ctx = newCtx(3000000);
  makeBiz(ctx, '科技', '技术', 1);
  run(ctx, `Math.random = function(){ return 0.99; };
           life.biz.years = 5; life.biz.cleanYears = 3; life.biz.profit = 6000000; life.biz.revenue = 80000000;
           life.biz.ipo = {applyYear: curYear - 2, board: "北交所", done: false}; bizTickYear();`);
  ok('运气不好会被否', run(ctx, 'life.biz.listed') !== true);
  ok('被否后规范期清零，要再来一次', run(ctx, 'life.biz.cleanYears') === 0, String(run(ctx, 'life.biz.cleanYears')));
}

console.log('\n=== 六、破产与退出 ===');

{
  const ctx = newCtx(3000000);
  makeBiz(ctx, '制造', '技术', 1);
  // 造一个真正资不抵债的年份：债太大，一年的利息就吃掉全部毛利，净利必然为负
  run(ctx, 'life.biz.cash = 0; life.biz.insolventYears = 1; life.biz.debt = 50000000;');
  const cash0 = run(ctx, 'life.cash');
  run(ctx, 'bizTickYear();');
  ok('连续两年资不抵债就清算', run(ctx, 'life.biz') === null);
  ok('生意估值归零', run(ctx, 'life.businessValue') === 0);
  ok('个人担保要补一点', run(ctx, 'life.cash') < cash0);
  ok('留下了记录', /清算|关门/.test(run(ctx, '$("narrative").innerHTML')));
}

{
  const ctx = newCtx(3000000);
  makeBiz(ctx, '制造', '技术', 1);
  run(ctx, 'life.biz.offer = 5000000;');
  ok('有人出价时出现"卖掉公司"', hasOpt(ctx, '卖掉公司') === true);
  const cash0 = run(ctx, 'life.cash');
  chooseOpt(ctx, '卖掉公司');
  ok('卖掉了', run(ctx, 'life.biz') === null);
  ok('钱到账了', run(ctx, 'life.cash') > cash0);
  ok('生意估值归零', run(ctx, 'life.businessValue') === 0);
}

{
  const ctx = newCtx(3000000);
  makeBiz(ctx, '制造', '技术', 1);
  // 危机 = 上一年结完账付不出钱（insolventYears 累积到 1），才该给续命四选
  run(ctx, 'life.biz.cash = 0; life.biz.insolventYears = 1;');
  const texts = optTexts(ctx);
  ok('危机年份给的是续命选项', texts.some(t => /续贷|裁员|清算/.test(t)));
  ok('危机年份不再给"抢市场"', texts.some(t => /砸钱抢市场/.test(t)) === false);
}

{
  const ctx = newCtx(3000000);
  makeBiz(ctx, '制造', '技术', 1);
  // 账上刚好剩 0，但还有授信：不算危机，仍然是正常经营年——不然"钱花完了"就等于"公司要死了"
  run(ctx, 'life.biz.cash = 0; life.biz.insolventYears = 0;');
  const texts = optTexts(ctx);
  ok('现金为 0 但还能借到钱，不算危机', texts.some(t => /砸钱抢市场/.test(t)));
  ok('这种年份给的是"银行贷款"，不是"续贷"', texts.some(t => /银行贷款/.test(t)) && texts.some(t => /续贷/.test(t)) === false);
}

{
  const ctx = newCtx(3000000);
  makeBiz(ctx, '制造', '技术', 1);
  // 现金不能再是负数：扣完一年的账如果不够付，缺口要转成短期借款，账面上留 0
  run(ctx, 'life.biz.cash = 1000;');
  run(ctx, 'bizTickYear();');
  const cash = run(ctx, 'life.biz ? life.biz.cash : 0');
  ok('结完账现金不会是负数', cash >= 0, String(cash));
}

{
  const ctx = newCtx(3000000);
  run(ctx, 'life.biz = null; life.businessValue = 0;');
  const r = run(ctx, 'bizStartFlow()');
  ok('上一次结束之后能重新开张', r === 'flow');
}

console.log('\n=== 七、基金：有锁定期，到期结算 ===');

{
  const ctx = newCtx(1000000);
  run(ctx, 'life.funds = [];');
  const cash0 = run(ctx, 'life.cash');
  run(ctx, 'life.cash -= 50000; life.funds.push({name:"债券基金",type:"bond",principal:50000,value:50000,buyYear:curYear,lock:2,rate:0.045,vol:0.03,fee:0.004,years:0});');
  ok('买了基金', run(ctx, 'life.funds.length') === 1);
  ok('现金少了', run(ctx, 'life.cash') < cash0);
  ok('基金算进总资产', run(ctx, 'totalAssets()') >= run(ctx, 'fundValue()') - 1);
}

{
  const ctx = newCtx(1000000);
  run(ctx, 'life.funds = [{name:"货币基金",type:"money",principal:100000,value:100000,buyYear:curYear,lock:1,rate:0.025,vol:0.005,fee:0,years:0}];');
  const cash0 = run(ctx, 'life.cash');
  run(ctx, 'curYear++; advanceFunds();');
  ok('一年后钱多了', run(ctx, 'life.cash') > cash0);
  ok('到期自动赎回，基金清空', run(ctx, 'life.funds.length') === 0);
  ok('说了到期赎回', /到期赎回/.test(run(ctx, '$("narrative").innerHTML')));
}

{
  const ctx = newCtx(1000000);
  run(ctx, 'life.funds = [{name:"股票基金",type:"equity",principal:100000,value:110000,buyYear:curYear,lock:3,rate:0.1,vol:0.22,fee:0.015,years:0}];');
  const cash0 = run(ctx, 'life.cash');
  run(ctx, 'fundRedeemFlow(0);');
  const got = run(ctx, 'life.cash') - cash0;
  ok('没到期也能赎，但要扣违约金', got < 110000, String(got));
  ok('违约金约 1.5%', near(got, Math.round(110000 * (1 - 0.015)), 50), String(got));
  ok('赎完就没了', run(ctx, 'life.funds.length') === 0);
}

{
  const ctx = newCtx(1000000);
  run(ctx, 'life.funds = [{name:"混合基金",type:"mix",principal:100000,value:100000,buyYear:curYear - 3,lock:2,rate:0.075,vol:0.11,fee:0.012,years:3}];');
  const cash0 = run(ctx, 'life.cash');
  run(ctx, 'advanceFunds();');
  ok('过期未赎的下一轮自动结掉', run(ctx, 'life.funds.length') === 0);
  ok('到账金额大于本金（长期年化为正）', run(ctx, 'life.cash') - cash0 > 100000);
}

{
  const ctx = newCtx(1000000);
  run(ctx, 'life.funds = [];');
  const r = run(ctx, 'enterFundFlow()');
  ok('进得了基金购买页', r === 'flow');
  ok('列了多种基金', run(ctx, '$("choices").children.length') >= 4);
}

console.log('\n=== 八、股票：买了要拿得住 ===');

{
  const ctx = newCtx(1000000);
  run(ctx, 'curStockBuy = {name:"招商银行", industry:"银行", vol:0.26, base:40, price:40}; ensureMarket()["招商银行"] = 40; executeBuy(80000);');
  const cash = run(ctx, 'life.cash');
  const p = JSON.parse(run(ctx, 'JSON.stringify(life.portfolio[0])'));
  const gross = Math.round(p.shares * p.cost);
  const fee = Math.max(5, Math.round(gross * 0.0003));
  ok('买到了股票', p.shares > 0);
  ok('现金 = 本金 + 手续费', near(cash, 1000000 - gross - fee, 2), cash + ' vs ' + (1000000 - gross - fee));
  ok('记了买入年份', p.buyYear === run(ctx, 'curYear'));
}

{
  const ctx = newCtx(1000000);
  run(ctx, 'life.portfolio = [{name:"招商银行",industry:"银行",shares:1000,cost:40,curPrice:40,buyYear:curYear}]; ensureMarket()["招商银行"]=40;');
  const cash0 = run(ctx, 'life.cash');
  run(ctx, 'executeSellOne(0);');
  const got = run(ctx, 'life.cash') - cash0;
  const fee = Math.max(5, Math.round(40000 * 0.0003)) + Math.round(40000 * 0.001);
  ok('卖出要扣佣金 + 印花税', got === 40000 - fee, String(got));
  ok('当年买当年卖是亏的', got < 40000);
}

{
  const ctx = newCtx(1000000);
  run(ctx, `life.portfolio = [{name:"招商银行",industry:"银行",shares:1000,cost:20,curPrice:60,buyYear:curYear-5}]; ensureMarket()["招商银行"]=60;`);
  const cash0 = run(ctx, 'life.cash');
  run(ctx, 'executeSellOne(0);');
  ok('拿了五年再卖，赚的是差价减手续费', run(ctx, 'life.cash') - cash0 > 38000);
  ok('说了持有年化', /年化/.test(run(ctx, '$("narrative").innerHTML')));
}

console.log('\n=== 九、入口路由 ===');

{
  const ctx = newCtx(3000000);
  const r = run(ctx, 'doFreeActionText("我想创业开公司")');
  ok('"我想创业"走的是创业流程', r === 'flow');
  ok('没有立刻扣钱或发钱', run(ctx, 'life.biz') === null);
}

{
  const ctx = newCtx(3000000);
  const r = run(ctx, 'doFreeActionText("买点基金理财")');
  ok('"买基金"走基金流程', r === 'flow');
}

{
  const ctx = newCtx(3000000);
  const cash0 = run(ctx, 'life.cash');
  const ret = JSON.parse(run(ctx, 'JSON.stringify(simulateFreeAction("创业", "创业"))'));
  ok('旧的"一句话创业"不再凭空改钱', run(ctx, 'life.cash') === cash0);
  ok('改成了提示走专门流程', /专门的流程/.test(ret.text), ret.text);
}

{
  const ctx = newCtx(3000000);
  makeBiz(ctx, '制造', '技术', 1);
  const cash0 = run(ctx, 'life.cash');
  const g = JSON.parse(run(ctx, 'JSON.stringify(simulateFreeAction("赌球", "赌球"))'));
  ok('赌球当场就出结果（不占年份）', /押中|输了/.test(g.text), g.text);
  ok('赌球有现金变化', run(ctx, 'life.cash') !== cash0);
}

console.log('\n=== 十、低一档的板与合规累计 ===');

{
  const ctx = newCtx(3000000);
  makeBiz(ctx, '制造', '技术', 1);
  run(ctx, 'life.biz.years = 6; life.biz.cleanYears = 3; life.biz.profit = 6000000; life.biz.revenue = 20000000;');
  ok('营收不够科创板、利润够北交所 → 走北交所', run(ctx, 'bizIpoCheck(life.biz).board') === '北交所');
}

{
  const ctx = newCtx(3000000);
  makeBiz(ctx, '制造', '技术', 1);
  run(ctx, 'life.biz.compliance = 80; life.biz.cleanYears = 0;');
  run(ctx, 'curYear++; bizTickYear();');
  ok('合规 70 以上，规范年数往上走', run(ctx, 'life.biz.cleanYears') === 1);
  run(ctx, 'life.biz.compliance = 40; curYear++; bizTickYear();');
  ok('合规掉下去了就不再累计', run(ctx, 'life.biz.cleanYears') === 1);
}

console.log('\n=== 十一、整局跑通（有公司的人生） ===');

{
  const { installUiDriver } = require('./life_ui.js');
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  installUiDriver(ctx, 'first');
  vm.runInContext(`reset(); life.startNode="x"; life.birthYear=1980; life.era=yearToEra(1980);
    life.familyBg="中产"; life.region="二线城市"; life.gender="女"; life.looks="普通"; life.trait="坚韧";
    life.ambition="安稳"; life.talent="凡人"; life.age=0; life.education=initEducationForAge(0);
    curYear=yearOf(0); initStartLine(); life.familyMembers=[]; generateRandomFamily(1980);
    life.stages=ALL_STAGES.slice(); life.stageIdx=0; enterStage("童年");`, ctx);
  for(let i=0;i<800;i++){ if(vm.runInContext('life.age>=30',ctx)) break; vm.runInContext('__drive(1)',ctx); }
  vm.runInContext('life.schoolYear=""; life.schoolEnrolled=false; life.career=null; life.careerTrack=""; life.cash+=3000000;', ctx);
  const flow = vm.runInContext('doFreeActionText("创业")', ctx);
  ok('自由行动"创业"进的是流程', flow === 'flow');
  for(let i=0;i<8;i++){ vm.runInContext('__drive(1)', ctx); }
  ok('公司开起来了', vm.runInContext('!!(life.biz && life.biz.alive)', ctx) === true);
  let steps = 0, err = null;
  try{
    for(; steps<1200; steps++){
      if(vm.runInContext('life.age>=50 || life.ended', ctx)) break;
      vm.runInContext('__drive(1)', ctx);
    }
  }catch(e){ err = e.message; }
  ok('一路点下去没有报错', !err, err || '');
  ok('年龄往前走（没卡在经营会）', vm.runInContext('life.age', ctx) >= 50, String(vm.runInContext('life.age', ctx)));
  ok('公司活了这么多年', vm.runInContext('life.biz ? life.biz.years : 0', ctx) >= 15, String(vm.runInContext('life.biz ? life.biz.years : 0', ctx)));
}

console.log('\n=== 结果 ===');
console.log('通过 ' + pass + ' / ' + (pass + fail));
if (fail) { console.log('\n未通过：'); fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
