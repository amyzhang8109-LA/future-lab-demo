/* Dual Core V1: data-driven, opt-in overlays on existing eligible activities. */
var DUAL_DRAFT_KEY = "life-dual-draft-v1";
var DUAL_RANKS = ["common", "uncommon", "rare", "epic", "legendary"];
var DUAL_RANK_NAMES = ["普通", "优秀", "稀有", "史诗", "传奇"];
var DUAL_ACTIONS = {
  study: {channel:"growth_multiplier", tags:["study","focus","general_learning","habit","memory","persistence"]},
  math: {channel:"growth_multiplier", tags:["math","problem_solving"]},
  reading: {channel:"growth_multiplier", tags:["reading"]},
  meet: {channel:"opportunity_weight", tags:["meet","rapport","introduction","resources","observation","humor"]},
  contact: {channel:"growth_multiplier", tags:["listening","loyalty","care"]},
  painting: {channel:"growth_multiplier", tags:["painting"]},
  sports: {channel:"growth_multiplier", tags:["sports","endurance"]},
  language: {channel:"growth_multiplier", tags:["language"]},
  music: {channel:"growth_multiplier", tags:["music"]},
  dance: {channel:"growth_multiplier", tags:["dance","balance","flexibility"]},
  coding: {channel:"growth_multiplier", tags:["technology","digital"]},
  robotics: {channel:"growth_multiplier", tags:["technology","engineering","experiment","invention"]},
  calligraphy: {channel:"growth_multiplier", tags:["culture","precision","patience"]},
  basketball: {channel:"growth_multiplier", tags:["teamwork","reaction"]},
  martial: {channel:"growth_multiplier", tags:["reaction","strength"]}
};
var DUAL_ACTION_LABELS = {study:"年度学习",math:"数学练习",reading:"阅读",
  meet:"结识资源型人脉",contact:"联系已有朋友",painting:"绘画班经验",sports:"体育班经验",
  language:"英语班练习",music:"音乐练习",dance:"舞蹈练习",coding:"编程班练习",robotics:"机器人班练习",
  calligraphy:"书法练习",basketball:"篮球班训练",martial:"跆拳道班训练"};
var DUAL_COURSE_PRACTICE = Object.freeze({
  english:"language",oral_english:"language",choir:"music",piano:"music",electronic_organ:"music",
  dance:"dance",programming:"coding",robotics:"robotics",calligraphy:"calligraphy",
  basketball:"basketball",taekwondo:"martial"
});

function dualCoursePractice(course){
  var action=DUAL_COURSE_PRACTICE[course.key];
  if(!action || !dualFromLife()) return;
  var definition=INTEREST_CLASS_DB.find(function(entry){return entry.key===course.key;});
  if(!definition || curYear<definition.years[0] || curYear>definition.years[1] ||
     !definition.regions.includes(life.region)) return;
  var gain=dualGrowth(action,"course-"+course.key,1)-1;
  if(!gain) return;
  if(["music","dance","calligraphy"].includes(action)) life.artTalent=(life.artTalent||0)+gain;
  else life.studyEffort=(life.studyEffort||0)+gain;
}
var DUAL_TALENTS = Object.create(null);
var DUAL_CHALLENGES = Object.create(null);
var DUAL_AWAKENINGS = Object.create(null);
DUAL_DB.talents.forEach(function(row){ DUAL_TALENTS[row.id]=row; });
DUAL_DB.challenges.forEach(function(row){ DUAL_CHALLENGES[row.id]=row; });
DUAL_DB.awakening.forEach(function(row){ DUAL_AWAKENINGS[row.talent_id]=row; });

function dualHash(text){
  var hash = 2166136261, input = String(text);
  for(var i=0;i<input.length;i++) hash = Math.imul(hash ^ input.charCodeAt(i),16777619);
  return hash >>> 0;
}

function dualRandom(seed){
  var word = dualHash(seed) || 1;
  return function(){
    word ^= word << 13; word ^= word >>> 17; word ^= word << 5;
    return (word >>> 0) / 4294967296;
  };
}

function dualRoot(item){ return item.base_talent_id || item.id; }

function dualMapped(tag, channel){
  return Object.keys(DUAL_ACTIONS).some(function(key){
    var entry = DUAL_ACTIONS[key];
    return (!channel || entry.channel === channel) && entry.tags.indexOf(tag) >= 0;
  });
}

function dualRarity(random){
  var weights = DUAL_DB.rules.rarity_weights;
  var total = DUAL_RANKS.reduce(function(n,rank){ return n+weights[rank]; },0);
  var roll = random()*total;
  return DUAL_RANKS.find(function(rank){ roll-=weights[rank]; return roll < 0; }) || "legendary";
}

function dualCards(random,count,source,excluded){
  var used = new Set(excluded || []), cards = [];
  for(var i=0;i<count;i++){
    var rank = dualRarity(random);
    var special = rank === "legendary" && random() < DUAL_DB.rules.special_share_within_legendary;
    var all = source.filter(function(item){return !used.has(dualRoot(item));});
    var pool = all.filter(function(item){return special ? item.rarity_fixed === "legendary" : !item.rarity_fixed;});
    if(!pool.length && rank === "legendary") pool = all;
    if(!pool.length) break;
    var item = pool[Math.floor(random()*pool.length)];
    used.add(dualRoot(item));
    cards.push({id:item.id,rank:item.rarity_fixed || rank});
  }
  return cards;
}

function dualImplemented(row){
  return dualMapped(row.activity_tag,row.effect_channel) && dualMapped(row.effect_scope,row.effect_channel);
}

function dualDraftFor(seed){
  var birth = DUAL_DB.talents.filter(function(item){return item.draw_eligible && item.kind !== "acquired" && dualImplemented(item);});
  return {version:1,seed:String(seed),offers:dualCards(dualRandom(seed+"|birth"),DUAL_DB.rules.candidate_count,birth),selected:[]};
}

function dualPlan(draft){
  var active = draft.offers.filter(function(card){return draft.selected.indexOf(card.id) >= 0;});
  var used = active.map(function(card){return dualRoot(DUAL_TALENTS[card.id]);});
  var hiddenRandom = dualRandom(draft.seed+"|hidden");
  var range = DUAL_DB.rules.hidden_count;
  var hidden = dualCards(hiddenRandom,range[0]+Math.floor(hiddenRandom()*(range[1]-range[0]+1)),
    DUAL_DB.talents.filter(function(item){return item.hidden_eligible && item.kind !== "acquired" &&
      dualImplemented(item);}),used);
  var challengeRandom = dualRandom(draft.seed+"|challenge");
  var limit = DUAL_DB.rules.challenge_count;
  var pool = DUAL_DB.challenges.filter(function(row){return dualMapped(row.activity_tag);});
  var challenges = [];
  for(var i=limit[0]+Math.floor(challengeRandom()*(limit[1]-limit[0]+1));i>0;i--){
    var row = pool.splice(Math.floor(challengeRandom()*pool.length),1)[0];
    challenges.push({id:row.id,severity:row.initial_severity,progress:0});
  }
  return {version:1,seed:draft.seed,offers:draft.offers,active:active,hidden:hidden,challenges:challenges,
    awakened:[],mastered:[],acquired:[],counts:{},years:{},updates:[]};
}

function dualFromLife(){
  var state = life && life.dualCore;
  if(!state || state.version !== 1 ||
     !["active","hidden","acquired","challenges","awakened","mastered","updates"].every(function(key){return Array.isArray(state[key]);}) ||
     !state.counts || !state.years) return null;
  return state;
}

function dualActive(state){
  return state.active.concat(state.acquired,state.hidden.filter(function(card){return state.awakened.indexOf(card.id)>=0;}));
}

function dualEligible(row,age){
  return row && age >= row.min_age && (row.max_age == null || age<=row.max_age);
}

function dualBonusGroups(state,action,age){
  var rule = DUAL_ACTIONS[action];
  if(!state || !rule) return {values:[],cards:[],cap:0};
  var growth = rule.channel === "growth_multiplier";
  var params = DUAL_DB.rules, ranks = growth ? params.rank_growth_bonus : params.rank_opportunity_bonus;
  var groups = Object.create(null), winners=Object.create(null);
  dualActive(state).forEach(function(card){
    var row = DUAL_TALENTS[card.id];
    if(!dualEligible(row,age) || row.effect_channel !== rule.channel || rule.tags.indexOf(row.effect_scope)<0) return;
    var amount = ranks[DUAL_RANKS.indexOf(card.rank)] || 0;
    if(amount>(groups[row.stack_group] || 0)){
      groups[row.stack_group]=amount;
      winners[row.stack_group]={id:card.id,amount:amount};
    }
  });
  return {values:Object.values(groups),cards:Object.values(winners),cap:growth ? params.caps.growth_bonus : params.caps.opportunity_bonus};
}

function dualBonus(state,action,age){
  var group = dualBonusGroups(state,action,age);
  return Math.min(group.cap,group.values.reduce(function(sum,bonus){return sum+bonus;},0));
}

// Experiment uses the same eligible entries, grouping and cap as the live game.
function dualExperimentalBonus(state,action,age,decay){
  if(!Number.isFinite(decay) || decay<0 || decay>1) throw new RangeError("decay must be between 0 and 1");
  var group = dualBonusGroups(state,action,age);
  var weighted = group.values.sort(function(a,b){return b-a;}).reduce(function(sum,bonus,index){
    return sum+bonus*Math.pow(decay,index);
  },0);
  return Math.min(group.cap,weighted);
}

function dualPenalty(state,action,age){
  var rule = DUAL_ACTIONS[action], worst = 0;
  if(!state || !rule) return 0;
  state.challenges.forEach(function(entry){
    var row = DUAL_CHALLENGES[entry.id];
    if(dualEligible(row,age) && rule.tags.indexOf(row.activity_tag)>=0)
      worst = Math.min(worst,entry.severity*row.penalty_per_level);
  });
  return worst;
}

function dualReport(state,type,title,talentId){
  var story = type === "天赋觉醒" ? dualBatchAwakeningStory(talentId) : null;
  var item = {year:curYear,type:type,title:title};
  if(story) item.storyTitle = story.title;
  state.updates.push(item);
  if(state.updates.length>60) state.updates.shift();
  if(V3.on && V3.built){
    v3Emit({title:type,headline:story ? story.title : title,summary:story ? story.body : curYear+" 年",category:"achievement",presentationLevel:4,
      kind:"talent-awakening",sceneId:V3.scene || "home",effectType:"talent-awakening"});
  }
}

function dualSettle(state,action,id,age,year){
  var rule = DUAL_ACTIONS[action];
  if(!state || !rule || !id || !Number.isInteger(year)) return false;
  var bucket = state.years[year] || (state.years[year]={});
  var unique = action+"|"+id;
  if(Object.prototype.hasOwnProperty.call(bucket,unique)) return false;
  bucket[unique]=1;
  rule.tags.forEach(function(tag){
    if(!state.counts[tag]) state.counts[tag]=[];
    state.counts[tag].push(age);
  });
  function reached(row){
    var template = DUAL_AWAKENINGS[row.id], condition = template && template.condition;
    if(!condition || !dualEligible(row,age) || age<condition.min_age) return false;
    return (state.counts[condition.activity_tag] || []).filter(function(x){return dualEligible(row,x) && x>=condition.min_age;}).length
      >= condition.successful_distinct_actions;
  }
  state.hidden.forEach(function(card){
    var row = DUAL_TALENTS[card.id];
    if(!row || state.awakened.indexOf(card.id)>=0 || rule.tags.indexOf(row.activity_tag)<0 || !reached(row)) return;
    state.awakened.push(card.id);
    dualReport(state,"天赋觉醒",row.name,row.id);
  });
  state.active.forEach(function(card){
    var row = DUAL_TALENTS[card.id];
    if(row && state.mastered.indexOf(card.id)<0 && rule.tags.indexOf(row.activity_tag)>=0 && reached(row)) state.mastered.push(card.id);
  });
  DUAL_DB.talents.forEach(function(row){
    if(row.kind!=="acquired" || rule.tags.indexOf(row.activity_tag)<0 || !dualMapped(row.activity_tag,row.effect_channel) ||
       state.acquired.some(function(card){return card.id===row.id;}) || !reached(row)) return;
    state.acquired.push({id:row.id,rank:"common"});
    dualReport(state,"后天特质",row.name);
  });
  state.challenges.forEach(function(entry){
    var row = DUAL_CHALLENGES[entry.id];
    if(!entry.severity || !dualEligible(row,age) || rule.tags.indexOf(row.activity_tag)<0) return;
    entry.progress++;
    if(entry.progress >= row.improve_after_distinct_actions){
      entry.progress=0;
      entry.severity--;
      dualReport(state,"挑战改善",row.name+(entry.severity ? " · 剩余 " + entry.severity + " 级" : " · 已解除"));
    }
  });
  return true;
}

function dualGrowth(action,id,base){
  var state = dualFromLife();
  if(!state || base<=0) return base;
  var effect=dualBonusGroups(state,action,life.age);
  var bonus=Math.min(effect.cap,effect.values.reduce(function(sum,value){return sum+value;},0));
  var penalty=dualPenalty(state,action,life.age);
  if(!dualSettle(state,action,id,life.age,curYear)) return base;
  var result=Math.max(0,base*(1+(bonus+penalty)));
  if(typeof v51Trace !== "undefined" && v51Trace && bonus>0){
    var remaining=bonus;
    var applied=effect.cards.flatMap(function(card){
      var amount=Math.min(remaining,card.amount);
      remaining-=amount;
      return amount>0 ? [{id:card.id,amount:amount}] : [];
    });
    v51Trace.push({action:action,channel:V51_EFFECT_CHANNELS.growth_multiplier,cards:applied,
      base:base,bonus:bonus,penalty:penalty,result:result});
  }
  return result;
}

function dualStudyAction(choice){
  if(choice.dualActivity) return choice.dualActivity;
  if(/书摊|课外书|图书馆/.test(choice.text)) return "reading";
  return "study";
}

function dualCourseAction(course){
  if(course.key === "aoshu") return "math";
  if(course.key === "painting") return "painting";
  if(course.tree === "sport") return "sports";
  return "";
}

function dualFriendWeight(friend){
  var state = dualFromLife();
  if(!state || life.age < (friend.minAge || 0) || !/资源|贵人|地位/.test(friend.type)) return friend.weight;
  return friend.weight * (1+dualBonus(state,"meet",life.age)+dualPenalty(state,"meet",life.age));
}

function dualCombo(tag){
  var state = dualFromLife();
  if(!state) return false;
  var earned = new Set(state.awakened.concat(state.mastered));
  return DUAL_DB.combinations.some(function(combo){
    return combo.unlock_tag === tag && combo.extra_numeric_bonus === 0 && combo.talent_ids.every(function(id){return earned.has(id);});
  });
}

function dualNpcTalent(person){
  var state = dualFromLife();
  if(!state || person.alive === false || person.exposed) return null;
  if(!person.dualTalent){
    var random = dualRandom(state.seed+"|npc|"+person.id);
    var pool = DUAL_DB.talents.filter(function(row){return row.draw_eligible && row.kind !== "acquired" && dualImplemented(row);});
    person.dualTalent = {card:dualCards(random,1,pool)[0],xp:0,lastYear:null};
  }
  return person.dualTalent;
}

function dualNpcAdvance(person,year){
  var progress = dualNpcTalent(person);
  if(!progress) return;
  var state = dualFromLife(), row = DUAL_TALENTS[progress.card.id];
  if(progress.lastYear !== null && year <= progress.lastYear || !dualEligible(row,person.age)) return;
  var rng = dualRandom(state.seed+"|npc-growth|"+person.id+"|"+year);
  progress.lastYear = year;
  progress.xp += 1+Math.floor(rng()*3);
}

var dualDraft = null;
var dualEnabled = false;

function dualSaveDraft(){
  try{ localStorage.setItem(DUAL_DRAFT_KEY,JSON.stringify({enabled:dualEnabled,draft:dualDraft})); }catch(e){}
}

function dualLoadDraft(){
  try{
    var cached = JSON.parse(localStorage.getItem(DUAL_DRAFT_KEY) || "null");
    if(!cached){ dualDraft=null; dualEnabled=false; return; }
    var d = cached.draft;
    if(d && d.version===1 && Array.isArray(d.selected)){
      var fresh = dualDraftFor(d.seed);
      if(Array.isArray(d.offers) && d.offers.length===DUAL_DB.rules.candidate_count &&
         d.offers.every(function(card){
           var row=card && DUAL_TALENTS[card.id];
           return row && row.draw_eligible && dualImplemented(row) && DUAL_RANKS.includes(card.rank) &&
             (!row.rarity_fixed || row.rarity_fixed===card.rank);
         }) && new Set(d.offers.map(function(card){return dualRoot(DUAL_TALENTS[card.id]);})).size===d.offers.length){
        fresh.offers=d.offers.map(function(card){return {id:card.id,rank:card.rank};});
      }
      fresh.selected = Array.from(new Set(d.selected.filter(function(id){return fresh.offers.some(function(c){return c.id===id;});})))
        .slice(0,DUAL_DB.rules.choose_count);
      dualDraft = fresh;
    }
    dualEnabled = cached.enabled === true;
  }catch(e){}
}

function dualPickSeed(){
  var desired = $("seedInput");
  var seed = desired && String(desired.value || "").trim();
  if(seed) return seed;
  if(typeof crypto !== "undefined" && crypto.getRandomValues){
    var word = new Uint32Array(1);
    crypto.getRandomValues(word);
    return "draft-"+word[0];
  }
  return "draft-"+Date.now();
}

function dualDraw(){
  if(!dualDraft){ dualDraft = dualDraftFor(dualPickSeed()); dualSaveDraft(); }
  dualRenderSetup();
}

function dualToggleSelection(id){
  if(!dualDraft || !dualDraft.offers.some(function(card){return card.id===id;})) return;
  var selected = dualDraft.selected, index = selected.indexOf(id);
  if(index >= 0) selected.splice(index,1);
  else if(selected.length<DUAL_DB.rules.choose_count) selected.push(id);
  dualSaveDraft();
  dualRenderSetup();
}

function dualCardElement(card,interactive,selected){
  var item = DUAL_TALENTS[card.id];
  if(!item) return v3El("div","dual-card","未识别的天赋");
  var cardEl = v3El(interactive ? "button" : "div","dual-card rank-"+card.rank);
  var rank = DUAL_RANK_NAMES[DUAL_RANKS.indexOf(card.rank)] + (item.rarity_fixed ? " · 特殊" : "");
  cardEl.appendChild(v3El("small",null,rank));
  cardEl.appendChild(v3El("strong",null,item.name));
  var actions = Object.keys(DUAL_ACTIONS).filter(function(action){
    var rule = DUAL_ACTIONS[action];
    return rule.channel === item.effect_channel && rule.tags.indexOf(item.effect_scope)>=0;
  });
  var opportunity = item.effect_channel === "opportunity_weight";
  var bonus = (opportunity ? DUAL_DB.rules.rank_opportunity_bonus : DUAL_DB.rules.rank_growth_bonus)[DUAL_RANKS.indexOf(card.rank)];
  var description = actions.map(function(action){return DUAL_ACTION_LABELS[action];}).join("、");
  cardEl.appendChild(v3El("span",null,description
    ? item.min_age+" 岁起 · "+description+" · "+(opportunity ? "权重" : "成长")+" +"+Math.round(bonus*100)+"%"
    : "效果待接入"));
  if(interactive){
    cardEl.type = "button";
    cardEl.setAttribute("aria-pressed",selected ? "true" : "false");
    cardEl.onclick = function(){ dualToggleSelection(card.id); };
  }
  return cardEl;
}

function dualRenderSetup(){
  var host = $("dualSetup");
  if(!host || typeof document.readyState !== "string") return;
  var grid = $("dualOffers");
  var former = document.activeElement;
  var focused = former && former.dataset.dualCard;
  grid.innerHTML = "";
  if(dualDraft) dualDraft.offers.forEach(function(card){
    var element = dualCardElement(card,true,dualDraft.selected.indexOf(card.id)>=0);
    element.dataset.dualCard=card.id;
    grid.appendChild(element);
    if(focused === card.id) element.focus({preventScroll:true});
  });
  if(dualDraft){
    var selected = dualDraft.selected.length, total = DUAL_DB.rules.choose_count;
    $("dualCount").textContent = "已选 "+selected+" / "+total+
      (selected<total ? " · 再选 "+(total-selected)+" 张即可开启人生" : " · 可以开启这一生");
  }
  checkStartReady();
}

function dualReady(){
  return !dualEnabled || dualDraft && dualDraft.selected.length === DUAL_DB.rules.choose_count;
}

function dualCommit(){
  if(!dualEnabled){ delete life.dualCore; return; }
  life.talent="";
  life.dualCore=dualPlan(dualDraft);
}

function dualPaintGrowth(panel){
  var state = dualFromLife();
  if(!state) return;
  var sec = v3Sec("天赋与性格挑战");
  var grid = v3El("div","dual-grid");
  dualActive(state).forEach(function(card){ grid.appendChild(dualCardElement(card,false,false)); });
  sec.appendChild(grid);
  var dormant = state.hidden.length-state.awakened.length;
  if(dormant) sec.appendChild(v3El("p","dual-note","未觉醒的隐藏天赋：" + dormant + " 项"));
  state.challenges.forEach(function(entry){
    var row = DUAL_CHALLENGES[entry.id];
    if(!row) return;
    var title = entry.severity ? "等级 " + entry.severity : "已解除";
    var status = !dualMapped(row.activity_tag) ? "改善行动待接入"
      : entry.severity ? row.mitigation_action+" · "+entry.progress+"/"+row.improve_after_distinct_actions : "已完成改善";
    v3Kv(sec,row.name+" · "+title,status);
  });
  if(dualCombo("study_math")) sec.appendChild(v3El("p","dual-note","组合机会已解锁：进阶学习。仅在符合年代和学段时出现在年度选项。"));
  state.updates.slice(-5).reverse().forEach(function(item){
    sec.appendChild(v3El("p","dual-note",item.year+"年 · "+item.type+" · "+item.title+(item.storyTitle ? " · "+item.storyTitle : "")));
  });
  panel.appendChild(sec);
}
