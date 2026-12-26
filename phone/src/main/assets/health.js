let lastSession
function toggleLibrary(){
 $('browserList').hidden=!$('browserList').hidden
 $('libraryToggle').setAttribute('aria-expanded',String(!$('browserList').hidden))
}
function trainingLayout(){
 $('liveMetrics').hidden=!s
 $('training').classList.toggle('idle',!s)
 if(s?.id!==lastSession){
  lastSession=s?.id
  $('browserList').hidden=!s
 }
 $('libraryToggle').setAttribute('aria-expanded',String(!$('browserList').hidden))
}
const healthPages=new Map()
const snapshots=JSON.parse(localStorage.getItem('motion.days')||'{}')
const dayKey=t=>{
 const d=new Date(t)
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
const healthDate=d=>dayKey(local(d))
let healthDay=day(Date.now()),page='Activity'
function pruneDays(){
 const cutoff=healthDate(day(Date.now())-29)
 for(const k in snapshots)if(k!=='status'&&k<cutoff)delete snapshots[k]
}
pruneDays()
let pendingHealth
function dailyUpdate(row){
 if(!row||!Number.isFinite(row.updated)||!(/^(status|\d{4}-\d\d-\d\d)$/.test(row.day)))return
 if(snapshots[row.day]?.updated>=row.updated)return
 snapshots[row.day]=row
 pruneDays()
 clearTimeout(pendingHealth)
 pendingHealth=setTimeout(()=>{
  try{localStorage.setItem('motion.days',JSON.stringify(snapshots))}
  catch{ $('healthError').hidden=false }
  if(!$('health').hidden)drawHealth()
 },150)
}
function openHealth(){
 tab(false)
 $('training').hidden=true
 $('train').classList.remove('on')
 $('healthTab').classList.add('on')
 $('health').hidden=false
 drawHealth()
}
function dayMove(delta){
 const today=day(Date.now())
 healthDay=Math.max(today-29,Math.min(today,healthDay+delta))
 drawHealth()
}
function drawHealth(){
 const today=day(Date.now())
 healthDay=Math.max(today-29,Math.min(today,healthDay))
 const key=healthDate(healthDay)
 const row=snapshots[key]||{}
 $('health').innerHTML='<div class=row><h2>Health</h2><button onclick="healthHelp()">Setup</button></div>'+
 '<div class=healthPages>'+Array.from(healthPages.keys(),name=>'<button class="'+(page===name?'on':'')+'" onclick="page=this.textContent;drawHealth()">'+name+'</button>').join('')+'</div>'+
 '<div class="row dayPicker"><button aria-label="Previous day" onclick="dayMove(-1)" '+(healthDay<=today-29?'disabled':'')+'>‹</button><button onclick="dayMove(30)">'+(today===healthDay?'Today · ':'')+date(local(healthDay))+'</button><button aria-label="Next day" onclick="dayMove(1)" '+(healthDay>=today?'disabled':'')+'>›</button></div>'+
 healthPages.get(page)(row,key)
}
function healthHelp(){
 show('Watch setup','<p>On the watch, open Motion OS → Health → Enable activity. Allow physical activity. You can turn it off in the same menu.</p><p>Wear OS sends readings in batches. Sync can take time. A dash means no reading. No Samsung Health login is needed. For daily pulse or sleep options, open Heart rate or Sleep under Health on your watch.</p><p>Daily snapshots use the watch’s local date and a rolling 30-day window. Workout history is kept separately. Turning tracking off stops new activity collection.</p>')
}
function activeMinutes(d){
 const row=snapshots[healthDate(d)]||{}
 const mins=new Set(Object.keys(row.moving||{}).map(Number))
 for(const a of data.past){
  if(!a.end || !a.sets.length)continue
  const start=Math.max(a.id,local(d)),end=Math.min(a.end,local(d+1))
  for(let m=Math.floor(start/60000);m<Math.floor(end/60000);m++)mins.add(m)
 }
 return mins.size||null
}
function healthBars(values){
 const peak=Math.max(1,...values.map(v=>v??0))
 return '<div class=healthBars>'+values.map((v,i)=>{
  const t=local(healthDay-6+i)
  return '<div><b>'+(v==null?'—':fmt(v))+'</b><div style="height:'+(v==null?2:Math.max(4,74*v/peak))+'px;background:'+(v==null?'#d6dfdb':i===6?'#1b6643':'#a9dea0')+'"></div>'+new Date(t).toLocaleDateString('en',{weekday:'short'})+'</div>'
 }).join('')+'</div>'
}
function healthTile(title,value){return '<div>'+title+'<b>'+value+'</b></div>'}
healthPages.set('Activity',row=>{
 const steps=row.steps==null?'—':fmt(row.steps)
 const active=activeMinutes(healthDay)
 const at=Math.max(row.stepsAt||0,row.kcalAt||0,row.metersAt||0)
 const status=snapshots.status?.message||'Enable activity on your watch'
 const values=Array.from({length:7},(_,i)=>snapshots[healthDate(healthDay-6+i)]?.steps)
 return '<div class="dailyHero"><small>DAILY STEPS</small><strong>'+steps+'</strong><div>'+safe(status)+(at?' · '+new Date(at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):'')+'</div></div>'+
 '<div class=healthTiles>'+healthTile('Distance',row.meters==null?'—':(row.meters/1000).toFixed(2)+' km')+healthTile('Daily energy',row.kcal==null?'—':fmt(Math.round(row.kcal))+' kcal')+healthTile('Active est.',active==null?'—':active+' min')+'</div>'+
 '<div class=card><h3>Steps · 7 days</h3>'+healthBars(values)+'</div>'+
 '<details class=card><summary>About these numbers</summary><p>Steps, distance and total calories come from Wear OS when available. Calories can include resting energy. Active minutes combine completed gym sessions including rest with observed movement minutes at about 30+ steps/min with at least 10 steps per interval, counted once. Sparse readings may miss movement.</p></details>'
})
setInterval(()=>{if(!$('health').hidden&&!$('modal').open&&!$('health').querySelector('details[open]'))drawHealth()},60000)
