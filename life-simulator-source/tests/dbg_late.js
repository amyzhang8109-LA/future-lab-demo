const vm=require('vm');const {makeContext,installUiDriver,code}=require('./life_ui.js');
for(let t=0;t<6;t++){
  const ctx=makeContext();vm.createContext(ctx);vm.runInContext(code,ctx);installUiDriver(ctx,'random');
  vm.runInContext(`reset();life.startNode="x";life.birthYear=1975;life.era=yearToEra(1975);
   life.familyBg="小康";life.region="县城";life.gender="女";life.looks="普通";life.trait="坚韧";life.ambition="安稳";life.talent="凡人";
   life.age=0;life.education=initEducationForAge(0);curYear=yearOf(0);initStartLine();
   life.familyMembers=[];generateRandomFamily(1975);
   life.stages=ALL_STAGES.slice(); life.stageIdx=0; enterStage("童年");`,ctx);
  let i=0,last='',same=0,stuck=false;
  for(;i<2000;i++){
    if(vm.runInContext('life.age>=80 || life.diedOfIllness===true || life.diedEarly===true || !!life.deathCause',ctx)) break;
    const st=vm.runInContext(`life.age+"|"+life.stageName+"|"+($("choices").children||[]).length+"|"+String(($("narrative").innerHTML||"")).length`,ctx);
    if(st===last){ same++; if(same>60){ stuck=true; break; } } else { same=0; last=st; }
    vm.runInContext('__drive(1)',ctx);
  }
  if(stuck){
    console.log('第'+(t+1)+'次卡住 @', vm.runInContext('life.age',ctx), vm.runInContext('life.stageName',ctx), '步'+i);
    console.log('屏:', vm.runInContext(`(($("choices").children||[]).map(function(c){return (c.className||'?')+'/'+(c.disabled?'禁':'可')+':'+(c.textContent||c.innerHTML||'').slice(0,30);})).join(' || ')`,ctx));
    console.log('尾:', vm.runInContext(`($("narrative").innerHTML||"")`,ctx).replace(/<[^>]+>/g,' ').slice(-300));
    break;
  } else console.log('第'+(t+1)+'次 正常', i);
}
