const assert=require("node:assert/strict");
const vm=require("node:vm");
const {makeContext,installUiDriver,code}=require("./life_ui");
const proof=[];
for(const choice of [1,2,3]){
  const c=vm.createContext(makeContext());
  vm.runInContext(code,c);
  installUiDriver(c,"first");
  const run=s=>vm.runInContext(s,c);
  run(`
    seedRandom(54);Math.random=()=>rnd();localStorage.setItem("life-causal-v51","on");
    Object.assign(build,{birthYear:"1990",family:"中产",era:yearToEra(1990),region:"二线城市",gender:"女",talent:"",rebirth:"0"});
    confirmStart();
    life.age=12;curYear=yearOf(life.age);life.schoolYear="六年级";life.schoolYearIdx=5;
    life.education="小学";life.studyEffort=8;life.studyHours=4;life.majorDecisionsEnabled=true;
    var peer=addContact({rel:"同学",age:life.age});peer.place=life.region;
    peer.persona={values:"义气",temper:"温吞"};
    DECISION_V1=DECISION_V1.map(row=>row.id==="DEC011" ?
      {...row,approval:"approved",execution_enabled:true,context_ref:"school-project"} : row);
    saveGame(true);
  `);
  assert(run(`decisionCommit("DEC011","DEC011_${choice}")`));
  const base=run("curYear");
  run("life.stages=stageFlowForAge(life.age); life.stageIdx=0;life.stages.unshift('小学');s_school_year();");
  for(const after of [1,3,5,10]){
    for(let step=0;run("curYear")<base+after && step<500;step++){
      assert(run("__drive(1)"),"school driver stalled");
    }
    assert.equal(run("curYear"),base+after,`choice ${choice}, offset ${after}`);
    // Apply the same optional contact action to all branches, when the original person still exists.
    if(after===1){
      run("var peerIndex=life.network.findIndex(p=>p.id===peer.id && p.alive===true);if(peerIndex>=0) contactCatchUp(peerIndex);");
    }
    proof.push(JSON.parse(run(`JSON.stringify({choice:${choice},after:${after},year:curYear,
      education:life.education,school:life.school,job:life.job,cash:life.cash,assets:totalAssets(),
      effort:life.studyEffort,family:life.parentsFund,relationship:peer.bond,
      memories:peer.memories.filter(m=>m.text.includes('校内作品')).length,
      followup:decisionLedger(life)[0].outcome || "pending"})`)));
  }
}
assert.equal(proof.length,12);
assert(new Set(proof.filter(row=>row.after===1).map(row=>row.effort)).size>1);
console.log(JSON.stringify(proof,null,2));
