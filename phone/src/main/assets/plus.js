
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
 return `<div class=card><div class=row><h3>${active} active days</h3><div><button aria-label="Previous year" onclick="year--;analytics()">‹</button>${year}<button ${year>=new Date().getFullYear()?'disabled':''} aria-label="Next year" onclick="year++;analytics()">›</button></div></div><div class=heat id=heat><div style="min-width:640px"><div class=months>${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ').map(m=>'<span>'+m+'</span>').join('')}</div><div class=grid>${grid}</div></div></div><p>Mon – Sun · Darker green means more sets. Tap a day for details.</p></div>`
}
function dailyView(d){
 show(date(local(d)),data.past.filter(a=>a.end&&a.sets.length&&day(a.id)===d).map(a=>`<button class="row item" onclick="$('modal').close();review(${a.id})"><span>${safe(sessionName(a))}<em>${duration(a)} · ${fmt(total(a))} kg</em></span>Review ›</button>${rows(a,false)}`).join('')||'<p>Rest day</p>')
}


const measures={'Weight (kg)':1,'Body fat (%)':1,'Waist (cm)':1,'Chest (cm)':1,'Hips (cm)':1,'Biceps (cm)':1,'Thigh (cm)':1,'Calf (cm)':1,'Neck (cm)':1,'Shoulders (cm)':1}
function measure(){
 show('Measurement',`<form id=bodyForm><select name=kind>${options(measures,bodyKey)}</select><input type=number required min=.1 max=1000 step=.01 placeholder="Value" name=amount><button>Save measurement</button></form>`)
 $('bodyForm').oninput=()=>$('bodyForm').amount.setCustomValidity('')
 $('bodyForm').onsubmit=e=>{
  e.preventDefault()
  bodyKey=e.target.kind.value
  let value=+e.target.amount.value
  if(bodyKey.includes('%')&&value>100){e.target.amount.setCustomValidity('Enter a percentage up to 100.');e.target.amount.reportValidity();return}
  ;(data.body??=[]).push({id:Date.now(),key:bodyKey,value})
  save();$('modal').close();analytics()
 }
}
