const vm=require('vm');const {makeContext,installUiDriver,code}=require('./life_ui.js');
let pass=0,fail=0;
function ok(n,c,d){ if(c){pass++;console.log('  ✓ '+n+(d?' | '+d:''));}else{fail++;console.log('  ✗ '+n+(d?' | '+d:''));} }
const ctx=makeContext();vm.createContext(ctx);vm.runInContext(code,ctx);installUiDriver(ctx,'first');
vm.runInContext(`reset();life.startNode="x";life.birthYear=1985;life.era=yearToEra(1985);
 life.familyBg="中产";life.region="二线城市";life.gender="女";life.looks="普通";life.trait="坚韧";life.ambition="安稳";life.talent="凡人";
 life.age=30;life.education="本科";curYear=yearOf(30);initStartLine();life.cash=100000;`,ctx);

// ① 被裁：总监级（L4）再就业只降一级
{ vm.runInContext(`life.career={nature:"民营",role:"finance",level:4,years:10,companyYears:5,insured:true,insuredYears:10,history:[]};
   life.lastCareer=life.career; life.career=null; life.careerTrack="下岗"; life.workYears=10; life.age=31; curYear=yearOf(31);
   careerUnemployedTick(function(){});`,ctx);
  const txt=vm.runInContext(`(($("choices").children||[]).map(function(c){return c.textContent;})).join('|')`,ctx);
  ok('再就业提示写着"降一级"', txt.indexOf('降一级')>=0, txt.slice(0,40));
  vm.runInContext(`(($("choices").children||[])[0]).click()`,ctx);
  const c=JSON.parse(vm.runInContext('JSON.stringify(life.career)',ctx));
  ok('职位只降一级（L4→L3）', c.level===3, 'L'+c.level);
  ok('留在了财务这一行', c.role==='finance', c.role);
  ok('回到了原来的单位性质', c.nature==='民营', c.nature);
  ok('工龄跟着人走，不清零', c.years>=10, '工龄 '+c.years);
}
// ② 失业场景（被裁后的三选一）也遵守同样规则
{ vm.runInContext(`life.career={nature:"国企",role:"tech",level:3,years:8,companyYears:4,insured:true,insuredYears:8,history:[]};
   life.lastCareer=life.career; life.career=null; life.careerTrack="下岗"; life.age=35; curYear=yearOf(35);
   careerJoblessScene(function(){});`,ctx);
  vm.runInContext(`(($("choices").children||[])[0]).click()`,ctx);
  const c=JSON.parse(vm.runInContext('JSON.stringify(life.career)',ctx));
  ok('失业场景里也只降一级（L3→L2）', c.level===2, 'L'+c.level);
  ok('仍在技术岗', c.role==='tech', c.role);
}
// ③ 第一次就业（没有旧档案）仍从最低一级起
{ vm.runInContext(`life.career=null;life.lastCareer=null;life.careerTrack="待业";life.age=22;curYear=yearOf(22);
   life.careerTicked={}; careerUnemployedTick(function(){});`,ctx);
  vm.runInContext(`(($("choices").children||[])[0]).click()`,ctx);
  const c=JSON.parse(vm.runInContext('JSON.stringify(life.career)',ctx));
  ok('第一次就业从 L0 起', c.level===0, 'L'+c.level);
}
console.log('\n===== 通过 '+pass+' / '+(pass+fail)+' =====');
