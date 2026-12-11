/* Tri-state opportunity evaluation for records compiled from signed review entries. */
var DUAL_GATE = Object.freeze({PASS:"pass", FAIL:"fail", UNKNOWN:"unknown"});

function dualGateValue(value){
  return value === true ? DUAL_GATE.PASS : value === false ? DUAL_GATE.FAIL : DUAL_GATE.UNKNOWN;
}

function dualOpportunityGates(rule,profile,clock,resourceCheck,availableChoices){
  var out = Object.create(null);
  if(!rule || !profile || !clock || !Array.isArray(rule.required_gates) || !rule.required_gates.length)
    return {allowed:false,results:{historical_fact_approved:DUAL_GATE.UNKNOWN}};
  var dateKnown = Number.isInteger(clock.year) && dualHistoryIso(clock.date) &&
    +clock.date.slice(0,4)===clock.year;
  var place = profile.residence || profile.city || profile.region;
  var regionKnown = typeof place==="string" && !!place && rule.locations && Object.keys(rule.locations).length>0;
  var regionAllowed = regionKnown ? Object.hasOwn(rule.locations,place) : null;
  var local = regionAllowed ? rule.locations[place] : null;
  var factsKnown = Array.isArray(rule.facts) && rule.facts.length>0 &&
    rule.facts.every(function(id){return !!factById(id);});
  var native = dualHistoryEligibility(rule,profile,clock,resourceCheck);
  var g = rule.eligibility;
  var qualificationsKnown = g && Array.isArray(g.occupations) && g.occupations.length>0 &&
    typeof profile.education==="string" && !!profile.education &&
    [g.min_age,g.min_education,g.min_cash,g.min_ability,profile.age,profile.cash,profile.growth].every(Number.isFinite);
  var core = {
    historical_fact_approved: rule.approved_fact===true && factsKnown ? true : null,
    event_occurred: dateKnown && dualHistoryIso(rule.event_date) && Number.isInteger(rule.earliest_year)
      ? clock.year>=rule.earliest_year && clock.date>=rule.event_date : null,
    local_effective_date_known_and_reached: dateKnown && dualHistoryIso(local) && dualHistoryIso(rule.policy_date)
      ? clock.date>=local && clock.date>=rule.policy_date : null,
    opportunity_window_confirmed_open: dateKnown && dualHistoryIso(rule.end_date) && dualHistoryIso(rule.event_date)
      ? clock.date>=rule.event_date && clock.date<=rule.end_date : null,
    existing_engine_action_mapped: Array.isArray(availableChoices) ? availableChoices.some(function(pair){return pair[1]!=="dismiss";}) : null,
    existing_engine_eligibility: qualificationsKnown && factsKnown && dateKnown
      ? !["qualification","fact","resource","claimed"].includes(native) && rule.facts.every(function(id){return factActive(id,clock.year);}) : null,
    actual_region_access: regionAllowed
  };
  var covered = Object.keys(core).every(function(key){return rule.required_gates.includes(key);});
  var base = {
    study: dateKnown ? resourceCheck(profile,clock.year,"study") : null,
    eligibility: core.existing_engine_eligibility, region: core.actual_region_access,
    window: core.opportunity_window_confirmed_open
  };
  rule.required_gates.forEach(function(name){
    if(Object.hasOwn(core,name)){
      out[name]={state:dualGateValue(core[name])};
      return;
    }
    var review = rule.gate_reviews && Object.hasOwn(rule.gate_reviews,name) ? rule.gate_reviews[name] : null;
    var audited = review && typeof review.reviewer==="string" && !!review.reviewer.trim() &&
      dualHistoryIso(review.date) && typeof review.basis==="string" && !!review.basis.trim();
    var waived = audited && review.predicate==="not_applicable";
    var result = waived ? true : audited && Object.hasOwn(base,review.predicate) ? base[review.predicate] : null;
    out[name]={state:dualGateValue(result),notApplicable:!!waived};
  });
  return {allowed:covered && native==="eligible" &&
    Object.values(out).every(function(entry){return entry.state===DUAL_GATE.PASS;}),results:out};
}
