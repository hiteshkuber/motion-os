
const safe=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const muscles=['Chest','Lats','Upper back','Lower back','Shoulders','Biceps','Triceps','Forearms','Quads','Hamstrings','Glutes','Calves','Abs','Obliques','Traps','Adductors','Abductors','Neck']
const targets=['0 4 6','0 4 6','0 4','0 6 4','10 3 9 14','1 5','2 1 5','1 5','2 1 5','8 10 12','8 10','8 10','9 10 3','9','8','11','10 9','4 6','4 14','4 2','5 7','5 7','6','6 0','12','12','13 12']
const base=names.map((name,id)=>{
 let [p,...secondary]=targets[id].split(' ').map(i=>muscles[i])
 return {id,name,primary:[p],secondary,group:Object.keys(groups).find(g=>groups[g].includes(name))}
})
data.custom??=[]
const catalog=()=>[...data.custom,...base]
const exercise=id=>base[id]||data.custom.find(x=>x.id===id)
const titleOf=id=>exercise(id)?.name||'Custom exercise'
function publish(x){window.Phone?.exercise(x.id,x.name,x.primary.map(m=>muscles.indexOf(m)).join(","))}
data.custom.forEach(publish)
function library(){
 $('filters').innerHTML=['All','Custom',...Object.keys(groups)].map(g=>`<button class="${filter===g?'on':''}" onclick="filter=this.textContent;library()">${g}</button>`).join('')
 $('list').innerHTML=catalog().filter(x=>(filter==='All'||filter===x.group)&&[x.name,...x.primary,...x.secondary].join(' ').toLowerCase().includes($('query').value.trim().toLowerCase())).map(x=>`<button class="row item" onclick="entry(${x.id})"><span>${safe(x.name)}<em>${x.primary.join(', ')}${x.secondary.length?' · '+x.secondary.join(', '):''}</em></span><b>＋</b></button>`).join('')||'<p>No matching exercises</p>'
}
function createExercise(){
 show('New exercise',`<form id=newEx><input required maxlength=48 placeholder="Exercise name" name=title>${['Primary','Secondary'].map(g=>`<fieldset><legend>${g} muscles</legend>${muscles.map(m=>`<label><input type=checkbox name=${g} value="${m}"> ${m}</label>`).join('')}</fieldset>`).join('')}<p role=alert id=problem></p><button>Save exercise</button></form>`)
 $('newEx').onchange=e=>{
  if(e.target.checked)for(const box of $('newEx').querySelectorAll('input:checked'))if(box!==e.target&&box.value===e.target.value)box.checked=false
 }
 $('newEx').onsubmit=e=>{
  e.preventDefault()
  const f=new FormData(e.target),name=f.get('title').trim(),primary=f.getAll('Primary'),secondary=f.getAll('Secondary')
  if(!name||!primary.length||catalog().some(x=>x.name.toLowerCase()===name.toLowerCase())){
   $('problem').textContent='Choose a unique name and at least one primary muscle.';return
  }
  let id
  do{id=1000+Math.floor(Math.random()*2e9)}while(exercise(id))
  const x={name,id,primary,secondary,group:'Custom'}
  data.custom.unshift(x);save();publish(x);filter='All';$('query').value='';library();$('modal').close()
 }
}
function tab(stats){
 $('health').hidden=true
 $('healthTab').classList.remove('on')
 window.scrollTo(0,0)
 $('recovery').hidden=true;$('recover').classList.remove('on')
 $('training').hidden=stats;$('insights').hidden=!stats
 $('stats').classList.toggle('on',stats);$('train').classList.toggle('on',!stats)
 if(stats)analytics()
}
tab(false)
const date=t=>new Date(t).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})
const day=t=>{const d=new Date(t);return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000}
const local=d=>{const t=new Date(d*86400000);return new Date(t.getUTCFullYear(),t.getUTCMonth(),t.getUTCDate()).getTime()}
const fmt=n=>n.toLocaleString(undefined,{maximumFractionDigits:1})
const sum=(arr,f)=>arr.reduce((a,x)=>a+f(x),0)
const max=(arr,f)=>arr.reduce((a,x)=>Math.max(a,f(x)),0)
const metrics={'Workouts':a=>a.length,'Volume (kg)':a=>sum(a,total),'Sets':a=>sum(a,x=>x.sets.length),'Reps':a=>sum(a,x=>sum(x.sets,y=>y.r)),'Minutes':a=>sum(a,x=>(x.end-x.id)/60000),'Calories':a=>sum(a,x=>x.m?.kcal||0),'Peak bpm':a=>max(a,x=>x.m?.peak||0)}
const lifts={'Heaviest (kg)':a=>max(a,x=>x.w),'Est. 1RM (kg)':a=>max(a,x=>x.r>12?0:x.r===1?x.w:x.w*(1+x.r/30)),'Best set (kg)':a=>max(a,x=>x.r*x.w),'Volume (kg)':a=>sum(a,x=>x.r*x.w),'Most reps':a=>max(a,x=>x.r),'Total reps':a=>sum(a,x=>x.r),'Sets':a=>a.length}
let muscleKey='Chest'
let year=new Date().getFullYear(),range=28,metric='Volume (kg)',lift='Heaviest (kg)',focusId,bodyKey='Weight (kg)'
function options(obj,selected){return Object.keys(obj).map(k=>`<option ${k===selected?'selected':''}>${k}</option>`).join('')}
function cards(obj){return '<section>'+Object.entries(obj).map(([k,v])=>`<div>${k}<b>${v}</b></div>`).join('')+'</section>'}
function chart(id,points){
 if(!points.length)return '<p>No entries in this period.</p>'
 let high=max(points,p=>p[1])||1
 return `<div class=chart>${points.map(([label,v])=>`<button aria-label="${label} · ${fmt(v)}" onclick="$('${id}').textContent=this.ariaLabel||this.getAttribute('aria-label')" style="height:${Math.max(4,100*v/high)}%;opacity:${v?1:.2}"></button>`).join('')}</div><p id="${id}">${points.at(-1)[0]} · ${fmt(points.at(-1)[1])}</p>`
}
function calendar(all){
 const start=day(new Date(year,0,1)),end=day(new Date(year+1,0,1)),today=day(Date.now()),offset=(new Date(year,0,1).getDay()+6)%7
 const daily={}
 for(const a of all)(daily[day(a.id)]??=[]).push(a)
 let grid='<span></span>'.repeat(offset),active=0
 for(let d=start;d<end;d++){
  const n=sum(daily[d]||[],a=>a.sets.length)
  if(n)active++
  const color=d>today?'#f5f6f3':!n?'#e4ebe4':n<5?'#b3ed86':n<10?'#73cb72':n<20?'#359c54':'#11583c'
  grid+=`<button aria-label="${date(local(d))}, ${n} sets" onclick="dailyView(${d})" style="background:${color}" ${d>today?'disabled':''}></button>`
 }
 return `<div class=card><div class=row><h3>${active} active days</h3><div><button onclick="year--;analytics()">‹</button>${year}<button ${year>=new Date().getFullYear()?'disabled':''} onclick="year++;analytics()">›</button></div></div><div class=heat id=heat><div style="min-width:640px"><div class=months>${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ').map(m=>'<span>'+m+'</span>').join('')}</div><div class=grid>${grid}</div></div></div><p>Mon – Sun · Darker green means more sets. Tap a day for details.</p></div>`
}
function dailyView(d){
 show(date(local(d)),data.past.filter(a=>day(a.id)===d).map(a=>`<p>${duration(a)} · ${fmt(total(a))} kg</p>${rows(a,false)}`).join('')||'<p>Rest day</p>')
}


function analytics(){
 const all=data.past.filter(x=>x.end&&x.sets.length).sort((a,b)=>a.id-b.id)
 const today=day(Date.now()),first=range?today-range+1:day(all[0]?.id||Date.now())
 const selected=all.filter(a=>day(a.id)>=first),sets=selected.flatMap(a=>a.sets)
 const weeks=new Set(all.map(a=>Math.floor((day(a.id)+3)/7)))
 let streak=0,w=Math.floor((today+3)/7)
 if(!weeks.has(w))w--
 while(weeks.has(w--))streak++
 let points=[],step=Math.max(7,7*Math.ceil((today-first+1)/182))
 for(let d=first;d<=today;d+=step){
  let a=selected.filter(x=>day(x.id)>=d&&day(x.id)<d+step)
  points.push(['From '+date(local(d)),metrics[metric](a)])
 }
 const muscleWeeks=[]
 for(let d=first-(first+3)%7;d<=today;d+=7){
  const direct=selected.filter(a=>day(a.id)>=d&&day(a.id)<d+7).flatMap(a=>a.sets).filter(x=>exercise(x.n)?.primary.includes(muscleKey))
  muscleWeeks.push(['Week of '+date(local(d)),direct.length])
 }
 const counts=muscles.map(m=>[m,...['primary','secondary'].map(k=>sets.filter(x=>exercise(x.n)?.[k].includes(m)).length)]).filter(a=>a[1]+a[2]).sort((a,b)=>b[1]-a[1])
 const top=max(counts,a=>a[1]+a[2])
 const used=[...new Set(all.flatMap(a=>a.sets.map(x=>x.n)))]
 focusId??=used[0]??0
 let history=selected.map(a=>[date(a.id),a.sets.filter(x=>x.n===focusId)]).filter(a=>a[1].length)
 const monthly=day(new Date(new Date().getFullYear(),new Date().getMonth(),1))
 const month=all.filter(x=>day(x.id)>=monthly)
 const prior=all.filter(x=>day(x.id)<monthly&&day(x.id)>=day(new Date(new Date().getFullYear(),new Date().getMonth()-1,1)))
 const body=data.body||[]
 const prs=[]
 const record=new Map()
 for(const a of all){
  const byExercise=new Set(a.sets.map(x=>x.n))
  for(const n of byExercise){
   const highest=max(a.sets.filter(x=>x.n===n),x=>x.w)
   if(highest>(record.get(n)||0)){
    if(day(a.id)>=first)prs.unshift([date(a.id),titleOf(n),highest])
    record.set(n,highest)
   }
  }
 }
 const previous=all.filter(x=>day(x.id)>=first-(today-first+1)&&day(x.id)<first)
 const compare=metrics[metric](previous)
 const best=Object.fromEntries(Object.entries(lifts).map(([k,f])=>[k,fmt(max(history,a=>f(a[1])))]))
 const ranked=catalog().map(x=>[x.name,selected.filter(a=>a.sets.some(y=>y.n===x.id)).length]).filter(a=>a[1]).sort((a,b)=>b[1]-a[1]).slice(0,5)
 const sensor=selected.some(x=>x.m?.kcal||x.m?.peak)
 $('insights').innerHTML=`<div class=row><h2>Consistency</h2><b>${streak} week streak</b></div>
 ${calendar(all)}
 <div class=card><h3>Monthly report</h3><p>This month · ${month.length} workouts · ${fmt(sum(month,total))} kg</p><p>Last month · ${prior.length} workouts · ${fmt(sum(prior,total))} kg</p></div>
 <div class=row><h2>Training</h2><select onchange="range=+this.value;analytics()">${[7,28,84,365,0].map(n=>`<option value="${n}" ${range===n?'selected':''}>${n?n+' days':'All time'}</option>`).join('')}</select></div>
 ${cards({...Object.fromEntries(Object.entries(metrics).slice(0,sensor?7:5).map(([k,f])=>[k,fmt(f(selected))])),'Avg min':selected.length?fmt(metrics.Minutes(selected)/selected.length):'—','Exercises':new Set(sets.map(x=>x.n)).size})}
 ${sensor?'<p>Calories and peak heart rate use available watch readings only.</p>':''}
 <div class=card><div class=row><h3>${step===7?'Weekly':step/7+'-week'} trend</h3><select onchange="metric=this.value;analytics()">${options(metrics,metric)}</select></div>
 ${chart('trainingPoint',points)}
 ${range&&compare?`<p>${fmt(100*(metrics[metric](selected)/compare-1))}% vs previous ${range} days</p>`:''}</div>
 <div class=card><h3>Muscle distribution</h3><p>Primary · Secondary sets</p><br>
 ${counts.map(([m,p,s])=>`<div class=row><b>${m}</b>${p} · ${s}</div><div class=bar><div style="width:${100*p/top}%"></div><div style="width:${100*s/top}%"></div></div>`).join('')||'<p>Log a set to see your distribution.</p>'}
 <p>Each targeted muscle gets one count per set.</p></div>
 <div class=card><div class=row><h3>Weekly primary sets</h3><select onchange="muscleKey=this.value;analytics()">${options(Object.fromEntries(muscles.map(m=>[m,1])),muscleKey)}</select></div>${chart('musclePoint',muscleWeeks)}</div>
 <div class=card><h3>Most trained</h3>${ranked.map(([n,v])=>`<p>${safe(n)} · ${v} sessions</p>`).join('')||'<p>No exercises logged.</p>'}</div>
 <div class=card><h3>Weight records · ${prs.length}</h3>${prs.slice(0,5).map(([d,name,w])=>`<p>${safe(name)} · <b>${fmt(w)} kg</b><br>${d}</p>`).join('')||'<p>No new weight records in this period.</p>'}<p>Includes your first weighted set for each exercise.</p></div>
 <h2>Exercise progress</h2><div class=card><div class=row><select id=exerciseSelect onchange="focusId=+this.value;analytics()">${catalog().map(x=>`<option value="${x.id}" ${x.id===focusId?'selected':''}>${safe(x.name)}</option>`).join('')}</select><select onchange="lift=this.value;analytics()">${options(lifts,lift)}</select></div>
 ${chart('exercisePoint',history.map(([d,a])=>[d,lifts[lift](a)]))}
 <p>Estimated 1RM uses the Epley formula for 2–12 reps or a recorded single. Zero means no eligible load.</p></div>
 <h3>Session records in this period</h3>${cards(best)}
 <div class=card><div class=row><h3>Measurements</h3><button onclick="measure()">＋ Log</button></div><select onchange="bodyKey=this.value;analytics()">${options(measures,bodyKey)}</select>
 ${chart('measurementPoint',body.filter(x=>x.key===bodyKey&&day(x.id)>=first).map(x=>[date(x.id),x.value]))}</div>`
 $('heat').scrollLeft=year===new Date().getFullYear()?Math.max(0,Math.floor((today-day(new Date(year,0,1)))/7)*12-$('heat').clientWidth+50):0
}
const measures={'Weight (kg)':1,'Body fat (%)':1,'Waist (cm)':1,'Chest (cm)':1,'Hips (cm)':1,'Biceps (cm)':1,'Thigh (cm)':1,'Calf (cm)':1,'Neck (cm)':1,'Shoulders (cm)':1}
function measure(){
 show('Measurement',`<form id=bodyForm><select name=kind>${options(measures,bodyKey)}</select><input type=number required min=.1 max=1000 step=.01 placeholder="Value" name=amount><button>Save measurement</button></form>`)
 $('bodyForm').onsubmit=e=>{
  e.preventDefault()
  bodyKey=e.target.kind.value
  let value=+e.target.amount.value
  if(bodyKey.includes('%')&&value>100)return
  ;(data.body??=[]).push({id:Date.now(),key:bodyKey,value})
  save();$('modal').close();analytics()
 }
}
