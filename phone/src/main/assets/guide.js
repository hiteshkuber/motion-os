// A plan belongs to a single workout. Recompute progress from the log so
// late watch sets, corrections and deletions all move the guide correctly.
function copyRoutine(plan){
 return {name:plan.name,version:plan.version||0,steps:plan.steps.map(({n,c,r,skip})=>({n,c,r,skip:!!skip}))}
}
function restFor(n){
 if([0,1,4,5,6,7,8,9,10,12,16,17,23].includes(n))return 120
 if([2,11,13,14,15,18,19,20,21,22,24,25,26].includes(n))return 60
 return 90
}
function automatic(a){return !!a.plan&&(a.rest?.auto??!a.rest?.stamp)}
function guideState(a){
 const byLift=new Map()
 for(const x of a.sets){
  if(!byLift.has(x.n))byLift.set(x.n,[])
  byLift.get(x.n).push(x)
 }
 const steps=a.plan.steps.map((x,index)=>{
  const logged=byLift.get(x.n)||[],done=logged.length
  return {...x,index,done,last:logged.at(-1),left:x.skip?0:Math.max(0,x.c-done),
   seconds:automatic(a)?restFor(x.n):a.rest?.seconds??90}
 })
 const queue=steps.filter(x=>x.left)
 const remaining=sum(steps,x=>x.left),completed=sum(steps,x=>Math.min(x.done,x.c))
 const seconds=sum(queue,x=>x.left*(45+x.seconds))-(queue.at(-1)?.seconds||0)
 return {steps,queue,remaining,completed,seconds,current:queue[0]}
}
function lastResult(n){
 const prior=data.past.find(a=>a.end&&a.sets.some(x=>x.n===n))
 return prior?.sets.filter(x=>x.n===n).at(-1)
}
function setLabel(x){
 return (x.w?nice(x.w)+' kg':'Bodyweight')+' × '+x.r
}
function prefill(x){
 const prior=lastResult(x.n)
 return x.last||prior||{w:0,r:x.r}
}
function guideTime(){
 const el=$('finishTime')
 if(!el||!s?.plan)return
 const now=Date.now(),ready=Math.max(now,s.rest?.until||0)
 el.textContent='Est. finish '+new Date(ready+Number(el.dataset.seconds)*1000).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})
}
function renderGuide(){
 const {current:x,steps,queue,seconds,completed,remaining}=guideState(s)
 const skipped=steps.filter(v=>v.skip&&v.done<v.c).length
 const title='<div class="row guideTitle"><b>'+safe(s.plan.name)+'</b><button onclick="managePlan()">Adjust</button></div>'
 const progress='<div class=guideProgress>'+steps.map(v=>'<div class="'+(v.skip?'bypassed':'')+'"><div style="width:'+Math.min(100,v.done/v.c*100)+'%"></div></div>').join('')+'</div>'
 const next=queue[1]
 let action
 if(x){
  const last=lastResult(x.n),value=prefill(x)
  const tip=!x.done&&progression(data.past,x.n,x,s.id)
  const suggested=tip&&(tip.w!==value.w||tip.r!==value.r)
  action=`<div class="row guideSet"><small>SET ${x.done+1} OF ${x.c} · ${x.r} REPS</small><em id=finishTime data-seconds="${seconds}"></em></div>
  <h2>${safe(titleOf(x.n))}</h2>
  <button id=changeLoad onclick="entry(${x.n})">${setLabel(value)} <span>Edit</span></button>
  <p>${last?'Last time · '+setLabel(last):'Target · '+x.r+' reps'} · ${x.seconds?x.seconds+'s rest':'Rest off'}</p>
  ${suggested?'<button class=guideTip onclick="entry('+x.n+')">'+tip.reason+' · '+setLabel(tip)+' ›</button>':''}
  <div class="row guideActions"><button id=logNext onclick="quickSet(${s.id},${x.n},${x.done})">${x.last||last?'Log set':'Set weight & log'}</button><button onclick="adjustStep(${x.index},'skip')">Skip</button></div>
  <div class="row guideFoot"><span>${next?'Next · '+safe(titleOf(next.n)):'Last exercise'}</span><span>${completed} / ${completed+remaining} sets</span></div>`
 }else{
  action='<h2>'+(skipped?'End of queue':'Routine complete!')+'</h2><p>'+completed+' sets logged'+(skipped?' · '+skipped+' skipped exercises':'')+'</p><button id=logNext onclick="$(\'toggle\').click()">Finish workout</button>'
 }
 $('plans').innerHTML='<div class=guide>'+title+progress+action+'</div>'+
 '<div class="row queueTitle"><b>Workout order</b><em>'+queue.length+' left</em></div><div class=card>'+
 steps.map(v=>'<button class="item row" onclick="entry('+v.n+',undefined,true)"><span>'+safe(titleOf(v.n))+'<em>'+v.c+' sets · '+v.r+' reps</em></span>'+(v.done>=v.c?'✓ ':v.skip?'Skipped · ':'')+v.done+' / '+v.c+'</button>').join('')+'</div>'
 guideTime()
}
function quickSet(id,n,done){
 if(s?.id!==id||!s.plan)return
 const x=guideState(s).current
 if(!x||x.n!==n||x.done!==done)return
 const prev=x.last||lastResult(n)
 if(!prev)return entry(n)
 addSets({n,w:prev.w,r:prev.r},1)
 render()
}
function addSets(x,count){
 for(let j=0;j<count;j++)s.sets.push({...x})
 const auto=automatic(s)
 updateRest(auto?restFor(x.n):s.rest?.seconds??90,!auto||!!guideState(s).remaining,auto)
}
let managingId
function managePlan(){
 if(!s?.plan)return
 managingId=s.id
 const {steps}=guideState(s)
 show('Adjust routine','<p>Only this workout changes. Logged sets stay in your history.</p><div id=adjustRows>'+steps.map((x,i)=>
 `<div class=adjustRow><b>${safe(titleOf(x.n))}</b> <em>${x.done} / ${x.c} sets</em>
 <div class=row><button aria-label="Move up" ${i?'':'disabled'} onclick="adjustStep(${i},'up')">↑</button><button aria-label="Move down" ${i===steps.length-1?'disabled':''} onclick="adjustStep(${i},'down')">↓</button>
 <button onclick="chooseSwap(${i})">Replace</button><button onclick="adjustStep(${i},'skip')">${x.skip?'Restore':'Skip'}</button></div></div>`
 ).join('')+'</div><button class=doneAdjust onclick="$(\'modal\').close()">Done</button>')
}
function chooseSwap(i){
 if(s?.id!==managingId||!s?.plan)return
 const x=guideState(s).steps[i]
 if(!x)return
 const options=catalog().filter(e=>!s.plan.steps.some(v=>v.n===e.id)).sort((a,b)=>a.name.localeCompare(b.name))
 show('Replace exercise',`<p>${safe(titleOf(x.n))} · ${Math.max(1,x.c-x.done)} replacement sets. Previous sets stay logged.</p>
 <select id=swapWith aria-label="Replacement exercise">${options.map(e=>'<option value="'+e.id+'">'+safe(e.name)+'</option>').join('')}</select>
 <button class=doneAdjust ${options.length?'':'disabled'} onclick="adjustStep(${i},'replace',+$('swapWith').value)">Replace</button>`)
}
function adjustStep(i,kind,n){
 if(!s?.plan||($('modal').open&&s.id!==managingId))return
 const p=copyRoutine(s.plan),xs=p.steps,x=xs[i]
 if(!x)return
 if(kind==='skip')x.skip=!x.skip
 else if(kind==='replace'){
  if(!exercise(n)||xs.some(v=>v.n===n))return
  xs[i]={n,r:x.r,c:Math.max(1,x.c-s.sets.filter(y=>y.n===x.n).length)}
 }else{
  const dest=i+(kind==='up'?-1:1)
  if(!xs[dest])return
  xs.splice(dest,0,xs.splice(i,1)[0])
 }
 p.version=Math.max(Date.now(),p.version+1)
 s.plan=p
 save();render()
 if($('modal').open)managePlan()
}

// Sync a library for watch-only starts. Active snapshots include the phone's
// count and highest merged watch key. The watch adds only newer local sets.
let bookSent='',guideSent='',syncStamp=0
function wearableStep(x,session){
 const prior=lastResult(x.n)
 const tip=progression(data.past,x.n,x,session)
 return {...x,rest:restFor(x.n),lastW:prior?.w,lastR:prior?.r,
  tip:tip?{w:tip.w,r:tip.r,reason:tip.reason,end:tip.end}:undefined}
}
function syncGuide(){
 const bridge=window.Phone
 if(!bridge)return
 if(bridge.guidebook){
  const json=JSON.stringify(data.plans.map(p=>({name:p.name,steps:p.steps.map(x=>wearableStep(x,0))})))
  if(json!==bookSent){bridge.guidebook(json);bookSent=json}
 }
 if(!s?.plan||!bridge.routine)return
 const plan=copyRoutine(s.plan)
 const state=guideState(s)
 const payload={...plan,id:s.id,covered:max(s.seen||[],k=>k),steps:plan.steps.map((x,i)=>{
  const row=state.steps[i]
  return {...wearableStep(x,s.id),done:row.done,recentW:row.last?.w,recentR:row.last?.r}
 })}
 const json=JSON.stringify(payload)
 if(json===guideSent)return
 syncStamp=Math.max(syncStamp+1,Date.now())
 bridge.routine(JSON.stringify({...payload,sync:syncStamp}))
 guideSent=json
}
