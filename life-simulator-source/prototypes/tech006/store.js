// One QA life per database. All writers acquire the same readwrite scope.
export const name='tech006-FICTIONAL-QA-ONLY';
const stores=['snapshot','receipts','postings','evidence','rng','revision','commands','instances','backups','pointer'];
let connection;

function request(req){
  return new Promise((resolve,reject)=>{
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}
async function transaction(mode, operation){
  const tx=connection.transaction(stores,mode);
  const completed=new Promise((resolve,reject)=>{
    tx.oncomplete=resolve;
    tx.onabort=()=>reject(tx.error||new DOMException('transaction aborted','AbortError'));
  });
  const store=key=>tx.objectStore(key);
  try{
    const result=await operation(store,tx);
    await completed;
    return result;
  }catch(error){
    try{tx.abort();}catch{}
    await completed.catch(()=>{});
    throw error;
  }
}
export async function initialize(){
  const seed=await (await fetch('./seed.json')).json();
  const req=indexedDB.open(name);
  req.onupgradeneeded=()=>stores.forEach(key=>req.result.createObjectStore(key));
  connection=await request(req);
  connection.onversionchange=()=>connection.close();
  await transaction('readwrite',async store=>{
    if(await request(store('snapshot').get('current'))) return;
    for(const [k,v] of Object.entries({snapshot:seed,revision:seed.meta.revision,rng:seed.meta.rngState,pointer:null}))
      store(k).add(v,'current');
  });
}
export async function inspect(){
  return transaction('readonly',async store=>{
    const state={};
    for(const key of stores){
      state[key]=await request(['snapshot','revision','rng','pointer'].includes(key)?store(key).get('current'):store(key).getAll());
    }
    state.backups=state.backups.map(value=>value instanceof Uint8Array ? {probeBytes:value.byteLength} : value);
    return state;
  });
}
export async function commit(command, fault){
  const {id,instance,revision}=command;
  if(Object.keys(command).sort().join()!=='id,instance,revision'||typeof id!=='string'||!id||typeof instance!=='string'||!instance||!Number.isSafeInteger(revision)||revision<0)
    throw Error('invalid command');
  return transaction('readwrite',async store=>{
    const prior=await request(store('commands').get(id));
    if(prior){
      if(prior.instance!==instance||prior.revision!==revision)throw Error('command conflict');
      return request(store('receipts').get(prior.receipt));
    }
    if(await request(store('instances').get(instance)))throw Error('business duplicate');
    const s=await request(store('snapshot').get('current'));
    if(s.meta.revision!==revision)throw Error('revision conflict');
    const debit=s.accounts.find(a=>a.id==='personal'), credit=s.accounts.find(a=>a.id==='company');
    if(debit.closing<1)throw Error('insufficient funds');
    debit.closing--;credit.closing++;
    const time=++s.meta.clockCursor;
    const rid='receipt-'+id;
    const receipt={id:rid,commandId:id,actionInstanceId:instance,actionId:'ACT058',actorId:'p',targetId:null,
      expectedRevision:revision,stage:'completed',time,cost:1,eligibility:'met',sourceHandler:'fixture.ACT058',parentId:s.receipts.at(-1)?.id??null};
    const posting={id:'fee-'+id,receiptId:rid,source:'personal',target:'company',amount:1,kind:'tuition',instrumentId:null};
    const practice={id:'practice-'+id,actorId:'p',start:time-1,end:time};
    const evidence={id:'evidence-'+id,receiptId:rid,activityId:practice.id,subtype:'completed_health_practice',start:practice.start,end:time,ruleVersion:s.meta.rulesVersion};
    s.practices.push(practice);s.evidence.push(evidence);s.receipts.push(receipt);s.journal.push(posting);s.outbox.push(rid);
    let progress=s.growth.find(g=>g.id==='course-progress');
    if(!progress){
      progress={id:'course-progress',actorId:'p',ruleId:'T080',kind:'acquired',effective:false,awakened:false,progress:0,legacy:false,evidenceIds:[]};
      s.growth.push(progress);
    }
    progress.progress++;progress.evidenceIds.push(evidence.id);
    s.meta.revision++;s.meta.rngState=(Math.imul(1664525,s.meta.rngState)+1013904223)>>>0;
    store('receipts').add(receipt,rid);store('postings').add(posting,posting.id);store('evidence').add(evidence,evidence.id);
    store('commands').add({instance,revision,receipt:rid},id);store('instances').add(rid,instance);
    for(const [key,value] of Object.entries({snapshot:s,rng:s.meta.rngState,revision:s.meta.revision}))store(key).put(value,'current');
    // QA-only hooks run after all normal writes reached the transaction.
    await request(store('revision').get('current'));
    if(fault==='abort')throw Error('injected abort');
    if(fault==='quota'){
      const bytes=new Uint8Array(24*1024*1024);
      for(let i=0;i<bytes.length;i+=65536)crypto.getRandomValues(bytes.subarray(i,i+65536));
      await request(store('backups').add(bytes,'quota-probe-'+id));
    }
    if(fault==='close'){
      window.pendingClose=true;
      const hold=()=>{const r=store('revision').get('current');r.onsuccess=hold;};
      hold();
    }
    return receipt;
  });
}
export async function preview(raw){
  const original=JSON.parse(raw);
  if(original.version!==3||!original.life||typeof original.life.education!=='string')throw Error('unsupported legacy');
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
  return {hash:Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join(''),credential:original.life.education};
}
export async function backup(raw,fail=false){
  const p=await preview(raw);
  await transaction('readwrite',async store=>{
    const existing=await request(store('backups').get(p.hash));
    if(existing!==undefined && existing!==raw)throw Error('hash conflict');
    const s=await request(store('snapshot').get('current'));
    if(!s.migration.some(m=>m.originalSHA256===p.hash)){
      // The pointer selects a read-only backup, not an active V6 gameplay save.
      s.migration.push({id:p.hash,originalRef:'backups/'+p.hash,originalSHA256:p.hash,oldVersion:3,legacyCredential:p.credential});
    }
    store('backups').put(raw,p.hash);store('snapshot').put(s,'current');
    store('pointer').put(p.hash,'current');
    await request(store('pointer').get('current'));
    if(fail)throw Error('injected migration failure');
  });
  return p;
}
export function close(){connection.close();}
