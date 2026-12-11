const assert=require("node:assert/strict");
const vm=require("node:vm");
const {makeContext,code}=require("./life_ui");
const ctx=vm.createContext(makeContext());
vm.runInContext(code,ctx);
const run=source=>vm.runInContext(source,ctx);
run(`
  seedRandom(54);localStorage.setItem("life-causal-v51","on");
  Object.assign(build,{birthYear:"1970",family:"中产",era:yearToEra(1970),region:"二线城市",
    gender:"女",talent:"",rebirth:"0"});confirmStart();
  life.age=31;curYear=yearOf(life.age);
  var peer=addContact({rel:"同学",age:32,since:curYear-7});peer.place=life.region;
  deepNpcAnnual();
  ++curYear;++life.age;
  var rolls=[0.96,0.12,0.9], originalRandom=rnd;
  rnd=function(){return rolls.shift() ?? 0.9;};
  npcGoalStep(peer);rnd=originalRandom;
  deepNpcAnnual();
  var current=deepState().people[peer.id].events.at(-1).source;
  deepNpcAnnual();
  var active={active:true,person:peer};
  var audited=V51_DEEP3_V1.vectors.map(function(vector){
    var rule=V51_DEEP3_RULES[vector.rule_id];
    var mapped=rule.id==="NPC_EVT001";
    var receipt=mapped ? current : {id:"gate-fixture",year:curYear,npc_id:peer.id,
      relationship_id:"network:"+peer.id,kind:rule.source_evidence,choice_id:rule.source_choice,
      standard_action_id:rule.source_action};
    var missing=vector.case==="missing_evidence", invalid=vector.case==="expired_or_invalid_entity";
    var seen=vector.case==="duplicate" ? [rule.id+"|"+receipt.id] : [];
    var result=deep3RuleReview(rule.id,missing?null:receipt,curYear,invalid?{active:false}:active,seen);
    if(invalid && deep3RuleReview(rule.id,receipt,curYear+100,active,[])!=="expired_or_invalid_entity")
      throw Error("expiry not enforced: "+rule.id);
    var expected=vector.case==="valid" ? (mapped?"candidate_only":"handler_unmapped") : vector.case;
    if(result!==expected) throw Error(rule.id+" "+result+" expected "+expected);
    return {rule:rule.id,case:vector.case,result:result,status:result==="handler_unmapped"?"blocked":"passed",
      scope:mapped?"native NPC relocation":"shared gate"};
  });
`);
assert(run("current.from!==current.to && current.npc_id===peer.id"));
assert.equal(run("deepState().people[peer.id].events.length"),1);
assert.equal(run("deep3RuleReview('NPC_EVT001',current,curYear,{active:true,person:{...peer,alive:false}},[])"),"expired_or_invalid_entity");
assert.equal(run("deep3RuleReview('NPC_EVT001',{...current,relationship_id:'wrong'},curYear,active,[])"),"expired_or_invalid_entity");
assert.equal(run("V51_DEEP3_V1.npc.filter(row=>row.enabled).length"),0);
const rows=JSON.parse(run("JSON.stringify(audited)"));
assert.equal(rows.length,120);
assert.equal(rows.filter(row=>row.status==="blocked").length,29);
run(`
  life.birthYear=1990;life.age=12;curYear=yearOf(life.age);life.schoolYear="六年级";life.cash=100000;
  var spec=INTEREST_CLASS_DB.find(item=>item.key==="english");
  life.interests=[{key:spec.key,name:spec.name,tree:spec.tree,baseCost:spec.cost,
    startYear:curYear-1,lastPaidYear:curYear-1,level:1,cycle:spec.cycle,certified:[]}];
  applyInterestPay(0);
  var actual=v51Ledger().at(-1);
`);
assert.equal(run("deep3AchievementEvidence('ACH035',[actual,actual]).evidence_ids.length"),1);
assert.equal(run("deep3AchievementEvidence('ACH035',[{...actual,course_progress:{key:'piano',level:2}}]).evidence_ids.length"),0);
assert.equal(run("deep3AchievementEvidence('ACH035',[actual]).award_enabled"),false);
console.log(JSON.stringify({rows,source:JSON.parse(run("JSON.stringify(current)")),
  achievement:JSON.parse(run("JSON.stringify(deep3AchievementEvidence('ACH035',v51Ledger()))"))},null,2));
