// 评分体系第二次修正：口径、两把新尺子、创建时的"这一生想怎么过"
//
// 这一套测的是"评分有没有价值导向上的毛病"，不是"分数算得准不准"。
//   ① 地域跃迁：回小地方过日子不该是负分。要看"这一生走出去多远"，
//      而不是"最后落在哪"。出去过又回来，不能比从没出去还低。
//   ② 家庭：不该数人头。不婚不育的人，只要有结实的关系，就该拿得到分。
//   ③ 社会成就分（0–1000）：只量外面看得见的三样——财富、跃迁、名声。
//   ④ 自我实现度（0–100）：按玩家自己选的"这一生想怎么过"给权重。
//      同一段人生，选"自由生活"和选"温暖的家"，分数必须不一样。
//   ⑤ 创建流程要真的能选，且选了要落进存档；老存档不能因此读不出来。
//   ⑥ 评分卡要能渲染这两块，老归档（没有这两项）不许出现 undefined / NaN。
const vm = require('vm');
const { makeContext, code } = require('./life_ui.js');

let pass = 0, fail = 0;
const fails = [];
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; fails.push(name + (extra ? ('  → ' + extra) : '')); console.log('  ✗ ' + name + (extra ? ('  → ' + extra) : '')); }
}

// —— 造一个可控的终局人生 ——
function mkCtx(o) {
  o = o || {};
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  vm.runInContext('Math.random = function(){ return 0.5; };', ctx);
  const birth = o.birthRegion || '县城';
  vm.runInContext(`
    reset();
    life.startNode="x"; life.birthYear=${o.birthYear || 1970}; life.era=yearToEra(${o.birthYear || 1970});
    life.familyBg=${JSON.stringify(o.familyBg || '小康')}; life.startFamily=${JSON.stringify(o.familyBg || '小康')};
    life.region=${JSON.stringify(birth)}; life.birthRegion=${JSON.stringify(birth)};
    life.residence=${JSON.stringify(o.residence || birth)}; life.hukou=${JSON.stringify(o.hukou || o.residence || birth)};
    life.gender="女"; life.city=${JSON.stringify(o.residence || birth)};
    life.looks="普通"; life.trait="坚韧"; life.ambition=${JSON.stringify(o.ambition || '安稳')};
    life.wishTag=${JSON.stringify(o.wishTag || '')};
    life.talent="凡人"; life.name="测试";
    life.age=${o.age || 80}; curYear=yearOf(${o.age || 80});
    life.cash=${o.cash === undefined ? 800000 : o.cash};
    life.startAssets=${o.startAssets === undefined ? 20000 : o.startAssets};
    life.startYear=${o.birthYear || 1970};
    life.moves=${JSON.stringify(o.moves || [])};
    life.married=${o.married === true}; life.childCount=${o.childCount || 0};
    life.relativeFavor=${o.relativeFavor || 0};
    life.network=[]; life.networkSeq=0;
    life.certs=[]; life.interests=[]; life.interestLog=[]; life.corruptLog=[];
    life.receivables=[]; life.property=[]; life.history=[]; life.funds=[];
    life.hobbyArc=null; life.hobbySettled=${!!o.hobbySettled};
    life.talentPath=${JSON.stringify(o.talentPath || '')};
    life.reputation=${o.reputation || 0};
    life.retireRole=${JSON.stringify(o.retireRole || '')};
    life.legacyDonated=${o.legacyDonated || 0};
    life.grandchildCare=${JSON.stringify(o.grandchildCare || '')};
    life.careerTrack=${JSON.stringify(o.careerTrack || '')};
    life.officialRank=${JSON.stringify(o.officialRank || '')};
    life.poorOld=${!!o.poorOld}; life.lonelyOld=${!!o.lonelyOld}; life.widowed=${!!o.widowed};
    life.hadDebt=${!!o.hadDebt}; life.careerCompromise=${JSON.stringify(o.careerCompromise || '')};
    life.health=${JSON.stringify(o.health || '健康')};
    life.deathCause=""; life.lateSick=${!!o.lateSick};
  `, ctx);
  return ctx;
}
const run = (ctx, e) => vm.runInContext(e, ctx);
const J = (ctx, e) => JSON.parse(run(ctx, 'JSON.stringify(' + e + ')'));

// 加几个"关系"，用来喂家庭维度
function addFriends(ctx, spec) {
  // spec: [{bond:80}, ...]
  spec.forEach((s, i) => {
    run(ctx, `life.network.push({id:${i + 1}, name:"P${i}", archetype:"classmate", rel:"同学",
      alive:true, power:50, bond:${s.bond}, pathTag:"", exposed:false, lastHelpYear:0, circle:"同学"});`);
  });
}

// 直接算分（用 scoreSnapshot，必要时覆盖几个字段）
function score(ctx, over) {
  const d = J(ctx, 'scoreSnapshot()');
  if (over) for (const k in over) d[k] = over[k];
  return J(ctx, 'calcLifeScore(' + JSON.stringify(d) + ')');
}
const mobilityOf = (ctx, over) => score(ctx, over).pct.mobility;
const geoOf = (ctx, over) => score(ctx, over).mobilityParts.geo;   // 只看地域那一笔
const familyOf = (ctx, over) => score(ctx, over).pct.family;

// ============================================================
console.log('\n=== 一、地域跃迁：回小地方不再是负分 ===');

{
  // 一线出生、留在一线
  const stay = mobilityOf(mkCtx({ birthRegion: '一线城市', residence: '一线城市', hukou: '一线城市' }));
  // 一线出生、最后回县城过日子（没有搬迁记录 —— 最朴素的"我就生在这儿、留在这儿"）
  const back = mobilityOf(mkCtx({ birthRegion: '一线城市', residence: '县城', hukou: '县城' }));
  ok('一线 → 县城：不再倒扣（≥ 一线原地不动）', back >= stay,
     `留一线 ${stay} / 回县城 ${back}`);
  ok('一线 → 县城：地域这一笔不小于原地不动（从前会 -6）',
     geoOf(mkCtx({ birthRegion: '一线城市', residence: '县城', hukou: '县城' })) >=
     geoOf(mkCtx({ birthRegion: '一线城市', residence: '一线城市', hukou: '一线城市' })),
     `回县城 ${geoOf(mkCtx({ birthRegion: '一线城市', residence: '县城', hukou: '县城' }))} / 留一线 ${geoOf(mkCtx({ birthRegion: '一线城市', residence: '一线城市', hukou: '一线城市' }))}`);
}

{
  // 县城 → 一线打拼十年 → 回县城落户
  const outAndBack = geoOf(mkCtx({
    birthRegion: '县城', residence: '县城', hukou: '县城',
    moves: [{ to: '一线城市', hukou: false }, { to: '县城', hukou: true }]
  }));
  // 从没离开县城
  const never = geoOf(mkCtx({ birthRegion: '县城', residence: '县城', hukou: '县城' }));
  ok('出去过又回来 > 从没出去过', outAndBack > never,
     `出去过 ${outAndBack} / 从没出去 ${never}`);
  ok('出去过又回来，地域分明显高于原地（≥ +25）', outAndBack - never >= 25,
     `差 ${outAndBack - never}`);
  ok('而且不低于"留在那儿落户"太多（回来不是白走）',
     geoOf(mkCtx({ birthRegion: '县城', residence: '一线城市', hukou: '一线城市',
                   moves: [{ to: '一线城市', hukou: true }] })) - outAndBack <= 10,
     `落户 ${geoOf(mkCtx({ birthRegion: '县城', residence: '一线城市', hukou: '一线城市', moves: [{ to: '一线城市', hukou: true }] }))} / 回来 ${outAndBack}`);
}

{
  // 农村 → 一线落户：这一代人里最难的一跳，应该最高
  const hardest = geoOf(mkCtx({
    birthRegion: '农村', residence: '一线城市', hukou: '一线城市',
    moves: [{ to: '一线城市', hukou: true }]
  }));
  const countyToCity = geoOf(mkCtx({
    birthRegion: '县城', residence: '一线城市', hukou: '一线城市',
    moves: [{ to: '一线城市', hukou: true }]
  }));
  ok('农村 → 一线落户，地域封顶（= 100）', hardest === 100, String(hardest));
  ok('农村起步比县城起步更难，分更高', hardest > countyToCity, `农村 ${hardest} / 县城 ${countyToCity}`);
  ok('跃迁两笔账分开给（阶级 / 地域）', typeof score(mkCtx({})).mobilityParts.class === 'number');
}

{
  // 户口跟着人走了，要比"人漂着"高一档
  const withHukou = mobilityOf(mkCtx({
    birthRegion: '县城', residence: '一线城市', hukou: '一线城市',
    moves: [{ to: '一线城市', hukou: true }]
  }));
  const noHukou = mobilityOf(mkCtx({
    birthRegion: '县城', residence: '一线城市', hukou: '县城',
    moves: [{ to: '一线城市', hukou: false }]
  }));
  ok('落了户 > 人漂着', withHukou > noHukou, `落户 ${withHukou} / 漂着 ${noHukou}`);
}

{
  // 评分说明里不能出现"↓"这种把回家写成掉档的说法
  const c = mkCtx({
    birthRegion: '县城', residence: '县城', hukou: '县城',
    moves: [{ to: '一线城市', hukou: false }]
  });
  const s = score(c);
  ok('移动说明里不出现向下箭头', s.mobilityNote.indexOf('↓') < 0, s.mobilityNote);
  ok('移动说明里写明"最后落脚在"', s.mobilityNote.indexOf('最后落脚在') >= 0, s.mobilityNote);
}

// ============================================================
console.log('\n=== 二、家庭：不数人头，看有没有人跟你连着 ===');

{
  // A. 不婚不育，但有两个过命的老友
  const a = mkCtx({ married: false, childCount: 0, relativeFavor: 10 });
  addFriends(a, [{ bond: 82 }, { bond: 78 }]);
  const fa = familyOf(a);

  // B. 结了婚、三个孩子，但一个朋友都没有、亲人不来往
  const b = mkCtx({ married: true, childCount: 3, relativeFavor: 0 });
  const fb = familyOf(b);

  ok('不婚不育 + 两个挚友：跟"已婚三孩无社交"基本打平（差 ≤ 10）',
     Math.abs(fa - fb) <= 10, `挚友 ${fa} / 已婚三孩 ${fb}`);
  ok('不婚不育 + 两个挚友：没有被判不及格（≥ 40）', fa >= 40, String(fa));
}

{
  // 一段"填满了"的不婚不育人生：三个老友、亲人常来往、晚年有爱好、陪过父母
  const c = mkCtx({ married: false, childCount: 0, relativeFavor: 70, retireRole: 'hobby' });
  addFriends(c, [{ bond: 85 }, { bond: 78 }, { bond: 72 }]);
  run(c, `life.history=[{title:"陪母亲住院",choice:"守了半个月"},{title:"回家过年",choice:"带着礼物"},
                       {title:"姐姐家满月",choice:"去喝了酒"}];`);
  const fc = familyOf(c);
  ok('不婚不育但日子过满了：家庭分 ≥ 55（及格）', fc >= 55, String(fc));
  ok('而且不比"已婚三孩、什么人都没有"低', fc >= familyOf(mkCtx({ married: true, childCount: 3 })) ,
     `不婚 ${fc} / 已婚三孩 ${familyOf(mkCtx({ married: true, childCount: 3 }))}`);
}

{
  // 完全独来独往：不该是 0
  const loner = familyOf(mkCtx({ married: false, childCount: 0, relativeFavor: 0 }));
  ok('完全独身：家庭分不归零（> 0）', loner > 0, String(loner));
  ok('完全独身：也不会拿到及格（< 55）', loner < 55, String(loner));
}

{
  // 兄弟姐妹还活着、亲人常来往 —— 也是一条结实的线
  const c = mkCtx({ married: false, childCount: 0, relativeFavor: 75 });
  run(c, `life.familyMembers=[{rel:"姐姐",name:"姐",age:60,alive:true,occupation:"上班"}];`);
  const fc = familyOf(c);
  ok('不婚不育但跟手足亲人走得近：≥ 40（不到及格，因为这人一个朋友都没有）', fc >= 40, String(fc));
  ok('而且高于"六亲不认的独身"', fc > familyOf(mkCtx({ married: false, relativeFavor: 0 })),
     `走亲戚 ${fc} / 六亲不认 ${familyOf(mkCtx({ married: false, relativeFavor: 0 }))}`);
}

{
  // 亲人往来这一项的权重不该压过"人"
  const noFavor = familyOf(mkCtx({ married: true, relativeFavor: 0 }));
  const hiFavor = familyOf(mkCtx({ married: true, relativeFavor: 100 }));
  const onlyKin = familyOf(mkCtx({ married: false, childCount: 0, relativeFavor: 100 }));
  // relativeFavor 走三条路进分：第二条线、往来分、晚年上门。
  // 拉满大约多拿 30 分——比"成家立业"低一档，但也不该被当成空气。
  ok('亲人往来的上限合理（拉满最多多拿 32 分，不及成家立业）', hiFavor - noFavor <= 32,
     `0 → ${noFavor} / 100 → ${hiFavor}`);
  ok('光靠"亲戚多"刷不到及格线（< 75）', onlyKin < 75, String(onlyKin));
}

{
  // 孩子跟你疏远，还是要扣的——这不是"不婚不育"的问题
  const fine = mkCtx({ married: true, childCount: 2 });
  const alien = mkCtx({ married: true, childCount: 2 });
  run(alien, 'life.childAlienated=true;');
  ok('孩子跟你疏远：家庭分确实被削', familyOf(alien) < familyOf(fine),
     `正常 ${familyOf(fine)} / 疏远 ${familyOf(alien)}`);
}

// ============================================================
console.log('\n=== 三、社会成就分：只量外面看得见的三样 ===');

{
  const rich = mkCtx({ cash: 60000000, reputation: 60, careerTrack: '高管' });
  const poor = mkCtx({ cash: 30000, reputation: 0 });
  const sr = score(rich), sp = score(poor);
  ok('社会成就分落在 0–1000', sr.social >= 0 && sr.social <= 1000, String(sr.social));
  ok('有钱有位置的人 > 没钱没位置的人', sr.social > sp.social, `${sr.social} / ${sp.social}`);
  ok('社会成就分与六维同源（= 财富38% + 跃迁27% + 名声35%）',
     Math.abs(sr.social - Math.round((sr.pct.wealth * 0.38 + sr.pct.mobility * 0.27 + sr.pct.fame * 0.35) * 10)) <= 1,
     `实算 ${sr.social} / 公式 ${Math.round((sr.pct.wealth * 0.38 + sr.pct.mobility * 0.27 + sr.pct.fame * 0.35) * 10)}`);
  ok('有档位名', typeof sr.socialRank === 'string' && sr.socialRank.length > 0, sr.socialRank);
  ok('有一句说明怎么来的', sr.socialNote.indexOf('财富') >= 0 && sr.socialNote.indexOf('名声') >= 0, sr.socialNote);
}

{
  // 家庭、健康、遗憾不该混进"社会成就"
  const a = mkCtx({ married: false, childCount: 0, cash: 500000, reputation: 10 });
  const b = mkCtx({ married: true, childCount: 3, cash: 500000, reputation: 10 });
  ok('结不结婚、生不生孩子，不影响社会成就分',
     score(a).social === score(b).social, `${score(a).social} / ${score(b).social}`);
}

// ============================================================
console.log('\n=== 四、自我实现度：换一条路，就该换一把尺子 ===');

{
  const tags = J(mkCtx({}), 'WISH_TAGS.map(function(t){return t.key;})');
  ok('六种人生愿望都在', tags.length === 6, tags.join(','));
  const sums = J(mkCtx({}), 'WISH_TAGS.map(function(t){var s=0;for(var k in t.w)s+=t.w[k];return s;})');
  ok('每套权重加起来都是 100', sums.every(s => s === 100), sums.join(','));
}

{
  // 同一段人生：县城、不婚、回县城、一直学东西、有爱好、自己开过小店
  const base = {
    married: false, childCount: 0, birthRegion: '县城', residence: '县城',
    moves: [{ to: '一线城市', hukou: false }, { to: '县城', hukou: true }],
    hobbySettled: true, retireRole: 'hobby', relativeFavor: 30
  };
  const mk = (tag) => {
    const c = mkCtx(Object.assign({}, base, { wishTag: tag }));
    run(c, `life.interests=[{name:"吉他",level:2},{name:"跑步",level:2},{name:"书法",level:1}];
            life.biz={years:4, stage:"稳定", alive:true, listed:false};`);
    return score(c);
  };
  const free = mk('freedom');
  const fam = mk('family');
  const career = mk('career');
  ok('选「自由生活」比选「温暖的家」高（这本来就是她要的日子）', free.fulfil > fam.fulfil,
     `自由 ${free.fulfil} / 家庭 ${fam.fulfil}`);
  ok('选「自由生活」比选「事业成功」高', free.fulfil > career.fulfil,
     `自由 ${free.fulfil} / 事业 ${career.fulfil}`);
  ok('分数差是"看得出来的差"，不是一两点', free.fulfil - fam.fulfil >= 8,
     `差 ${free.fulfil - fam.fulfil}`);
  ok('自我实现度落在 0–100', free.fulfil >= 0 && free.fulfil <= 100, String(free.fulfil));
  ok('带档位名', typeof free.fulfilRank === 'string' && free.fulfilRank.length > 0, free.fulfilRank);
  ok('选的路名进结果里', free.wishTagName === '自由生活', free.wishTagName);
  ok('六个领域的完成度都给出来了',
     Object.keys(free.fulfilParts).length === 6, Object.keys(free.fulfilParts).join(','));
  ok('领域分按权重加权，加起来等于总分',
     Math.abs(Object.keys(free.fulfilParts).reduce((t, k) => t + free.fulfilParts[k].got, 0) - free.fulfil) <= 1.5,
     `明细合计 ${Object.keys(free.fulfilParts).reduce((t, k) => t + free.fulfilParts[k].got, 0)} / 总分 ${free.fulfil}`);
}

{
  // 事业型人生：挣钱多、位置高、但没结婚没爱好 —— 选"事业成功"该高，选"温暖的家"该低
  const a = score(mkCtx({ cash: 30000000, careerTrack: '高管', married: false }));
  ok('事业型人生：社会成就高', a.social > 400, String(a.social));

  const careerCtx = mkCtx({ cash: 30000000, careerTrack: '高管', married: false, wishTag: 'career' });
  const famCtx = mkCtx({ cash: 30000000, careerTrack: '高管', married: false, wishTag: 'family' });
  ok('事业型人生：选「事业成功」比选「温暖的家」高',
     score(careerCtx).fulfil > score(famCtx).fulfil,
     `${score(careerCtx).fulfil} / ${score(famCtx).fulfil}`);
}

{
  // 自己的目标没走到，社会成就再高，自我实现度也该低
  const richButEmpty = mkCtx({ cash: 50000000, careerTrack: '高管', married: false, wishTag: 'peace', lonelyOld: true, poorOld: false });
  const plainButContent = mkCtx({ cash: 600000, married: true, childCount: 1, wishTag: 'peace', retireRole: 'hobby', relativeFavor: 70 });
  const x = score(richButEmpty), y = score(plainButContent);
  ok('有钱但一个人熬到最后：社会成就高于对方', x.social > y.social, `${x.social} / ${y.social}`);
  ok('但自我实现度低于"普通但过成自己想要的样子"的人', x.fulfil < y.fulfil, `${x.fulfil} / ${y.fulfil}`);
}

{
  // 六种标签都能跑，不报错、不掉出 0–100
  const all = J(mkCtx({}), 'WISH_TAGS.map(function(t){return t.key;})');
  const bad = [];
  all.forEach(k => {
    const s = score(mkCtx({ wishTag: k }));
    if (!(s.fulfil >= 0 && s.fulfil <= 100)) bad.push(k + '=' + s.fulfil);
    if (!s.wishTagName) bad.push(k + ' 没名字');
  });
  ok('六种愿望都能算，且都落在 0–100', bad.length === 0, bad.join(' / '));
}

// ============================================================
console.log('\n=== 五、创建流程：真的能选，选了真的存下来 ===');

{
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  // 除了"这一生想怎么过"，其余都填好
  const ready = J(ctx, `(function(){
    build.family="小康"; build.birthYear="1990"; build.region="县城";
    build.gender="女"; build.looks="普通"; build.trait="坚韧";
    build.ambition="安稳"; build.rebirth="18";
    return {wishTag: build.wishTag, has: !!build.wishTag};
  })()`);
  ok('build 里有 wishTag 这个位置', ready.has === false && ready.wishTag === '', JSON.stringify(ready));
  run(ctx,'checkStartReady()');
  ok('起点资料齐全时，不选愿望也可以开局',run(ctx,'!$("creationStart").disabled'));
  ok('可选愿望不放宽必填起点的校验',
    run(ctx,'build.wishTag="freedom";build.region="";checkStartReady();$("creationStart").disabled'));
  run(ctx,'seedRandom(54);build.region="县城";build.era=yearToEra(1990);build.rebirth="0";build.wishTag="";confirmStart();');
  ok('实际开局保存空愿望，评分仍有有效回退',
    run(ctx,'life.wishTag==="" && life.startNode.length>0 && Number.isFinite(calcLifeScore().fulfil)'));
  // 选一个
  run(ctx, `build.wishTag = "freedom"; checkStartReady();`);
  ok('选愿望后也可以开局',run(ctx,'!$("creationStart").disabled'));
  // pickWish 会写说明
  run(ctx, `pickWish("freedom", {classList:{add:function(){}}});`);
  ok('选完给了权重说明', run(ctx, '$("wishHint").innerHTML').indexOf('自主自由 35%') > 0,
     run(ctx, '$("wishHint").innerHTML').slice(0, 80));
}

{
  // 走一遍 confirmStart，确认 wishTag 落到 life 上。
  // 创建之后那一大串界面流程（进阶段、画时间轴、存盘、起定时器）全部换成空函数：
  // 这里要验的是"选择 → life 字段"这一段接线，不是界面本身。
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  run(ctx, `Math.random = function(){ return 0.5; };
    build.family="小康"; build.birthYear="1990"; build.region="县城";
    build.gender="女"; build.looks="普通"; build.trait="坚韧";
    build.ambition="安稳"; build.wishTag="growth"; build.rebirth="18";
    var __noop=function(){};
    assignBirthPolicy=__noop; initStartLine=__noop; recordHistory=__noop;
    renderStageBar=__noop; renderAvatarByAge=__noop; renderLifeTimeline=__noop;
    narrateOpening=__noop; enterStage=__noop; saveGame=__noop;
    startSalaryTimer=__noop; updateSalaryHint=__noop;`);
  run(ctx, 'confirmStart();');
  ok('选了"持续学习"，life.wishTag 是 growth', run(ctx, 'life.wishTag') === 'growth',
     String(run(ctx, 'life.wishTag')));
  ok('这段人生的快照里带着 wishTag', J(ctx, 'scoreSnapshot()').wishTag === 'growth');
  ok('选了"持续学习"，评分里那条路就是「持续学习」',
     J(ctx, 'calcLifeScore()').wishTagName === '持续学习', J(ctx, 'calcLifeScore()').wishTagName);
}

// ============================================================
console.log('\n=== 六、老存档：没有新字段也要能算、能显示 ===');

{
  // 老存档：没有 wishTag，只有 ambition
  const map = J(mkCtx({}), `[
    wishKeyFromAmbition("事业"), wishKeyFromAmbition("首富"),
    wishKeyFromAmbition("自由"), wishKeyFromAmbition("安稳"),
    wishKeyFromAmbition(""), wishKeyFromAmbition("乱七八糟")
  ]`);
  ok('按志向折算：事业/首富 → 事业成功', map[0] === 'career' && map[1] === 'career', map.join(','));
  ok('按志向折算：自由 → 自由生活', map[2] === 'freedom', map[2]);
  ok('按志向折算：安稳 → 健康平静', map[3] === 'peace', map[3]);
  ok('没有志向时给个默认，不留空', map[4] === 'career' && map[5] === 'career', map.join(','));
}

{
  // 老存档读回来：造一份真存档，把 wishTag 删掉，再从 resumeGame 恢复
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  run(ctx, `Math.random = function(){ return 0.5; };
    reset();
    life.startNode="x"; life.birthYear=1970; life.era=yearToEra(1970);
    life.familyBg="小康"; life.region="县城"; life.birthRegion="县城";
    life.residence="县城"; life.hukou="县城"; life.gender="女"; life.city="县城";
    life.looks="普通"; life.trait="坚韧"; life.ambition="自由"; life.wishTag="freedom";
    life.talent="凡人"; life.name="测试"; life.age=70; curYear=yearOf(70);
    life.cash=500000; life.startAssets=20000; life.startYear=1970;`);
  const payload = J(ctx, 'buildSavePayload()');
  ok('存档里本来就带着 wishTag', payload.life.wishTag === 'freedom', String(payload.life.wishTag));
  delete payload.life.wishTag;                 // 模拟"这一版之前的存档"
  run(ctx, `var __noop=function(){};
    renderStageBar=__noop; renderAvatarByAge=__noop; renderLifeTimeline=__noop;
    renderFamilyBar=__noop; renderAssetBar=__noop; enterStage=__noop; saveGame=__noop;
    startSalaryTimer=__noop; updateSalaryHint=__noop; narrateOpening=__noop;
    showChoices=__noop; narrate=__noop; renderHistoryPanel=__noop; openSheet=__noop;`);
  let threw = '';
  try { run(ctx, 'resumeGame(' + JSON.stringify(payload) + ');'); } catch (e) { threw = e.message; }
  ok('老存档能恢复，不报错', threw === '', threw);
  ok('wishTag 有兜底，不是 undefined', run(ctx, 'life.wishTag') !== undefined, String(run(ctx, 'life.wishTag')));
  ok('没选过也能按"志向"折出这条路', J(ctx, 'calcLifeScore()').wishTagName === '自由生活',
     J(ctx, 'calcLifeScore()').wishTagName);
}

{
  // 老存档没 wishTag 也能算出自我实现度（不显示"按 undefined 算"）
  const s = score(mkCtx({ wishTag: '', ambition: '自由', married: false }));
  ok('没选过也能算出自我实现度', s.fulfil >= 0 && s.fulfil <= 100, String(s.fulfil));
  ok('自动折成「自由生活」', s.wishTagName === '自由生活', s.wishTagName);
  ok('说明文字里没有 undefined', s.fulfilNote.indexOf('undefined') < 0, s.fulfilNote);
}

// ============================================================
console.log('\n=== 七、评分卡：两块新东西要显示，老归档不许出 undefined ===');

{
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  run(ctx, `Math.random = function(){ return 0.5; };
    life.startNode="x"; life.birthYear=1970; life.era=yearToEra(1970);
    life.familyBg="小康"; life.startFamily="小康"; life.region="县城";
    life.birthRegion="县城"; life.residence="县城"; life.hukou="县城";
    life.age=80; curYear=yearOf(80); life.cash=900000;
    life.startAssets=20000; life.startYear=1970; life.wishTag="peace";
    life.married=true; life.childCount=2; life.relativeFavor=40;`);
  const html = run(ctx, 'scoreCardHTML(calcLifeScore())');
  ok('评分卡里有「社 会 成 就」', html.indexOf('社 会 成 就') > 0, html.slice(0, 60));
  ok('评分卡里有「自 我 实 现」', html.indexOf('自 我 实 现') > 0);
  ok('评分卡里点了选的那条路', html.indexOf('健康平静') > 0);
  ok('评分卡里没有 undefined', html.indexOf('undefined') < 0, html.indexOf('undefined') >= 0 ? html.substr(Math.max(0, html.indexOf('undefined') - 60), 140) : '');
  ok('评分卡里没有 NaN', html.indexOf('NaN') < 0);
}

{
  // 老归档：只有六维，没有 social / fulfil
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  const oldSc = {total: 5000, dims: {wealth: 900, mobility: 800, family: 900, health: 700, fame: 800, regret: 700},
                 pct: {wealth: 47, mobility: 47, family: 47, health: 50, fame: 47, regret: 50},
                 grade: 'C', gradeName: '普通', quote: 'x', bestKey: 'wealth', worstKey: 'health',
                 regretNotes: [], fameNote: '', wealthNote: '', mobilityNote: ''};
  const html = run(ctx, 'scoreCardHTML(' + JSON.stringify(oldSc) + ')');
  ok('老归档不显示社会成就（不给 0）', html.indexOf('社 会 成 就') < 0);
  ok('老归档不显示自我实现（不给 0）', html.indexOf('自 我 实 现') < 0);
  ok('老归档不出现 undefined', html.indexOf('undefined') < 0);
}

{
  // 归档记录里要把两套分数一起存下来
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  run(ctx, `Math.random = function(){ return 0.5; };
    life.startNode="x"; life.birthYear=1970; life.era=yearToEra(1970);
    life.familyBg="小康"; life.startFamily="小康"; life.region="县城";
    life.birthRegion="县城"; life.residence="县城"; life.hukou="县城";
    life.age=80; curYear=yearOf(80); life.cash=900000;
    life.startAssets=20000; life.startYear=1970; life.wishTag="freedom";`);
  run(ctx, 'archiveCurrentLife();');
  const rec = J(ctx, 'loadArchive()[0]');
  ok('归档里有社会成就分', typeof rec.social === 'number', String(rec.social));
  ok('归档里有自我实现度', typeof rec.fulfil === 'number', String(rec.fulfil));
  ok('归档里存了选的那条路', rec.wishTagName === '自由生活', String(rec.wishTagName));
  ok('归档里存了六领域完成度', rec.fulfilParts && Object.keys(rec.fulfilParts).length === 6);
  ok('归档里的家庭说明也在', typeof rec.familyNote === 'string');
}

{
  // 归档列表 → 点进去看详情：两套评价要跟着记录走，不能只活在结局页
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  run(ctx, `Math.random = function(){ return 0.5; };
    life.startNode="x"; life.birthYear=1970; life.era=yearToEra(1970);
    life.familyBg="小康"; life.startFamily="小康"; life.region="县城";
    life.birthRegion="县城"; life.residence="县城"; life.hukou="县城";
    life.age=80; curYear=yearOf(80); life.cash=900000;
    life.startAssets=20000; life.startYear=1970; life.wishTag="growth";
    life.married=true; life.childCount=2; life.relativeFavor=40;`);
  run(ctx, 'archiveCurrentLife();');
  let threw = '';
  try { run(ctx, 'viewArchiveDetail(0, 0);'); } catch (e) { threw = e.message; }
  ok('归档详情页能打开，不报错', threw === '', threw);
  const detail = run(ctx, '$("archiveScoreCard").innerHTML');
  ok('归档详情页里有社会成就', detail.indexOf('社 会 成 就') > 0);
  ok('归档详情页里有自我实现', detail.indexOf('自 我 实 现') > 0);
  ok('归档详情页里点了选的那条路', detail.indexOf('持续学习') > 0);
  ok('归档详情页没有 undefined', detail.indexOf('undefined') < 0,
     detail.indexOf('undefined') >= 0 ? detail.substr(Math.max(0, detail.indexOf('undefined') - 60), 140) : '');
  const sum = run(ctx, '$("archiveDetailSummary").innerHTML');
  ok('归档摘要里写了"这一生想怎么过"', sum.indexOf('这一生想怎么过') > 0, sum.slice(0, 120));
}

// ============================================================
console.log('\n=== 结果 ===');
console.log('通过 ' + pass + ' / ' + (pass + fail));
if (fail) { console.log('\n失败项：'); fails.forEach(f => console.log('  · ' + f)); process.exit(1); }
