// 存档可靠性回归（问题6）
// 规则：
//   ① 存档三级降级：完整 → 摘照片 → 认栽并提示（给导出出口）
//   ② 静默失败不再有：真存不下必须喊出来；玩家点了"安静"，才不喊
//   ③ 导出 / 导入 / 版本迁移，老存档读进来要补全字段
//   ④ 归档：只有真写进去了，才允许标 _archived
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
  // 可编程的 localStorage：__fail(k, v) 返回 true 就当作配额满
  vm.runInContext(`
    var __store = {};
    var __fail = null;
    localStorage = {
      getItem: function(k){ return Object.prototype.hasOwnProperty.call(__store, k) ? __store[k] : null; },
      setItem: function(k, v){
        if(typeof __fail === 'function' && __fail(k, String(v))){
          var e = new Error('The quota has been exceeded.'); e.name = 'QuotaExceededError'; throw e;
        }
        __store[k] = String(v);
      },
      removeItem: function(k){ delete __store[k]; }
    };
    // 导入用的文件读取桩：先抓住 reader 实例，测试里手动触发 onload
    var __reader = null, __reloaded = 0;
    FileReader = function(){ var self = this; __reader = self; this.readAsText = function(f){ self.result = f.__t; }; };
    location.reload = function(){ __reloaded++; };
    // 导入成功后会 setTimeout(..., 800) 再刷新：只有这一个延迟要立刻执行
    setTimeout = function(fn, d){ if(typeof fn === 'function' && d === 800) fn(); return 0; };
    Blob = function(parts, opt){ this.parts = parts; this.type = opt && opt.type; __lastBlob = this; };
    URL = { createObjectURL: function(){ return 'blob:x'; }, revokeObjectURL: function(){} };
  `, ctx);
  return ctx;
}
const run = (ctx, e) => vm.runInContext(e, ctx);

function base(ctx, cfg) {
  run(ctx, 'life = {name:"测",gender:"女",birthYear:1990,region:"二线城市",era:"",familyBg:"工薪",circle:"工薪",age:72,' +
    'startNode:"x",education:"本科",school:"985",schoolYear:"",schoolEnrolled:false,preschool:false,health:"健康",talent:"",cash:200000,' +
    'salaryYear:120000,career:null,lastCareer:null,careerTrack:"",workYears:30,insuredYearsTotal:30,retired:true,' +
    'married:true,hasChild:true,childCount:1,childBirthAge:28,spouse:null,' +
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
const stored = (ctx) => { const v = run(ctx, 'localStorage.getItem(SAVE_KEY)'); return v ? JSON.parse(v) : null; };
const toastHtml = (ctx) => run(ctx, '$("saveToast").innerHTML');
const toastHidden = (ctx) => run(ctx, '$("saveToast").classList.contains("hidden")');
const failAll = (ctx) => run(ctx, '__fail = function(){ return true; };');
const failOver = (ctx, n) => run(ctx, '__fail = function(k, v){ return v.length > ' + n + '; };');
const noFail = (ctx) => run(ctx, '__fail = null;');

console.log('\n=== 一、正常存档 ===');

// 1. 存得进去，带版本号
{
  const ctx = newCtx(); base(ctx);
  const r = run(ctx, 'saveGame()');
  const d = stored(ctx);
  ok('saveGame 返回 true', r === true);
  ok('确实落盘了', !!d);
  ok('带版本号 3', d && d.version === 3);
  ok('有 lastVisit 日期', !!(d && d.lastVisit));
  ok('人生数据在 life 字段里', !!(d && d.life && d.life.job === '工程师'));
  ok('状态记成 ok', run(ctx, 'lastSaveState.ok') === true);
}

// 2. 照片太大时，lean 模式摘照片，其它字段一个不少
{
  const ctx = newCtx(); base(ctx, { photo: 'data:image/jpeg;base64,' + 'A'.repeat(5000) });
  const lean = run(ctx, 'JSON.stringify(buildSavePayload(true))');
  const full = run(ctx, 'JSON.stringify(buildSavePayload(false))');
  const ol = JSON.parse(lean), of = JSON.parse(full);
  ok('lean 版没有照片', ol.life.photo === null);
  ok('完整版带着照片', String(of.life.photo).length > 5000);
  ok('lean 版其它字段没丢', ol.life.points === 120 && ol.life.workYears === 30);
  ok('没动内存里的人生（照片还在）', String(run(ctx, 'life.photo')).length > 5000);
}

console.log('\n=== 二、写不进去时怎么办 ===');

// 3. 完整存失败 → 摘照片再试 → 成功，并且要告诉玩家
{
  const ctx = newCtx(); base(ctx, { photo: 'data:image/jpeg;base64,' + 'A'.repeat(9000) });
  // 限死 4000 字符：带照片的整份超了，摘了照片就装得下
  failOver(ctx, 4000);
  const r = run(ctx, 'saveGame()');
  const d = stored(ctx);
  ok('降级后仍然存上了', r === true);
  ok('落盘的是摘了照片的那份', d && d.life.photo === null);
  ok('状态里标记了 lean', run(ctx, 'lastSaveState.lean') === true);
  ok('有提示（说了照片的事）', /照片/.test(toastHtml(ctx)));
  ok('提示是 warn 档', /save-toast warn/.test(run(ctx, '$("saveToast").className')));
  ok('提示看得见', toastHidden(ctx) === false);
}

// 4. 两次都失败 → 返回 false + 明确报错 + 给导出出口
{
  const ctx = newCtx(); base(ctx);
  failAll(ctx);
  const r = run(ctx, 'saveGame()');
  ok('返回 false', r === false);
  ok('没留下半份存档', stored(ctx) === null);
  ok('状态记成 ok:false', run(ctx, 'lastSaveState.ok') === false);
  ok('状态里带了错误原因', /Quota/i.test(String(run(ctx, 'lastSaveState.err'))));
  ok('提示说的是"没存上"', /没存上|进度/.test(toastHtml(ctx)));
  ok('提示里带导出按钮', /exportSave\(\)/.test(toastHtml(ctx)));
  ok('报错是 err 档', /save-toast err/.test(run(ctx, '$("saveToast").className')));
}

// 5. 安静存（quiet）失败也不弹窗，但返回值照样诚实
{
  const ctx = newCtx(); base(ctx);
  failAll(ctx);
  run(ctx, '$("saveToast").classList.add("hidden"); $("saveToast").innerHTML = "OLD";');
  const r = run(ctx, 'saveGame(true)');
  ok('quiet 下返回 false', r === false);
  ok('quiet 下不弹提示', toastHtml(ctx) === 'OLD');
}

// 6. 一分钟内重复失败，不要每走一步喊一次
{
  const ctx = newCtx(); base(ctx);
  failAll(ctx);
  run(ctx, 'saveGame()');
  run(ctx, '$("saveToast").innerHTML = "KEEP";');
  run(ctx, 'saveGame()');
  run(ctx, 'saveGame()');
  ok('60 秒内只喊一遍', toastHtml(ctx) === 'KEEP');
  // 过了窗口就该再喊
  run(ctx, 'lastFailToastAt = Date.now() - 120000;');
  run(ctx, 'saveGame()');
  ok('过了 60 秒会再喊一次', /没存上|进度/.test(toastHtml(ctx)));
}

// 7. 一次成功就该把"上次失败"的窗口清掉（别把成功也当成失败喊）
{
  const ctx = newCtx(); base(ctx);
  run(ctx, 'saveGame()');
  ok('成功后没有报错提示', !/没存上/.test(toastHtml(ctx)));
  ok('成功后状态 ok', run(ctx, 'lastSaveState.ok') === true);
}

console.log('\n=== 三、导出 ===');

// 8. 导出前先存一次，导出的就是最新的
{
  const ctx = newCtx(); base(ctx, { points: 777 });
  const r = run(ctx, 'exportSave()');
  const blob = run(ctx, '(__lastBlob && __lastBlob.parts[0]) || ""');
  let parsed = null;
  try { parsed = JSON.parse(blob); } catch (e) {}
  ok('导出返回 true', r === true);
  ok('导出的内容是合法 JSON', !!parsed);
  ok('导出的是当前这一生', parsed && parsed.life && parsed.life.points === 777);
  ok('导出前先落了一次盘', parsed && parsed.version === 3);
  ok('提示说已导出', /已导出/.test(toastHtml(ctx)));
}

// 9. 连存储都读不出来时，至少把内存里这一生导出去
{
  const ctx = newCtx(); base(ctx, { points: 654 });
  failAll(ctx);
  const r = run(ctx, 'exportSave()');
  const blob = run(ctx, '(__lastBlob && __lastBlob.parts[0]) || ""');
  const parsed = blob ? JSON.parse(blob) : null;
  ok('照样导得出来', r === true);
  ok('导出的是内存里的状态', parsed && parsed.life.points === 654);
}

// 10. 老浏览器没有 Blob：退成新窗口，并说明白
{
  const ctx = newCtx(); base(ctx);
  run(ctx, 'Blob = undefined;');
  const r = run(ctx, 'exportSave()');
  ok('不支持下载时返回 false', r === false);
  ok('提示换成了新窗口', /新窗口/.test(toastHtml(ctx)));
}

console.log('\n=== 四、老存档迁移 ===');

// 11. v1 老档：缺字段补上，已有的不能覆盖
{
  const ctx = newCtx(); base(ctx);
  const v1 = JSON.stringify({
    lastVisit: '2026-01-01',
    life: { name: '老档', age: 40, points: 999, cash: 5000, history: [] }
  });
  run(ctx, 'localStorage.setItem(SAVE_KEY, ' + JSON.stringify(v1) + ');');
  const got = run(ctx, 'JSON.stringify(loadGame())');
  const d = JSON.parse(got);
  ok('v1 升到最新版（3）', d.version === 3);
  ok('已有的积分没被覆盖', d.life.points === 999);
  ok('已有的现金没被覆盖', d.life.cash === 5000);
  ok('补上了 actions', Array.isArray(d.life.actions));
  ok('补上了 achv', d.life.achv && typeof d.life.achv === 'object');
  ok('补上了 yearGoals', Array.isArray(d.life.yearGoals));
  ok('补上了 netFlags', d.life.netFlags && typeof d.life.netFlags === 'object');
  ok('补上了 workYears', d.life.workYears === 0);
  ok('补上了兜底字段（null）', d.life.lifeline === null && d.life.lifeline !== undefined);
}

// 12. 已经是 v2 的存档：原样读回，不重复补
{
  const ctx = newCtx(); base(ctx);
  run(ctx, 'saveGame()');
  const d = JSON.parse(run(ctx, 'JSON.stringify(loadGame())'));
  ok('v3 档读回来还是 v3', d.version === 3);
  ok('v2 档的点数没变', d.life.points === 120);
}

// 13. 坏存档不该让游戏起不来
{
  const ctx = newCtx(); base(ctx);
  run(ctx, 'localStorage.setItem(SAVE_KEY, "{坏掉的 json");');
  ok('读坏档返回 null', run(ctx, 'loadGame()') === null);
}

console.log('\n=== 五、导入 ===');

// 14. 正常导入
{
  const ctx = newCtx(); base(ctx);
  const payload = JSON.stringify({ version: 2, life: { name: '导入', age: 33, points: 4321 } });
  run(ctx, 'var inp=$("saveFileInput"); inp.files=[{__t:' + JSON.stringify(payload) + '}]; bindImportSave(); inp.onchange();');
  run(ctx, 'if(__reader && __reader.onload) __reader.onload();');
  const d = stored(ctx);
  ok('导入后存档换成了文件里的', d && d.life.points === 4321);
  ok('导入后提示了', /已导入/.test(toastHtml(ctx)));
  ok('导入后触发了重载', run(ctx, '__reloaded') === 1);
}

// 15. 不是 JSON 的文件
{
  const ctx = newCtx(); base(ctx);
  run(ctx, 'var inp=$("saveFileInput"); inp.files=[{__t:"这不是存档"}]; bindImportSave(); inp.onchange();');
  run(ctx, 'if(__reader && __reader.onload) __reader.onload();');
  ok('坏文件不覆盖现有存档', stored(ctx) === null);
  ok('坏文件有提示', /不是有效的存档/.test(toastHtml(ctx)));
}

// 16. 是 JSON 但没有人生数据
{
  const ctx = newCtx(); base(ctx);
  run(ctx, 'var inp=$("saveFileInput"); inp.files=[{__t:"{\\"hello\\":1}"}]; bindImportSave(); inp.onchange();');
  run(ctx, 'if(__reader && __reader.onload) __reader.onload();');
  ok('没有 life 字段就拒收', stored(ctx) === null);
  ok('提示找不到人生数据', /没有找到人生数据/.test(toastHtml(ctx)));
}

// 17. 导入时空间不够
{
  const ctx = newCtx(); base(ctx);
  const payload = JSON.stringify({ version: 2, life: { name: '大档', age: 50, blob: 'B'.repeat(3000) } });
  run(ctx, 'var inp=$("saveFileInput"); inp.files=[{__t:' + JSON.stringify(payload) + '}]; bindImportSave(); inp.onchange();');
  failOver(ctx, 100);
  run(ctx, 'if(__reader && __reader.onload) __reader.onload();');
  ok('存不下时不覆盖旧档', stored(ctx) === null);
  ok('存不下有提示', /存不下|空间不足/.test(toastHtml(ctx)));
}

console.log('\n=== 六、归档（我的人生体验）===');

// 18. 写成功才标"已归档"
{
  const ctx = newCtx(); base(ctx);
  run(ctx, 'archiveCurrentLife()');
  const arr = JSON.parse(run(ctx, 'localStorage.getItem(ARCHIVE_KEY)') || '[]');
  ok('归档真的写进去了', arr.length === 1);
  ok('写进去了才标 _archived', run(ctx, 'life._archived') === true);
  ok('归档里有评分', arr[0] && typeof arr[0].score === 'number');
}

// 19. 一整份塞不下，就挤掉最老的再试
{
  const ctx = newCtx(); base(ctx);
  const old = [];
  for (let i = 0; i < 12; i++) old.push({ id: i, name: '旧' + i, age: 70, endYear: 2000 + i, score: 6000, dims: {}, history: [] });
  run(ctx, 'localStorage.setItem(ARCHIVE_KEY, ' + JSON.stringify(JSON.stringify(old)) + ');');
  // 13 条（老 12 + 新 1）放不下，挤到 10 条就放得下
  run(ctx, '__fail = function(k, v){ if(String(k).indexOf("archive") < 0) return false; try{ return JSON.parse(v).length > 10; }catch(e){ return false; } };');
  run(ctx, 'archiveCurrentLife()');
  const arr = JSON.parse(run(ctx, 'localStorage.getItem(ARCHIVE_KEY)') || '[]');
  ok('挤掉最老的之后写进去了', arr.length === 10);
  ok('照样标了 _archived', run(ctx, 'life._archived') === true);
}

// 20. 两次都失败：不能标已归档，而且要告诉玩家（否则这段人生再也归档不进去）
{
  const ctx = newCtx(); base(ctx);
  failAll(ctx);
  run(ctx, 'archiveCurrentLife()');
  ok('彻底失败时不标 _archived', run(ctx, 'life._archived') === false);
  ok('彻底失败时喊出来', /没能存进/.test(toastHtml(ctx)));
  ok('提示里带导出出口', /exportSave\(\)/.test(toastHtml(ctx)));

  // 空间腾出来以后，这段人生还能再归档一次
  noFail(ctx);
  run(ctx, 'archiveCurrentLife()');
  ok('重试能成功', run(ctx, 'life._archived') === true);
  const arr = JSON.parse(run(ctx, 'localStorage.getItem(ARCHIVE_KEY)') || '[]');
  ok('重试后归档里有这一段', arr.length === 1);
}

// 21. 同一段人生不重复归档
{
  const ctx = newCtx(); base(ctx);
  run(ctx, 'archiveCurrentLife(); archiveCurrentLife(); archiveCurrentLife();');
  const arr = JSON.parse(run(ctx, 'localStorage.getItem(ARCHIVE_KEY)') || '[]');
  ok('点了三次也只有一条', arr.length === 1);
}

console.log('\n=== 结果 ===');
console.log('通过 ' + pass + ' / ' + (pass + fail));
if (fail) { console.log('\n未通过：'); fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
