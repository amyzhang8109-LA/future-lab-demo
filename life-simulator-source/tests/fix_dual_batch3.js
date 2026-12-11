const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { makeContext, code } = require("./life_ui");
const ctx=vm.createContext(makeContext());
vm.runInContext(code,ctx);
const run = expression=>vm.runInContext(expression,ctx);
const read = expression=>JSON.parse(run(`JSON.stringify(${expression})`));
const audit=JSON.parse(fs.readFileSync("assets/dual-core/review.html","utf8").match(/^const audit = (.*);$/m)[1]);
assert.equal(Object.keys(audit.events).length,527);
assert.equal(Object.keys(audit.opportunities).length,109);
assert.equal(Object.keys(audit.evidence).length,11);
const matchedIds=[...new Set([...Object.keys(audit.evidence),...Object.keys(audit.evidence_v4),
  ...Object.values(audit.events).filter(event=>event.verification_status==="source_matched_pending_review").map(event=>event.id)])].sort();
assert.equal(matchedIds.length,17);
assert.deepEqual(Object.keys(audit.states).filter(id=>["source_matched","display_allowed","human_reviewed"].includes(audit.states[id].fact)).sort(),matchedIds);
assert.equal(Object.values(audit.states).filter(x=>x.rule==="execution_allowed").length,0);
assert.equal(audit.events.CN_1986_02.month,null);
assert.equal(audit.evidence.CN_1986_02.month,11);
assert.deepEqual(audit.index["2026"],["WORLD_2026_01"]);
const reviewed=JSON.parse(fs.readFileSync("data/batch3/approvals.json","utf8"));
const manifest=read("DUAL_BATCH3");
assert.deepEqual(manifest.rules,[]);
assert.deepEqual(manifest.history.map(row=>[row.id,row.date]).sort(),Object.entries(reviewed.history)
  .filter(([,row])=>row.allow_display).map(([id,row])=>[id,row.event_date]).sort());
assert(manifest.history.every(row=>matchedIds.includes(row.id) && audit.states[row.id].fact==="display_allowed"));
assert(!code.includes("WORLD_2026_01") && !code.includes("2026年世界杯开幕"));
run(`
  var verified={id:"TEST_ASSET",title:"测试用机会",kind:"opportunity",
    event_date:"1990-12-19",policy_date:"1991-02-01",end_date:"1992-06-30",
    locations:{"上海":"1991-09-01"},
    facts:["FIN-1990-001"],eligibility:{min_age:18,min_cash:100,min_education:1,min_ability:3,
      occupations:["unemployed"],resource:"asset-record"},
    choices:{"查阅账单":"asset-overview"},talents:["T051"]};
  Object.assign(life,{age:28,cash:100,education:"本科",city:"上海",residence:"上海",growth:3,portfolio:[],
    job:"",career:null,retired:false});
  var evaluate=function(date,rule){
    return dualHistoryEligibility(rule||verified,life,{year:+date.slice(0,4),date:date},dualHistoryResource);
  };
`);
assert.equal(run('evaluate("1990-01-01")'),"outside_window");
assert.equal(run('evaluate("1990-12-31")'),"outside_window");
assert.equal(run('evaluate("1991-02-01")'),"outside_window");
assert.equal(run('evaluate("1991-08-31")'),"outside_window");
assert.equal(run('evaluate("1991-09-01")'),"eligible");
assert.equal(run('evaluate("1992-06-30")'),"eligible");
assert.equal(run('evaluate("1992-07-01")'),"outside_window");
assert.equal(run('evaluate("1991-02-30")'),"clock");
assert.equal(run('evaluate("1992-01-01",{...verified,end_date:null})'),"window_unknown");
assert.equal(run('evaluate("1992-01-01",{...verified,facts:["UNKNOWN"]})'),"fact");
assert.equal(run('evaluate("1992-01-01",{...verified,eligibility:{...verified.eligibility,resource:"unmapped"}})'),"resource");
run('life.residence="广州";');
assert.equal(run('evaluate("1992-01-01")'),"window_unknown");
run('life.residence="上海"; life.age=17;');
assert.equal(run('evaluate("1992-01-01")'),"qualification");
run('life.age=28; life.cash=99;');
assert.equal(run('evaluate("1992-01-01")'),"qualification");
run('life.cash=100; life.education="小学";');
assert.equal(run('evaluate("1992-01-01")'),"qualification");
run('life.education="本科"; life.growth=2;');
assert.equal(run('evaluate("1992-01-01")'),"qualification");
run('life.growth=3; life.job="司机";');
assert.equal(run('evaluate("1992-01-01")'),"qualification");
run('life.job="";');
assert.equal(run('dualHistoryWeight(verified,life)'),1);
assert.equal(run('evaluate("1992-01-01")'),"eligible");
run('life.dualCore={active:[{id:"T051",rank:"legendary"}],acquired:[],hidden:[],awakened:[]};');
assert.equal(run('dualHistoryWeight(verified,life)'),1.25);
run('life.age=17;');
assert.equal(run('evaluate("1992-01-01")'),"qualification");
run(`life.age=28; curYear=1992; var opens=0; v3Go=function(){ opens++; };
  Object.assign(verified,{approved_fact:true,earliest_year:1990,required_gates:[
    "historical_fact_approved","event_occurred","local_effective_date_known_and_reached",
    "opportunity_window_confirmed_open","existing_engine_action_mapped","existing_engine_eligibility","actual_region_access"]});
  DUAL_BATCH3.rules.push(verified); var nativeSave=saveGame; saveGame=function(){return false;};`);
assert.equal(run('dualHistoryClaim("TEST_ASSET","查阅账单")'),false);
assert.equal(run('life.dualHistoryClaims'),undefined);
run('saveGame=nativeSave;');
assert.equal(run('dualHistoryClaim("TEST_ASSET","伪造选项")'),false);
assert.equal(run('dualHistoryClaim("TEST_ASSET","查阅账单")'),true);
assert.equal(run('dualHistoryClaim("TEST_ASSET","查阅账单")'),false);
run('life.dualHistoryClaims=JSON.parse(localStorage.getItem(SAVE_KEY)).life.dualHistoryClaims;');
assert.equal(run('dualHistoryClaim("TEST_ASSET","查阅账单")'),false);
assert.equal(run('opens'),1);
assert.equal(run('life.cash'),100);
assert.equal(run('life.age'),28);
console.log("PASS 109 opportunities, independent approvals, date/region/resource/eligibility, optional talent, failed save/reload and no duplicate settlement");
