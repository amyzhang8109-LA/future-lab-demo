const assert = require("node:assert/strict");
const vm = require("node:vm");
const {makeContext,code} = require("./life_ui");
function engine(enabled){
  const ctx=vm.createContext(makeContext());
  vm.runInContext(code,ctx);
  const run=s=>vm.runInContext(s,ctx);
  run(`
    seedRandom(54);
    if(${enabled}) localStorage.setItem("life-causal-v51","on");
    Object.assign(build,{birthYear:"1990",family:"中产",era:yearToEra(1990),region:"二线城市",
       gender:"女",talent:"",rebirth:"0"});
    confirmStart();
    life.age=12;curYear=yearOf(life.age);life.schoolYear="六年级";life.education="小学";
    life.dualCore=dualPlan(dualDraftFor("v51-test"));
    Object.assign(life.dualCore,{active:[{id:"T001",rank:"common"}],hidden:[],challenges:[]});
    var options=studyHourChoices(life.age,curYear,life.region,life.familyBg);
    saveGame(true);
  `);
  return run;
}
const legacy=engine(false);
assert.equal(legacy("v51Ledger()"),null);
assert.equal(legacy('v51Execute("study-annual",options[0])'),null);
const run=engine(true);
assert.equal(run('v51Execute("unknown",options[0])'),null);
assert.equal(run('v51Execute("study-annual",{effort:1,studyHour:0})'),null);
assert(run('!!v51Execute("study-annual",options[0])'));
assert.equal(run('v51Execute("study-annual",options[0])'),null);
assert.equal(run("v51Ledger().length"),1);
assert(run("v51Ledger()[0].talents[0].cards.some(card=>card.id==='T001')"));
assert(run("loadGame().life.causalV51.entries[0].id===v51Ledger()[0].id"));
run("life.age=30;curYear=yearOf(life.age);life.cash=1e6;ensureParentsFund();");
const total=run("life.cash+life.parentsFund");
const cash=run("life.cash");
run("var transfer=householdTransferOptions(life.age).find(c=>c.toParents);");
assert(run('!!v51Execute("family-transfer",transfer)'));
assert.equal(run("life.cash+life.parentsFund"),total);
assert(run("life.cash")<cash);
assert.equal(run('v51Execute("family-transfer",transfer)'),null);
run("++life.age;curYear=yearOf(life.age); transfer=householdTransferOptions(life.age).find(c=>c.toParents);");
const before=run("JSON.stringify([life,rngSnapshot()])");
run("var storage=localStorage.setItem;localStorage.setItem=function(){throw Error('quota');};");
assert.equal(run('v51Execute("family-transfer",transfer)'),null);
assert.equal(run("JSON.stringify([life,rngSnapshot()])"),before);
run("localStorage.setItem=storage;");
const decision=engine(true);
decision(`
  life.majorDecisionsEnabled=true;
  var peer=addContact({rel:"同学",age:life.age});
  peer.place=life.residence || life.city || life.region;
  peer.persona={values:"义气",temper:"温吞"};
  DECISION_V1=DECISION_V1.map(row=>row.id==="DEC011" ?
    {...row,approval:"approved",execution_enabled:true,context_ref:"school-project"} : row);
`);
assert(decision('decisionCommit("DEC011","DEC011_1")'));
assert.equal(decision("v51Ledger()[0].decision_id"),"DEC011");
decision("life=loadGame().life;life.age++;curYear=yearOf(life.age);life.schoolYear='初一';life.education='初中（重点）';");
decision("contactCatchUp(life.network.findIndex(person=>person.id===peer.id));decisionSettleDue();decisionSettleDue();");
assert.equal(decision("v51Ledger().length"),2);
assert.equal(decision("v51Ledger()[1].parent_id"),"decision:DEC011");
assert.equal(decision("v51Ledger()[1].result"),"project_completed");
console.log(JSON.stringify({studyAndTransfer:JSON.parse(run("JSON.stringify(v51Ledger())")),decision:JSON.parse(decision("JSON.stringify(v51Ledger())"))},null,2));
