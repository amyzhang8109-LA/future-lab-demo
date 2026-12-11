// 第二轮审查 · NEW-001 / NEW-002（AI 缓存串局、内容不校验）
//
// 审查原话：
//   NEW-001 llmEventCache.push({title:"old"}); reset(); llmEventCache.length 实际 1，预期 0。P0
//   NEW-002 wrapLlmEvent 接受 1965 年智能手机剧情，实际 true，预期拒绝。P1
//
// 这两条的共同点：AI 给的东西"看起来能用"就直接用了，没问过它属于哪一局、哪一年。
// 后果不是崩，是静默错 —— 玩家换了一局，屏幕上冒出去年那局的邻居；
// 1965 年的人从口袋里掏出手机。没有报错，所以也没人会发现。
//
// 这个文件验四件事：
//   ① 换局/读档，旧缓存必须清零，旧请求必须作废
//   ② 迟到响应不许进队，也不许把新请求的 inflight 清掉
//   ③ 取用的时候还要再验一遍（入队合格 ≠ 取用时还合格）
//   ④ 队列有上限，满了丢最旧的，不是无限堆
const vm = require('vm');
const { makeContext, code } = require('./life_ui.js');

let pass = 0, fail = 0;
const fails = [];
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; fails.push(name + (extra ? '  → ' + extra : '')); console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
}
const run = (ctx, e) => vm.runInContext(e, ctx);
const tick = () => new Promise(r => setTimeout(r, 0));

function newCtx() {
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  vm.runInContext(`
    var __store = {};
    localStorage = {
      getItem: function(k){ return Object.prototype.hasOwnProperty.call(__store,k) ? __store[k] : null; },
      setItem: function(k,v){ __store[k] = String(v); },
      removeItem: function(k){ delete __store[k]; }
    };
    // 可控 fetch：不真的发请求，把 resolve/reject 留给测试手动触发，
    // 这样才能造出"请求发出去了，但世界已经换了"这个时序。
    globalThis.__pending = [];
    globalThis.fetch = function(url, opt){
      return new Promise(function(resolve, reject){
        __pending.push({ url:url, opt:opt, resolve:resolve, reject:reject });
      });
    };
    globalThis.__ctrls = [];
    globalThis.AbortController = function(){
      var self = this;
      this.aborted = false;
      this.signal = { __isSignal: true };
      this.abort = function(){ self.aborted = true; };
      __ctrls.push(this);
    };
    // 读档会重进阶段，阶段里可能拉起小游戏（扫雷要 canvas）。测试里直接给分收工。
    globalThis.mgShow = function(stage, type, onFinish){ if(typeof onFinish === "function") onFinish(100); };
  `, ctx);
  return ctx;
}

const EV = (title) => '({ ok:true, json:function(){ return Promise.resolve({ title:' + JSON.stringify(title) +
  ', desc:"某件小事发生了。", options:[{text:"按老办法办",result:"照旧"},{text:"换个做法",result:"另说"}] }); } })';

console.log('\n=== 一、换局必须清零（NEW-001） ===');

{
  const ctx = newCtx();
  run(ctx, 'reset()');
  run(ctx, 'llmEventCache.push({ gen:LLM_GEN, lifeId:"whatever", year:curYear, payload:{title:"上一局的旧事"} })');
  const before = run(ctx, 'llmEventCache.length');
  const genBefore = run(ctx, 'LLM_GEN');
  const idBefore = run(ctx, 'llmCurrentLifeId()');

  run(ctx, 'reset()');
  const after = run(ctx, 'llmEventCache.length');
  const genAfter = run(ctx, 'LLM_GEN');
  const idAfter = run(ctx, 'llmCurrentLifeId()');

  ok('换局前缓存里有 1 条', before === 1, String(before));
  ok('reset() 后缓存清零（NEW-001 原断言）', after === 0, String(after));
  ok('reset() 让世界代数 +1', genAfter === genBefore + 1, genBefore + ' → ' + genAfter);
  ok('reset() 换了 lifeId', !!idAfter && idAfter !== idBefore, idBefore + ' → ' + idAfter);
  ok('新局的 lifeId 不是空串', idAfter.length > 3, idAfter);
}

{
  const ctx = newCtx();
  run(ctx, 'reset()');
  run(ctx, 'saveGame()');
  run(ctx, 'llmEventCache.push({ gen:LLM_GEN, lifeId:llmCurrentLifeId(), year:curYear, payload:{title:"读档前的旧事"} })');
  const before = run(ctx, 'llmEventCache.length');
  run(ctx, 'resumeGame(JSON.parse(localStorage.getItem(SAVE_KEY)))');
  const after = run(ctx, 'llmEventCache.length');
  ok('读档前缓存里有 1 条', before === 1, String(before));
  ok('读档后旧缓存清零', after === 0, String(after));
}

console.log('\n=== 二、取用时按四张身份证过滤 ===');

{
  const ctx = newCtx();
  run(ctx, 'reset()');
  const id = run(ctx, 'llmCurrentLifeId()');
  const yr = run(ctx, 'curYear');
  const put = (obj) => run(ctx, 'llmEventCache.length=0; llmEventCache.push(' + obj + ')');

  put('{ gen:LLM_GEN-1, lifeId:' + JSON.stringify(id) + ', year:' + yr + ', payload:{title:"旧世代"} }');
  ok('旧世代的事件取不出来', run(ctx, 'llmTakeCachedEvent()') === null);

  put('{ gen:LLM_GEN, lifeId:"L-另一个存档", year:' + yr + ', payload:{title:"别人的"} }');
  ok('别的存档的事件取不出来', run(ctx, 'llmTakeCachedEvent()') === null);

  put('{ gen:LLM_GEN, lifeId:' + JSON.stringify(id) + ', year:' + (yr - 5) + ', payload:{title:"五年前"} }');
  ok('五年前的事件取不出来', run(ctx, 'llmTakeCachedEvent()') === null);

  put('{ gen:LLM_GEN, lifeId:' + JSON.stringify(id) + ', year:"1998", payload:{title:"年份是字符串"} }');
  ok('年份不是数字的事件取不出来', run(ctx, 'llmTakeCachedEvent()') === null);

  put('{ gen:LLM_GEN, lifeId:' + JSON.stringify(id) + ', year:' + yr + ', payload:{title:"本局本年"} }');
  const got = run(ctx, 'llmTakeCachedEvent()');
  ok('本局本年的事件能取出来', !!(got && got.payload && got.payload.title === '本局本年'),
    JSON.stringify(got && got.payload));

  put('{ gen:LLM_GEN, lifeId:' + JSON.stringify(id) + ', year:' + (yr - 1) + ', payload:{title:"去年预取"} }');
  const gotPrev = run(ctx, 'llmTakeCachedEvent()');
  ok('去年预取的（跨年消费）能取出来', !!(gotPrev && gotPrev.payload && gotPrev.payload.title === '去年预取'));

  ok('取走后就没了（不是重复消费）', run(ctx, 'llmTakeCachedEvent()') === null);
}

console.log('\n=== 三、迟到响应（换局之后才回来） ===');

(async () => {
  {
    const ctx = newCtx();
    run(ctx, 'reset()');
    run(ctx, 'LLM_EVENT_ENDPOINT = "http://127.0.0.1:9/event"');
    run(ctx, 'requestLlmEvent({ year:curYear, age:life.age })');
    ok('请求确实发出去了', run(ctx, '__pending.length') === 1, String(run(ctx, '__pending.length')));
    ok('发出后 inflight=true', run(ctx, 'LLM_STATUS.inflight') === true);
    ok('请求头里没有空口令', !run(ctx, '__pending[0].opt.headers["x-proxy-token"]'));

    run(ctx, 'reset()');                       // 玩家在这一刻重开
    ok('换局后 inflight 立刻复位（不会永久卡住 AI）', run(ctx, 'LLM_STATUS.inflight') === false);
    ok('换局时 abort 了旧请求', run(ctx, '__ctrls.length > 0 && __ctrls[0].aborted === true'),
      String(run(ctx, '__ctrls.length')));

    run(ctx, '__pending[0].resolve(' + EV('旧局的那场雨') + ')');
    await tick();
    await tick();
    ok('迟到响应不入队', run(ctx, 'llmEventCache.length') === 0, String(run(ctx, 'llmEventCache.length')));
    ok('迟到响应被记成 stale', run(ctx, 'LLM_STATUS.state') === 'stale', run(ctx, 'LLM_STATUS.state'));
    ok('迟到响应不被当成失败计数', run(ctx, 'LLM_STATUS.fail') === 0, String(run(ctx, 'LLM_STATUS.fail')));
  }

  console.log('\n=== 四、正常响应与并发闸 ===');

  {
    const ctx = newCtx();
    run(ctx, 'reset()');
    run(ctx, 'LLM_EVENT_ENDPOINT = "http://127.0.0.1:9/event"');
    run(ctx, 'requestLlmEvent({ year:curYear, age:life.age })');
    run(ctx, 'requestLlmEvent({ year:curYear, age:life.age })');
    ok('上一个没回来时不再发第二个', run(ctx, '__pending.length') === 1, String(run(ctx, '__pending.length')));

    run(ctx, '__pending[0].resolve(' + EV('本局该有的事') + ')');
    await tick(); await tick();
    ok('合格响应入队', run(ctx, 'llmEventCache.length') === 1, String(run(ctx, 'llmEventCache.length')));
    ok('入队后 inflight 复位', run(ctx, 'LLM_STATUS.inflight') === false);
    ok('状态记成 ok', run(ctx, 'LLM_STATUS.state') === 'ok', run(ctx, 'LLM_STATUS.state'));
    ok('入队条目带着 lifeId', !!run(ctx, 'llmEventCache[0].lifeId'));
    ok('入队条目带着 gen', run(ctx, 'llmEventCache[0].gen') === run(ctx, 'LLM_GEN'));
    ok('入队条目带着 year', run(ctx, 'llmEventCache[0].year') === run(ctx, 'curYear'));

    // 换个局面，旧条目还在队里，但不该被新局取走
    run(ctx, 'reset()');
    run(ctx, 'llmEventCache.push({ gen:LLM_GEN-1, lifeId:llmCurrentLifeId(), year:curYear, payload:{title:"x"} })');
    ok('跨局残留条目取不出来', run(ctx, 'llmTakeCachedEvent()') === null);
  }

  console.log('\n=== 五、队列上限 ===');

  {
    const ctx = newCtx();
    run(ctx, 'reset()');
    run(ctx, 'LLM_EVENT_ENDPOINT = "http://127.0.0.1:9/event"');
    const cap = run(ctx, 'LLM_QUEUE_MAX');
    const titles = [];
    for (let i = 0; i < cap + 3; i++) {
      run(ctx, 'requestLlmEvent({ year:curYear, age:life.age })');
      const idx = run(ctx, '__pending.length') - 1;
      run(ctx, '__pending[' + idx + '].resolve(' + EV('第' + i + '条') + ')');
      await tick(); await tick();
      titles.push(i);
    }
    const len = run(ctx, 'llmEventCache.length');
    ok('队列不超过 LLM_QUEUE_MAX（=' + cap + '）', len === cap, '实际 ' + len);
    ok('队里留下的是最新那几条', run(ctx, 'llmEventCache[llmEventCache.length-1].payload.title') === '第' + (cap + 2) + '条',
      run(ctx, 'llmEventCache[llmEventCache.length-1].payload.title'));
  }

  console.log('\n' + '='.repeat(56));
  console.log('AI 缓存与迟到响应：' + pass + ' 通过 / ' + fail + ' 失败');
  if (fail) { console.log('失败项：'); fails.forEach(f => console.log('  · ' + f)); }
  process.exit(fail ? 1 : 0);
})();
