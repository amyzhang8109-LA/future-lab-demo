const assert=require("node:assert/strict");
const vm=require("node:vm");
const {makeContext,code}=require("./life_ui");
function test(mode){
  const c=vm.createContext(makeContext());
  vm.runInContext(code,c);
  const run=s=>vm.runInContext(s,c);
  run(`
    seedRandom(54);localStorage.setItem("life-causal-v51","on");
    Object.assign(build,{birthYear:"1990",family:"中产",era:yearToEra(1990),region:"二线城市",
      gender:"女",talent:"",rebirth:"0"});confirmStart();
    life.age=12;curYear=yearOf(life.age);life.schoolYear="六年级";life.education="小学";
    life.majorDecisionsEnabled=true;
    var peer=addContact({rel:"同学",age:life.age});peer.place=life.region;
    peer.persona={values:"义气",temper:"温吞"};
    DECISION_V1=DECISION_V1.map(row=>row.id==="DEC011" ?
      {...row,approval:"approved",execution_enabled:true,context_ref:"school-project"} : row);
  `);
  const choice={study:"DEC011_2",limited:"DEC011_3"}[mode] || "DEC011_1";
  assert(run(`decisionCommit("DEC011",${mode==="skip" ? "null" : JSON.stringify(choice)})`));
  assert.equal(run('decisionCommit("DEC011","DEC011_1")'),false);
  run("life=loadGame().life; ++life.age; curYear=yearOf(life.age); life.schoolYear='初一'; life.education='初中（重点）';");
  if(mode==="completed" || mode==="limited") run("contactCatchUp(life.network.findIndex(p=>p.id===peer.id))");
  if(mode==="withdrawal") run("life.network.find(p=>p.id===peer.id).persona.temper='散漫'");
  if(mode==="invalid") run("life.network.find(p=>p.id===peer.id).alive=false");
  if(mode==="expired") run("life.age+=2;curYear=yearOf(life.age)");
  run("decisionSettleDue();decisionSettleDue();");
  return JSON.parse(run(`JSON.stringify({mode:${JSON.stringify(mode)},decision:decisionLedger(life)[0],
    receipts:v51Ledger(),commitments:deepState().commitments,echo:deep3Echo(v51Ledger(),v51Ledger()[1]),award:contentAchievementEvidence("ACH020",v51Ledger())})`));
}
const cases=["completed","study","limited","withdrawal","invalid","expired","skip"].map(test);
const [complete,study,limited,withdrawal,invalid,expired,skip]=cases;
assert.equal(complete.receipts[1].candidate_rule_id,"CAUSE031");
assert.equal(study.receipts[1].candidate_rule_id,"CAUSE032");
assert.equal(limited.receipts[1].candidate_rule_id,"CAUSE033");
assert.equal(complete.receipts[1].parent_id,complete.receipts[0].id);
assert.equal(complete.commitments[0].status,"fulfilled");
assert.equal(complete.echo.choice,"与同学合作");
assert.equal(complete.echo.outcome,"project_completed");
assert.equal(invalid.echo,null);
assert.equal(skip.echo,null);
assert.equal(invalid.commitments[0].outcome,"counterparty_unavailable");
assert.equal(skip.commitments.length,0);
assert.deepEqual(complete.award.evidence_ids,[complete.receipts[1].id]);
assert.equal(complete.award.award_enabled,false);
assert.equal(withdrawal.decision.outcome,"project_partner_withdrew");
assert.equal(invalid.decision.outcome,"counterparty_unavailable");
assert.equal(expired.decision.status,"expired");
assert.equal(skip.decision.status,"missed");
assert.equal(skip.receipts.length,0);
const c=vm.createContext(makeContext());
vm.runInContext(code,c);
const run=s=>vm.runInContext(s,c);
run(`
  var school={id:"year-A",year:2000,standard_action_id:"ACT001",result:"study_recorded",
    before:{study_effort:10},after:{study_effort:11}};
  seedRandom(54);localStorage.setItem("life-causal-v51","on");
  Object.assign(build,{birthYear:"1990",family:"中产",era:yearToEra(1990),region:"二线城市",
    gender:"女",talent:"",rebirth:"0"}); confirmStart();
  life.age=12; curYear=yearOf(life.age); life.schoolYear="六年级";life.cash=100000;
  var studyChoice=studyHourChoices(life.age,curYear,life.region,life.familyBg)[0];
  v51Execute("study-annual",studyChoice);
  var classSpec=INTEREST_CLASS_DB.find(row=>row.key==="basketball");
  life.interests=[{key:classSpec.key,name:classSpec.name,tree:classSpec.tree,baseCost:classSpec.cost,
    startYear:curYear-1,lastPaidYear:curYear-1,level:1,cycle:classSpec.cycle,certified:[]}];
  applyInterestPay(0);
  var sports=v51Ledger()[1];
`);
assert.equal(run('contentAchievementEvidence("ACH001",[school,school]).evidence_ids.length'),1);
assert.equal(run('contentAchievementEvidence("ACH001",[{...school,after:{study_effort:10}}]).evidence_ids.length'),0);
assert.equal(run('contentAchievementEvidence("ACH025",[sports,sports]).evidence_ids.length'),1);
assert.equal(run('contentAchievementEvidence("ACH001",v51Ledger()).evidence_ids.length'),1);
assert.equal(run('contentAchievementEvidence("ACH025",[{...sports,result:"proposed"}]).evidence_ids.length'),0);
assert.equal(run('contentEnvironmentStatus("OP_CN_1977_01",life,{year:1976,date:"1976-01-01"}).available'),false);
assert(run("V51_CONTENT_V1.decision_additions.every(row=>row.enabled===false)"));
console.log(JSON.stringify({cases,education:JSON.parse(run('JSON.stringify(contentAchievementEvidence("ACH001",v51Ledger()))')),
  sports:JSON.parse(run('JSON.stringify(contentAchievementEvidence("ACH025",[sports]))')),
  history:JSON.parse(run('JSON.stringify(contentEnvironmentStatus("OP_CN_1977_01",life,{year:1976,date:"1976-01-01"}))'))},null,2));
