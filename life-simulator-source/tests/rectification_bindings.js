const assert = require("node:assert/strict");
const vm = require("node:vm");
const {makeContext, code} = require("./life_ui");
const context = vm.createContext(makeContext());
vm.runInContext(code, context);
const rows = vm.runInContext(`(function(){
  var rows = [];
  function state(){
    return {version:1,active:[],acquired:[],hidden:[],awakened:[],mastered:[],
      challenges:[],counts:{},years:{},updates:[]};
  }
  function actions(tag, channel){
    return Object.keys(DUAL_ACTIONS).filter(function(id){
      var action = DUAL_ACTIONS[id];
      return action.tags.includes(tag) && (!channel || channel===action.channel);
    });
  }
  function add(type,row,visible,keys,evidence,note){
    rows.push([type,row.id,row.name || row.title || row.unlock_tag,"是",visible,
      keys.map(function(key){return DUAL_ACTION_LABELS[key] || key;}).join(" / "),
      keys.length ? "是，适用条件见备注" : "否", evidence, note]);
  }
  DUAL_DB.talents.forEach(function(row){
    var model = state(), card = {id:row.id,rank:row.rarity_fixed || "common"};
    var effectActions = dualImplemented(row) ? actions(row.effect_scope,row.effect_channel) : [];
    var condition = DUAL_AWAKENINGS[row.id] && DUAL_AWAKENINGS[row.id].condition;
    var age = Math.max(row.min_age,condition ? condition.min_age : 0);
    var progress = condition && dualEligible(row,age) ? actions(condition.activity_tag)
      .filter(function(key){return DUAL_ACTIONS[key].tags.includes(row.activity_tag);}) : [];
    if(!effectActions.length){
      add("天赋",row,"数据库/清单",[],"核对无适用效果映射","缺少原生动作或效果对应；玩法未启用");
      return;
    }
    if(row.kind==="acquired" && !progress.length){
      add("天赋",row,"数据库/清单",[],"核对无可达获得条件","存在效果映射，尚无原生获得路径");
      return;
    }
    if(row.kind==="acquired"){
      for(var i=0;i<condition.successful_distinct_actions;i++) dualSettle(model,progress[0],"audit-"+i,age,2000);
      if(!model.acquired.some(function(item){return item.id===row.id;})) throw Error(row.id+" acquired");
      model.acquired=model.acquired.filter(function(item){return item.id===row.id;});
    } else model.active.push(card);
    effectActions.forEach(function(action){
      if(!(dualBonus(model,action,row.min_age)>0 && dualBonus(model,action,row.min_age-1)===0))
        throw Error(JSON.stringify({row,action,bonus:dualBonus(model,action,row.min_age),below:dualBonus(model,action,row.min_age-1),acquired:model.acquired}));
    });
    if(progress.length && row.kind!=="acquired"){
      var hidden=state(); hidden.hidden.push(card);
      for(var i=0;i<=condition.successful_distinct_actions;i++) dualSettle(hidden,progress[0],"audit-"+i,age,2000);
      if(hidden.awakened.filter(function(id){return id===row.id;}).length!==1) throw Error(row.id+" awakening");
    }
    add("天赋",row,row.kind==="acquired" ? "获得后卡牌" : row.draw_eligible ? "出生卡牌候选" : progress.length ? "觉醒后卡牌" : "数据库/清单",
      effectActions,"实测效果与年龄边界"+(progress.length ? (row.kind==="acquired" ? "、获得" : "、一次觉醒") : ""),
      "渠道 "+row.effect_channel+"；最低年龄 "+row.min_age+"；前提沿用原动作"+(progress.length ? "；成长/觉醒活动 "+progress.join("/") : ""));
  });
  DUAL_DB.challenges.forEach(function(row){
    var keys=actions(row.activity_tag), model=state();
    model.challenges.push({id:row.id,severity:1,progress:0});
    keys.forEach(function(action){
      if(!(dualPenalty(model,action,row.min_age)<0 && dualPenalty(model,action,row.min_age-1)===0)) throw Error(row.id+" penalty");
    });
    if(keys.length){
      for(var i=0;i<row.improve_after_distinct_actions;i++) dualSettle(model,keys[0],"audit-"+i,row.min_age,2000);
      if(model.challenges[0].severity!==0) throw Error(row.id+" improvement");
    }
    add("性格挑战",row,keys.length ? "抽中后挑战卡牌" : "数据库/清单",keys,keys.length ? "实测年龄边界、影响及改善" : "核对无动作映射",
      keys.length ? "标签 "+row.activity_tag+"；最低年龄 "+row.min_age : "待有真实行动后接入");
  });
  DUAL_DB.combinations.forEach(function(row){
    var live=row.unlock_tag==="study_math" && row.extra_numeric_bonus===0;
    if(live){
      life={dualCore:state()};
      life.dualCore.mastered=row.talent_ids.slice(1);
      if(dualCombo(row.unlock_tag)) throw Error(row.id+" early");
      life.dualCore.awakened.push(row.talent_ids[0]);
      if(!dualCombo(row.unlock_tag)) throw Error(row.id+" locked");
    }
    add("组合",row,live ? "满足后成长卡及年度机会" : "数据库/清单",live ? ["进阶学习"] : [],
      live ? "实测缺少成员时关闭、条件齐全时开启" : "核对没有正式机会入口",
      row.talent_ids.join("/")+"；"+(live ? "6–18岁且在学，无额外数值叠加" : "待绑定真实动作"));
  });
  return rows;
})()`,context);
assert.equal(rows.filter(row=>row[0]==="天赋").length,120);
assert.equal(rows.filter(row=>row[0]==="性格挑战").length,30);
assert.equal(rows.filter(row=>row[0]==="组合").length,20);
const headers=["类别","ID","名称","已入库","已展示","已绑定行动","已启用","测试证据","备注"];
const csv=values=>values.map(value=>`"${String(value).replace(/"/g,'""')}"`).join(",");
process.stdout.write("\ufeff"+[headers,...rows].map(csv).join("\r\n")+"\r\n");
