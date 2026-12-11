// 界面反馈层（音效 + 动效）· 回归
//
// 为什么要单测这个：特效最容易"看着没问题、实际改了游戏逻辑"。
// 尤其是撒花——如果它用了 rnd()，加个动画就把玩家的命运算改了，
// 种子复现立刻失效。所以这里有一条硬断言：
// **放完整套特效，游戏的随机状态一格都不许动。**
//
// 【2026-12-05 变更】玩家反馈"页面一直在震"，要求删掉特效。
// 动效总闸（fxReducedMotion 恒 true）已经拉下，所以本文件的断言口径整体翻面：
//   原来断言"必须有飘字 / 必须抖屏 / 必须撒花"，
//   现在断言"不许有飘字 / 不许抖屏 / 不许撒花"。
// 但**逻辑层一行没动**，所以基线更新、阈值、防连击、随机隔离这些断言原样保留——
// 关掉的是表现，不是判断。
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
          life.cash=100000; life.education="本科"; life.job="销售";`);
  return ctx;
}

console.log('=== 〇、动效总闸：默认就是关的 ===');
{
  const ctx = newCtx();
  ok('fxReducedMotion() 恒为 true（特效总闸已拉下）', J(ctx, 'fxReducedMotion()') === true);
  J(ctx, 'document.body.className = ""; fxShake();');
  ok('fxShake() 不再给 body 加 .fx-shake（整页不震）',
    String(J(ctx, 'document.body.className')).indexOf('fx-shake') < 0, J(ctx, 'document.body.className'));
  J(ctx, 'document.getElementById("fxLayer").innerHTML = ""; fxConfetti(20);');
  ok('fxConfetti() 一个节点都不建', J(ctx, 'document.getElementById("fxLayer").children.length') === 0);
}

console.log('=== 一、叙事分级：好事坏事要分得出来 ===');
{
  const ctx = newCtx();
  J(ctx, 'document.getElementById("narrative").innerHTML = "";');
  ['gain', 'loss', 'good', 'bad', 'milestone', 'event', 'pick', 'aside', 'important'].forEach(cls => {
    J(ctx, `narrate("测试 ${cls}","${cls}")`);
    const kids = J(ctx, 'document.getElementById("narrative").children');
    const last = kids[kids.length - 1];
    ok('narrate 认得 "' + cls + '"', last && String(last.className).indexOf(cls) >= 0, last && last.className);
  });

  // 类名只允许小写字母和短横，别让外部串拼出注入点
  J(ctx, 'narrate("x","<img src=x onerror=alert(1)>")');
  const kids2 = J(ctx, 'document.getElementById("narrative").children');
  const last2 = kids2[kids2.length - 1];
  ok('非法类名被过滤掉', String(last2.className) === 'nline', last2.className);
  ok('非法类名不会变成标签', String(last2.className).indexOf('<') < 0);

  // 没有分类的老调用照旧能写
  J(ctx, 'narrate("普通一句")');
  const kids3 = J(ctx, 'document.getElementById("narrative").children');
  ok('不传分类也能写', kids3[kids3.length - 1].textContent === '普通一句');
}

console.log('=== 二、钱的反馈：数字照变，特效不出 ===');
{
  const ctx = newCtx();
  // 第一帧只建基线，不许一进游戏就"叮"一声
  J(ctx, 'FX_LAST_CASH = null; FX_LAST_TOTAL = null; FX_LAST_AT = 0; FX_QUIET_UNTIL = 0;');
  J(ctx, 'fxCashWatch(100000, 100000)');
  ok('第一帧只记基线', J(ctx, 'FX_LAST_CASH') === 100000);
  ok('第一帧不出声（没有飘字）', J(ctx, 'document.getElementById("cashItem").children.length') === 0);

  // 涨钱：基线照更、飘字与数字缩放都不该出现
  J(ctx, 'FX_LAST_AT = 0; FX_QUIET_UNTIL = 0; fxCashWatch(112000, 112000)');
  ok('涨钱不再飘字（动效已关）', J(ctx, 'document.getElementById("cashItem").children.length') === 0,
    String(J(ctx, 'document.getElementById("cashItem").children.length')));
  ok('现金数字不再缩放', String(J(ctx, 'document.getElementById("cashValue").className')).indexOf('fx-bump-up') < 0,
    J(ctx, 'document.getElementById("cashValue").className'));
  ok('基线跟着更新（判断逻辑没丢）', J(ctx, 'FX_LAST_CASH') === 112000);

  // 亏钱：大额亏钱原来会抖屏，现在必须一点动静都没有
  J(ctx, 'FX_LAST_AT = 0; FX_QUIET_UNTIL = 0; document.body.className = ""; fxCashWatch(62000, 62000)');
  ok('亏钱也不飘字', J(ctx, 'document.getElementById("cashItem").children.length') === 0,
    String(J(ctx, 'document.getElementById("cashItem").children.length')));
  ok('亏钱数字不缩放', String(J(ctx, 'document.getElementById("cashValue").className')).indexOf('fx-bump-down') < 0);
  ok('亏得多也不抖屏（整页不震）', String(J(ctx, 'document.body.className')).indexOf('fx-shake') < 0,
    J(ctx, 'document.body.className'));
  ok('亏钱也照常更新基线', J(ctx, 'FX_LAST_CASH') === 62000);

  // 小钱不吵人：低于阈值连判断都不进（FX_LAST_AT 不该被刷新）
  J(ctx, 'FX_LAST_AT = 0; FX_QUIET_UNTIL = 0;');
  J(ctx, 'fxCashWatch(62050, 62050)');
  ok('几十块的小变动不触发反馈', J(ctx, 'FX_LAST_AT') === 0, String(J(ctx, 'FX_LAST_AT')));

  // 防连击：450ms 内第二次不重复触发
  J(ctx, 'FX_LAST_AT = Date.now(); var __at = FX_LAST_AT;');
  J(ctx, 'fxCashWatch(200000, 200000)');
  ok('450ms 内不连击', J(ctx, 'FX_LAST_AT') === J(ctx, '__at'));
}

console.log('=== 三、买房不是亏钱：看总资产，不看现金 ===');
{
  const ctx = newCtx();
  J(ctx, 'FX_LAST_CASH = null; FX_LAST_TOTAL = null; FX_LAST_AT = 0; FX_QUIET_UNTIL = 0;');
  J(ctx, 'fxCashWatch(500000, 500000)');
  J(ctx, 'document.body.className = ""; FX_LAST_AT = 0; FX_QUIET_UNTIL = 0;');
  // 掏 40 万现金买房：现金掉、房产涨，总资产没变
  J(ctx, 'fxCashWatch(100000, 500000)');
  ok('置换时不飘字', J(ctx, 'document.getElementById("cashItem").children.length') === 0);
  ok('置换不算亏钱，不抖屏', String(J(ctx, 'document.body.className')).indexOf('fx-shake') < 0,
    J(ctx, 'document.body.className'));
  ok('置换不给"亏钱"的数字下沉', String(J(ctx, 'document.getElementById("cashValue").className')).indexOf('fx-bump-down') < 0,
    J(ctx, 'document.getElementById("cashValue").className'));
  // 判断本身还在：总资产没动但现金大额流出，会被识别成"现金流动"并记一次时间戳
  ok('置换被识别为一次"现金流动"（判断逻辑没丢）', J(ctx, 'FX_LAST_AT') > 0, String(J(ctx, 'FX_LAST_AT')));
}

console.log('=== 四、静音时机：读档/重开不许乱响 ===');
{
  const ctx = newCtx();
  J(ctx, 'FX_LAST_CASH = null; FX_LAST_TOTAL = null; FX_QUIET_UNTIL = 0;');
  J(ctx, 'fxCashWatch(100000, 100000)');
  J(ctx, 'fxQuiet(3000); FX_LAST_AT = 0;');
  const before = J(ctx, 'document.getElementById("cashItem").children.length');
  J(ctx, 'fxCashWatch(180000, 180000)');
  ok('静音期间涨钱不出声', J(ctx, 'document.getElementById("cashItem").children.length') === before);
  ok('静音期间也不刷新触发时间', J(ctx, 'FX_LAST_AT') === 0, String(J(ctx, 'FX_LAST_AT')));

  // 中奖时先压住到账音，否则两套声音打架
  J(ctx, 'fxCelebrate()');
  ok('庆祝会把到账音压住', J(ctx, 'FX_QUIET_UNTIL') > Date.now());
}

console.log('=== 五、撒花与抖屏：关了，但不许动游戏的随机 ===');
{
  const ctx = newCtx();
  J(ctx, 'seedRandom(20261203); for(var i=0;i<5;i++) rnd();');
  const stateBefore = J(ctx, 'rngState');
  const callsBefore = J(ctx, 'RNG_CALLS');

  J(ctx, 'document.getElementById("fxLayer").innerHTML = ""; fxConfetti(20)');
  ok('撒花已关：一个节点都不建', J(ctx, 'document.getElementById("fxLayer").children.length') === 0,
    String(J(ctx, 'document.getElementById("fxLayer").children.length')));

  J(ctx, 'fxShake()');
  ok('抖屏已关：body 上没有 .fx-shake', String(J(ctx, 'document.body.className')).indexOf('fx-shake') < 0);

  ok('特效关掉后，游戏的随机状态一格没动', J(ctx, 'rngState') === stateBefore, J(ctx, 'rngState') + ' vs ' + stateBefore);
  ok('特效关掉后，也没有偷偷消耗随机次数', J(ctx, 'RNG_CALLS') === callsBefore);

  // 显式验证视觉随机与游戏随机是两条流：直接调 fxRand 不影响 rngState
  const s1 = J(ctx, 'rngState');
  J(ctx, 'fxRand(); fxRand(); fxRand();');
  ok('视觉随机（fxRand）不碰游戏随机流', J(ctx, 'rngState') === s1);
}

console.log('=== 六、音效开关 ===');
{
  const ctx = newCtx();
  J(ctx, 'localStorage.removeItem("life_sfx_on"); sfxInitPref();');
  ok('默认开着', J(ctx, 'SFX.on') === true);

  ok('点一下关掉', J(ctx, 'sfxToggle()') === false);
  ok('关掉后记住了', J(ctx, 'localStorage.getItem("life_sfx_on")') === '0');
  ok('按钮图标跟着变', J(ctx, 'document.getElementById("sfxBtn").textContent') === '🔇');

  J(ctx, 'sfxInitPref()');
  ok('下次打开还是关着', J(ctx, 'SFX.on') === false);

  ok('再点一下打开', J(ctx, 'sfxToggle()') === true);
  ok('打开也记住了', J(ctx, 'localStorage.getItem("life_sfx_on")') === '1');

  // 没有 AudioContext 的环境（node / 老浏览器）不许抛错
  let err = null;
  try { J(ctx, 'sfxCoin(5000); sfxLoss(); sfxCelebrate(); sfxBad();'); } catch (e) { err = e.message; }
  ok('没有音频设备也不报错', err === null, String(err));
  ok('拿不到音频上下文就安静降级', J(ctx, 'sfxAudio()') === null);
}

console.log('=== 七、结构：动效层与总闸真的在页面上 ===');
{
  const fs = require('fs');
  const path = require('path');
  const raw = fs.readFileSync(path.join(__dirname, '..', 'life.html'), 'utf8');
  ok('页面上有动效层容器（留着，将来恢复特效直接用）', raw.indexOf('id="fxLayer"') > 0);
  ok('页面上有音效开关', raw.indexOf('id="sfxBtn"') > 0);
  ok('现金那一格有 id（飘字要定位到它）', raw.indexOf('id="cashItem"') > 0 && raw.indexOf('id="cashValue"') > 0);
  ok('资产栏每次重绘都对一次账', raw.indexOf('fxCashWatch(cash, total)') > 0);
  ok('启动时读回音效偏好', raw.indexOf('sfxInitPref();') > 0);

  // 语义类必须有对应样式，否则白标
  ['gain', 'loss', 'good', 'bad', 'milestone'].forEach(cls => {
    ok('有 .nline.' + cls + ' 的样式', raw.indexOf('.narrative .nline.' + cls) > 0);
  });

  // 总闸：JS 一道、CSS 一道，两道都要在
  ok('JS 总闸在（fxReducedMotion 恒 true）',
    /function fxReducedMotion\(\)\{\s*\n\s*return true;/.test(raw));
  ok('CSS 总闸在（.fx-shake 动画被压掉）', raw.indexOf('.fx-shake{animation:none!important}') > 0);
  ok('CSS 总闸在（全屏红闪被隐藏）', raw.indexOf('.fx-flash{display:none!important}') > 0);
  ok('CSS 总闸在（V3 卡片不再滑入）', raw.indexOf('.v3-ev{animation:none!important}') > 0);
  ok('仍然保留 prefers-reduced-motion 的兜底', raw.indexOf('prefers-reduced-motion') > 0);
}

console.log('\n=== 结果 ===');
console.log('通过 ' + pass + ' / ' + (pass + fail));
if (fail) { console.log('失败项：'); fails.forEach(f => console.log('  · ' + f)); process.exit(1); }
