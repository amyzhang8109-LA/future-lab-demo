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
  life.age=32;curYear=yearOf(life.age);
  var peer=addContact({rel:"朋友",age:35,since:curYear-3});
  peer.place=life.region;peer.goal="创业";peer.persona.values="闯劲";
  var lost=addContact({rel:"朋友",age:34,since:curYear-2});
  lost.goal="创业";lost.persona.values="闯劲";lost.place=life.region;lost.alive=false;
  deepNpcAnnual();
  deepNpcAnnual();
  var invite=deepState().invitations.find(row=>row.npc_id===peer.id);
`);
assert.equal(run("deepState().invitations.length"),1);
assert(run("invite && invite.status==='open' && invite.npc_consent==='invited'"));
const before=run("JSON.stringify([life.cash,totalAssets(),life.network.length,rngSnapshot()])");
run("var nativeStore=localStorage.setItem;localStorage.setItem=function(){throw Error('quota');};");
assert.equal(run("deepDeclineInvitation(invite.id)"),false);
assert(run("invite.status==='open' && v51Ledger().length===0"));
run("localStorage.setItem=nativeStore");
assert(run("deepDeclineInvitation(invite.id)"));
assert.equal(run("deepDeclineInvitation(invite.id)"),false);
assert.equal(run("JSON.stringify([life.cash,totalAssets(),life.network.length,rngSnapshot()])"),before);
assert(run("loadGame().life.causalV51.socialDeep.invitations[0].status==='declined'"));
run(`
  var original=v51Ledger()[0];
  var bound={active:peer.alive,npc_id:peer.id,status:invite.status,invitation_id:invite.id};
  var cases=V51_DEEP_V1.vectors.map(function(vector){
    var rule=V51_DEEP_V1.patches.find(row=>row.id===vector.rule_id);
    var implemented=rule.id==="DEEP_CAUSE060";
    var receipt=implemented ? original : {id:"boundary-fixture",year:curYear,choice_id:rule.source_choice,
      standard_action_id:rule.source_action};
    var source=vector.case==="missing_source_evidence" ? null : receipt;
    var invalid=vector.case==="expired_or_entity_invalid";
    var duplicate=vector.case==="duplicate";
    var verdict=deepRuleReview(rule.id,source,curYear,invalid ? {active:false} : bound,duplicate);
    if(invalid && deepRuleReview(rule.id,source,curYear+rule.window_years[1]+1,bound,false)!=="expired_or_entity_invalid")
      throw Error("Expiry not enforced: "+rule.id);
    var expected=vector.case==="valid" ? (implemented?"candidate":"handler_unmapped") : vector.case;
    if(verdict!==expected) throw Error(rule.id+" "+vector.case+" "+verdict);
    return {rule:rule.id,case:vector.case,verdict:verdict,
      status:verdict==="handler_unmapped" ? "blocked" : "passed",
      scope:implemented ? "真实邀约与拒绝收据" : "共用门控测试输入"};
  });
`);
const rows=JSON.parse(run("JSON.stringify(cases)"));
assert.equal(rows.length,72);
assert.equal(rows.filter(row=>row.status==="blocked").length,17);
run(`
  ++life.age;curYear=yearOf(life.age);
  evolveNetwork();
  deepNpcAnnual();
`);
console.log(JSON.stringify({rows,npc:JSON.parse(run("JSON.stringify(deepState())")),
  receipt:JSON.parse(run("JSON.stringify(original)"))},null,2));
