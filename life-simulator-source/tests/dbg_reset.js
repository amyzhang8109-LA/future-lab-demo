const vm=require('vm');const {makeContext,installUiDriver,code}=require('./life_ui.js');
const cfgs=[[1965,'农村','贫困'],[1975,'县城','小康'],[1985,'二线城市','中产'],[1995,'一线城市','中产'],[2005,'一线城市','富裕']];
let hits=0;
cfgs.forEach(([b,reg,fam])=>{ for(let t=0;t<3;t++){
  const ctx=makeContext();vm.createContext(ctx);vm.runInContext(code,ctx);installUiDriver(ctx,'random');
  vm.runInContext(`reset();life.startNode="x";life.birthYear=${b};life.era=yearToEra(${b});
   life.familyBg="${fam}";life.region="${reg}";life.gender="男";life.looks="普通";life.trait="坚韧";life.ambition="安稳";life.talent="凡人";
   life.age=0;life.education=initEducationForAge(0);curYear=yearOf(0);initStartLine();
   life.familyMembers=[];generateRandomFamily(${b});
   life.stages=ALL_STAGES.slice(); life.stageIdx=0; enterStage("童年");
   var _cs=careerStart;
   careerStart=function(o){
     var p=life.career;
     if(p && (o.level||0) <= (p.level||0) && (o.level||0)===0 && (p.level||0)>=2){
       console.log("降级重建 @",life.age+"岁",life.stageName,"旧:",p.nature,p.role,"L"+p.level,"→ 新:",o.nature,o.role,"L"+(o.level||0),"|",(new Error().stack.split("\\n")[2]||"").trim());
     }
     return _cs(o);
   };`,ctx);
  for(let i=0;i<2000;i++){
    if(vm.runInContext('life.ended===true||life.age>=80 || life.diedOfIllness===true || life.diedEarly===true || !!life.deathCause',ctx)) break;
    vm.runInContext('__drive(1)',ctx);
  }
}});
console.log('扫描完成');
