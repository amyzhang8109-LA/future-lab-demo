const assert = require("node:assert/strict");
const vm = require("node:vm");
const {makeContext, code} = require("./life_ui");

function branch(choice, continueTogether){
  const c=vm.createContext(makeContext());
  vm.runInContext(code,c);
  const run=source=>vm.runInContext(source,c);
  run(`
    seedRandom(54);
    Object.assign(build,{birthYear:"1990",family:"中产",era:yearToEra(1990),region:"二线城市",
      gender:"女",talent:"人见人爱",rebirth:"0"});
    confirmStart();
    life.age=12; curYear=yearOf(life.age); life.schoolYear="六年级"; life.education="小学";
    life.majorDecisionsEnabled=true;
    var peer=addContact({rel:"同学",age:life.age});
    peer.place=life.residence || life.city || life.region;
    peer.persona={values:"义气",temper:"温吞"};
    saveGame(true);
  `);
  assert.equal(run("decisionOffers().length"),0);
  run(`DECISION_V1=DECISION_V1.map(row=>row.id==="DEC011" ?
    {...row,approval:"approved",execution_enabled:true,context_ref:"school-project"} : row);`);
  assert.equal(run("decisionOffers()[0].choices.length"),3);
  run('var home=peer.place; peer.place="外地";');
  assert.equal(run("decisionOffers().length"),0);
  run("peer.place=home;");
  assert(run(`decisionCommit("DEC011","DEC011_${choice}")`));
  assert.equal(run(`decisionCommit("DEC011","DEC011_${choice}")`),false);
  assert.equal(run("decisionLedger(loadGame().life)[0].actual_cost.cash"),0);
  const hours=run("decisionLedger(life)[0].actual_cost.daily_study_hours");
  run("life=loadGame().life; life.age++; curYear=yearOf(life.age); life.schoolYear='初一'; life.education='初中（重点）';");
  if(continueTogether){
    run("contactCatchUp(life.network.findIndex(person=>person.id===peer.id));");
  }
  run("decisionSettleDue(); decisionSettleDue();");
  const outcome=run("decisionLedger(life)[0].outcome");
  const memories=run("life.network.find(person=>person.id===peer.id).memories.filter(m=>m.text.includes('校内作品')).length");
  return {hours,outcome,memories};
}
const full=branch(1,true);
const study=branch(2,false);
const limited=branch(3,true);
const inactive=branch(1,false);
assert(full.hours<limited.hours && limited.hours<study.hours);
assert.equal(full.outcome,"project_completed");
assert.equal(limited.outcome,"project_completed");
assert.equal(full.memories,1);
assert.equal(limited.memories,1);
assert.equal(study.outcome,"education_changed");
assert.equal(study.memories,0);
assert.equal(inactive.outcome,undefined);
assert.equal(inactive.memories,0);
console.log({full,study,limited,inactive});
