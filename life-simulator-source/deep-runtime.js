/* Independent NPC invitations and the second-batch candidate gate. No candidate auto-settles. */
var DEEP_REPLACEMENTS=Object.freeze(Object.fromEntries(V51_DEEP_V1.patches.map(function(rule){
  return [rule.replaces_candidate,rule.id];
})));

function deepState(){
  if(!v51Ledger()) return null;
  var root=life.causalV51;
  if(!root.socialDeep) root.socialDeep={version:1,people:{},invitations:[],commitments:[]};
  var social=root.socialDeep;
  return social.version===1 && social.people && Array.isArray(social.invitations) &&
    Array.isArray(social.commitments) ? social : null;
}
function deepNpcSnapshot(person){
  return {age:person.age,alive:person.alive===true,married:!!(person.family && person.family.married),
    children:person.family && person.family.kids,
    education:person.edu,job:person.job,skill:person.dualTalent && person.dualTalent.xp,
    place:person.place,goal:person.goal,relationship:person.rel};
}
function deepNpcTier(person,social,year){
  if(social.commitments.some(function(item){return item.npc_id===person.id && item.status==="active";})) return "core";
  return (person.lastContactYear>=year-2 || person.bond>=50) ? "important" : "ordinary";
}
function deepNpcWantsBusiness(person,year){
  return life.age>=18 && person.age>=20 && person.age<64 && person.alive===true && !person.exposed &&
    Number.isInteger(person.since) && person.since<year && person.lastContactYear>=year-2 &&
    person.place && person.place===(life.residence || life.city || life.region) && person.goal==="创业" &&
    !!person.persona && person.persona.values==="闯劲";
}
function deepNpcAnnual(){
  var social=deepState();
  if(!social || life.ended || !Array.isArray(life.network)) return;
  social.invitations.forEach(function(invite){
    if(invite.status!=="open") return;
    var npc=life.network.find(function(person){return person.id===invite.npc_id;});
    if(!npc || npc.alive!==true || npc.place!==invite.place || npc.exposed){
      invite.status="cancelled";invite.reason="entity_invalid";
    } else if(curYear>invite.end_year){
      invite.status="expired";invite.reason="window_closed";
    } else if(!deepNpcWantsBusiness(npc,curYear)){
      invite.status="cancelled";invite.reason="context_changed";
    }
  });
  life.network.forEach(function(person){
    if(person.id==null) return;
    var tier=deepNpcTier(person,social,curYear), key=String(person.id);
    if(tier==="ordinary" && !Object.hasOwn(social.people,key)) return;
    var info=Object.hasOwn(social.people,key) ? social.people[key] : {events:[]};
    if(!info || !Array.isArray(info.events) || info.year===curYear) return;
    var snapshot=deepNpcSnapshot(person);
    var changed=info.state && ["alive","married","children","education","job","place","goal"].filter(function(field){
      return info.state[field]!==snapshot[field];
    });
    if(changed && changed.length){
      var source=deep3NpcSource(person,info.state,snapshot,curYear);
      info.events.push({year:curYear,changed:changed,from:info.state,to:snapshot,source:source});
      if(info.events.length>24) info.events.shift();
    }
    info.year=curYear;info.state=snapshot;info.tier=tier;
    Object.defineProperty(social.people,key,{value:info,configurable:true,writable:true,enumerable:true});
    if(tier!=="ordinary" && deepNpcWantsBusiness(person,curYear) &&
       !social.invitations.some(function(item){return item.npc_id===person.id;})){
      social.invitations.push({id:"business:"+key+":"+curYear,npc_id:person.id,year:curYear,end_year:curYear+1,
        place:person.place,type:"business_interest",status:"open",reason:"npc_business_goal",
        player_consent:null,npc_consent:"invited"});
    }
  });
}
function deepSchoolCommitment(receipt){
  if(!receipt || !["ACT050","ACT051"].includes(receipt.standard_action_id)) return;
  var social=deepState();
  if(!social || receipt.npcs.length!==1 || social.commitments.some(function(item){return item.source_id===receipt.id;})) return;
  social.commitments.push({id:"school:"+receipt.id,source_id:receipt.id,npc_id:receipt.npcs[0],
    kind:"school_project",player_consent:"accepted",npc_consent:"offered",start_year:curYear,end_year:receipt.end_year,
    status:"active",outcome:null});
}
function deepSchoolOutcome(sourceId,item){
  var social=deepState();
  var commitment=social && social.commitments.find(function(row){return row.source_id===sourceId;});
  if(!commitment || commitment.status!=="active") return;
  commitment.status=item.outcome==="project_completed" ? "fulfilled" : item.status;
  commitment.outcome=item.outcome;
  commitment.resolved_year=curYear;
}

function deepRuleReview(id,source,year,entity,alreadyRecorded){
  var rule=V51_DEEP_V1.patches.find(function(row){return row.id===id;});
  if(!rule) return "unknown_rule";
  if(!source || !source.id || source.choice_id!==rule.source_choice ||
     source.standard_action_id!==rule.source_action || !Number.isInteger(source.year)) return "missing_source_evidence";
  if(alreadyRecorded) return "duplicate";
  if(!Number.isInteger(year) || year<source.year+rule.window_years[0]) return "too_early";
  if(year>source.year+rule.window_years[1] || !entity || entity.active!==true) return "expired_or_entity_invalid";
  if(rule.id!=="DEEP_CAUSE060") return "handler_unmapped";
  if(source.result!=="invitation_declined" || !source.invitation_id || !Array.isArray(source.npcs) ||
     source.invitation_id!==entity.invitation_id || source.npcs.length!==1 ||
     source.npcs[0]!==entity.npc_id || entity.status!=="declined") return "missing_bound_outcome";
  return "candidate";
}

function deepDeclineInvitation(id){
  var social=deepState();
  var invite=social && social.invitations.find(function(row){return row.id===id;});
  var npc=invite && life.network.find(function(person){return person.id===invite.npc_id;});
  if(!invite || invite.status!=="open" || curYear>invite.end_year || !npc ||
     npc.place!==invite.place || !deepNpcWantsBusiness(npc,curYear)) return false;
  invite.status="declined";invite.player_consent="declined";invite.resolved_year=curYear;
  var receipt={id:"decline:"+id,year:curYear,age:life.age,invitation_id:id,npcs:[npc.id],
    standard_action_id:"ACT069",choice_id:"DEC020_3",decision_id:"DEC020",result:"invitation_declined",
    cost:{cash:0},candidate_rule_id:"DEEP_CAUSE060"};
  receipt.review=deepRuleReview("DEEP_CAUSE060",receipt,curYear,{
    active:npc.alive===true,npc_id:npc.id,invitation_id:invite.id,status:invite.status
  },false);
  v51Ledger().push(receipt);
  if(saveGame(true)) return true;
  v51Ledger().pop();invite.status="open";invite.player_consent=null;delete invite.resolved_year;
  return false;
}
function deepOpenInvitations(){
  $("chapterSettings").close();
  var host=$("deepNpcBody");
  host.replaceChildren();
  var social=deepState(), shown=0;
  (social ? social.invitations : []).forEach(function(invite){
    var person=life.network.find(function(npc){return npc.id===invite.npc_id;});
    if(!person) return;
    shown++;
    var card=decisionElement(host,"section","");
    decisionElement(card,"h3",person.name+"的合伙邀约");
    var open=invite.status==="open" && curYear<=invite.end_year && person.place===invite.place && deepNpcWantsBusiness(person,curYear);
    decisionElement(card,"p",open ? "对方正在筹划创业，想征询你的意向。回应前没有资金承诺。" :
      invite.status==="declined" ? "你已拒绝，原计划继续。" : "这次邀约已失效。");
    if(open){
      var button=decisionElement(card,"button","拒绝邀约");
      button.onclick=function(){if(deepDeclineInvitation(invite.id)) deepOpenInvitations();};
    }
  });
  if(!shown) decisionElement(host,"p","当前没有人物邀约。");
  var dialog=$("deepNpcDialog");
  if(!dialog.open) dialog.showModal();
}
