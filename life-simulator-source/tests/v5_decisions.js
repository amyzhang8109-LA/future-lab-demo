const assert = require("node:assert/strict");
const vm = require("node:vm");
const {makeContext, installUiDriver, code} = require("./life_ui");

function context(){
  const sandbox=makeContext();
  vm.createContext(sandbox);
  vm.runInContext(code,sandbox);
  installUiDriver(sandbox,"first");
  return {run: input=>vm.runInContext(input,sandbox), sandbox};
}
const source=context();
const setup=`
  seedRandom(20261206); Math.random=()=>rnd();
  Object.assign(build,{birthYear:"1990",family:"中产",era:yearToEra(1990),region:"二线城市",
    gender:"女",talent:"人见人爱",rebirth:"0"});
  confirmStart();
  life.age=12;curYear=yearOf(life.age);life.schoolYear="六年级";life.schoolYearIdx=5;
  life.education="小学";life.studyEffort=8;life.studyHours=(studyHourOptions(life.age,curYear,life.region,life.familyBg)[1]||{}).h || 4;
  life.network=[{id:"peer-fixture",alive:true,willingToCollaborate:true,name:"测试同学",bond:15}];
  life.schoolProject={year:curYear,open:true,examConflict:true,npcId:"peer-fixture"};
  life.majorDecisionsEnabled=true;
  saveGame(true);`;
const seed=process.argv[2] === undefined ? 20261206 : Number(process.argv[2]);
assert(Number.isSafeInteger(seed));
source.run(setup.replace("20261206",String(seed)));
const causal=process.env.V51_CAUSAL==="1";
if(causal) source.run("life.causalV51={version:1,entries:[]}; saveGame(true);");
const origin=source.run("localStorage.getItem(SAVE_KEY)");
assert.equal(source.run("DECISION_V1.length"),12);
assert.equal(source.run("DECISION_V1.flatMap(row=>row.choices).length"),36);
assert.equal(source.run("decisionOffers().length"),0);
assert(source.run(`life.married=true;life.marryYear=curYear-10;life.spouse={alive:true};
  annualEvents(curYear,life.age).every(item=>!/^era\\||^marriage\\|rift$/.test(item.deckKey));`));
assert.equal(source.run('decisionCommit("DEC011","DEC011_2")'),false);
assert.equal(source.run(`decisionCandidate({...DECISION_V1[0],approval:"approved",execution_enabled:true,legacy_owner:null},life,curYear)`),null);
assert.equal(source.run(`decisionCandidate({...DECISION_V1[0],approval:"approved",execution_enabled:true}, {...life,age:20,birthYear:1957},1977)`),null);
assert.equal(source.run(`decisionHistoryAllowed(DECISION_V1[0],life)`),false);
assert.equal(source.run(`DECISION_CONTEXTS["school-project"]({...life,schoolProject:undefined},curYear)`),null);

// Explicit test-only scenarios. These are three native study schedules, never promoted DEC011 branches.
const fixture=`
  var draft=DECISION_V1.find(row=>row.id==="DEC011");
  DECISION_CONTEXTS={...DECISION_CONTEXTS,"qa-study":(profile,year)=>{
    const peer=profile.network[0];
    return profile.schoolProject?.year===year && peer?.alive===true ?
      {actor:"player",npcIds:[peer.id],priority:2} : null;
  }};
  DECISION_V1=[{...draft,id:"QA_STUDY",context_ref:"qa-study",approval:"approved",execution_enabled:true,
    choices:draft.choices.map((choice,i)=>({...choice,id:"QA_STUDY_"+i,label:["增加学习时间","保持学习安排","减少学习时间"][i],commitment:"测试学习安排"}))}];
  DECISION_ADAPTERS=Object.freeze({QA_STUDY_0:"school-review",QA_STUDY_1:"school-established",QA_STUDY_2:"school-reduced"});
  var baseAction=DECISION_ACTIONS["school-review"];
  DECISION_ACTIONS=Object.freeze({...DECISION_ACTIONS,
    "school-established":{...baseAction,resolve:(p,y)=>studyHourChoices(p.age,y,p.region,p.familyBg).find(c=>c.text.startsWith("【我】还是老样子"))},
    "school-reduced":{...baseAction,resolve:(p,y)=>studyHourChoices(p.age,y,p.region,p.familyBg).find(c=>c.text.startsWith("【我】松一松"))}});
`;
function branch(){
  const c=context();
  c.sandbox.origin=origin;
  c.run("localStorage.setItem(SAVE_KEY,origin); var saved=loadGame(); life=saved.life; rngRestore(saved.rng); curYear=yearOf(life.age);");
  c.run(fixture);
  return c;
}
const failed=branch();
assert.equal(failed.run("decisionOffers().length"),1);
const prior=failed.run("JSON.stringify([life,rngSnapshot()])");
failed.run("var nativeSetItem=localStorage.setItem;localStorage.setItem=function(){throw Error('quota');};");
assert.equal(failed.run('decisionCommit("QA_STUDY","QA_STUDY_0")'),false);
assert.equal(failed.run("JSON.stringify([life,rngSnapshot()])"),prior);
failed.run("localStorage.setItem=nativeSetItem;life.network[0].alive=false");
assert.equal(failed.run('decisionCommit("QA_STUDY","QA_STUDY_0")'),false);
const skipped=branch();
assert(skipped.run('decisionCommit("QA_STUDY",null)'));
assert.equal(skipped.run("decisionLedger(loadGame().life)[0].status"),"missed");
assert.equal(skipped.run("decisionOffers().length"),0);

const cancelled=branch();
assert(cancelled.run('decisionCommit("QA_STUDY","QA_STUDY_0")'));
cancelled.run("life.network[0].alive=false; ++curYear; ++life.age; decisionSettleDue();");
assert.equal(cancelled.run("decisionLedger(life)[0].outcome"),"counterparty_unavailable");
cancelled.run("var resolution=JSON.stringify(decisionLedger(life)); ++curYear; decisionSettleDue();");
assert(cancelled.run("resolution===JSON.stringify(decisionLedger(life))"));
const expired=branch();
assert(expired.run('decisionCommit("QA_STUDY","QA_STUDY_0")'));
expired.run("curYear=decisionLedger(life)[0].end_year; decisionSettleDue();");
assert.equal(expired.run("decisionLedger(life)[0].status"),"expired");
const rows=[];
for(let i=0;i<3;i++){
  const c=branch();
  assert(c.run(`decisionCommit("QA_STUDY","QA_STUDY_${i}")`));
  assert.equal(c.run(`decisionCommit("QA_STUDY","QA_STUDY_${i}")`),false);
  assert.equal(c.run("decisionLedger(loadGame().life)[0].status"),"pending");
  const originalYear=c.run("curYear");
  c.run("Math.random=()=>rnd(); life.stages=stageFlowForAge(life.age); life.stageIdx=0; if(life.stages[0]==='小升初') life.stages.unshift('小学'); s_school_year();");
  // Check the real annual engine and mandatory education/working stages at identical clocks.
  for(const years of [1,3,5,10]){
    for(let count=0;c.run("curYear")<originalYear+years && count<500;count++){
      if(!c.run("__drive(1)")) break;
    }
    assert.equal(c.run("curYear"),originalYear+years,`checkpoint ${i}/${years}`);
    rows.push(JSON.parse(c.run(`JSON.stringify({branch:${i},after:${years},year:curYear,
      education:life.education,school:life.school,industry:life.industry,job:life.job,
      wealth:totalAssets(),cash:life.cash,study:life.studyEffort,married:life.married||false,
      children:life.childCount||0,network:life.network.map(p=>({id:p.id,bond:p.bond,alive:p.alive})),
      opportunities:life.yearGoals.map(g=>g.id||g.kind||g.title),status:decisionLedger(life)[0].status,causal_entries:v51Ledger()?.length || 0})`)));
  }
  assert.equal(c.run("decisionLedger(life).length"),1);
}
assert(new Set(rows.filter(row=>row.after===1).map(row=>row.study)).size>=2);
assert.equal(new Set(rows.filter(row=>row.after===10).map(row=>row.study)).size,3);
console.log(JSON.stringify(rows,null,2));
