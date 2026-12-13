import test from 'node:test'
import assert from 'node:assert/strict'
import {LifeCoordinator} from '../engine/life.js'
import {draw} from '../domain/draw.js'
export const origin={name:'小梅',gender:'女',region:'山东兖州',birthYear:1960,family:'工人家庭',seed:54,talents:draw(54).slice(0,3).map(t=>t.id),profile:'B',wish:''}
export async function game(){
 const db=new Map()
 const store={load:async id=>structuredClone(db.get(id)),save:async s=>db.set(s.lifeId,structuredClone(s))}
 const run=new LifeCoordinator(store)
 const state=()=>db.get('one')
 const act=(type,payload={})=>run.dispatch({lifeId:'one',commandId:crypto.randomUUID(),expectedRevision:state()?.revision||0,type,payload})
 await act('CREATE',origin)
 return {run,store,state,act}
}
test('七步起点和年度恢复',async()=>{
 const {state,act,store}=await game()
 assert.equal(state().person.talents.length,3)
 for(let i=0;i<8;i++)await act('NEXT')
 assert.equal((await store.load('one')).year,1961)
})
test('重放与冲突',async()=>{
 const {run,state}=await game()
 const c={lifeId:'one',expectedRevision:1,commandId:'next',type:'NEXT'}
 assert.deepEqual(await run.dispatch(c),await run.dispatch(c))
 await assert.rejects(run.dispatch({...c,payload:{x:1}}),/CONFLICTING/)
 assert.equal(state().revision,2)
})
test('PAY-QA / PAY-QB · 受信分期和跨年重放',async()=>{
 const {state,act}=await game()
 await assert.rejects(act('WORK'))
 const s=state()
 s.job={id:'qa',start:'1-1'}
 s.rules['WAGE-DUE']=100
 await act('WORK')
 const [a,b]=state().installments.map(i=>({paymentInstanceId:i.paymentInstanceId}))
 const receipt=await act('PAY',a)
 for(let i=0;i<8;i++)await act('NEXT')
 const before=structuredClone(state())
 assert.deepEqual(await act('PAY',a),receipt)
 assert.deepEqual(state(),before)
 await assert.rejects(act('PAY',{...b,amount:60}))
 await assert.rejects(act('PAY',{paymentInstanceId:'fake'}))
 await act('PAY',b)
 assert.equal(state().obligations[0].amountPaid,80)
 assert.equal(state().accounts.personal,90)
 assert.equal(state().accounts.employer,920)
 state().payrollMode='legacy_annual'
 await assert.rejects(act('NEXT'),/UNKNOWN_VERSION/)
})
