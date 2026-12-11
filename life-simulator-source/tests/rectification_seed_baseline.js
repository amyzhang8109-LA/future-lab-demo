const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const {createHash}=require("node:crypto");
const assert=require("node:assert/strict");
const {makeContext,installUiDriver,code}=require("./life_ui");
const result={};
for(const year of [1955,1980,2005]) for(const optIn of [false,true]){
  const c=makeContext();
  c.Math=Object.create(Math);
  c.Date=class extends Date {
    constructor(...args){super(...(args.length ? args : [2026,11,8]));}
    static now(){return 1796576400000;}
  };
  vm.createContext(c);
  vm.runInContext(code,c);
  installUiDriver(c,"first");
  vm.runInContext(`Date.now=()=>1796576400000;Math.random=()=>rnd();seedRandom(20261206);V3.on=true;
    Object.assign(build,{birthYear:"${year}",family:"中产",era:yearToEra(${year}),region:"二线城市",
      gender:"女",talent:"人见人爱",rebirth:"0"});
    if(${optIn}) { dualEnabled=true;dualDraft=dualDraftFor("compare-${year}");
      dualDraft.selected=dualDraft.offers.slice(0,3).map(card=>card.id); }
    confirmStart();`,c);
  const states=[];
  for(let step=0;step<1000;step++){
    const snap=vm.runInContext("JSON.stringify({life,year:curYear,rng:rngSnapshot(),archive:loadArchive()})",c);
    states.push(createHash("sha256").update(snap).digest("hex"));
    if(vm.runInContext("life.ended",c)) break;
    assert(vm.runInContext("__drive(1)",c),`stalled at ${year}/${step}`);
  }
  assert(vm.runInContext("life.ended && loadArchive().length===1",c));
  result[year+"/"+optIn]=states;
  console.log(year,optIn,states.length-1,"步，结局及归档完成");
}
const legacy=JSON.parse(fs.readFileSync(path.join(__dirname,"baseline-v4-rectification.json"),"utf8"));
for(const key of Object.keys(result).filter(id=>id.endsWith("/false"))) assert.deepEqual(result[key],legacy[key],key);
const target=path.join(__dirname,"baseline-v5-reviewed-talents.json");
if(process.argv.includes("--record")) fs.writeFileSync(target,JSON.stringify(result,null,2)+"\n");
else {
  assert.deepEqual(result,JSON.parse(fs.readFileSync(target,"utf8")));
  console.log("PASS 旧模式原始基线及新版天赋扩展后的固定种子基线");
}
