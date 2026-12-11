/* Content candidates consume verified receipts. Candidate text never drives settlement. */
var V51_SCHOOL_CAUSES = Object.freeze({DEC011_1:"CAUSE031",DEC011_2:"CAUSE032",DEC011_3:"CAUSE033"});
function contentCauseFor(receipt){
  if(!receipt || !Object.hasOwn(V51_SCHOOL_CAUSES,receipt.choice_id)) return null;
  var key=V51_SCHOOL_CAUSES[receipt.choice_id];
  if(Object.hasOwn(DEEP_REPLACEMENTS,key)) return null;
  return V51_CONTENT_V1.causal_rules.find(function(row){
    return row.id===key && row.source_action===receipt.standard_action_id;
  }) || null;
}
function contentEnvironmentStatus(id,profile,clock){
  var candidate=V51_CONTENT_V1.history_environment_opportunities.find(function(row){return row.opportunity_id===id;});
  if(!candidate) return null;
  var historical=DUAL_BATCH3.history.find(function(row){return row.id===candidate.history_id;});
  var official=DUAL_BATCH3.rules.find(function(row){return row.id===id;});
  var evaluated=official && profile && clock ? dualOpportunityGates(official,profile,clock,
    dualHistoryResource,dualHistoryChoices(official,profile,clock.year)) : null;
  return {id:id,history_id:candidate.history_id,
    fact_display_approved:!!historical,social_impact:"unreviewed",execution_approved:!!official,
    gates:evaluated ? evaluated.results : null,
    available:!!(candidate.enabled && evaluated && evaluated.allowed)};
}

function contentAchievementEvidence(id,entries){
  var records=Array.isArray(entries) ? entries : [];
  var candidate=V51_CONTENT_V1.achievements.find(function(row){return row.id===id;});
  if(!candidate) return null;
  var evidence;
  if(id==="ACH001" || id==="ACH025"){
    var years=new Map();
    records.forEach(function(row){
      if(!row || !row.id || !Number.isInteger(row.year) || !candidate.action_ids.includes(row.standard_action_id)) return;
      var valid=id==="ACH001" && row.standard_action_id==="ACT001"
        ? ["study_recorded","school_choice_recorded"].includes(row.result) && row.after && row.before &&
          row.after.study_effort>row.before.study_effort
        : row.result==="course_renewed" && row.path_id==="PATH-11";
      if(valid && !years.has(row.year)) years.set(row.year,row.id);
    });
    evidence=Array.from(years.values());
  } else if(id==="ACH020"){
    evidence=records.filter(function(row){
      if(!row || row.result!=="project_completed" || !row.parent_id || !Array.isArray(row.npcs)) return false;
      return records.some(function(parent){
        return parent && parent.id===row.parent_id && parent.standard_action_id==="ACT050" &&
          Array.isArray(parent.npcs) && parent.npcs.length===1 && row.npcs.includes(parent.npcs[0]);
      });
    }).map(function(row){return row.id;});
  } else return null;
  evidence=Array.from(new Set(evidence));
  return {id:id, evidence_ids:evidence, proposed_threshold:candidate.min_distinct_evidence,
    threshold_met:evidence.length>=candidate.min_distinct_evidence, award_enabled:false};
}
