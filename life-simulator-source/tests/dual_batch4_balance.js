const vm=require("node:vm");
const {makeContext,code}=require("./life_ui");
const trials=Number(process.argv[2] || 100000), decay=Number(process.argv[3] || 0.5);
if(!Number.isSafeInteger(trials) || trials<1 || !Number.isFinite(decay) || decay<0 || decay>1) throw Error("invalid experiment settings");
const ctx=vm.createContext({...makeContext(),trials,decay});
vm.runInContext(code,ctx);
const result=vm.runInContext(`
(function(){
  var counts={drawn:{},chosen:{},special:0,uniqueOffers:0,hiddenCards:0,hiddenLeak:0,
    awakenedCount:0,awakenedRepeated:0,eligibleCombos:0};
  var actions=Object.keys(DUAL_ACTIONS);
  var metrics=Object.fromEntries(actions.map(function(action){
    return [action,{original:0,experiment:0,originalHits:0,experimentHits:0,
      positive:0,legendaryCases:0,legendaryMarginal:0,legendaryMaxMarginal:0}];
  }));
  V3.on=false;
  life.age=18;
  for(var index=0;index<trials;index++){
    var d=dualDraftFor("20261207|balance|"+index);
    d.offers.forEach(function(card){
      counts.drawn[card.rank]=(counts.drawn[card.rank]||0)+1;
      if(DUAL_TALENTS[card.id].rarity_fixed) counts.special++;
    });
    if(new Set(d.offers.map(function(card){return dualRoot(DUAL_TALENTS[card.id]);})).size===6) counts.uniqueOffers++;
    var picks=d.offers.slice().sort(function(a,b){return DUAL_RANKS.indexOf(b.rank)-DUAL_RANKS.indexOf(a.rank);}).slice(0,3);
    d.selected=picks.map(function(card){return card.id;});
    picks.forEach(function(card){counts.chosen[card.rank]=(counts.chosen[card.rank]||0)+1;});
    var state=dualPlan(d);
    counts.hiddenCards+=state.hidden.length;
    var withoutHidden=Object.assign({},state,{hidden:[]});
    var withoutLegendary=Object.assign({},state,{active:state.active.filter(function(card){return card.rank!=="legendary";})});
    actions.forEach(function(action){
      var item=metrics[action], live=dualBonus(state,action,18), experimental=dualExperimentalBonus(state,action,18,decay);
      var cap=dualBonusGroups(state,action,18).cap;
      if(live!==dualBonus(withoutHidden,action,18)) counts.hiddenLeak++;
      item.original+=live;item.experiment+=experimental;
      if(live>0) item.positive++;
      if(live>=cap-1e-12) item.originalHits++;
      if(experimental>=cap-1e-12) item.experimentHits++;
      if(state.active.length!==withoutLegendary.active.length){
        var marginal=live-dualBonus(withoutLegendary,action,18);
        if(marginal>1e-12){
          item.legendaryCases++;
          item.legendaryMarginal+=marginal;
          item.legendaryMaxMarginal=Math.max(item.legendaryMaxMarginal,marginal);
        }
      }
    });
    if(index<Math.min(trials,1000)){
      life.dualCore=state;
      actions.forEach(function(action){
        for(var id=0;id<8;id++){curYear=2000;dualSettle(state,action,"sample-"+id,18,2000);}
      });
      counts.awakenedCount+=state.awakened.length;
      counts.awakenedRepeated+=state.awakened.length-new Set(state.awakened).size;
      if(dualCombo("study_math")) counts.eligibleCombos++;
    }
  }
  return {trials:trials,decay:decay,counts:counts,metrics:metrics,progressionProbeSize:Math.min(trials,1000)};
})()`,ctx);
console.log(JSON.stringify(result,null,2));
