const assert=require("node:assert/strict");
const vm=require("node:vm");
const {makeContext,code}=require("./life_ui");

function compare(chain,branch,seed){
  const c=vm.createContext(makeContext());
  vm.runInContext(code,c);
  const run=s=>vm.runInContext(s,c);
  const baseYear=chain==="B"?1977:1998;
  const age=chain==="B"?23:43;
  run(`
    seedRandom(${seed});
    Object.assign(build,{birthYear:"${baseYear-age}",family:"中产",era:yearToEra(${baseYear-age}),region:"二线城市",
      gender:"女",talent:"",rebirth:"0"});
    confirmStart();
    life.age=${age};curYear=yearOf(life.age);life.education="高中";life.studyEffort=30;
    life.cash=1500;life.job="工厂工人";life.careerTrack="国营工";life.salaryYear=900;
    var presented=[];
    showChoices=function(options){presented=options;};
    ${chain==="B" ? "s_work_gaokao1977()" : "s_midlife_1990_layoff()"};
    var selection=presented[${branch}].text;
    presented[${branch}].fn();
    curYear=yearOf(life.age);
  `);
  const immediate=JSON.parse(run("JSON.stringify({selection,age:life.age,education:life.education,employment:life.careerTrack,cash:life.cash})"));
  const years=[];
  for(const elapsed of [1,3,5,10]){
    run(`while(life.age<${age+elapsed}){++life.age;settleOneYear();}`);
    years.push(JSON.parse(run(`JSON.stringify({elapsed:${elapsed},year:curYear,education:life.education,job:life.job,
      salary:life.salaryYear,assets:totalAssets(),debt:totalDebt()+propertyDebt(),cash:life.cash,
      household:life.parentsFund,married:life.married,npcs:life.network.length})`)));
  }
  return {chain,branch,seed,immediate,years};
}
const results=[compare("B",0,54),compare("B",1,54),compare("C",0,54),compare("C",1,54),compare("C",2,54)];
assert.notEqual(results[0].immediate.age,results[1].immediate.age);
assert.equal(results[1].immediate.education,"高中");
assert.notEqual(results[2].immediate.employment,results[3].immediate.employment);
assert(results[2].immediate.cash>results[3].immediate.cash);
console.log(JSON.stringify(results,null,2));
