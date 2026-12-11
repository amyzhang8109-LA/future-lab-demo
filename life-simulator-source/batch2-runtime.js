/* Batch 2 qualification adapters. No rule registers a player action in this build. */
function dualBatchCareerRoles(talentId, profile, year, natureKey){
  var link = DUAL_BATCH2.career[talentId];
  var talent = DUAL_TALENTS[talentId];
  var nature = CAREER_NATURES[natureKey];
  if(!link || !profile || profile.age < 18 || profile.retired || profile.ended ||
     !dualEligible(talent,profile.age) || !nature || year < nature.era[0] || year > nature.era[1]) return [];
  var targets = new Set(link.career_tags.flatMap(function(tag){ return DUAL_BATCH2.mapping.career[tag]; }));
  return careerRolesForNature(natureKey,year,eduRankOf(profile.education)).filter(function(role){ return targets.has(role.key); });
}

function dualBatchCareerWeight(talentId, profile, year, nature, role, base){
  var link = DUAL_BATCH2.career[talentId];
  var state = profile && profile.dualCore;
  if(!link || link.enabled !== true || !state ||
     !dualBatchCareerRoles(talentId,profile,year,nature).some(function(item){ return item.key === role; })) return base;
  var card = dualActive(state).find(function(item){ return item.id === talentId; });
  if(!card) return base;
  var bonus = DUAL_DB.rules.rank_opportunity_bonus[DUAL_RANKS.indexOf(card.rank)] || 0;
  return base * (1 + Math.min(bonus,DUAL_DB.rules.caps.opportunity_bonus));
}

function dualBatchSocialCandidate(talentId, profile, encounter, npc, currentYear){
  var row = DUAL_BATCH2.social[talentId];
  var state = profile && profile.dualCore;
  if(!row || row.enabled !== true || !state || !encounter || !npc || profile.ended ||
     !dualEligible(DUAL_TALENTS[talentId],profile.age) || !dualActive(state).some(function(card){ return card.id === talentId; })) return false;
  return encounter.completed === true && !!encounter.actionId && encounter.activityTag === row.activity_tag &&
    encounter.year === currentYear && typeof encounter.place === "string" && !!encounter.place &&
    encounter.place === (profile.residence || profile.city || profile.region) && encounter.place === npc.place &&
    npc.alive === true && npc.exposed !== true && npc.acceptsEncounter === true &&
    row.npc_roles.some(function(role){ return DUAL_BATCH2.mapping.social[role].indexOf(npc.archetype) !== -1; });
}

function dualBatchOpportunityReview(ruleId, eventYear, profile, year){
  var mapping = DUAL_BATCH2.mapping.opportunities[ruleId];
  if(!mapping || !profile || !Number.isInteger(eventYear) || !Number.isInteger(year)) return null;
  var place = profile.residence || profile.city || profile.region;
  var country = profile.originProfile && profile.originProfile.country;
  var contact = (profile.network || []).some(function(person){ return person.alive !== false && !person.exposed; });
  var career = profile.career;
  var roles = career && careerRolesForNature(career.nature,year,eduRankOf(profile.education));
  var checks = {
    mainland: !profile.abroad && (!country || ["中国","中国大陆"].indexOf(country)>=0),
    adult: profile.age>=18,
    not_retired: !profile.retired,
    cash: profile.cash>0,
    school_examinee: /^高三$/.test(profile.schoolYear) || eduRankOf(profile.education)>=1,
    exchange_city: /上海/.test(place) || year>=1991 && /深圳/.test(place),
    public_employee: !!career && !profile.retired && ["体制内","国企"].indexOf(career.nature)>=0,
    urban: !!place && !isRuralRegion(place),
    career_roles: !!roles && roles.length>0,
    has_career: !!(career || profile.job),
    has_contact: contact
  };
  return {
    inYear: year === eventYear && !profile.ended,
    facts: mapping.facts.map(function(id){return {id:id,active:factActive(id,year)};}),
    failedChecks: mapping.checks.filter(function(check){return checks[check] !== true;}),
    missing: mapping.missing.slice(),
    actionRef: mapping.action,
    executable: false
  };
}

// Called only from the existing once-per-life talent settlement.
function dualBatchAwakeningStory(id){
  var story = DUAL_BATCH2.stories[id];
  return story && story.execution_enabled === true ? story : null;
}
