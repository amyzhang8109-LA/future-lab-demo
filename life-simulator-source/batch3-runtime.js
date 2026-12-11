/* Historical opportunities consume approved manifests. Candidate payloads are audit-only. */
function dualHistoryIso(value){
  if(typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  var time = Date.parse(value+"T00:00:00Z");
  return Number.isFinite(time) && new Date(time).toISOString().slice(0,10)===value;
}

function dualHistoryResource(profile,year,key){
  if(key==="study" && profile===life)
    return !!profile.schoolYear || interestClassesFor(year,profile.region,profile.familyBg).length>0;
  if(key==="asset-record" && profile===life) return Array.isArray(profile.portfolio) && Number.isFinite(profile.cash);
  return false;
}

var DUAL_HISTORY_ACTIONS = Object.freeze({
  "study-options": {
    available:function(profile,year){return dualHistoryResource(profile,year,"study");},
    open:function(){v3Go("grow");}
  },
  "dismiss": {available:function(){return true;},open:function(){}},
  "asset-overview": {
    available:function(profile,year){return dualHistoryResource(profile,year,"asset-record");},
    open:function(){v3Go("asset");}
  }
});

function dualHistoryEligibility(rule,profile,clock,resourceCheck){
  if(!rule || !profile || !clock || profile.ended || !Number.isInteger(clock.year) ||
     !dualHistoryIso(clock.date) || Number(clock.date.slice(0,4))!==clock.year) return "clock";
  var region = profile.residence || profile.city || profile.region;
  var local = rule.locations && Object.hasOwn(rule.locations,region) ? rule.locations[region] : null;
  var end = rule.end_date;
  if(![rule.event_date,rule.policy_date,local,end].every(dualHistoryIso)) return "window_unknown";
  if(clock.date > end || [rule.event_date,rule.policy_date,local].some(function(date){return date > clock.date;})) return "outside_window";
  if(!Array.isArray(rule.facts) || !rule.facts.length ||
     !rule.facts.every(function(id){return factActive(id,clock.year);})) return "fact";
  var g = rule.eligibility;
  var education = profile.education;
  var occupation = profile.career && profile.career.role || profile.job || (profile.retired ? "retired" : "unemployed");
  var ability = profile.growth;
  if(!g || !Array.isArray(g.occupations) ||
     ![g.min_age,g.min_cash,g.min_education,g.min_ability,profile.age,profile.cash,ability].every(Number.isFinite) ||
     Math.min(g.min_age,g.min_cash,g.min_education,g.min_ability)<0 ||
     typeof education!=="string" || !education || !g.occupations.includes(occupation) ||
     profile.age < g.min_age || profile.cash < g.min_cash || ability < g.min_ability ||
     eduRankOf(education)<g.min_education) return "qualification";
  if(!g.resource || !resourceCheck(profile,clock.year,g.resource)) return "resource";
  var identifiers=[rule.claim_key || rule.id,rule.id].concat(rule.prior_claim_keys || []);
  if(profile.dualHistoryClaims && identifiers.some(function(id){return Object.hasOwn(profile.dualHistoryClaims,id);})) return "claimed";
  return "eligible";
}

function dualHistoryWeight(rule,profile){
  var state = profile.dualCore;
  if(!state || !Array.isArray(state.active) || !Array.isArray(state.hidden) ||
     !Array.isArray(state.acquired) || !Array.isArray(state.awakened)) return 1;
  var applicable = dualActive(state).filter(function(card){
    var talent = DUAL_TALENTS[card.id];
    return Array.isArray(rule.talents) && rule.talents.includes(card.id) && dualEligible(talent,profile.age);
  });
  var ranks = DUAL_DB.rules.rank_opportunity_bonus;
  var bonus = Math.max.apply(null,[0].concat(applicable.map(function(card){return ranks[DUAL_RANKS.indexOf(card.rank)] || 0;})));
  return 1 + Math.min(bonus,DUAL_DB.rules.caps.opportunity_bonus);
}

function dualHistoryClock(){
  // The game advances by whole years. January 1 is the only guaranteed date in that turn.
  return {year:curYear,date:String(curYear)+"-01-01"};
}

function dualHistoryChoices(rule,profile,year){
  return Object.entries(rule.choices || {}).filter(function(pair){
    var key=pair[1];
    return Object.hasOwn(DUAL_HISTORY_ACTIONS,key) && DUAL_HISTORY_ACTIONS[key].available(profile,year);
  });
}

function dualHistoryClaim(id,label){
  var rule = DUAL_BATCH3.rules.find(function(row){return row.id===id;});
  var clock = dualHistoryClock();
  if(!rule || !dualOpportunityGates(rule,life,clock,dualHistoryResource,dualHistoryChoices(rule,life,clock.year)).allowed) return false;
  var choice = dualHistoryChoices(rule,life,clock.year).find(function(pair){return pair[0]===label;});
  if(!choice) return false;
  var before = life.dualHistoryClaims;
  life.dualHistoryClaims = Object.assign({},before,{[rule.claim_key || id]:{id:id,date:clock.date,action:choice[1]}});
  if(!saveGame(true)){ 
    if(before) life.dualHistoryClaims=before;
    else delete life.dualHistoryClaims;
    return false;
  }
  DUAL_HISTORY_ACTIONS[choice[1]].open();
  return true;
}

var DUAL_HISTORY_LABELS = Object.freeze({
  background:"时代背景", environment:"环境变化", opportunity:"人生机遇", turning:"重大转折"
});

function dualHistoryPaint(){
  if(!DUAL_BATCH3.rules.length && !DUAL_BATCH3.history.length) return;
  var host = $("dualHistoryCards");
  if(!host || !life) return;
  var clock = dualHistoryClock();
  var history = DUAL_BATCH3.history.filter(function(row){
    return row.date<=clock.date && row.date>String(clock.year-1)+"-01-01";
  });
  var options = DUAL_BATCH3.rules.filter(function(row){
    return dualOpportunityGates(row,life,clock,dualHistoryResource,dualHistoryChoices(row,life,clock.year)).allowed;
  }).sort(function(a,b){return dualHistoryWeight(b,life)-dualHistoryWeight(a,life);});
  var signature = JSON.stringify([history.map(function(row){return row.id;}),options.map(function(row){
    return [row.id,dualHistoryChoices(row,life,clock.year).map(function(pair){return pair[1];})];
  })]);
  if(host.dataset.rows === signature) return;
  host.dataset.rows=signature;
  host.replaceChildren();
  history.forEach(function(row){
    var card = v3El("details","v3-ev dual-history-card");
    card.appendChild(v3El("summary",null,row.date+" · "+DUAL_HISTORY_LABELS[row.kind]+" · "+row.title));
    card.appendChild(v3El("p",null,row.summary));
    host.appendChild(card);
  });
  options.forEach(function(row){
    var card = v3El("section","v3-ev dual-history-card");
    card.dataset.effect="history-opportunity";
    card.appendChild(v3El("small",null,DUAL_HISTORY_LABELS[row.kind]));
    card.appendChild(v3El("h3",null,row.title));
    var conditions = row.eligibility;
    card.appendChild(v3El("p",null,"截至 "+row.end_date+" · 年龄 "+conditions.min_age+
      "+ · 学历 "+eduRankName(conditions.min_education)+" · 资金 ¥"+conditions.min_cash+
      " · 阅历 "+conditions.min_ability+" · 适用角色 "+conditions.occupations.join("、")));
    var status = v3El("p");
    status.setAttribute("aria-live","polite");
    dualHistoryChoices(row,life,clock.year).forEach(function(pair){
      var button = v3El("button","chapter-link",pair[0]);
      button.type="button";
      button.onclick=function(){
        if(dualHistoryClaim(row.id,pair[0])) dualHistoryPaint();
        else status.textContent="当前资格、日期或存档状态发生变化。";
      };
      card.appendChild(button);
    });
    card.appendChild(status);
    host.appendChild(card);
  });
}
