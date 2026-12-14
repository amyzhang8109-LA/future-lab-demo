import {LifeCoordinator} from "../engine/life.js"
import {randomLife} from "../domain/base.js"
import {trial} from "./cases.js"
import {ts,ranks} from "../domain/atlas.js"
import {routes} from "../domain/routes.js"
import {choices} from "../domain/activity.js"
export function defaults(id){
 const t=ts[id],a=routes[id]?.action
 const age=Math.max(t.age[0],t.legacy[0],["craft","research"].includes(a)?18:8)
 return {age,birth:1980,rank:"uncommon"}
}
export async function run(id,options=defaults(id),on=true,key="trial"){
 const t=ts[id],{age,birth,rank}=options
 if(!t||!Number.isInteger(age)||age<0||age>75||!ranks.includes(rank)||birth+age>2030)throw Error("请核对年龄、等级和年份，试玩上限为2030年")
 let state
 const g={get:()=>structuredClone(state)}
 const engine=new LifeCoordinator({load:async()=>g.get(),save:async s=>{if(g.fail)throw Error("IO_FAILURE");state=structuredClone(s)}})
 g.call=(type,payload={},commandId="run"+(state?.revision||0),expectedRevision=state?.revision||0)=>engine.dispatch({type,payload,lifeId:key,commandId,expectedRevision})
 await g.call("CREATE",{...randomLife(15),birthYear:birth,startAge:Math.min(18,age),name:"小禾"})
 state.person.talents=[]
 while(state.year<birth+age)await g.call("YEAR",{period:state.year})
 if(age===18&&["research","craft"].includes(routes[id]?.action)){
 const offer=await trial(g,routes[id].action==="craft"?"job":"school")
 await g.call("ACCEPT",{id:offer.id});await g.call("REPORT",{id:offer.id})
 }
 state.qaOnly=true;state.lab008=id
 const level=id.startsWith('L')?'legendary':rank
 state.person.talents=on?[{id,name:t.name,rank:level,grade:"测试 · "+["普通","优质","稀有","史诗","传奇"][ranks.indexOf(level)]}]:[]
 g.do=(action=routes[id]?.action)=>g.call("ACTIVITY",{id:action,period:state.year})
 g.year=()=>g.call("YEAR",{period:state.year})
 return g
}
export async function compare(id,opt){
 const rows=[]
 for(const on of [false,true]){
 const g=await run(id,opt,on),s=g.get(),x=choices(s).find(x=>x.id===routes[id]?.action)
 if(!x||x.reason)throw Error(x?.reason||"该档没有匹配的基础行动")
 const r=await g.do()
 rows.push({life:s.lifeId,year:s.year,id:r.id,action:x.name,time:r.detail.time,base:r.detail.growth?.base,extra:r.detail.growth?.bonus,track:r.detail.track||[],before:r.detail.change.before,after:r.detail.change.after})
 }
 return rows
}
