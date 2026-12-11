const vm = require('node:vm');
const assert = require('node:assert/strict');
const { makeContext, installUiDriver, code } = require('./life_ui');
for (const year of [1955, 1980, 2005]) {
  const ctx = vm.createContext(makeContext());
  vm.runInContext(code, ctx);
  installUiDriver(ctx, 'first');
  const result = JSON.parse(vm.runInContext(`
    seedRandom(20261206);
    V3.on=true;
    Object.assign(build,{birthYear:"${year}",family:"中产",era:yearToEra(${year}),
      region:"二线城市",gender:"女",rebirth:"0"});
    dualEnabled=true;
    dualDraft=dualDraftFor("${year}-first-run");
    dualDraft.selected=dualDraft.offers.slice(0,3).map(c=>c.id);
    confirmStart();
    var steps=0;
    while(!life.ended && steps<1500 && __drive(1)) steps++;
    JSON.stringify({steps,ended:life.ended,age:life.age,archive:loadArchive().length,
      active:life.dualCore.active.length,npcTalents:life.network.filter(x=>x.dualTalent).length})
  `, ctx));
  assert(result.ended && result.archive === 1 && result.active === 3 && result.npcTalents > 0);
  console.log(year, result);
}
