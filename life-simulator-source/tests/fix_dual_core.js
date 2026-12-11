const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const { makeContext, code } = require('./life_ui');
const ctx = vm.createContext(makeContext());
vm.runInContext(code, ctx);
const run = input => vm.runInContext(input, ctx);
const parse = input => JSON.parse(run(`JSON.stringify(${input})`));
assert.deepEqual(parse('[DUAL_DB.talents.length,DUAL_DB.challenges.length,DUAL_DB.combinations.length,DUAL_DB.awakening.length]'), [120,30,20,120]);
assert.doesNotMatch(code, /CN_1950_01|WORLD_1950_01|候选行动/);

const sample = parse(`(function(){
  var ranks={}, special=0, total=0;
  for(var i=0;i<4000;i++){
    var d=dualDraftFor("draw-"+i);
    if(d.offers.length!==6 || new Set(d.offers.map(c=>dualRoot(DUAL_TALENTS[c.id]))).size!==6 ||
      d.offers.some(c=>DUAL_TALENTS[c.id].kind==="acquired")) throw Error("invalid offer at "+i);
    d.offers.forEach(c=>{ranks[c.rank]=(ranks[c.rank]||0)+1;total++;if(DUAL_TALENTS[c.id].rarity_fixed)special++;});
  }
  return {ranks,special,total};
})()`);
for (const [rank, pct] of Object.entries({common:45,uncommon:30,rare:17,epic:7,legendary:1})) {
  assert(Math.abs(sample.ranks[rank]/sample.total*100-pct) < (rank==='legendary' ? 0.25 : 1.4));
}
assert(Math.abs(sample.special/sample.ranks.legendary-0.5) < 0.13);
assert.deepEqual(parse('dualDraftFor("persist")'),parse('dualDraftFor("persist")'));
run(`dualEnabled=true; dualDraft=dualDraftFor("persist"); dualDraft.selected=dualDraft.offers.slice(0,3).map(c=>c.id); dualSaveDraft();`);
const savedDraft = parse('dualDraft');
assert(run('dualReady()'));
run('dualDraft=null; dualEnabled=false; dualLoadDraft();');
assert.deepEqual(parse('dualDraft'),savedDraft);
run('dualDraft.selected.pop()');
assert.equal(run('dualReady()'),false);

run(`dualLoadDraft(); dualCommit(); curYear=2000; life.age=15;
  var state=dualFromLife(); state.active=[]; state.hidden=[{id:"T001",rank:"epic"}];
  state.challenges=[{id:"C001",severity:1,progress:0}]; state.acquired=[];`);
assert.equal(run('dualBonus(state,"study",life.age)'),0);
assert.equal(run('dualBonus(state,"math",life.age)'),0);
assert.equal(run('dualGrowth("study","one",100)'),97);
assert.equal(run('dualGrowth("study","one",100)'),100);
assert.equal(run('state.challenges[0].progress'),1);
assert(run('dualSettle(state,"study","two",15,2000)'));
assert(run('dualSettle(state,"study","three",15,2001)'));
assert.deepEqual(parse('state.awakened'),['T001']);
assert.equal(run('state.challenges[0].severity'),0);
assert(run('dualBonus(state,"study",15)') >= 0.15);
assert.equal(run('dualBonus(state,"study",5)'),0);
assert(run('state.acquired.length && state.acquired.every(c=>DUAL_TALENTS[c.id].kind==="acquired")'));
run("state.acquired=[];");
run(`state.active=[{id:"T007",rank:"legendary"},{id:"T010",rank:"legendary"},{id:"L001",rank:"legendary"}];`);
assert.equal(run('dualBonus(state,"study",15)'),0.25);
assert.equal(run('dualBonus(state,"study",5)'),0);
run(`state.active=[{id:"L001",rank:"legendary"}];`);
assert.equal(run('dualBonus(state,"study",15)'),0.20);
run(`state.active=[{id:"T021",rank:"legendary"},{id:"T024",rank:"legendary"},{id:"L009",rank:"legendary"}];`);
assert.equal(run('dualBonus(state,"meet",15)'),0.35);
assert.equal(run('dualFriendWeight({type:"资源",minAge:16,weight:100})'),100);
assert.equal(run('dualFriendWeight({type:"资源",minAge:15,weight:100})'),135);
assert.equal(run('dualFriendWeight({type:"普通",minAge:15,weight:100})'),100);

run('state.awakened=["T001"]; state.mastered=[];');
assert.equal(run('dualCombo("study_math")'),false);
run('state.mastered=["T003"];');
assert.equal(run('dualCombo("study_math")'),true);
assert.equal(run('dualCombo("technology_business")'),false);
const rng = parse('rngSnapshot()');
run(`var npc={id:32,age:40,alive:true}, other={id:33,age:40,alive:true};
  dualNpcAdvance(npc,2000); dualNpcAdvance(other,2000);`);
const first = parse('npc.dualTalent');
assert(first.xp > 0);
run('dualNpcAdvance(npc,2000);');
assert.deepEqual(parse('npc.dualTalent'),first);
run('dualNpcAdvance(npc,2001);');
assert(run('npc.dualTalent.xp > other.dualTalent.xp || npc.dualTalent.xp > 1'));
assert.notEqual(run('npc.dualTalent'),run('other.dualTalent'));
assert.deepEqual(parse('rngSnapshot()'),rng);
run('saveGame(true);');
const save = run('localStorage.getItem(SAVE_KEY)');
assert(save.includes('"dualCore"'));
assert(save.includes('"awakened":["T001"]'));
run('delete life.dualCore; life.talent="人见人爱";');
assert.equal(run('dualFromLife()'),null);
assert.equal(run('dualGrowth("study","same",100)'),100);
assert.equal(run('life.talent'),'人见人爱');
assert.deepEqual(parse('rngSnapshot()'),rng);
assert.match(fs.readFileSync('assets/dual-core/review.html','utf8'),/CN_1950_01/);
console.log('PASS dual core', sample);
