import {LifeCoordinator,phases} from '../engine/life.js'
import {BrowserStore} from '../storage/db.js'
import {draw} from '../domain/draw.js'
const db=await new BrowserStore().open(),engine=new LifeCoordinator(db),main=document.querySelector('main')
let s,draft,step=0,tab='人生',busy=false
function add(tag,text='',parent=main){const e=document.createElement(tag);e.textContent=text;parent.append(e);return e}
function button(label,fn,parent=main){const e=add('button',label,parent);e.onclick=async()=>{try{await fn()}catch(err){alert(err.message)}};return e}
async function act(type,payload={}){
 if(busy)return
 busy=true
 try{
 const lifeId=s?.lifeId||crypto.randomUUID()
 await engine.dispatch({type,payload,lifeId,commandId:crypto.randomUUID(),expectedRevision:s?.revision||0})
 s=await db.load(lifeId);render()
 }finally{busy=false}
}
async function home(){
 s=null;tab='人生';main.replaceChildren();add('h1','人生模拟器')
 button('开启新人生',()=>{step=0;draft={birthYear:1960,region:'山东兖州',name:'',gender:'',family:'工人家庭',profile:'B',wish:'',seed:crypto.getRandomValues(new Uint32Array(1))[0],talents:[]};wizard()})
 for(const id of await db.read()){
 const life=await db.load(id)
 button('继续 · '+life.person.name+' · '+life.year+'年',()=>{s=life;render()})
 }
}
function wizard(){
 main.replaceChildren();add('small','第 '+(step+1)+' / 7 步')
 add('h2',['出生年代','出生地域','你是谁？','家庭起点','六选三 · 你的天赋','人生愿望（选填）','准备出发'][step])
 function input(key,label){
 const field=add('input');field.placeholder=label;field.value=draft[key];field.maxLength=50;field.oninput=()=>draft[key]=field.value.trim()
 }
 if(step===0)add('p','1960 年 · 新的开始')
 if(step===1)add('p',draft.region)
 if(step===2){input('name','姓名');input('gender','性别或称呼')}
 if(step===3){input('family','家庭背景');add('p','开发设置 · 模拟参数');const select=add('select');for(const k of ['A','B','C'])add('option',k,select);select.value=draft.profile;select.onchange=()=>draft.profile=select.value}
 if(step===4)for(const t of draw(draft.seed)){
 const ids=draft.talents,on=ids.includes(t.id)
 button((on?'✓ ':'')+t.name+' · '+t.grade,()=>{if(on)ids.splice(ids.indexOf(t.id),1);else if(ids.length<3)ids.push(t.id);wizard()})
 }
 if(step===5)input('wish','写下一个心愿')
 if(step===6)add('p',[draft.name,draft.region,draft.family,draft.wish].join(' · '))
 button('取消',home)
 if(step)button('上一步',()=>{step--;wizard()})
 button(step===6?'开启这一生':'下一步',()=>{
 if(step===2&&(!draft.name||!draft.gender)||step===3&&!draft.family||step===4&&draft.talents.length!==3)throw Error('请完成本步选择')
 if(step===6)return act('CREATE',draft)
 step++;wizard()
 })
}
function render(){
 main.replaceChildren();button('存档',home);add('h1',s.person.name+' · '+s.year+'年')
 add('p',phases[s.phase]);button('继续',()=>act('NEXT'))
}
home()
