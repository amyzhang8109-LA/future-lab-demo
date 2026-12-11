/* V5.1 phase one: route approved native actions and capture committed outcomes. */
var V51_ACTIONS = Object.freeze({
  "study-annual": {
    action_type:"education",
    eligibility:function(choice){
      return life.schoolYear && Number.isFinite(choice.effort) && choice.effort>0 &&
        Number.isFinite(choice.studyHour) && choice.studyHour>0;
    },
    resource_cost:function(choice){return {daily_study_hours:choice.studyHour};},
    duration:"year", execution_handler:applyAnnualStudy, outcome_handler:function(){return "study_recorded";},
    talent_effect_channels:["学习成长"],state_changes:["studyEffort","studyPace"],
    ledger_entries:[],followup_rules:[],idempotency_key:function(){return "study:"+curYear;}
  },
  "family-transfer": {
    action_type:"family",
    eligibility:function(choice){
      return !!householdTransferOptions(life.age).find(function(option){
        return option.toParents===choice.toParents && option.fromParents===choice.fromParents;
      });
    },
    resource_cost:function(choice){return {requested_transfer:choice.toParents || choice.fromParents};},
    duration:"immediate",execution_handler:transferHousehold,
    outcome_handler:function(amount){return amount ? "transfer_recorded" : null;},
    talent_effect_channels:[],state_changes:["cash","parentsFund"],ledger_entries:["moneyLog"],
    followup_rules:[],idempotency_key:function(choice){return "family:"+curYear+":"+(choice.toParents?"out":"in");}
  },
  "course-renewal": {
    action_type:"growth",
    eligibility:function(choice){
      var course=life.interests[choice.index];
      var definition=course && INTEREST_CLASS_DB.find(function(row){return row.key===course.key;});
      return definition && course.lastPaidYear<curYear && life.age>=6 && life.age<=16 &&
        definition.years[0]<=curYear && curYear<=definition.years[1] &&
        definition.regions.includes(life.region) && life.cash>=interestAnnualCost({cost:course.baseCost});
    },
    resource_cost:function(){return {};},
    duration:"year",execution_handler:function(choice){return settleInterestPayment(life.interests[choice.index]);},
    outcome_handler:function(result){return result ? "course_renewed" : null;},
    talent_effect_channels:["学习成长"],state_changes:["cash","interests","studyEffort","artTalent"],
    ledger_entries:["moneyLog"],followup_rules:["settleInterests"],
    idempotency_key:function(choice){return "course:"+life.interests[choice.index].key+":"+curYear;}
  },
  "school-decision": {
    action_type:"education",
    eligibility:function(choice,source){return !!(choice && source && source.action);},
    resource_cost:function(choice){return {daily_study_hours:choice.studyHour};},
    duration:"year",execution_handler:function(choice,source){source.action.apply(choice);},
    outcome_handler:function(){return "school_choice_recorded";},
    talent_effect_channels:["学习成长"],state_changes:["studyEffort","studyPace","majorDecisions"],
    ledger_entries:[],followup_rules:["decisionSettleDue"],
    idempotency_key:function(choice,source){return "decision:"+source.decision_id;}
  }
});

var V51_COURSE_IDS=Object.freeze({
  english:"ACT004",oral_english:"ACT004",aoshu:"ACT002",
  choir:"ACT053",piano:"ACT053",electronic_organ:"ACT053",painting:"ACT053",dance:"ACT053",
  calligraphy:"ACT053",robotics:"ACT055",programming:"ACT056",
  basketball:"ACT057",pingpong:"ACT057",taekwondo:"ACT057",swimming:"ACT057"
});
function v51StandardAction(actionId,choice,source){
  if(actionId==="study-annual") return "ACT001";
  if(actionId==="school-decision"){
    return {DEC011_1:"ACT050",DEC011_2:"ACT001",DEC011_3:"ACT051"}[source.choice_id] || null;
  }
  if(actionId==="course-renewal") return V51_COURSE_IDS[life.interests[choice.index].key] || "ACT052";
  return null; // Family remittance is a real legacy action outside the package's ACT037 joint financing.
}
function v51RecordCoursePath(receipt, course){
  var data=life.causalV51;
  if(!data.coursePaths || !Array.isArray(data.coursePaths)) data.coursePaths=[];
  var id="PATH-11:"+course.key+":"+course.startYear;
  var path=data.coursePaths.find(function(record){return record.id===id;});
  if(!path){
    path={id:id,path_id:"PATH-11",course:course.key,start_year:course.startYear,evidence:[]};
    data.coursePaths.push(path);
  }
  path.status="active";
  path.stage="practice";
  path.evidence.push(receipt.id);
  path.last_year=curYear;
  receipt.path_id=path.path_id;
  receipt.path_instance_id=id;
}
function v51ReconcileCoursePaths(){
  if(!v51Ledger() || !Array.isArray(life.causalV51.coursePaths)) return;
  life.causalV51.coursePaths.forEach(function(path){
    if(path.status==="exited") return;
    var course=life.interests.find(function(item){return item.key===path.course && item.startYear===path.start_year;});
    if(!course){path.status="exited";path.closed_year=curYear;}
    else if(curYear>course.lastPaidYear) path.status="paused";
  });
}

var V51_EFFECT_CHANNELS = Object.freeze({
  growth_multiplier:"学习成长",opportunity_weight:"机会发现"
});
var v51Trace = null;
function v51Preference(){
  try{return localStorage.getItem("life-causal-v51")==="on";}
  catch(error){return false;}
}
function v51Toggle(){
  try{localStorage.setItem("life-causal-v51",v51Preference()?"off":"on");}
  catch(error){toast("设置暂时无法保存。","warn");}
  syncChapterSettings();
}
function v51Ledger(){
  var data=life && life.causalV51;
  return data && data.version===1 && Array.isArray(data.entries) ? data.entries : null;
}
function v51Snapshot(){
  return {education:life.education,school:life.school,job:life.job,cash:life.cash,
    family_cash:life.parentsFund,study_effort:life.studyEffort,study_hours:life.studyHours,
    place:life.residence || life.city || life.region,assets:totalAssets(),debt:totalDebt()+propertyDebt()};
}
function v51Apply(actionId,choice,source){
  var entries=v51Ledger(), action=V51_ACTIONS[actionId];
  if(!entries || !Object.hasOwn(V51_ACTIONS,actionId) || life.ended || v51Trace ||
     !action.eligibility(choice,source)) return null;
  var id=action.idempotency_key(choice,source);
  if(entries.some(function(row){return row && row.id===id;})) return null;
  var before=v51Snapshot();
  var trace=[];
  v51Trace=trace;
  var result;
  try{result=action.execution_handler(choice,source);}
  finally{v51Trace=null;}
  var status=action.outcome_handler(result);
  if(!status) return null;
  var after=v51Snapshot();
  var amount=function(key){return (Number(before[key])||0)-(Number(after[key])||0);};
  var receipt={id:id,year:curYear,age:life.age,action_id:actionId,
    standard_action_id:v51StandardAction(actionId,choice,source),
    decision_id:source && source.decision_id || null,choice_id:source && source.choice_id || null,
    historical_id:source && source.historical_id || null,npcs:source && source.npcs || [],
    parent_id:null,before:before,after:after,talents:trace,cost:Object.assign(action.resource_cost(choice),
      {cash:amount("cash"),family_cash:amount("family_cash"),debt_increase:-amount("debt")}),
    result:status,followup_id:source && source.followup_id || null,end_year:source && source.end_year || null};
  if(actionId==="course-renewal"){
    v51RecordCoursePath(receipt,result.course);
    receipt.course_progress={key:result.course.key,level:result.course.level};
  }
  var contentCause=contentCauseFor(receipt);
  if(contentCause) receipt.candidate_rule_id=contentCause.id;
  entries.push(receipt);
  deepSchoolCommitment(receipt);
  return {result:result};
}
function v51Execute(actionId,choice){
  var snapshot=JSON.stringify(life), rng=rngSnapshot();
  try{
    var receipt=v51Apply(actionId,choice);
    if(receipt && saveGame(true)) return receipt;
  }catch(error){}
  var restored=JSON.parse(snapshot);
  Object.keys(life).forEach(function(key){delete life[key];});
  Object.assign(life,restored);
  rngRestore(rng);
  return null;
}
function v51Followup(item){
  var entries=v51Ledger(), parentId="decision:"+item.decision_id;
  if(!entries || !entries.some(function(row){return row && row.id===parentId;}) ||
     entries.some(function(row){return row && row.id===item.resolution_id;})) return;
  var source=entries.find(function(row){return row && row.id===parentId;});
  deepSchoolOutcome(parentId,item);
  entries.push({id:item.resolution_id,parent_id:parentId,decision_id:item.decision_id,
    candidate_rule_id:source.candidate_rule_id || null,
    year:curYear,age:life.age,npcs:item.linked_npc_ids,result:item.outcome,after:v51Snapshot()});
}
function v51OpenLedger(){
  $("chapterSettings").close();
  var host=$("causalLedgerBody");
  host.replaceChildren();
  var entries=v51Ledger();
  if(!entries || !entries.length) decisionElement(host,"p",entries ? "完成学习或家庭转账后，这里会记录实际结果。" : "此存档未开启 V5.1 因果账本。");
  (entries || []).slice().reverse().forEach(function(item){
    if(!item || !item.id) return;
    var section=decisionElement(host,"section","");
    var labels={"study-annual":"年度学习","family-transfer":"家庭资金往来","school-decision":"学校决策","course-renewal":"课程练习"};
    decisionElement(section,"h3",item.year+" 年 · "+(labels[item.action_id] || "决策后续"));
    if(item.before && item.after){
      var cost=item.cost || {};
      decisionElement(section,"p",cost.daily_study_hours ? "每天约 "+cost.daily_study_hours+" 小时学习" :
        "个人现金变化 "+(-cost.cash)+" 元 · 家庭现金变化 "+(-cost.family_cash)+" 元");
      var talents=Array.isArray(item.talents) ? item.talents : [];
      var names=talents.flatMap(function(effect){return effect.cards || [];}).map(function(card){
        return DUAL_TALENTS[card.id] && DUAL_TALENTS[card.id].name;
      }).filter(Boolean);
      if(names.length) decisionElement(section,"p","实际生效天赋："+Array.from(new Set(names)).join("、"));
    } else {
      var outcomes={project_completed:"作品完成",project_location_changed:"地点变化，合作中止",
        project_partner_withdrew:"同学退出",counterparty_unavailable:"相关人物已无法参与",
        education_changed:"学籍或学历变化",effort_observed:"学习投入变化",left_school:"离开学校",
        life_ended:"人生结束",no_confirmed_result:"到期仍无可确认结果"};
      decisionElement(section,"p",outcomes[item.result] || "后续结果已记录");
      var echo=deep3Echo(entries,item);
      if(echo){
        decisionElement(section,"h4","人生伏笔回响");
        decisionElement(section,"p",echo.year+" 年 · "+echo.choice+
          (echo.names.length ? " · "+echo.names.join("、") : ""));
        if(echo.effort>0) decisionElement(section,"p","当时记录的学习投入增加 "+Math.round(echo.effort*100)/100);
        if(echo.talents.length) decisionElement(section,"p","当时实际生效天赋："+echo.talents.join("、"));
        decisionElement(section,"p","这条后续记录来自该选择："+outcomes[echo.outcome]);
      }
    }
  });
  $("causalLedger").showModal();
}
