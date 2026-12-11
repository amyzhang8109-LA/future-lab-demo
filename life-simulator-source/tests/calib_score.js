// 评分分布校准：口径改了，档位线必须重新看一眼
// 不是断言测试，是"把分布打出来"的工具。
//   node tests/calib_score.js [局数]
const vm = require('vm');
const { makeContext, installUiDriver, code } = require('./life_ui.js');

const N = parseInt(process.argv[2] || '24', 10);
const cfgs = [];
const births = [1955, 1965, 1975, 1985, 1995, 2005];
const regs = [['农村', '贫困'], ['县城', '小康'], ['二线城市', '中产'], ['一线城市', '富裕']];
births.forEach(b => regs.forEach(([r, f]) => cfgs.push([b, r, f])));

const tags = ['career', 'family', 'freedom', 'growth', 'give', 'peace'];
const rows = [];

for (let k = 0; k < N; k++) {
  const [b, reg, fam] = cfgs[k % cfgs.length];
  const tag = tags[k % tags.length];
  const ctx = makeContext();
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  installUiDriver(ctx, 'random');
  vm.runInContext(`reset();life.startNode="x";life.birthYear=${b};life.era=yearToEra(${b});
   life.familyBg="${fam}";life.startFamily="${fam}";life.region="${reg}";life.birthRegion="${reg}";
   life.gender="${k % 2 ? '女' : '男'}";life.looks="普通";life.trait="坚韧";life.ambition="安稳";
   life.wishTag="${tag}";life.talent="凡人";
   life.age=0;life.education=initEducationForAge(0);curYear=yearOf(0);initStartLine();
   life.familyMembers=[];generateRandomFamily(${b});
   life.stages=ALL_STAGES.slice(); life.stageIdx=0; enterStage("童年");`, ctx);
  let err = null;
  try {
    for (let i = 0; i < 2500; i++) {
      if (vm.runInContext('life.ended===true || life.age>=80 || life.diedOfIllness===true || life.diedEarly===true', ctx)) break;
      vm.runInContext('__drive(1)', ctx);
    }
  } catch (e) { err = e.message; }
  const o = JSON.parse(vm.runInContext(`JSON.stringify((function(){
    var s = calcLifeScore();
    return {total:s.total, grade:s.grade, social:s.social, fulfil:s.fulfil,
            tag:s.wishTagName, fam:s.pct.family, mob:s.pct.mobility, field:s.field,
            geo:s.mobilityParts.geo, age:life.age, err:${err ? JSON.stringify(err) : 'null'}};
  })())`, ctx));
  rows.push(o);
  const pad = (s, n) => String(s).padEnd(n);
  console.log(`  ${pad(b + ' ' + reg + ' ' + fam, 18)} ${pad(o.tag, 8)} 总分 ${pad(o.total, 5)} ${pad(o.grade, 2)}`
    + ` 社会 ${pad(o.social, 4)} 自我实现 ${pad(o.fulfil, 3)}  家庭 ${pad(o.fam, 3)} 地域 ${pad(o.geo, 3)}`
    + (err ? '  ERR:' + err : ''));
}

function pct(arr, p) { const a = arr.slice().sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(a.length * p))]; }
const totals = rows.map(r => r.total), socials = rows.map(r => r.social), fulfils = rows.map(r => r.fulfil);
const gradeCount = {};
rows.forEach(r => { gradeCount[r.grade] = (gradeCount[r.grade] || 0) + 1; });

console.log('\n===== 汇总（' + rows.length + ' 局随机play） =====');
console.log('总分    p10=' + pct(totals, .10) + '  p40=' + pct(totals, .40) + '  p50=' + pct(totals, .50)
  + '  p73=' + pct(totals, .73) + '  p92=' + pct(totals, .92) + '  p99=' + pct(totals, .99)
  + '  min=' + Math.min(...totals) + ' max=' + Math.max(...totals));
console.log('社会成就 p10=' + pct(socials, .10) + '  p50=' + pct(socials, .50) + '  p90=' + pct(socials, .90)
  + '  min=' + Math.min(...socials) + ' max=' + Math.max(...socials));
console.log('自我实现 p10=' + pct(fulfils, .10) + '  p50=' + pct(fulfils, .50) + '  p90=' + pct(fulfils, .90)
  + '  min=' + Math.min(...fulfils) + ' max=' + Math.max(...fulfils));
console.log('评级分布 ' + JSON.stringify(gradeCount));
// 六个领域各自的水位：哪一项在拖后腿，一眼看得出来
const fsum = {};
rows.forEach(r => { for (const k in r.field) (fsum[k] = fsum[k] || []).push(Math.round(r.field[k])); });
console.log('领域水位  ' + Object.keys(fsum).map(k =>
  k + ' p50=' + pct(fsum[k], .5) + '/max=' + Math.max(...fsum[k])).join('  '));
const errs = rows.filter(r => r.err);
console.log('报错 ' + errs.length + (errs.length ? '：' + errs.map(e => e.err).join(' | ') : ''));
