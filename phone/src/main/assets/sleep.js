// A night belongs to its wake date. Manual entries override the watch for that
// date. Bedtime timers and automatic estimates are never added together.
const sleepDiary=JSON.parse(localStorage.getItem('motion.sleep')||'{}')
function saveDiary(){
 const cutoff=healthDate(day(Date.now())-29)
 for(const key of Object.keys(sleepDiary))if(key<cutoff)delete sleepDiary[key]
 try{
  localStorage.setItem('motion.sleep',JSON.stringify(sleepDiary))
  return true
 }catch{
  $('healthError').hidden=false
  return false
 }
}
saveDiary()
function watchNights(days){
 const result={},transitions=[]
 function add(key,kind,start,end){
  const minutes=Math.round((end-start)/60000)
  if(minutes<1||minutes>1440||!Number.isFinite(minutes))return
  const night=result[key]??={auto:[],timer:[]}
  night[kind].push({start,end,minutes})
 }
 for(const [key,row] of Object.entries(days)){
  for(const [t,state] of Object.entries(row.transitions||{}))transitions.push({key,t:+t,state})
  for(const [start,end] of Object.entries(row.beds||{}))add(key,'timer',+start,end)
 }
 let start=null
 for(const event of transitions.sort((a,b)=>a.t-b.t)){
  if(event.state==='sleep'){
   start??=event.t
  }else{
   if(start!=null&&event.state==='awake'&&event.t-start<=16*3600000)
    add(event.key,'auto',start,event.t)
   start=null
  }
 }
 return result
}
function nightSummary(key,source){
 const manual=sleepDiary[key]
 if(manual)return {...manual,kind:'manual'}
 const night=source[key]
 if(!night)return null
 const kind=night.auto.length?'auto':'timer'
 const spans=night[kind].slice().sort((a,b)=>a.start-b.start)
 const start=spans[0].start,end=spans.at(-1).end
 return {kind,start,end,minutes:sum(spans,x=>x.minutes),parts:spans.length}
}
function sleepDuration(min){
 return Math.floor(min/60)+'h '+String(min%60).padStart(2,'0')+'m'
}
function localInput(time){
 const d=new Date(time)
 return dayKey(time)+'T'+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')
}
function editNight(){
 const key=healthDate(healthDay)
 const x=nightSummary(key,watchNights(snapshots))
 const end=x?.end??Math.min(Date.now(),new Date(key+'T07:00').getTime())
 const start=x?.start??end-8*3600000
 const awake=x?Math.max(0,Math.round((end-start)/60000)-x.minutes):0
 show('Sleep log','<p>Wake date · '+date(local(healthDay))+'<br>Saving replaces this day’s estimate on your phone.</p>'+
 '<form id=nightForm><label>Bedtime<input type=datetime-local name=bed value="'+localInput(start)+'" required></label>'+
 '<label>Wake time<input type=datetime-local name=wake value="'+localInput(end)+'" required></label>'+
 '<label>Minutes awake, including time to fall asleep<input type=number min=0 step=1 name=awake value="'+awake+'" required></label>'+
 '<p role=alert id=nightError></p><button>Save sleep log</button></form>'+
 (sleepDiary[key]?'<button id=clearNight>Remove manual log</button>':''))
 function commit(next){
  const old=sleepDiary[key]
  if(next)sleepDiary[key]=next
  else delete sleepDiary[key]
  if(!saveDiary()){
   sleepDiary[key]=old
   $('nightError').textContent='Storage full. Log was not saved.'
   return
  }
  $('modal').close()
  drawHealth()
 }
 if($('clearNight'))$('clearNight').onclick=()=>{
  show('Remove manual log?','<p>Available watch data will be shown again.</p><p id=nightError></p><button id=removeNight>Remove</button>')
  $('removeNight').onclick=()=>commit(null)
 }
 $('nightForm').onsubmit=e=>{
  e.preventDefault()
  const form=e.target.elements
  const start=new Date(form.bed.value).getTime(),end=new Date(form.wake.value).getTime()
  const minutes=Math.round((end-start)/60000)-Number(form.awake.value)
  if(!Number.isFinite(minutes)||minutes<1||end-start>86400000||end>Date.now()||dayKey(end)!==key){
   $('nightError').textContent='Check the wake date and times. Use a past interval of up to 24 hours with at least one minute asleep.'
   return
  }
  if(Object.entries(sleepDiary).some(([d,x])=>d!==key&&start<x.end&&end>x.start)){
   $('nightError').textContent='This overlaps another manual entry.'
   return
  }
  commit({start,end,minutes})
 }
}
healthPages.set('Sleep',(_,key)=>{
 const nights=watchNights(snapshots)
 const x=nightSummary(key,nights)
 const labels={manual:'LOGGED SLEEP',auto:'ESTIMATED SLEEP',timer:'TIME IN BED'}
 const week=Array.from({length:7},(_,i)=>nightSummary(healthDate(healthDay-6+i),nights))
 const estimates=week.filter(y=>y&&y.kind!=='timer')
 const mean=estimates.length?sleepDuration(Math.round(sum(estimates,y=>y.minutes)/estimates.length)):'—'
 const status=safe(snapshots.status?.sleepStatus||'Check support on your watch')
 const detail=x?'<div class=healthTiles>'+healthTile(x.kind==='auto'?'First sleep':'Bedtime',pulseTime(x.start))+healthTile('Wake time',pulseTime(x.end))+healthTile('7-day mean',mean)+'</div>':''
 const note=!x?'No complete interval for this wake date.':x.kind==='timer'?'Time in bed includes time awake. Add a sleep log to subtract awake minutes.':x.kind==='manual'?'Your phone log overrides any watch entry for this date.':x.parts+' detected interval'+(x.parts===1?'':'s')+' ending on this date. Includes naps.'
 return '<div class=dailyHero><small>'+(x?labels[x.kind]:'SLEEP')+'</small><strong>'+(x?sleepDuration(x.minutes):'—')+'</strong>'+status+'</div>'+
 detail+'<div class=card><p>'+note+'</p><button class=nightButton onclick="editNight()">'+(sleepDiary[key]?'Edit sleep log':'Log sleep')+'</button></div>'+
 '<div class=card><h3>Sleep hours · 7 days</h3>'+healthBars(week.map(y=>y&&y.kind!=='timer'?y.minutes/60:null))+
 '<p>'+estimates.length+' of 7 dates recorded. Bedtime timers alone are excluded.</p></div>'+
 '<details class=card><summary>Sleep tracking options</summary><p>Watch → Health → Sleep. Start bedtime and tap Wake up in the morning to time your night offline. Completed timers sync to your phone.</p><p>For automatic estimates, enable activity and choose Enable auto if available. Wear OS must report both sleep and waking. Unknown states, unclosed intervals and detections over 16 hours are excluded. No sleep stages are inferred.</p><p>Automatic estimates take priority over timers. A phone log takes priority over both. Logs use the wake date and are kept for 30 days. All sleep times are approximate.</p></details>'
})
