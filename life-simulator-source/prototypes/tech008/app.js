let s,selected=null,busy=false;
const $=id=>document.getElementById(id),panel=$('panel'),life=$('life');
function node(parent,tag,text){const e=document.createElement(tag);e.textContent=text;parent.append(e);return e}
function btn(parent,text,fn,cls=''){const e=node(parent,'button',text);e.onclick=fn;e.className=cls;return e}
async function load(){s=await (await fetch('/state')).json();render()}
async function send(action,params={}){
 if(busy)return;busy=true;
 try{const res=await fetch('/cmd',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({cmd:crypto.randomUUID(),rev:s.revision,action,params})});const reply=await res.json();await load();$('notice').textContent=res.ok?'':reply}
 finally{busy=false}
}
const kinds={match:'面试三消',logic:'升学 · 数字逻辑',memory:'学习 · 记忆翻牌',promotion:'晋升 · 数字考核'};
function choice(label,options){const l=node(panel,'label',label),e=node(l,'select','');for(const [v,t] of options){const o=node(e,'option',t);o.value=v}return e}
function render(){
 panel.replaceChildren();life.replaceChildren();$('year').textContent=(1986+s.year)+'年';$('profile').textContent='应聘人 · 基础资格'+(s.qualified?'符合':'不足')+' ｜ 已完成工作任务 '+s.tasks.length;
 $('prep').textContent=s.preparation;$('prepare').onclick=()=>send('prepare',{text:$('intent').value});
 const c=s.c;
 if(!c||c.status==='closed'){
 if(c){node(panel,'h2',({PASS:'挑战通过',WAITLIST:'进入候补',FAIL:'本次未通过',ABANDON:'已放弃'})[c.outcome]);node(panel,'p',c.normalizedScore+' / 100 分 · 回执 '+c.commitReceiptId);const op=s.opportunities[c.opportunityInstanceId];node(panel,'p',c.reason||(op?'已取得机会，可查看后续行动。':c.outcome==='WAITLIST'?'等待后续机会。':'可调查、训练或推进下一年。'));if(op?.kind==='match'&&op.status==='offer_eligible')btn(panel,'接受岗位',()=>send('accept',{op:c.opportunityInstanceId}),'primary')}
 node(panel,'h2','选择考核');const k=choice('项目',Object.entries(kinds)),l=choice('门槛',[['普通技术岗位','普通技术 · 80分通过 / 60分候补'],['基础岗位','基础 · 65 / 45'],['竞争岗位','竞争 · 90 / 75']]);
 const label=node(panel,'label','免计时模式 '),check=node(label,'input','');check.type='checkbox';
 btn(panel,'开始挑战',()=>send('start',{kind:k.value,level:l.value,timed:!check.checked}),'primary');
 }else{
 const play=(a,p={})=>send(a,{...p,instance:c.challengeInstanceId});node(panel,'h2',kinds[c.minigameType]);const high={'普通技术岗位':80,'基础岗位':65,'竞争岗位':90}[c.level];
 node(panel,'p',c.level+' · '+high+' 分通过');const factor={match:2,memory:25,logic:20,promotion:20}[c.minigameType];node(panel,'strong','当前 '+Math.min(100,c.rawScore*factor)+' 分');node(panel,'span','').id='clock';
 if(c.minigameType==='match'){
 node(panel,'p','每消除一个零件得 2 分，上限 100。已交换 '+c.moves+' / 10 次。');const b=node(panel,'div','');b.id='board';
 c.board.forEach((color,i)=>{const symbols=['●','◆','✚','▲','✦'];const e=btn(b,symbols[color],()=>{if(selected===null){selected=i;render();document.querySelectorAll('.tile')[i].focus()}else{const j=selected;selected=null;play('move',{i:j,j:i})}},'tile'+(selected===i?' selected':'')+(c.lastHint.includes(i)?' hinted':''));e.setAttribute('aria-label','第'+(Math.floor(i/6)+1)+'行第'+(i%6+1)+'列 '+symbols[color]);e.style.setProperty('--bg',['#eab791','#b9d8bc','#a5c9d4','#e0c88e','#cdc2dc'][color])});btn(panel,'提示（'+c.hints+'）',()=>play('hint'))
 }else if(c.minigameType==='memory'){
 node(panel,'p','找出四对相同图案，每对 25 分。');c.deck.forEach((v,i)=>{btn(panel,v===null?'？':['花','月','山','水'][v],()=>play('flip',{i})).disabled=c.pairs.includes(i)})
 }else if(c.moves<5){const x=c.sequence*(c.moves+3);node(panel,'p','补全等差数列：'+(x-2*c.sequence)+'、'+(x-c.sequence)+'、？');for(const v of [x-1,x,x+1].sort((a,b)=>(a*(c.moves+2)%7)-(b*(c.moves+2)%7)))btn(panel,String(v),()=>play('answer',{value:v}))}
 btn(panel,'提交成绩',()=>play('finish'),'primary');btn(panel,'放弃本次',()=>play('abandon'));clock()
 }
 node(life,'p','个人现金 '+s.cash.person+' · 技能 '+s.skills+' · 欠薪 '+Object.values(s.payroll).reduce((n,b)=>n+b.due-b.paid,0));
 if(s.application==='accepted')btn(life,'到岗报到',()=>send('report'));if(s.application==='active'){btn(life,'完成车间任务',()=>send('work'));btn(life,'核算应付工资',()=>send('accrue'));for(const [task,b] of Object.entries(s.payroll))if(b.paid<b.due)btn(life,'领取工资（最多40）',()=>send('pay',{task,amount:Math.min(40,b.due-b.paid)}))}
 btn(life,'推进一年',()=>send('advance'));btn(life,'出门散步',()=>send('walk'));if(s.wallets[s.year]?.status==='发现')for(const choice of ['归还','交给值班室'])btn(life,choice,()=>send('wallet',{choice}));
 for(const row of s.journal.slice(-4))node(life,'p',row.receipt+' · '+row.kind+' · '+row.source+' → '+row.target+' '+row.amount)
}
function clock(){if($('clock'))$('clock').textContent=s.c.timed?' · 剩余 '+Math.max(0,s.c.deadline-Math.floor(Date.now()/1000))+' 秒':' · 免计时'}
setInterval(clock,500);load();
