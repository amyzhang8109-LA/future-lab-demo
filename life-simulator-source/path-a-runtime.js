/* V5.2 optional education path. Native examination and recruitment set the results. */
function v52Preference(){
  try{return localStorage.getItem("life-education-v52")==="on";}catch(error){return false;}
}
function v52Toggle(){
  try{localStorage.setItem("life-education-v52",v52Preference()?"off":"on");}
  catch(error){toast("设置暂时无法保存。","warn");}
  syncChapterSettings();
}
function v52Education(){
  var path=life && life.educationV52;
  return path && path.version===1 && Array.isArray(path.steps) ? path : null;
}
function v52Step(action,details){
  var path=v52Education();
  if(!path || path.steps.some(function(step){return step.action_id===action;})) return;
  path.steps.push({action_id:action,year:yearOf(life.age),age:life.age,details:details});
}
function v52Admission(school,score,previous){
  var path=v52Education();
  if(!path || path.status!=="ready") return false;
  path.status="admitted";
  path.school=school;
  path.credential=school==="专科" ? "专科" : "本科";
  path.prior_credential=previous;
  path.prior_school=life.school;
  v52Step("ACT008",{score:score});
  v52Step("ACT009",{school:school,highest_completed:previous});
  life.school=school;
  return true;
}
function v52EnrollmentChoices(){
  var path=v52Education();
  if(!path || !["admitted","paused"].includes(path.status)) return;
  function leave(status){
    if(!["admitted","paused"].includes(path.status)) return;
    path.status=status;
    life.school=path.prior_school || "";
    var index=life.stages.indexOf("大学",life.stageIdx+1);
    if(index>=0) life.stages.splice(index,1);
    saveGame(true);
    nextStage();
  }
  showChoices([
    {text:"接受录取，入学修读",fn:function(){
      if(!["admitted","paused"].includes(path.status)) return;
      path.status="enrolled";
      path.enrolled_age=life.age;
      path.finish_age=life.age+(path.credential==="专科" ? 3 : 4);
      // Set the target before nextStage, which settles these exact years through the native year queue.
      setStageAge(path.finish_age);
      nextStage();
      saveGame(true);
    }},
    {text:"放弃录取，进入原有择业流程",fn:function(){leave("withdrawn");}},
    ...(path.status==="admitted" ? [{text:"暂缓决定，保留当前进度",fn:function(){
      if(path.status!=="admitted") return;
      path.status="paused";saveGame(true);v52EnrollmentChoices();
    }}] : [])
  ]);
}
function v52FinishEducation(){
  var path=v52Education();
  if(!path || path.status!=="enrolled" || life.age<path.finish_age || life.yearQueue>0) return false;
  path.status="graduated";
  life.education=path.credential;
  v52Step("ACT010",{school:path.school,credential:path.credential});
  recordHistory("教育","完成学业 · "+path.credential,path.school);
  return true;
}
function v52JobApplication(nature,role){
  var path=v52Education();
  if(!path || !["graduated","withdrawn"].includes(path.status)) return;
  path.application={nature:nature,role:role,year:curYear,credential:life.education};
  v52Step("ACT012",path.application);
}
function v52JobStarted(career){
  var path=v52Education();
  if(!path || !path.application || !career || path.application.nature!==career.nature ||
     path.application.role!==career.role || !life.job || !(life.salaryYear>0)) return;
  v52Step("ACT013",{job:life.job,salary:life.salaryYear,credential_used:path.application.credential});
}
