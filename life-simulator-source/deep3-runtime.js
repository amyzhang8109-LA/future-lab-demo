/* Third-batch review gates. A candidate result never schedules or settles an action. */
var V51_DEEP3_RULES = Object.freeze(Object.fromEntries(V51_DEEP3_V1.npc.concat(V51_DEEP3_V1.causal).map(function(row){
  return [row.id,row];
})));

function deep3NpcSource(person,before,after,year){
  if(!before || !after || !before.alive || !after.alive || !Number.isInteger(year) ||
     typeof before.place!=="string" || typeof after.place!=="string" ||
     !before.place || !after.place || before.place===after.place ||
     !["同学","同桌","校友"].includes(person.rel)) return null;
  return {id:"npc:"+person.id+":"+year+":relocation",kind:"relocation_completed",npc_id:person.id,
    relationship_id:"network:"+person.id,year:year,from:before.place,to:after.place};
}
function deep3RuleReview(id,source,year,current,seen){
  if(!Object.hasOwn(V51_DEEP3_RULES,id)) return "unknown_rule";
  var rule=V51_DEEP3_RULES[id];
  if(!source || !source.id || !Number.isInteger(source.year)) return "missing_evidence";
  var npcRule=Object.hasOwn(rule,"source_evidence");
  if(npcRule && (source.npc_id==null || !source.relationship_id || source.kind!==rule.source_evidence) ||
     !npcRule && (source.choice_id!==rule.source_choice || source.standard_action_id!==rule.source_action))
    return "missing_evidence";
  if(Array.isArray(seen) && seen.includes(id+"|"+source.id)) return "duplicate";
  var limit=npcRule ? 1 : rule.window_years[1];
  if(!Number.isInteger(year) || year<source.year+(npcRule ? 0 : rule.window_years[0]) ||
     year>source.year+limit || !current || current.active!==true) return "expired_or_invalid_entity";
  if(id!=="NPC_EVT001") return "handler_unmapped";
  var person=current.person;
  if(!person || person.id!==source.npc_id || person.alive!==true || person.exposed ||
     source.relationship_id!=="network:"+person.id || person.place!==source.to ||
     !["同学","同桌","校友"].includes(person.rel) || !Number.isInteger(person.lastContactYear) ||
     person.lastContactYear<year-2 || person.lastContactYear>year) return "expired_or_invalid_entity";
  return "candidate_only";
}

function deep3Echo(entries,item){
  if(!item || !item.parent_id || !["project_completed","education_changed","effort_observed"].includes(item.result)) return null;
  var source=entries.find(function(row){return row && row.id===item.parent_id && row.decision_id===item.decision_id;});
  if(!source || !Number.isInteger(source.year) || !source.before || !source.after ||
     source.year>item.year || !Array.isArray(source.npcs) || !Array.isArray(item.npcs) ||
     source.npcs.length!==item.npcs.length || !source.npcs.every(function(id){return item.npcs.includes(id);})) return null;
  var decision=DECISION_V1.find(function(row){return row.id===source.decision_id;});
  var choice=decision && decision.choices.find(function(row){return row.id===source.choice_id;});
  if(!choice) return null;
  var names=source.npcs.map(function(id){
    var person=(life.network || []).find(function(npc){return npc.id===id;});
    return person ? person.name : null;
  }).filter(Boolean);
  var effects=(Array.isArray(source.talents) ? source.talents : []).flatMap(function(effect){
    return Array.isArray(effect.cards) ? effect.cards : [];
  }).filter(function(card){return card.amount>0 && Object.hasOwn(DUAL_TALENTS,card.id);})
    .map(function(card){return DUAL_TALENTS[card.id].name;});
  var effort=Number(source.after.study_effort || 0)-Number(source.before.study_effort || 0);
  return {year:source.year,choice:choice.label,names:names,effort:Number.isFinite(effort)?effort:0,
    talents:Array.from(new Set(effects)),outcome:item.result};
}

function deep3AchievementEvidence(id,entries){
  var row=V51_DEEP3_V1.awards.find(function(item){return item.id===id;});
  if(!row || id!=="ACH035" || !Array.isArray(entries)) return null;
  var byPractice=new Map();
  entries.forEach(function(entry){
    if(!entry || !entry.id || entry.standard_action_id!=="ACT004" || entry.result!=="course_renewed" ||
       !entry.course_progress || !["english","oral_english"].includes(entry.course_progress.key) ||
       !Number.isInteger(entry.year) || !Number.isInteger(entry.course_progress.level) ||
       entry.course_progress.level<=1 || !entry.path_instance_id) return;
    var key=entry.path_instance_id+"|"+entry.year;
    if(!byPractice.has(key)) byPractice.set(key,entry.id);
  });
  return {id:id,evidence_ids:Array.from(byPractice.values()),threshold_met:byPractice.size>=row.min_distinct_evidence,
    proposed_threshold:row.min_distinct_evidence,award_enabled:false,
    possible_overlap:V51_DEEP3_V1.overlap[id]};
}
