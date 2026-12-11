const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {makeContext, installUiDriver, code} = require('./life_ui');
const v1 = fs.readFileSync(process.argv[2] || require('node:path').join(__dirname, 'baseline-v1.fixture'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
function initialize(script,year,optIn) {
  const ctx=makeContext();
  ctx.Math=Object.create(Math);
  ctx.Date=class extends Date { static now(){return 1796576400000;} };
  vm.createContext(ctx);
  vm.runInContext(script,ctx);
  installUiDriver(ctx,'first');
  vm.runInContext(`
    Date.now = function(){ return 1796576400000; }; Math.random = function(){ return rnd(); };
    seedRandom(20261206);
    V3.on = true;
    Object.assign(build,{birthYear:"${year}",family:"中产",era:yearToEra(${year}),region:"二线城市",gender:"女",
      talent:"人见人爱", rebirth:"0"});
    if(${optIn}){
      dualEnabled=true; dualDraft=dualDraftFor("compare-${year}");
      dualDraft.selected=dualDraft.offers.slice(0,3).map(card=>card.id);
    }
    confirmStart();
  `,ctx);
  return ctx;
}
for(const year of [1955,1980,2005]) for(const optIn of [false,true]){
  const first=initialize(v1,year,optIn), second=initialize(code,year,optIn);
  const snap='JSON.stringify({life,year:curYear,rng:rngSnapshot(),archive:loadArchive()})';
  let step=0;
  for(;step<1000;step++){
    assert.equal(vm.runInContext(snap,second),vm.runInContext(snap,first),`${year} ${optIn} step ${step}`);
    if(vm.runInContext('life.ended',second)) break;
    for(const c of [first,second]) assert(vm.runInContext('__drive(1)',c));
  }
  assert(vm.runInContext('life.ended && loadArchive().length===1',second));
  console.log(year,optIn?'双核心 V1 天赋':'旧天赋',step,'步状态、随机源、档案逐步一致');
}
