const assert=require("node:assert/strict");
const vm=require("node:vm");
const {makeContext,installUiDriver,code}=require("./life_ui");
function build(branch){
  const ctx=vm.createContext(makeContext());
  vm.runInContext(code,ctx);
  installUiDriver(ctx,"first");
  const run=s=>vm.runInContext(s,ctx);
  run(`
    seedRandom(54);Math.random=()=>rnd();
    localStorage.setItem("life-education-v52","on");
    var menu=[], nativeShow=showChoices;
    showChoices=function(choices){menu=choices;return nativeShow(choices);};
    mgShow=function(name,kind,resolve){resolve(name==="高考"?470:520);};
    Object.assign(build,{birthYear:"1990",family:"中产",era:yearToEra(1990),region:"二线城市",
      gender:"女",talent:"",rebirth:"18"});
    confirmStart();
  `);
  assert.equal(run("life.education"),"高中");
  assert.equal(run("life.educationV52.status"),"admitted");
  assert(run("life.educationV52.steps.some(row=>row.action_id==='ACT009')"));
  run("menu[2].fn();");
  assert.equal(run("loadGame().life.educationV52.status"),"paused");
  run("s_gaokao();");
  assert.equal(run("life.educationV52.steps.filter(row=>row.action_id==='ACT008').length"),1);
  run(`var enroll=menu[${branch}].fn; enroll();`);
  if(branch===0){
    const pending=run("life.yearQueue");
    assert.equal(pending,4);
    assert.equal(run("life.education"),"高中");
    run("life=loadGame().life;curYear=yearOf(life.age);s_year();");
    assert.equal(run("life.yearQueue"),pending);
  } else assert.equal(run("life.educationV52.status"),"withdrawn");
  const snapshots=[];
  for(const year of [2009,2011,2013,2018]){
    for(let i=0;i<500 && run("curYear")<year;i++){
      // Use native choices, preferring ordinary employment to special career/academic routes.
      const selected=run(`(function(){
        if(life.stageName==="大学"){
          var job=menu.find(option=>option.text.startsWith("直接就业"));
          if(job){job.fn();return true;}
        }
        if(life.stageName==="择业"){
          var ordinary=menu.find(option=>option.text.includes("单位性质") || option.text.startsWith("找工作上班"));
          if(ordinary){ordinary.fn();return true;}
        }
        return __drive(1);
      })()`);
      assert(selected,"native path stalled at " + run("life.stageName"));
      if(branch===0 && run("life.age<life.educationV52.finish_age"))
        assert.equal(run("life.education"),"高中");
    }
    assert.equal(run("curYear"),year,"checkpoint "+branch+"/"+year);
    snapshots.push(JSON.parse(run(`JSON.stringify({year:curYear,age:life.age,education:life.education,
      salary:life.salaryYear,job:life.job,wealth:totalAssets(),debt:totalDebt()+propertyDebt(),path:life.educationV52})`)));
  }
  return snapshots;
}
const enroll=build(0), withdraw=build(1);
assert.equal(enroll[2].path.status,"graduated");
assert.equal(withdraw[2].education,"高中");
assert(enroll[3].path.steps.some(row=>row.action_id==="ACT013"));
assert(withdraw[3].path.steps.some(row=>row.action_id==="ACT013"));
console.log(JSON.stringify({enroll,withdraw},null,2));
