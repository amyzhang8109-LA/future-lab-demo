const vm=require('vm');const {makeContext,installUiDriver,code}=require('./life_ui.js');
let pass=0,fail=0;
function ok(n,c,d){ if(c){pass++;console.log('  ✓ '+n+(d?' | '+d:''));}else{fail++;console.log('  ✗ '+n+(d?' | '+d:''));} }
function boot(b,age,cash){
  const ctx=makeContext();vm.createContext(ctx);vm.runInContext(code,ctx);installUiDriver(ctx,'first');
  vm.runInContext(`reset();life.startNode="x";life.birthYear=${b};life.era=yearToEra(${b});
   life.familyBg="中产";life.region="二线城市";life.gender="女";life.looks="普通";life.trait="坚韧";life.ambition="安稳";life.talent="凡人";
   life.age=${age};life.education=initEducationForAge(${age});curYear=yearOf(${age});initStartLine();
   life.familyMembers=[];generateRandomFamily(${b});life.cash=${cash};`,ctx);
  return ctx;
}
function clickText(ctx, sub){
  const n=vm.runInContext(`(function(){var ch=$("choices").children||[];for(var i=0;i<ch.length;i++){if(String(ch[i].textContent||"").indexOf(${JSON.stringify(sub)})>=0){ch[i].click();return 1;}}return 0;})()`,ctx);
  return n===1;
}
// ① 1960 年：世上还没有
{ const ctx=boot(1955,5,5000);
  const st=vm.runInContext('doFreeActionText("买比特币")',ctx);
  ok('1960 年买比特币不进交易', st==='flow');
  ok('1960 年现金不变', vm.runInContext('life.cash',ctx)===5000);
  ok('明说这一年还没有它', vm.runInContext(`$("narrative").innerHTML.indexOf("世上还没有它")>=0`,ctx));
}
// ② 未成年
{ const ctx=boot(2000,15,200000);
  vm.runInContext('enterCryptoFlow()',ctx);
  ok('15 岁开不了户', vm.runInContext(`$("narrative").innerHTML.indexOf("连账户都开不了")>=0`,ctx));
  ok('未成年买入后没有持仓', vm.runInContext('cryptoBtc()',ctx)===0);
}
// ③ 2015 正常买入：扣本金、建持仓
{ const ctx=boot(1993,22,200000);
  vm.runInContext('enterCryptoFlow()',ctx);
  ok('2015 年能进交易界面', clickText(ctx,'买一点'));
  ok('有买入档位', vm.runInContext(`(($("choices").children||[]).length>1)`,ctx));
  const before=vm.runInContext('life.cash',ctx);
  clickText(ctx,'投 ');
  const cash=vm.runInContext('life.cash',ctx), btc=vm.runInContext('cryptoBtc()',ctx);
  ok('买入扣了现金', cash<before, before+' → '+cash);
  ok('建立了持仓', btc>0, btc.toFixed(4)+' 枚');
  ok('持仓市值≈投入本金', Math.abs(vm.runInContext('cryptoValue()',ctx)-(before-cash))<=2);
  ok('总资产口径含数字资产', vm.runInContext('totalAssets()',ctx)>cash);
}
// ④ 2017 卖出：按当年价格结算
{ const ctx=boot(1993,26,200000);
  vm.runInContext('life.crypto={btc:1,cost:4200};life.cash=1000;',ctx);
  const st2017=vm.runInContext('btcPriceOfYear(2017)',ctx);
  ok('2017 年价格高于 2016', st2017>vm.runInContext('btcPriceOfYear(2016)',ctx), '2017='+st2017);
  vm.runInContext('btcSellAll()',ctx);
  ok('卖出后账户清零', vm.runInContext('cryptoBtc()',ctx)===0);
  ok('卖出后现金增加', vm.runInContext('life.cash',ctx)>1000, '现金 '+vm.runInContext('life.cash',ctx));
}
// ⑤ 一年最多两笔
{ const ctx=boot(1993,22,1000000);
  vm.runInContext('btcBuy(1000);btcBuy(1000);btcBuy(1000);',ctx);
  ok('一年超过两笔被挡', vm.runInContext(`$("narrative").innerHTML.indexOf("已经买卖过两次")>=0`,ctx));
  ok('第三笔没有成交', Math.abs(vm.runInContext('cryptoBtc()',ctx)-2000/vm.runInContext('btcPriceOfYear(curYear)',ctx))<0.0001);
}
// ⑥ 未来是虚构行情，但同一年内一致
{ const ctx=boot(1993,22,100000);
  const a=vm.runInContext('btcPriceOfYear(2030)',ctx), b2=vm.runInContext('btcPriceOfYear(2030)',ctx);
  ok('2030 行情可复现', a===b2, a+' 元/枚');
  ok('2030 与 2024 不同', a!==vm.runInContext('btcPriceOfYear(2024)',ctx));
}
// ⑦ 破产清算会卖掉数字资产
{ const ctx=boot(1993,22,1000);
  vm.runInContext('life.crypto={btc:1,cost:4000};life.cash=-5000;settleNegativeCash("测试");',ctx);
  ok('清算后比特币归零', vm.runInContext('cryptoBtc()',ctx)===0);
  ok('清算后现金不为负', vm.runInContext('life.cash',ctx)>=0);
}
// ⑧ 反复刷不出现金增长
{ const ctx=boot(1993,22,50000);
  vm.runInContext('for(var i=0;i<30;i++){ life.cryptoTrades={}; btcBuy(Math.min(life.cash,1000)); }',ctx);
  ok('反复买卖不会凭空变富', vm.runInContext('life.cash',ctx)<=50000, '现金 '+vm.runInContext('life.cash',ctx));
}
console.log('\n===== 通过 '+pass+' / '+(pass+fail)+' =====');
