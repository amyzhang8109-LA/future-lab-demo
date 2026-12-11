/* Decision prototype. Draft descriptions never become executable expressions. */
function schoolProjectPeer(profile,year){
  var place=profile.residence || profile.city || profile.region;
  if(!place || !["六年级","初三"].includes(profile.schoolYear) || !Array.isArray(profile.network)) return null;
  return profile.network.find(function(peer){
    return peer && peer.id!=null && peer.alive===true && !peer.exposed && peer.place===place &&
      peer.rel==="同学" && Number.isFinite(peer.age) && Math.abs(peer.age-profile.age)<=1 &&
      Number.isInteger(peer.lastContactYear) && peer.lastContactYear>=year-1 && peer.lastContactYear<=year && peer.persona &&
      ["义气","求稳"].includes(peer.persona.values) && typeof peer.persona.temper==="string" && peer.persona.temper!=="散漫";
  }) || null;
}

function schoolProjectAction(scope){
  return Object.freeze({
    resolve:function(profile,year){
      var ladder=studyHourOptions(profile.age,year,profile.region,profile.familyBg);
      if(ladder.length<3) return null;
      var entry=ladder[scope==="full" ? 0 : Math.floor((ladder.length-1)/2)];
      return {group:"study",text:"校内合作安排",studyHour:entry.h,effort:entry.effort,projectScope:scope};
    },
    apply:function(option){
      // The project uses this year's study time. Only a separate study choice changes the lasting pace.
      var pace={studyHours:life.studyHours,studyPace:life.studyPace,
        studyPaceEffort:life.studyPaceEffort,studyPaceStage:life.studyPaceStage};
      applyAnnualStudy(option);
      Object.assign(life,pace);
    },
    cost:function(option){
      return (scope==="full" ? "共同完成整份作品" : "只认领一部分")+
        " · 每天约 "+option.studyHour+" 小时学习 · 无即时现金支出";
    },
    baseline:function(){
      return {place:life.residence || life.city || life.region};
    },
    assess:function(record){
      var peer=life.network.find(function(person){return person.id===record.linked_npc_ids[0];});
      if(!peer || !peer.place || (life.residence || life.city || life.region)!==record.baseline.place ||
         peer.place!==record.baseline.place) return "project_location_changed";
      if(peer.persona && peer.persona.temper==="散漫") return "project_partner_withdrew";
      if(!life.schoolYear && !/中学|初中|高中|职高|中专/.test(life.education || "")) return "left_school";
      if(!peer.persona || !Number.isFinite(peer.lastContactYear) || peer.lastContactYear<=record.selected_year) return null;
      rememberTogether(peer,scope==="full" ? "一起完成了校内作品" : "负责校内作品的不同部分");
      return "project_completed";
    }
  });
}

var DECISION_ACTIONS = Object.freeze({
  "school-project-full":schoolProjectAction("full"),
  "school-project-limited":schoolProjectAction("limited"),
  "school-review": Object.freeze({
    resolve: function(profile, year){
      if (!profile.schoolYear || !Number.isFinite(profile.studyEffort) || profile !== life) return null;
      if (schoolProjectPeer(profile,year)){
        var ladder=studyHourOptions(profile.age,year,profile.region,profile.familyBg);
        var top=ladder[ladder.length-1];
        return top ? {group:"study",text:"专注复习",studyHour:top.h,effort:top.effort} : null;
      }
      var options = studyHourChoices(profile.age,year,profile.region,profile.familyBg);
      return options.find(function(option){return option.text.startsWith("【我】拼一把");}) || null;
    },
    apply: function(option){ applyAnnualStudy(option); },
    cost: function(option){return "每天约 "+option.studyHour+" 小时 · 无即时现金支出";},
    baseline: function(){return {education:life.education, school:life.school, effort:life.studyEffort};},
    assess: function(record){
      if(typeof life.education !== "string" || !Number.isFinite(life.studyEffort)) return null;
      var baseline=record.baseline;
      if(life.education!==baseline.education || life.school!==baseline.school) return "education_changed";
      if(!life.schoolYear) return "left_school";
      return life.studyEffort>baseline.effort ? "effort_observed" : null;
    }
  })
});
var DECISION_ADAPTERS = Object.freeze({
  DEC011_1:"school-project-full", DEC011_2:"school-review", DEC011_3:"school-project-limited"
});
var DECISION_CONTEXTS = Object.freeze({
  "school-project":function(profile,year){
    var peer=schoolProjectPeer(profile,year);
    return peer ? {actor:"player",npcIds:[peer.id],priority:2} : null;
  }
});
var decisionBusy = false;

function decisionEnabled(){
  try {return localStorage.getItem("life-major-decisions-v5")==="on";}
  catch(error){return false;}
}
function decisionToggle(){
  try {localStorage.setItem("life-major-decisions-v5",decisionEnabled()?"off":"on");}
  catch(error){toast("设置暂时无法保存。","warn");}
  syncChapterSettings();
}
function decisionLedger(profile){
  var state=profile && profile.majorDecisions;
  return state && state.version===1 && Array.isArray(state.entries) ? state.entries : [];
}
function decisionHistoryAllowed(row,profile,year){
  if(!row.history_id) return true;
  var clock={year:year,date:String(year)+"-01-01"};
  return DUAL_BATCH3.rules.some(function(rule){
    return rule.id==="OP_"+row.history_id && dualOpportunityGates(rule,profile,clock,
      dualHistoryResource,dualHistoryChoices(rule,profile,clock.year)).allowed;
  });
}
function decisionCandidate(row,profile,year){
  if(!profile || profile.ended || !Number.isInteger(year) || !Number.isInteger(profile.age)
      || year!==profile.birthYear+profile.age || !Array.isArray(row.age_range)
      || profile.age<row.age_range[0] || profile.age>row.age_range[1]
      || row.earliest_year!=null && year<row.earliest_year
      || row.execution_enabled!==true || row.approval!=="approved" || row.legacy_owner
      || row.actor!=="self" || !decisionHistoryAllowed(row,profile,year)
      || decisionLedger(profile).some(function(entry){return entry && entry.decision_id===row.id;})) return null;
  var context=Object.hasOwn(DECISION_CONTEXTS,row.context_ref) && DECISION_CONTEXTS[row.context_ref](profile,year);
  if(!context || !Array.isArray(row.choices) || !row.choices.length) return null;
  var choices=row.choices.map(function(choice){
    var key=DECISION_ADAPTERS[choice.id];
    var action=key && DECISION_ACTIONS[key];
    var native=action && action.resolve(profile,year);
    return native ? {choice:choice,key:key,action:action,native:native} : null;
  });
  if(choices.some(function(choice){return !choice;})) return null;
  return {row:row,context:context,choices:choices};
}
function decisionOffers(){
  if(!life || life.majorDecisionsEnabled!==true) return [];
  var remaining=2-decisionLedger(life).filter(function(item){return item && item.selected_year===curYear;}).length;
  if(remaining<=0) return [];
  return DECISION_V1.map(function(row){return decisionCandidate(row,life,curYear);})
    .filter(Boolean).sort(function(a,b){return b.context.priority-a.context.priority || a.row.id.localeCompare(b.row.id);})
    .slice(0,remaining);
}
function decisionCommit(id,choiceId){
  if(decisionBusy || !life || life.majorDecisionsEnabled!==true) return false;
  var offer=decisionOffers().find(function(item){return item.row.id===id;});
  if(!offer) return false;
  var selected=choiceId && offer.choices.find(function(item){return item.choice.id===choiceId;});
  if(choiceId && !selected) return false;
  var savedLife=JSON.stringify(life), originalRng=rngSnapshot();
  var before=captureMoney();
  var item={decision_id:id, choice_id:choiceId || null, actor_id:offer.context.actor,
    selected_year:curYear, selected_age:life.age, context_ref:offer.row.context_ref, due_year:null, end_year:null, status:"missed", commitment:null,
    actual_cost:null, linked_npc_ids:offer.context.npcIds.slice(), resolution_id:id+"|choice"};
  decisionBusy=true;
  try {
    if(selected){
      var followup=selected.choice.followup;
      item.status="pending";
      item.action_ref=selected.key;
      item.commitment=selected.choice.commitment;
      item.trigger=followup.trigger;
      item.followup_id=followup.id;
      item.due_year=curYear+followup.after_years[0];
      item.end_year=curYear+followup.after_years[1];
      item.baseline=selected.action.baseline();
      if(v51Ledger()){
        var recorded=v51Apply("school-decision",selected.native,{
          action:selected.action,decision_id:id,choice_id:choiceId,historical_id:offer.row.history_id,
          npcs:item.linked_npc_ids,followup_id:followup.id,end_year:item.end_year});
        if(!recorded) throw Error("action_not_recorded");
      } else selected.action.apply(selected.native);
      item.baseline.effort=life.studyEffort;
      var after=captureMoney();
      item.actual_cost={cash:before.cash-after.cash, family_cash:before.family-after.family,
        debt_increase:after.debt-before.debt, daily_study_hours:selected.native.studyHour};
      if(selected.native.projectScope) item.project_scope=selected.native.projectScope;
    }
    life.majorDecisions={version:1,entries:decisionLedger(life).concat(item)};
    if(!saveGame(true)) throw Error("storage");
    return true;
  } catch(error){
    var rollback=JSON.parse(savedLife);
    Object.keys(life).forEach(function(key){delete life[key];});
    Object.assign(life,rollback);
    rngRestore(originalRng);
    return false;
  } finally {
    decisionBusy=false;
  }
}
function decisionSettleDue(){
  decisionLedger(life).forEach(function(item){
    if(!item || item.status!=="pending" || !Number.isInteger(item.due_year) ||
       !Number.isInteger(item.end_year) || !life.ended && curYear<item.due_year) return;
    var action=Object.hasOwn(DECISION_ACTIONS,item.action_ref) && DECISION_ACTIONS[item.action_ref];
    var linked=Array.isArray(item.linked_npc_ids) && Array.isArray(life.network) &&
      item.linked_npc_ids.every(function(id){return life.network.some(function(npc){return npc.id===id && npc.alive===true;});});
    var result=life.ended ? "life_ended" : !linked ? "counterparty_unavailable" :
      action && item.baseline && curYear<=item.end_year ? action.assess(item) : null;
    if(!result && curYear<item.end_year) return;
    item.status=["education_changed","effort_observed","project_completed"].includes(result) ? "observed" : result ? "cancelled" : "expired";
    item.outcome=result || "no_confirmed_result";
    item.resolved_year=curYear;
    item.resolution_id=item.decision_id+"|"+item.followup_id;
    v51Followup(item);
  });
}

function decisionElement(parent,tag,text){
  var element=document.createElement(tag);
  element.textContent=text;
  parent.appendChild(element);
  return element;
}
function decisionReview(){
  $("chapterSettings").close();
  var host=$("decisionAuditBody");
  host.replaceChildren();
  var statuses={missed:"已放过",pending:"待复核",observed:"已观察到变化",cancelled:"已中止",expired:"未确认结果"};
  var outcomes={project_completed:"作品完成，已写入共同回忆",project_location_changed:"一方离开当地，合作中止",
    project_partner_withdrew:"同学退出，合作中止",counterparty_unavailable:"同学已无法参与",
    education_changed:"学籍或学历出现变化",effort_observed:"后续学习投入有变化",left_school:"已离开学校"};
  decisionLedger(life).forEach(function(item){
    if(!item || !Object.hasOwn(statuses,item.status)) return;
    decisionElement(host,"p",item.selected_year+"年 · "+(item.commitment || item.decision_id)+" · "+statuses[item.status]+
      (item.status==="pending" ? " · "+item.due_year+"年起复核" : Object.hasOwn(outcomes,item.outcome) ? " · "+outcomes[item.outcome] : ""));
  });
  DECISION_V1.forEach(function(row){
    var group=decisionElement(host,"details","");
    decisionElement(group,"summary",row.id+" · "+(row.history_title || row.scene)+" · "+(row.approval==="draft"?"草案禁用":"已审核，按条件开放"));
    decisionElement(group,"p","触发前提："+row.required_context.join("、"));
    if(row.legacy_owner) decisionElement(group,"p","仍由"+row.legacy_owner+"处理。");
    row.choices.forEach(function(choice){
      decisionElement(group,"p",choice.id+" · "+choice.label+" · "+choice.immediate_tradeoff+
        " · "+(DECISION_ADAPTERS[choice.id]?"已接原生行动，待审核启用":"等待真实行动适配"));
    });
  });
  $("decisionAudit").showModal();
}
function decisionOpen(offer,resume){
  var dialog=$("majorDecision"), host=$("majorDecisionBody");
  host.replaceChildren();
  decisionElement(host,"h2","重大人生决策");
  decisionElement(host,"p",offer.row.scene);
  if(offer.row.id==="DEC011") decisionElement(host,"p","你正在毕业年级，近期有往来的同学提出合作。");
  var people=life.network.filter(function(npc){return offer.context.npcIds.includes(npc.id);});
  decisionElement(host,"p","相关人物："+people.map(function(npc){return npc.name;}).join("、"));
  var feedback=decisionElement(host,"p","");
  feedback.setAttribute("role","status");
  function finish(choice){
    if(!decisionCommit(offer.row.id,choice)){feedback.textContent="条件已变化或存档未成功，请稍后重试。";return;}
    dialog.close();
    resume();
  }
  offer.choices.forEach(function(item){
    var section=decisionElement(host,"section","");
    decisionElement(section,"h3",item.choice.label);
    decisionElement(section,"p",item.action.cost(item.native));
    decisionElement(section,"p","风险："+item.choice.immediate_tradeoff);
    var button=decisionElement(section,"button","选择此方案");
    button.type="button";
    button.onclick=function(){finish(item.choice.id);};
  });
  var dismiss=decisionElement(host,"button","放过这次机会");
  dismiss.type="button";
  dismiss.onclick=function(){finish(null);};
  dialog.oncancel=function(event){event.preventDefault();finish(null);};
  dialog.showModal();
}
