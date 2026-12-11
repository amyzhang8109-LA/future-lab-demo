const vm=require('vm');const {makeContext,installUiDriver,code}=require('./life_ui.js');
const cfgs=[[1955,'农村','贫困'],[1965,'农村','贫困'],[1975,'县城','小康'],[1985,'二线城市','中产'],[1995,'一线城市','中产'],[2005,'一线城市','富裕']];
cfgs.forEach(([b,reg,fam])=>{
  const ctx=makeContext();vm.createContext(ctx);vm.runInContext(code,ctx);installUiDriver(ctx,'random');
  vm.runInContext(`reset();life.startNode="x";life.birthYear=${b};life.era=yearToEra(${b});
   life.familyBg="${fam}";life.region="${reg}";life.gender="女";life.looks="普通";life.trait="坚韧";life.ambition="安稳";life.talent="凡人";
   life.age=0;life.education=initEducationForAge(0);curYear=yearOf(0);initStartLine();
   life.familyMembers=[];generateRandomFamily(${b});
   life.stages=ALL_STAGES.slice(); life.stageIdx=0; enterStage("童年");`,ctx);
  let i=0,err=null;
  try{ for(;i<2000;i++){
    if(vm.runInContext('life.age>=80 || life.diedOfIllness===true || life.diedEarly===true || !!life.deathCause',ctx)) break;
    vm.runInContext('__drive(1)',ctx);
  }}catch(e){ err=e.message; }
  const o=JSON.parse(vm.runInContext(`JSON.stringify({a:life.age,s:life.stageName,c:life.career,dead:life.diedEarly||!!life.deathCause,why:life.deathCause})`,ctx));
  console.log(`${b} ${reg} ${fam}: ${i}步 ${o.a}岁 ${o.s}`+(o.dead?` 死于${o.why}`:'')+(o.c?` [${o.c.nature} ${o.c.role} L${o.c.level} 工龄${o.c.years}]`:' [无档案]')+(err?` ERR:${err}`:''));
});
