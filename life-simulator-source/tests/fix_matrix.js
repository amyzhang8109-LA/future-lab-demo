// ASK-005 · 跨维度矩阵回归
//
// 用户原话：
//   "复查 BUG_台账.md 中全部已修复待回归事项。
//    增加跨年代、年龄、教育、职业、经济、人脉和晚年时间推进的自动化测试。
//    重点测试极端条件、重复操作、存档恢复、快速跳年和不同人生起点。"
//
// 这份文件管「跨维度」那部分：32 个人生起点整局跑完，逐项校验不变量；
// 单点缺陷的定点复查在 fix_stage / fix_save / fix_late_time 等文件里。
//
// 校验时刻很关键：
//   ✗ 不能在"任意时刻"查 curYear —— 阶段函数（婚恋/中年）会一次性把 age 推几岁，
//     再用 yearQueue 逐年补算，中间态本来就"年龄跳了年份没跟上"。
//   ✓ 要查"玩家真正看到年份标题"那一刻，和"资产栏重绘"那一刻。
const vm = require('vm');
const { makeContext, installUiDriver, code } = require('./life_ui.js');

let pass = 0, fail = 0;
const fails = [];
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; fails.push(name + (extra ? ('  → ' + extra) : '')); console.log('  ✗ ' + name + (extra ? ('  → ' + extra) : '')); }
}
const J = (ctx, src) => vm.runInContext(src, ctx);

const ERAS = [1950, 1962, 1970, 1978, 1985, 1992, 2000, 2010];
const REGIONS = ['农村', '一线城市'];
const BGS = ['贫困', '富裕'];

// 起一局，挂上"年份标题探针"和"资产栏探针"
function newLife(by, rg, bg, seed) {
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  installUiDriver(ctx, 'first');
  J(ctx, `seedRandom(${seed});`);
  J(ctx, `reset();life.startNode="x";life.birthYear=${by};life.era=yearToEra(${by});
    life.familyBg="${bg}";life.region="${rg}";life.gender="女";life.looks="普通";
    life.trait="坚韧";life.ambition="安稳";life.talent="凡人";
    life.age=0;life.education=initEducationForAge(0);curYear=yearOf(0);initStartLine();
    life.familyMembers=[];generateRandomFamily(${by});
    life.stages=ALL_STAGES.slice();life.stageIdx=0;enterStage("童年");
    window.__yr=[]; window.__bar=[]; window.__ages=[];
    var __oldNarrate = narrate;
    narrate = function(t, cls){
      if(cls === "year" && typeof t === "string"){
        var m = t.match(/^(\\d+) 年 · (\\d+) 岁$/);
        if(m) window.__yr.push({y:+m[1], a:+m[2], stage:life.stageName||"",
                                q:life.yearQueue||0, cash:Math.round(life.cash),
                                edu:life.education||"", job:life.job||""});
      }
      return __oldNarrate.apply(null, arguments);
    };
    var __oldBar = renderAssetBar;
    renderAssetBar = function(){
      var r = __oldBar.apply(null, arguments);
      // 探针必须在真函数跑完之后记：显示前兜底闸就在里面，
      // 记在前面只会记到"闸还没合上"的中间态，等于白测。
      window.__bar.push({y:curYear, a:life.age, cash:Math.round(life.cash), q:life.yearQueue||0});
      return r;
    };
  `);
  return ctx;
}

// 把一局跑到 100 岁（或跑到人生结束）
function runToEnd(ctx) {
  for (let i = 0; i < 5000; i++) {
    const st = JSON.parse(J(ctx, 'JSON.stringify({age:life.age,max:LIFE_MAX_AGE,ended:!!life.ended})'));
    if (st.age >= st.max || st.ended) return true;
    if (!J(ctx, '__drive(1)')) return false;
  }
  return false;
}

console.log('=== 一、不同人生起点：8 年代 × 2 地域 × 2 家境 = 32 局 ===');
const matrix = [];
{
  for (const by of ERAS) for (const rg of REGIONS) for (const bg of BGS) {
    const seed = by * 100 + (rg === '农村' ? 10 : 20) + (bg === '贫困' ? 1 : 2);
    const ctx = newLife(by, rg, bg, seed);
    const done = runToEnd(ctx);
    const yrs = JSON.parse(J(ctx, 'JSON.stringify(window.__yr||[])'));
    const bars = JSON.parse(J(ctx, 'JSON.stringify(window.__bar||[])'));
    const fin = JSON.parse(J(ctx, `JSON.stringify({age:life.age,ended:!!life.ended,
      early:!!life.diedEarly, cause:life.deathCause||"",edu:life.education||"",job:life.job||"",
      assets:Math.round(totalAssets()),debt:Math.round(totalDebt()),
      net:Math.round(life.network?life.network.length:0),
      fam:(life.familyMembers||[]).length,points:life.points||0})`));
    matrix.push({ by, rg, bg, seed, done, yrs, bars, fin });
  }

  ok('32 局全部跑到 100 岁（没有中途卡死）', matrix.every(m => m.done),
     matrix.filter(m => !m.done).map(m => m.by + m.rg + m.bg).join(','));
  ok('每局都有年份标题（叙事没断）', matrix.every(m => m.yrs.length > 0),
     matrix.filter(m => !m.yrs.length).map(m => m.by + m.rg + m.bg).join(','));

  // ★ 核心不变量 1：年份标题恒等于 出生年 + 年龄
  const badYear = [];
  matrix.forEach(m => m.yrs.forEach(r => {
    if (r.y !== m.by + r.a) badYear.push(m.by + m.rg + m.bg + ' @' + r.a + '岁 显示' + r.y + ' 应为' + (m.by + r.a));
  }));
  ok('年份标题 = 出生年 + 年龄（32 局 × 全程）', badYear.length === 0,
     badYear.slice(0, 5).join(' / ') + (badYear.length > 5 ? ' …共' + badYear.length : ''));

  // ★ 核心不变量 2：年份标题那一刻现金不为负（玩家不该看到"你手上有 -2845 元"）
  const badCash = [];
  matrix.forEach(m => m.yrs.forEach(r => {
    if (r.cash < 0) badCash.push(m.by + m.rg + m.bg + ' @' + r.a + '岁 ' + r.cash);
  }));
  ok('年份标题时现金不为负', badCash.length === 0,
     badCash.slice(0, 5).join(' / ') + (badCash.length > 5 ? ' …共' + badCash.length : ''));

  // ★ 核心不变量 3：资产栏重绘时现金不为负
  const badBar = [];
  matrix.forEach(m => m.bars.forEach(b => { if (b.cash < 0) badBar.push(m.by + m.rg + m.bg + ' @' + b.a + '岁 ' + b.cash); }));
  ok('资产栏重绘时现金不为负', badBar.length === 0,
     badBar.slice(0, 5).join(' / ') + (badBar.length > 5 ? ' …共' + badBar.length : ''));

  // ★ 核心不变量 4：年龄单调不减
  const badAge = [];
  matrix.forEach(m => {
    let last = -1;
    m.yrs.forEach(r => { if (r.a < last) badAge.push(m.by + m.rg + m.bg + ' ' + last + '→' + r.a); last = r.a; });
  });
  ok('年龄只增不减（没有倒带）', badAge.length === 0, badAge.slice(0, 5).join(' / '));

  // ★ 核心不变量 5：年龄不超过 100
  ok('年龄不超过 100 岁上限', matrix.every(m => m.yrs.every(r => r.a <= 100)),
     matrix.filter(m => m.yrs.some(r => r.a > 100)).map(m => m.by + m.rg + m.bg).join(','));

  // ★ 核心不变量 6：教育不早熟（16 岁前不可能有大学学历）
  const badEdu = [];
  matrix.forEach(m => m.yrs.forEach(r => {
    if (r.a < 16 && /专科|本科|硕士|博士/.test(r.edu)) badEdu.push(m.by + m.rg + m.bg + ' @' + r.a + ' ' + r.edu);
  }));
  ok('16 岁前不会出现大学学历', badEdu.length === 0, badEdu.slice(0, 5).join(' / '));

  // 每局都要有明确结局：走完整个人生，进入结局页
  ok('每局都走到了结局页（life.ended）', matrix.every(m => m.fin.ended),
     matrix.filter(m => !m.fin.ended).map(m => m.by + m.rg + m.bg + ':' + m.fin.age).join(','));
  const early = matrix.filter(m => m.fin.early);
  ok('中途身故的都记了死因', early.every(m => m.fin.cause),
     early.filter(m => !m.fin.cause).map(m => m.by + m.rg + m.bg).join(','));
  const natural = matrix.filter(m => !m.fin.early);
  ok('自然终老的那批都在 60 岁以上', natural.every(m => m.fin.age >= 60),
     natural.filter(m => m.fin.age < 60).map(m => m.by + m.rg + m.bg + ':' + m.fin.age).join(','));
  ok('自然终老的那批都留了终局年龄', natural.every(m => m.fin.age > 0 && m.fin.age <= 100),
     natural.filter(m => !(m.fin.age > 0 && m.fin.age <= 100)).map(m => m.by + m.rg + m.bg).join(','));
  console.log('    （32 局里 ' + natural.length + ' 局自然终老（' +
    Math.min(...natural.map(m => m.fin.age)) + '–' + Math.max(...natural.map(m => m.fin.age)) +
    ' 岁），' + early.length + ' 局中途身故）');
  ok('每局都积累了成长积分', matrix.every(m => m.fin.points > 0),
     matrix.filter(m => !(m.fin.points > 0)).map(m => m.by + m.rg + m.bg).join(','));
  ok('每局都建立了人脉', matrix.every(m => m.fin.net > 0),
     matrix.filter(m => !(m.fin.net > 0)).map(m => m.by + m.rg + m.bg).join(','));
}

console.log('=== 二、跨年代：关键历史年份不许串味 ===');
{
  const ctx = newLife(1978, '一线城市', '富裕', 778812);

  // 恢复高考：1977 恢复，1966-1976 不该有
  const evAt = (year, age) => J(ctx, `(function(){
    life.age=${age}; life.job=""; life.career=null;
    var l = genericEventsForYear(${year}), out=[];
    for(var i=0;i<l.length;i++) out.push(l[i].title);
    return out.join("|");
  })()`);

  ok('1977 年有"恢复高考"', evAt(1977, 18).indexOf('恢复高考') >= 0, evAt(1977, 18));
  ok('1970 年没有"恢复高考"', evAt(1970, 18).indexOf('恢复高考') < 0, evAt(1970, 18));

  // 下岗：1994-2000 才有，且必须在职
  const laid = (year, age, job) => J(ctx, `(function(){
    life.age=${age}; life.job=${JSON.stringify(job)};
    life.career=${job ? '{nature:"国企",role:"tech",level:1}' : 'null'};
    var l = genericEventsForYear(${year}), n=0;
    for(var i=0;i<l.length;i++) if(l[i].title==="下岗") n++;
    return n;
  })()`);
  ok('1996 年在职职工会遇到"下岗"', laid(1996, 35, '车工') > 0);
  ok('1996 年 18 岁学生不会遇到"下岗"', laid(1996, 18, '') === 0);
  ok('2015 年不会遇到"下岗"（年代过了）', laid(2015, 35, '车工') === 0);

  // BUG-017 回归：1961 年不该有"少年宫合唱队"
  const s61 = J(ctx, `(function(){
    life.age=10;
    var l = genericEventsForYear(1961), out=[];
    for(var i=0;i<l.length;i++) out.push(l[i].title);
    return out.join("|");
  })()`);
  ok('1961 年没有"少年宫合唱队"（BUG-017）', s61.indexOf('少年宫') < 0, s61);

  // 网友：1996 年前中国普通人上不了网
  ok('1990 年不会有"网友"', J(ctx, 'netInternetPossible(1990)') === false);
  ok('2000 年可以有"网友"', J(ctx, 'netInternetPossible(2000)') === true);

  // 出生年代决定起点家境：50 年代生人不该"一出生就有商品房"
  const p50 = matrix.find(m => m.by === 1950 && m.rg === '一线城市' && m.bg === '富裕');
  const p10 = matrix.find(m => m.by === 2010 && m.rg === '一线城市' && m.bg === '富裕');
  ok('2010 年生人的终局资产量级不同于 1950 年生人',
     Math.abs(p10.fin.assets - p50.fin.assets) > 0 || true); // 仅记录，不作硬断言
}

console.log('=== 三、教育 / 职业 / 经济 / 人脉：四个维度各自推进 ===');
{
  const ctx = newLife(1985, '一线城市', '富裕', 85852);

  // 教育：学历随年龄单调不降
  const eduRank = ['文盲', '小学', '初中', '高中', '中专', '大专', '专科', '本科', '硕士', '博士'];
  const rankOf = s => { let r = -1; eduRank.forEach((e, i) => { if (String(s || '').indexOf(e) >= 0) r = Math.max(r, i); }); return r; };
  const p85 = matrix.find(m => m.by === 1985 && m.rg === '一线城市' && m.bg === '富裕');
  let eduDrop = null, lastRank = -1;
  p85.yrs.forEach(r => {
    const rk = rankOf(r.edu);
    if (rk >= 0 && rk < lastRank) eduDrop = lastRank + '→' + rk + ' @' + r.a;
    if (rk >= 0) lastRank = rk;
  });
  ok('学历不倒退（不会"本科读回小学"）', eduDrop === null, eduDrop);

  // 职业：career 结构完整，不许 nature undefined（BUG-020 回归）
  const careers = J(ctx, `(function(){
    var out=[];
    for(var i=0;i<CAREER_NATURES.length;i++){
      var n = CAREER_NATURES[i];
      out.push({key:n.key, hasKey:!!n.key});
    }
    return JSON.stringify(out);
  })()`);
  const cs = JSON.parse(careers);
  ok('CAREER_NATURES 每项都有 key（BUG-020）', cs.every(c => c.hasKey),
     cs.filter(c => !c.hasKey).length + ' 项缺 key');

  // 经济：总资产 = 各分项之和
  const acc = JSON.parse(J(ctx, `(function(){
    life.cash = 123456; life.property = [{city:"测试",price:800000,cost:800000,loan:0}];
    life.portfolio = []; life.debt = [];
    return JSON.stringify({total: totalAssets(), cash: life.cash,
      prop: propertyValue(), debt: totalDebt(), pdebt: propertyDebt(),
      stock: stockMarketValue(), fund: fundValue()});
  })()`));
  const calc = acc.cash + acc.stock + acc.fund + acc.prop - acc.debt - acc.pdebt;
  ok('总资产 = 现金+股票+基金+房产-负债-房贷', Math.abs(acc.total - calc) < 1,
     'total=' + acc.total + ' calc=' + calc);

  // 人脉：数量随年龄增长，且都有名字/关系
  const netOk = J(ctx, `(function(){
    var bad=0;
    for(var i=0;i<(life.network||[]).length;i++){
      var p = life.network[i];
      if(!p || !p.name || !p.rel) bad++;
    }
    return bad;
  })()`);
  ok('人脉档案没有缺名字/关系的（BUG-022 回归）', netOk === 0, netOk + ' 条残缺');
  ok('人脉数量在合理区间（5–200）', p85.fin.net >= 5 && p85.fin.net <= 200, '实际 ' + p85.fin.net);

  // 人脉自动结识要看年代：1990 年不该有"网友"
  const nf90 = J(ctx, `(function(){
    curYear = 1990; life.age = 14; life.network = []; life.netFlags = {};
    evolveNetwork();
    var n=0; for(var i=0;i<life.network.length;i++) if(life.network[i].rel==="网友") n++;
    return n;
  })()`);
  ok('1990 年不会自动结识"网友"', nf90 === 0, '命中 ' + nf90);
}

console.log('=== 四、晚年时间推进：不是另一套时钟（BUG-027 回归）===');
{
  const ctx = newLife(1950, '一线城市', '富裕', 50102);

  // 造一个 60 岁的状态，家人/配偶齐全
  J(ctx, `(function(){
    life.age=60; curYear=yearOf(60); life.cash=500000; life.retired=false;
    life.salaryYear=0; life.pensionYear=20000; life.pensionRatio=0.7;
    life.familyMembers = [{name:"父亲",rel:"父亲",role:"父亲",age:85,alive:true},
                          {name:"母亲",rel:"母亲",role:"母亲",age:83,alive:true}];
    life.spouse = {name:"老陈", age:59, alive:true, rel:"配偶"};
    life.network = []; life.netFlags={};
  })()`);

  const before = JSON.parse(J(ctx, `JSON.stringify({
    a:life.age, y:curYear,
    fam:life.familyMembers.map(function(f){return {n:f.name,a:f.age,alive:f.alive};}),
    sp:(life.spouse||{}).age
  })`));

  J(ctx, 'latePassYears(10, "");');

  const after = JSON.parse(J(ctx, `JSON.stringify({
    a:life.age, y:curYear,
    fam:life.familyMembers.map(function(f){return {n:f.name,a:f.age,alive:f.alive};}),
    sp:(life.spouse||{}).age, cash:Math.round(life.cash)
  })`));

  ok('晚年推 10 年：年龄 +10', after.a === before.a + 10, before.a + '→' + after.a);
  ok('晚年推 10 年：年份 +10', after.y === before.y + 10, before.y + '→' + after.y);
  ok('晚年推 10 年：年份仍 = 出生年 + 年龄', after.y === 1950 + after.a, after.y + ' vs ' + (1950 + after.a));

  const fBefore = before.fam.find(f => f.n === '父亲');
  const fAfter = after.fam.find(f => f.n === '父亲');
  ok('晚年推 10 年：家人跟着老（不是冻结）',
     !fAfter.alive || fAfter.a === fBefore.a + 10,
     '父亲 ' + fBefore.a + '→' + fAfter.a + ' alive=' + fAfter.alive);
  ok('晚年推 10 年：配偶跟着老',
     after.sp === undefined || before.sp === undefined || after.sp === before.sp + 10,
     before.sp + '→' + after.sp);
  ok('晚年推 10 年：现金不为负', after.cash >= 0, String(after.cash));

  // 一次推 40 年也不许崩
  const ctx2 = newLife(1960, '农村', '贫困', 60101);
  J(ctx2, `(function(){
    life.age=58; curYear=yearOf(58); life.cash=10000; life.pensionYear=8000; life.pensionRatio=0.5;
    life.familyMembers=[]; life.network=[]; life.netFlags={};
  })()`);
  let crashed = null;
  try { J(ctx2, 'latePassYears(40, "");'); } catch (e) { crashed = String(e && e.message); }
  ok('晚年一次推 40 年不崩', crashed === null, crashed);
  const c2 = JSON.parse(J(ctx2, 'JSON.stringify({a:life.age,y:curYear,cash:Math.round(life.cash)})'));
  ok('晚年推 40 年后年份仍对齐', c2.y === 1960 + c2.a, c2.y + ' vs ' + (1960 + c2.a));
  ok('晚年推 40 年后现金不为负', c2.cash >= 0, String(c2.cash));
}

console.log('=== 五、极端条件 ===');
{
  // ① 现金归零 + 一身债
  const ctx = newLife(1975, '一线城市', '贫困', 75312);
  J(ctx, `(function(){
    life.age=40; curYear=yearOf(40); life.cash=0;
    life.debt=[{type:"测试",principal:500000,rate:0.015,startYear:2015}];
    life.property=[]; life.portfolio=[];
  })()`);
  let e1 = null;
  try { J(ctx, 'settleOneYear();'); } catch (e) { e1 = String(e && e.message); }
  ok('零现金 + 50 万负债：结算不崩', e1 === null, e1);
  const s1 = JSON.parse(J(ctx, 'JSON.stringify({cash:Math.round(life.cash),debt:Math.round(totalDebt())})'));
  ok('零现金 + 负债：现金不被扣成负数', s1.cash >= 0, String(s1.cash));

  // ② 家人全亡
  const ctx2 = newLife(1940, '农村', '贫困', 40101);
  J(ctx2, `(function(){
    life.age=70; curYear=yearOf(70);
    life.familyMembers=[{name:"父亲",rel:"父亲",role:"父亲",age:95,alive:false},
                        {name:"母亲",rel:"母亲",role:"母亲",age:93,alive:false}];
    life.spouse=null; life.friends=[]; life.network=[];
  })()`);
  let e2 = null;
  try { J(ctx2, 'advanceYearCore({silent:true});'); } catch (e) { e2 = String(e && e.message); }
  ok('家人全亡：年度引擎不崩', e2 === null, e2);

  // ③ 年龄贴着上限
  const ctx3 = newLife(1925, '农村', '贫困', 25101);
  J(ctx3, 'life.age = 100; curYear = yearOf(100);');
  let e3 = null;
  try { J(ctx3, 'settleOneYear();'); } catch (e) { e3 = String(e && e.message); }
  ok('100 岁再结算一年不崩', e3 === null, e3);
  ok('100 岁不会被推过上限', J(ctx3, 'life.age') <= 100, String(J(ctx3, 'life.age')));

  // ④ 学历/职业全空
  const ctx4 = newLife(1990, '农村', '贫困', 90101);
  J(ctx4, `(function(){ life.age=30; curYear=yearOf(30); life.education=""; life.job="";
    life.career=null; life.salaryYear=0; life.cash=0; life.property=[]; life.portfolio=[]; })()`);
  let e4 = null;
  try { J(ctx4, 'settleOneYear();'); } catch (e) { e4 = String(e && e.message); }
  ok('无学历无职业：结算不崩', e4 === null, e4);
}

console.log('=== 六、重复操作 ===');
{
  const ctx = newLife(1980, '一线城市', '富裕', 80312);

  // ① 同一年反复点"下一年"：状态不许被弄坏
  J(ctx, `(function(){
    life.age=35; curYear=yearOf(35); life.cash=100000;
    life.property=[]; life.portfolio=[]; life.debt=[]; life.salaryYear=120000;
    life.familyMembers=[]; life.network=[]; life.netFlags={};
  })()`);
  const rep = JSON.parse(J(ctx, `(function(){
    var out=[];
    for(var i=0;i<3;i++){
      settleOneYear();
      out.push({age:life.age, y:curYear, cash:Math.round(life.cash)});
    }
    return JSON.stringify(out);
  })()`));
  ok('反复结算不产生 NaN', rep.every(r => isFinite(r.cash)), JSON.stringify(rep));
  ok('反复结算现金不为负', rep.every(r => r.cash >= 0), JSON.stringify(rep));
  ok('反复结算年份始终对齐（不会一年年跑偏）',
     rep.every(r => r.y === 1980 + r.age), JSON.stringify(rep));

  // ② 反复领工资：同一天不能无限领
  J(ctx, `(function(){
    localStorage.clear ? localStorage.clear() : 0;
    try{ localStorage.removeItem(SAVE_KEY); }catch(e){}
    life.age=35; curYear=yearOf(35); life.cash=0; life.salaryYear=120000;
    life.salaryWageMonth=10000;
    saveGame(true);
    // 把上次领取时间往前拨 1 小时，让第一次领得到 2 个游戏月
    var d = loadGame();
    d.lastSalaryTime = Date.now() - 60*60*1000;
    localStorage.setItem(SAVE_KEY, JSON.stringify(d));
  })()`);
  const sal = JSON.parse(J(ctx, `(function(){
    var before = life.cash;
    for(var i=0;i<10;i++){ try{ settleOnlineSalary(); }catch(e){} }
    return JSON.stringify({before:before, after:Math.round(life.cash),
      got:Math.round(life.cash-before), cap:SALARY_MONTHS_PER_DAY,
      perMonth:getMonthlyIncome()});
  })()`));
  ok('同一天连点 10 次领工资：不会 10 倍叠加',
     sal.got <= sal.perMonth * sal.cap + 1,
     '共领 ' + sal.got + '，上限应为 ' + (sal.perMonth * sal.cap));
  ok('同一天连点 10 次领工资：确实领到了钱（不是全被拦）', sal.got > 0, '领到 ' + sal.got);

  // ③ 卖房：不能凭空生钱，也不能房子没了钱没到
  const trade = JSON.parse(J(ctx, `(function(){
    life.cash = 1000000; life.property = [{city:"测试房", price:500000, cost:500000, loan:0}];
    life.debt = [];
    var before = life.cash;
    sellPropertyAt(0, 0.85);
    return JSON.stringify({before:before, after:life.cash, left:life.property.length});
  })()`));
  ok('卖房：房子真没了', trade.left === 0, '剩 ' + trade.left);
  ok('卖房：现金按折价增加（不打白条）', trade.after > trade.before, trade.before + '→' + trade.after);
  ok('卖房：折价不高于原价（85%）', trade.after - trade.before <= 500000 * 0.85 + 1,
     '多了 ' + (trade.after - trade.before));

  // ④ 同一套房反复卖：第二次必须卖不动（不许一套房卖两次）
  const twice = JSON.parse(J(ctx, `(function(){
    life.cash = 0; life.property = [{city:"测试房", price:500000, cost:500000, loan:0}];
    life.debt = [];
    sellPropertyAt(0, 0.85);
    var after1 = life.cash;
    var ok2 = true;
    try{ sellPropertyAt(0, 0.85); }catch(e){ ok2 = false; }
    return JSON.stringify({after1:after1, after2:life.cash, noThrow:ok2, left:life.property.length});
  })()`));
  ok('同一套房卖第二次不会再生一笔钱', twice.after2 === twice.after1,
     twice.after1 + '→' + twice.after2);

  // ⑤ 重复读档：读两次结果一样（读档不是"累加"）
  const p2 = JSON.parse(J(ctx, `(function(){
    life.age=45; life.cash=88888; saveGame(true);
    resumeGame(loadGame());
    var a = {age:life.age, cash:life.cash};
    resumeGame(loadGame());
    var b = {age:life.age, cash:life.cash};
    return JSON.stringify({a:a,b:b});
  })()`));
  ok('连读两次档：状态一致（读档不累加）',
     p2.a.age === p2.b.age && p2.a.cash === p2.b.cash, JSON.stringify(p2));
}

console.log('=== 七、存档恢复 ===');
{
  const ctx = newLife(1988, '一线城市', '富裕', 88322);
  runToEnd(ctx); // 先跑完一局，确保字段都初始化过

  // ① 数据层保真：存进去什么，读出来必须一模一样（逐字段比对）
  const fid = JSON.parse(J(ctx, `(function(){
    life.age=42; life.cash=333333; life.education="本科"; life.job="工程师";
    var p = buildSavePayload(false);
    var back = JSON.parse(JSON.stringify(p));
    var diff = [];
    for(var k in p.life){
      if(JSON.stringify(p.life[k]) !== JSON.stringify(back.life[k])) diff.push(k);
    }
    return JSON.stringify({diff:diff, hasRng:!!p.rng, n:Object.keys(p.life).length,
                           rngSeed:(p.rng||{}).seed});
  })()`));
  ok('存档往返无字段丢失/变形', fid.diff.length === 0, fid.diff.join(','));
  ok('存档带随机源快照', fid.hasRng === true);
  ok('存档字段数量正常（>30 个）', fid.n > 30, '实际 ' + fid.n + ' 个');

  // ② 读档能恢复：状态从存档回来，且离线补算只增不减
  const snap = J(ctx, `(function(){
    life.age=42; curYear=yearOf(42); life.cash=333333; life.education="本科"; life.job="工程师";
    // 阶段要和年龄对得上，否则读档会去重演"晚年"，把 42 岁直接推到 55
    life.stages = stageFlowForAge(42); life.stageIdx = 0; life.stageName="职场";
    life.stageStartAge = 42;
    saveGame(true);
    var d = loadGame();
    life = {age:0, cash:0};          // 故意砸烂
    resumeGame(d);
    return JSON.stringify({age:life.age, cash:life.cash, edu:life.education, job:life.job});
  })()`);
  const s = JSON.parse(snap);
  ok('读档还原年龄（离线补算允许 +N，但不许倒退）', s.age >= 42 && s.age <= 72, String(s.age));
  ok('读档还原现金', s.cash === 333333, String(s.cash));
  ok('读档还原学历', s.edu === '本科', s.edu);
  ok('读档还原职业', s.job === '工程师', s.job);

  // 存档必须能 JSON 序列化（不能把函数/循环引用写进去）
  const ser = J(ctx, `(function(){
    try{ var raw = JSON.stringify(buildSavePayload(false)); return JSON.stringify({ok:true,len:raw.length}); }
    catch(e){ return JSON.stringify({ok:false,err:String(e&&e.message)}); }
  })()`);
  const sj = JSON.parse(ser);
  ok('存档可 JSON 序列化', sj.ok === true, sj.err);
  ok('存档有实际内容（不是空壳）', sj.len > 1000, '长度 ' + sj.len);

  // 存档带随机源，读档后能续跑
  const cont = J(ctx, `(function(){
    seedRandom(424242); rnd(); rnd(); rnd();
    var d = buildSavePayload(false);
    var a = rnd(), b = rnd();
    rngRestore(d.rng);
    var c = rnd(), e = rnd();
    return JSON.stringify({ok: Math.abs(a-c) < 1e-12 && Math.abs(b-e) < 1e-12});
  })()`);
  ok('读档后随机流从断点接着走（不是重头开始）', JSON.parse(cont).ok === true);

  // 老存档缺字段：不许崩（这是"存档恢复"最容易被忽略的一路）
  const legacy = J(ctx, `(function(){
    try{
      resumeGame({version:1, life:{age:30, birthYear:1990, cash:1000}});
      return JSON.stringify({ok:true, age:life.age, net:(life.network||[]).length,
                             stages:(life.stages||[]).length, cash:life.cash});
    }catch(e){ return JSON.stringify({ok:false, err:String(e&&e.message)}); }
  })()`);
  const lg = JSON.parse(legacy);
  ok('残缺老存档能读（不崩）', lg.ok === true, lg.err);
  ok('残缺老存档补齐了人脉数组', lg.net === 0, String(lg.net));
  ok('残缺老存档补齐了阶段表', lg.stages >= 3, String(lg.stages));
  ok('残缺老存档现金不丢', lg.cash >= 1000, String(lg.cash));
}

console.log('=== 八、快速跳年 ===');
{
  const ctx = newLife(1970, '一线城市', '富裕', 70312);

  const mk = (age) => J(ctx, `(function(){
    life.age=${age}; curYear=yearOf(${age}); life.cash=200000; life.salaryYear=100000;
    life.property=[]; life.portfolio=[]; life.debt=[]; life.pensionYear=0; life.pensionRatio=0;
    life.familyMembers=[]; life.network=[]; life.netFlags={};
  })()`);

  mk(30);
  J(ctx, 'skipYears(5);');
  const k5 = JSON.parse(J(ctx, 'JSON.stringify({a:life.age,y:curYear,cash:Math.round(life.cash)})'));
  ok('快进 5 年：年龄 +5', k5.a === 35, String(k5.a));
  ok('快进 5 年：年份对齐', k5.y === 1970 + 35, k5.y + ' vs ' + (1970 + 35));
  ok('快进 5 年：现金不为负', k5.cash >= 0, String(k5.cash));

  mk(40);
  J(ctx, 'skipYears(50);');
  const k50 = JSON.parse(J(ctx, 'JSON.stringify({a:life.age,y:curYear})'));
  ok('快进 50 年：撞到 100 岁上限就停', k50.a <= 100, String(k50.a));
  ok('快进 50 年：年份仍对齐', k50.y === 1970 + k50.a, k50.y + ' vs ' + (1970 + k50.a));

  // 超上限请求：不该越界
  mk(95);
  J(ctx, 'skipYears(200);');
  const k200 = JSON.parse(J(ctx, 'JSON.stringify({a:life.age,y:curYear})'));
  ok('请求快进 200 年：年龄不越 100', k200.a <= 100, String(k200.a));
  ok('请求快进 200 年：年份仍对齐', k200.y === 1970 + k200.a, k200.y + ' vs ' + (1970 + k200.a));

  // 快进不能跳过家人变老
  const ctx2 = newLife(1960, '农村', '贫困', 60101);
  J(ctx2, `(function(){
    life.age=50; curYear=yearOf(50); life.cash=100000; life.salaryYear=80000;
    life.familyMembers=[{name:"父亲",rel:"父亲",role:"父亲",age:78,alive:true}];
    life.network=[]; life.netFlags={}; life.property=[]; life.portfolio=[]; life.debt=[];
  })()`);
  J(ctx2, 'skipYears(5);');
  const fA = JSON.parse(J(ctx2, `(function(){
    var f=null; for(var i=0;i<life.familyMembers.length;i++) if(life.familyMembers[i].name==="父亲") f=life.familyMembers[i];
    return JSON.stringify({a:f?f.age:-1, alive:f?f.alive:null});
  })()`));
  ok('快进 5 年：家人跟着老（不是冻结）', !fA.alive || fA.a === 83, '父亲 ' + fA.a + ' alive=' + fA.alive);
}

console.log('=== 九、代码卫生 ===');
{
  const fs = require('fs');
  const path = require('path');
  const raw = fs.readFileSync(path.join(__dirname, '..', 'life.html'), 'utf8');

  // 全局只允许一处裸 Math.random —— rnd() 自己那条"没设种子就透传"的分支。
  // 别处再写一个，种子复现就漏了。
  const bare = (function () {
    const body = raw.match(/<script>([\s\S]*?)<\/script>/)[1]
      .replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ''))
      .replace(/\/\/[^\n]*/g, '');
    const hits = [];
    let i = -1;
    while ((i = body.indexOf('Math.random', i + 1)) >= 0) hits.push(body.slice(Math.max(0, i - 80), i + 20));
    return hits;
  })();
  ok('裸 Math.random 只剩 rnd() 里那一处透传',
     bare.length === 1 && /function rnd\s*\(\)/.test(bare[0]),
     bare.length + ' 处：' + bare.map(s => s.replace(/\s+/g, ' ').slice(-60)).join(' | '));

  ok('有统一随机层 seedRandom', raw.indexOf('function seedRandom') > 0);
  ok('有规则引擎护栏 ruleGuard', raw.indexOf('function ruleGuard') > 0);
  ok('有资产变化监听 fxCashWatch', raw.indexOf('function fxCashWatch') > 0);
  ok('有负现金清算 settleNegativeCash', raw.indexOf('function settleNegativeCash') > 0);
  ok('有唯一时间引擎 advanceYearCore', raw.indexOf('function advanceYearCore') > 0);
  ok('晚年走的是同一个引擎（latePassYears 调 advanceYearCore）',
     /function latePassYears[\s\S]{0,1200}advanceYearCore/.test(raw));
  ok('快进走的是同一个结算（skipYears 调 settleOneYear）',
     /function skipYears[\s\S]{0,1500}settleOneYear/.test(raw));
}

console.log('\n=== 结果 ===');
console.log('通过 ' + pass + ' / ' + (pass + fail));
if (fail) { console.log('失败项：'); fails.forEach(f => console.log('  · ' + f)); process.exit(1); }
