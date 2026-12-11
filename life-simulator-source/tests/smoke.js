const vm=require('vm');const {makeContext,installUiDriver,code}=require('./life_ui.js');
const ctx=makeContext();vm.createContext(ctx);vm.runInContext(code,ctx);installUiDriver(ctx,'random');
vm.runInContext(`reset();life.startNode="x";life.birthYear=1985;life.era=yearToEra(1985);
 life.familyBg="中产";life.region="二线城市";life.gender="女";life.looks="普通";life.trait="坚韧";life.ambition="安稳";life.talent="凡人";
 life.age=0;life.education=initEducationForAge(0);curYear=yearOf(0);initStartLine();
 life.familyMembers=[];generateRandomFamily(1985);
 life.stages=ALL_STAGES.slice(); life.stageIdx=0; enterStage("童年");`,ctx);
let i=0;
for(;i<1500;i++){
  if(vm.runInContext('life.age>=80 || life.diedOfIllness===true || life.diedEarly===true || !!life.deathCause',ctx)) break;
  vm.runInContext('__drive(1)',ctx);
}
console.log('步数',i,'年龄',vm.runInContext('life.age',ctx),'阶段',vm.runInContext('life.stageName',ctx));
console.log('职业',vm.runInContext('JSON.stringify(life.career)',ctx));
