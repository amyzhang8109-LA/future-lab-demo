// 第二轮审查 · NEW-002（AI 事件不校验年代与人物）+ NEW-003（aiExpand 占位）
//
// 审查原话：
//   NEW-002 wrapLlmEvent 接受 1965 年智能手机剧情，实际 true，预期拒绝。
//   NEW-003 aiExpand 仍占位（P1，功能缺失）。
//
// NEW-002 复现时有个细节值得记下来：审查报告说"返回 true"，我实测返回 null ——
// 因为 wrapLlmEvent 只做结构校验，第二个参数被忽略，它根本没看年份。
// 所以修法不是改 wrapLlmEvent 的返回值，而是新增 validateLlmEvent(ev, year)，
// 在入队和取用两处各验一次。这个文件验的就是这张校验表本身。
const vm = require('vm');
const { makeContext, code } = require('./life_ui.js');

let pass = 0, fail = 0;
const fails = [];
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; fails.push(name + (extra ? '  → ' + extra : '')); console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
}
const run = (ctx, e) => vm.runInContext(e, ctx);

function newCtx() {
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  vm.runInContext(`
    // 一个"账本里有这些人"的人生：父亲王秀兰、母亲李桂芳、配偶陈明
    life = { name:"周小满", age:30, birthYear:1965, region:"县城", familyBg:"工薪",
             cash:1000, spouse:{name:"陈明"},
             familyMembers:[{rel:"父亲",name:"王秀兰"},{rel:"母亲",name:"李桂芳"}],
             network:[{name:"赵科长"}], friends:[{name:"孙强"}],
             history:[], stages:[], stageIdx:0, yearQueue:0, points:0 };
    curYear = 1995;
  `, ctx);
  return ctx;
}

const ev = (o) => Object.assign({
  title: '家里添了台收音机', desc: '父亲把它摆在柜子最上层，谁也不许碰。',
  options: [{ text: '天天听', result: '听坏了两节电池' }, { text: '只在晚上听', result: '省着用' }]
}, o || {});

console.log('\n=== 一、年代表（LLM_ANACHRONISM） ===');

{
  const ctx = newCtx();
  const ana = (t, y) => run(ctx, 'JSON.stringify(llmAnachronisms(' + JSON.stringify(t) + ',' + y + '))');

  ok('1965 年出现「智能手机」→ 命中', JSON.parse(ana('他掏出智能手机', 1965)).length === 1, ana('他掏出智能手机', 1965));
  ok('  报的是智能手机，不是"手机"（covers 去重）',
    /智能手机/.test(ana('他掏出智能手机', 1965)) && !/手机（1987/.test(ana('他掏出智能手机', 1965)),
    ana('他掏出智能手机', 1965));
  ok('1965 年出现「手机」→ 命中', JSON.parse(ana('他接了手机', 1965)).length === 1);
  ok('2020 年出现「智能手机」→ 不命中', JSON.parse(ana('他掏出智能手机', 2020)).length === 0);
  ok('1995 年出现「粮票」→ 命中（1993 年后已取消）', JSON.parse(ana('他从抽屉里翻出粮票', 1995)).length === 1);
  ok('1990 年出现「下岗」→ 命中（1994 年才有这个词）', JSON.parse(ana('厂里开始下岗', 1990)).length === 1);
  ok('2005 年出现「微信」→ 命中（2011 年后才有）', JSON.parse(ana('他在微信上说话', 2005)).length === 1);
  ok('2015 年出现「微信」→ 不命中', JSON.parse(ana('他在微信上说话', 2015)).length === 0);
  ok('1965 年普通农事文本 → 不命中', JSON.parse(ana('父亲去公社开会，回来时天已经黑了。', 1965)).length === 0);
  ok('1985 年出现「电脑」→ 不命中（边界年，正好有）', JSON.parse(ana('学校新买了电脑', 1985)).length === 0);
  ok('1984 年出现「电脑」→ 命中', JSON.parse(ana('学校新买了电脑', 1984)).length === 1);
}

console.log('\n=== 二、结构校验 ===');

{
  const ctx = newCtx();
  const v = (o, y) => run(ctx, 'JSON.stringify(validateLlmEvent(' + JSON.stringify(o) + ',' + (y || 1995) + '))');
  const okOf = (o, y) => JSON.parse(v(o, y)).ok;
  const whyOf = (o, y) => JSON.parse(v(o, y)).why;

  ok('正常事件 → 通过', okOf(ev()) === true, v(ev()));
  ok('缺 title → 拒绝', okOf({ desc: 'x', options: ev().options }) === false);
  ok('title 是空串 → 拒绝', okOf(ev({ title: '' })) === false);
  ok('缺 desc → 拒绝', okOf({ title: 'x', options: ev().options }) === false);
  ok('options 不是数组 → 拒绝', okOf(ev({ options: 'abc' })) === false);
  ok('options 只有 1 条 → 拒绝', okOf(ev({ options: [{ text: 'a', result: 'b' }] })) === false, whyOf(ev({ options: [{ text: 'a', result: 'b' }] })));
  ok('options 有 3 条但 2 条没 text → 拒绝',
    okOf(ev({ options: [{ text: 'a', result: 'b' }, { result: 'c' }, {}] })) === false);
  ok('空对象 → 拒绝', okOf({}) === false);
  ok('null → 拒绝', run(ctx, 'JSON.stringify(validateLlmEvent(null, 1995))').indexOf('"ok":false') >= 0);
}

console.log('\n=== 三、人物校验 ===');

{
  const ctx = newCtx();
  const v = (o, y) => run(ctx, 'JSON.stringify(validateLlmEvent(' + JSON.stringify(o) + ',' + (y || 1995) + '))');
  const okOf = (o, y) => JSON.parse(v(o, y)).ok;
  const whyOf = (o, y) => JSON.parse(v(o, y)).why;

  ok('people_used 全是账本里的人 → 通过',
    okOf(ev({ people_used: ['王秀兰', '李桂芳'] })) === true, v(ev({ people_used: ['王秀兰', '李桂芳'] })));
  ok('people_used 里有陌生人「林志强」→ 拒绝',
    okOf(ev({ people_used: ['王秀兰', '林志强'] })) === false);
  ok('  拒绝理由点名了那个人',
    /林志强/.test(whyOf(ev({ people_used: ['林志强'] }))), whyOf(ev({ people_used: ['林志强'] })));
  ok('people_used 里是配偶「陈明」→ 通过', okOf(ev({ people_used: ['陈明'] })) === true);
  ok('people_used 里是本人「周小满」→ 通过', okOf(ev({ people_used: ['周小满'] })) === true);

  // 模型没报 people_used 时的退路：看引号里那 2–4 个字
  ok('没报 people_used，正文引号里是陌生人 → 拒绝',
    okOf(ev({ desc: '邻居「林志强」来借东西。' })) === false,
    whyOf(ev({ desc: '邻居「林志强」来借东西。' })));
  ok('没报 people_used，正文引号里是已知人名 → 通过',
    okOf(ev({ desc: '父亲「王秀兰」把东西收好。' })) === true);
  ok('没报 people_used，正文引号里是角色词「父亲」→ 通过',
    okOf(ev({ desc: '「父亲」把东西收好。' })) === true);
  ok('没报 people_used，正文引号里是普通词「铁饭碗」→ 通过',
    okOf(ev({ desc: '他捧着「铁饭碗」，不敢松手。' })) === true,
    whyOf(ev({ desc: '他捧着「铁饭碗」，不敢松手。' })));
  ok('没报 people_used，正文引号里是「大锅饭」→ 通过',
    okOf(ev({ desc: '那时候吃的是「大锅饭」。' })) === true,
    whyOf(ev({ desc: '那时候吃的是「大锅饭」。' })));
  ok('没报 people_used，正文引号里是姓赵的陌生人「赵富贵」→ 拒绝',
    okOf(ev({ desc: '厂里新来的「赵富贵」爱说话。' })) === false,
    whyOf(ev({ desc: '厂里新来的「赵富贵」爱说话。' })));
  ok('没报 people_used，昵称「阿强」不算人名 → 通过（已知取舍）',
    okOf(ev({ desc: '隔壁「阿强」跑来借扳手。' })) === true,
    whyOf(ev({ desc: '隔壁「阿强」跑来借扳手。' })));
}

console.log('\n=== 四、未来段 ===');

{
  const ctx = newCtx();
  const v = (o, y) => run(ctx, 'JSON.stringify(validateLlmEvent(' + JSON.stringify(o) + ',' + y + '))');
  const okOf = (o, y) => JSON.parse(v(o, y)).ok;

  ok('2035 年、没标假设 → 拒绝', okOf(ev(), 2035) === false);
  ok('2035 年、写了「如果」→ 通过', okOf(ev({ desc: '如果这条路走得通，日子会不一样。' }), 2035) === true);
  ok('2035 年、写了「模拟」→ 通过', okOf(ev({ desc: '这是一段模拟推演。' }), 2035) === true);
  ok('2020 年、没标假设 → 通过（不是未来段）', okOf(ev(), 2020) === true);
  ok('2030 年、没标假设 → 通过（还在外推段内）', okOf(ev(), 2030) === true);
}

console.log('\n=== 五、不合格的事件不许被消费 ===');

{
  const ctx = newCtx();
  // 一个结构完整、但年代错得离谱的事件
  const bad = { title: '你在手机上刷到一条视频', desc: '短视频里的人在跳舞。',
    options: [{ text: '接着刷', result: '看到半夜' }, { text: '关掉', result: '睡了' }] };
  run(ctx, 'llmEventCache.length = 0; llmEventCache.push({ gen:LLM_GEN, lifeId:llmCurrentLifeId(), year:curYear, payload:' + JSON.stringify(bad) + ' })');
  const got = run(ctx, 'llmTakeCachedEvent()');
  ok('缓存里确实有这一条（队列本身不筛内容）', !!got);
  const recheck = JSON.parse(run(ctx, 'JSON.stringify(validateLlmEvent(' + JSON.stringify(bad) + ', curYear))'));
  ok('但取用时复核不通过', recheck.ok === false, JSON.stringify(recheck));
  ok('  理由指向年代', /年代不符/.test(String(recheck.why)), String(recheck.why));
}

console.log('\n=== 六、aiExpand 的地址推导（NEW-003） ===');

{
  const ctx = newCtx();
  const ep = (x) => run(ctx, 'LLM_EVENT_ENDPOINT=' + JSON.stringify(x) + '; llmExpandEndpoint()');
  ok('没配地址 → 空串（按钮就不该出现）', ep('') === '');
  ok('/event → /expand', ep('http://127.0.0.1:8787/event') === 'http://127.0.0.1:8787/expand', ep('http://127.0.0.1:8787/event'));
  ok('/event/ → /expand（容忍尾斜杠）', ep('http://127.0.0.1:8787/event/') === 'http://127.0.0.1:8787/expand', ep('http://127.0.0.1:8787/event/'));
  ok('不是 /event 结尾 → 空串（不乱猜路径）', ep('https://api.example.com/v1/chat') === '', ep('https://api.example.com/v1/chat'));
  ok('aiExpand 在没有地址时不抛错、只写一句说明',
    run(ctx, 'LLM_EVENT_ENDPOINT=""; (function(){ try{ aiExpand("随便什么"); return "ok"; }catch(e){ return "throw:"+e.message; } })()') === 'ok');
}

console.log('\n=== 七、口令从 query 进来（代理端现在要校验它） ===');

{
  const ctx = makeContext();
  ctx.location.search = '?llm=1&llmtoken=tk-abc123';
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  ok('从 ?llmtoken= 读到口令', run(ctx, 'LLM_PROXY_TOKEN') === 'tk-abc123', run(ctx, 'LLM_PROXY_TOKEN'));
  ok('?llm=1 指向本地默认地址', /^http:\/\/127\.0\.0\.1:8787\/event$/.test(run(ctx, 'LLM_EVENT_ENDPOINT')),
    run(ctx, 'LLM_EVENT_ENDPOINT'));
}

{
  const ctx = makeContext();
  ctx.location.search = '?llm=' + encodeURIComponent('https://my.proxy/event') + '&llmtoken=' + encodeURIComponent('a b');
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  ok('?llm=<url> 用给定地址', run(ctx, 'LLM_EVENT_ENDPOINT') === 'https://my.proxy/event', run(ctx, 'LLM_EVENT_ENDPOINT'));
  ok('口令里的百分号编码会解码', run(ctx, 'LLM_PROXY_TOKEN') === 'a b', run(ctx, 'LLM_PROXY_TOKEN'));
}

{
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  ok('没带 query 时地址为空（不偷偷连本地端口）', run(ctx, 'LLM_EVENT_ENDPOINT') === '', run(ctx, 'LLM_EVENT_ENDPOINT'));
  ok('没带 query 时口令为空', run(ctx, 'LLM_PROXY_TOKEN') === '');
}

console.log('\n' + '='.repeat(56));
console.log('AI 事件校验：' + pass + ' 通过 / ' + fail + ' 失败');
if (fail) { console.log('失败项：'); fails.forEach(f => console.log('  · ' + f)); }
process.exit(fail ? 1 : 0);
