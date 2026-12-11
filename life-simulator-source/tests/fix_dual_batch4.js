const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const {makeContext,code}=require("./life_ui");
const ctx=vm.createContext(makeContext());
vm.runInContext(code,ctx);
const run=expression=>vm.runInContext(expression,ctx);
const vectors=JSON.parse(fs.readFileSync(path.join(__dirname,"../data/batch4/integration_test_vectors.json"),"utf8"));
const core=JSON.parse(fs.readFileSync(path.join(__dirname,"../data/merged-v4.json"),"utf8"));
assert.equal(Object.keys(core.history.ledger).length,527);
assert.equal(Object.keys(core.history.gate_patches).length,109);
assert.equal(Object.keys(core.history.evidence_v4).length,8);
assert.equal(core.history.related_clusters.length,4);
assert.equal(Object.values(core.history.states).filter(s=>["source_matched","display_allowed"].includes(s.fact)).length,17);
assert.deepEqual(core.approved_runtime.rules,[]);
assert.deepEqual(Object.fromEntries(core.approved_runtime.history.map(({id,date})=>[id,date])),
  {CN_1957_01:"1957-04-25",CN_1983_02:"1983-12-06",CN_1985_01:"1985-05-27",CN_1986_02:"1986-11-18",CN_1971_01:"1971-10-25",CN_1978_02:"1978-03-18",CN_1986_01:"1986-04-12",WORLD_1995_01:"1995-01-01"});
run(`
var required=["historical_fact_approved","event_occurred","local_effective_date_known_and_reached",
  "opportunity_window_confirmed_open","existing_engine_action_mapped","existing_engine_eligibility","actual_region_access"];
var verified={id:"TEST_ASSET",kind:"opportunity",approved_fact:true,earliest_year:1990,required_gates:required,
  event_date:"1990-12-19",policy_date:"1991-02-01",locations:{"上海":"1991-09-01"},end_date:"1992-06-30",
  facts:["FIN-1990-001"],eligibility:{min_age:18,min_cash:100,min_education:1,min_ability:3,
  occupations:["unemployed"],resource:"asset-record"},choices:{"查阅账单":"asset-overview","退出":"dismiss"},talents:["T051"]};
var fixture={age:28,cash:100,education:"本科",city:"上海",residence:"上海",growth:3,portfolio:[],
  job:"",career:null,retired:false,ended:false};
function gate(rule,player=fixture,date="1992-01-01",choices=[["查阅账单","asset-overview"]]){
  return dualOpportunityGates(rule,player,{year:+date.slice(0,4),date:date},function(){return true;},choices);
}
`);
function check(expression){assert.equal(run(expression),true,expression);}
const checks={
  "V4-01":()=>check('!gate({...verified,approved_fact:false}).allowed && gate({...verified,approved_fact:false}).results.historical_fact_approved.state==="unknown"'),
  "V4-02":()=>check('!gate({...verified,locations:{"上海":null}}).allowed && gate({...verified,locations:{"上海":null}}).results.local_effective_date_known_and_reached.state==="unknown"'),
  "V4-03":()=>check('!gate(verified,fixture,"1990-01-01").allowed && gate(verified,fixture,"1990-01-01").results.event_occurred.state==="fail"'),
  "V4-04":()=>check('!gate(verified,fixture,"1992-07-01").allowed && gate(verified,fixture,"1992-07-01").results.opportunity_window_confirmed_open.state==="fail"'),
  "V4-05":()=>check('!gate(verified,{...fixture,residence:"广州"}).allowed && gate(verified,{...fixture,residence:"广州"}).results.actual_region_access.state==="fail"'),
  "V4-06":()=>check('!gate(verified,{...fixture,age:17,dualCore:{active:[{id:"T051",rank:"legendary"}]}}).allowed'),
  "V4-07":()=>check('gate(verified).allowed && dualHistoryWeight(verified,fixture)===1'),
  "V4-08":()=>{
    run(`Object.assign(life,fixture); curYear=1992; var openCount=0; v3Go=function(){ openCount++; };
      DUAL_BATCH3.rules.push(verified);`);
    check('dualHistoryClaim("TEST_ASSET","查阅账单")');
    check('!dualHistoryClaim("TEST_ASSET","查阅账单") && openCount===1 && life.cash===100');
    run('life.dualHistoryClaims=JSON.parse(localStorage.getItem(SAVE_KEY)).life.dualHistoryClaims;curYear=1993;');
    check('!dualHistoryClaim("TEST_ASSET","退出") && openCount===1');
  },
  "V4-09":()=>check('dualBonus({active:[],acquired:[],hidden:[{id:"L001",rank:"legendary"}],awakened:[]},"study",18)===0'),
  "V4-10":()=>check('(delete life.dualCore, life.talent="人见人爱", dualGrowth("study","legacy",100)===100 && life.talent==="人见人爱")'),
  "V4-11":()=>{
    run('var state={active:[{id:"T001",rank:"epic"},{id:"L001",rank:"legendary"},{id:"T007",rank:"rare"}],acquired:[],hidden:[],awakened:[]};');
    check('dualBonusGroups(state,"study",18).values.length===2 && dualBonus(state,"study",18)===0.25');
    check('Math.abs(dualExperimentalBonus(state,"study",18,0.25)-0.225)<1e-10');
  },
  "V4-12":()=>{
    run(`var originalEnabled=DUAL_BATCH2.social.T001.enabled;DUAL_BATCH2.social.T001.enabled=true;
      var p={...fixture,dualCore:{active:[{id:"T001"}],acquired:[],hidden:[],awakened:[]}};
      var npc={alive:true,acceptsEncounter:false,archetype:"classmate",place:"上海",favor:20,bond:12};`);
    check('!dualBatchSocialCandidate("T001",p,{completed:true,actionId:"lesson",activityTag:"study",year:1992,place:"上海"},npc,1992) && npc.favor===20 && npc.bond===12');
    run('DUAL_BATCH2.social.T001.enabled=originalEnabled;');
  },
  "V4-13":()=>check('DUAL_BATCH3.history.every(row=>row.date<"2051-01-01") && !gate(verified,fixture,"2051-01-01").allowed'),
  "V4-14":()=>{
    run('dualEnabled=true;dualDraft=dualDraftFor("V4-refresh");dualDraft.selected=[dualDraft.offers[0].id];dualSaveDraft();var expected=JSON.stringify(dualDraft);dualDraft=null;dualLoadDraft();');
    check('JSON.stringify(dualDraft)===expected');
  },
  "V4-15":()=>check('!gate(verified,fixture,"1992-01-01",[]).allowed && gate(verified,fixture,"1992-01-01",[]).results.existing_engine_action_mapped.state==="fail"')
};
assert.equal(vectors.length,Object.keys(checks).length);
for(const vector of vectors){
  checks[vector.id]();
  console.log(vector.id,"PASS",vector.scenario);
}
run('var reviewed={reviewer:"fixture",date:"2026-12-07",basis:"培训机会不涉及NPC",predicate:"not_applicable"}; var extra=[...required,"npc_consent_if_interaction"];');
check('!gate({...verified,required_gates:extra}).allowed');
check('gate({...verified,required_gates:extra,gate_reviews:{npc_consent_if_interaction:reviewed}}).allowed');
check('!gate({...verified,required_gates:extra,gate_reviews:{npc_consent_if_interaction:{...reviewed,basis:""}}}).allowed');
check('!gate({...verified,end_date:null}).allowed && gate({...verified,end_date:null}).results.opportunity_window_confirmed_open.state==="unknown"');
check('!gate(verified,fixture,"1992-01-01",[["退出","dismiss"]]).allowed');
run(`Object.assign(life,fixture); delete life.dualHistoryClaims; curYear=1992;
  var first={...verified,id:"CLUSTER_A",claim_key:"cluster:test",prior_claim_keys:["CLUSTER_A","CLUSTER_B"]};
  var second={...first,id:"CLUSTER_B"};
  DUAL_BATCH3.rules.push(first,second);`);
check('dualHistoryClaim("CLUSTER_A","查阅账单") && !dualHistoryClaim("CLUSTER_B","查阅账单")');
run('life.dualHistoryClaims={CLUSTER_A:{date:"1992-01-01"}}');
check('!dualHistoryClaim("CLUSTER_B","查阅账单")');
console.log("PASS 审核后的不适用、未审门控、未知截止日期、仅退出及共享领取去重");
