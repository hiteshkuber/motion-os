const journal=$('journal')
function handleBack(){
 if($('modal').open){$('modal').close();return true}
 if(journal.open){journalBack();return true}
 return false
}
const workout=id=>data.past.find(a=>a.id===id)
const sessionName=a=>a.title||a.plan?.name||'Gym session'
const journalDate=t=>new Date(t).toLocaleString(undefined,{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})
const volume=a=>total(a).toLocaleString(undefined,{maximumFractionDigits:2})
let pageId=null,editing=false,historyQuery=''
function journalPage(body,back='Done'){
 journal.innerHTML='<div class="journalTop row"><button id=goBack>'+back+'</button><b>Motion OS</b><button aria-label="Close history" id=exitJournal>✕</button></div><div class=sheet>'+body+'</div>'
 $('goBack').onclick=()=>journalBack()
 $('goBack').style.visibility=pageId==null?'hidden':'visible'
 $('exitJournal').onclick=()=>editing?cancelEdit(true):journal.close()
 if(!journal.open)journal.showModal()
 if(pageId==null && document.activeElement===$('findSession'))$('findSession').blur()
 journal.scrollTop=0
}
function journalBack(){
 if(editing)cancelEdit(false)
 else if(pageId!=null)historyView(false)
 else journal.close()
}
journal.oncancel=e=>{if(editing){e.preventDefault();cancelEdit(false)}}
function refreshJournal(id){
 if(!journal.open||editing||$('deleteNow'))return
 const y=journal.scrollTop
 if(pageId==null)listWorkouts()
 else if(pageId===id)review(id)
 journal.scrollTop=y
}
function historyView(reset=true){
 pageId=null
 editing=false
 if(reset)historyQuery=''
 journalPage('<h1>History</h1><input id=findSession type=search aria-label="Search workouts" placeholder="Find a workout or exercise"><div id=workouts></div>')
 $('findSession').value=historyQuery
 $('findSession').oninput=e=>{historyQuery=e.target.value;listWorkouts()}
 listWorkouts()
}
function listWorkouts(){
 const q=historyQuery.trim().toLowerCase()
 let group='',out=''
 for(const a of data.past){
  const exercises=[...new Set(a.sets.map(x=>titleOf(x.n)))]
  if(q&&![sessionName(a),...exercises].some(name=>name.toLowerCase().includes(q)))continue
  const month=new Date(a.id).toLocaleDateString(undefined,{month:'long',year:'numeric'})
  if(month!==group){group=month;out+='<h3>'+month+'</h3>'}
  out+='<button class="workoutCard" onclick="review('+a.id+')"><div class="row historyDate"><em>'+journalDate(a.id)+'</em>'+pulseThumbnail(a)+'</div><div class=row><b>'+safe(sessionName(a))+'</b><span>›</span></div><p>'+safe(exercises.slice(0,2).join(' · '))+(exercises.length>2?' +'+(exercises.length-2):'')+'</p><div class="row miniStats"><span>'+duration(a)+'</span><span>'+a.sets.length+' sets</span><span>'+volume(a)+' kg</span></div></button>'
 }
 $('workouts').innerHTML=out||'<p>'+(q?'No matching sessions.':'Your completed workouts will appear here.')+'</p>'
}
function review(id){
 const a=workout(id)
 if(!a)return historyView()
 editing=false
 pageId=id
 const groups=new Map()
 for(const x of a.sets){
  if(!groups.has(x.n))groups.set(x.n,[])
  groups.get(x.n).push(x)
 }
 let details=''
 for(const [n,sets] of groups){
  details+='<div class=liftCard><div class=row><b>'+safe(titleOf(n))+'</b><em>'+volume({sets})+' kg</em></div>'+
   sets.map((x,i)=>'<div class="row setLine"><span>Set '+(i+1)+'</span><b>'+(x.w?x.w+' kg':'Bodyweight')+' × '+x.r+'</b></div>').join('')+'</div>'
 }
 const pulse=sessionPulse(a)
 const status=window.Phone&&a.m?.status!=='Stopped'?'<p>Watch stop unconfirmed. Check your watch.</p>':''
 journalPage('<div id=summary><div class="row reviewHeading"><h1>'+safe(sessionName(a))+'</h1><button id=editWorkout>Edit</button></div>'+
  '<em>'+journalDate(id)+'</em><div class=recap><small>WORKOUT TIME</small><strong>'+duration(a)+'</strong>'+
  '<div class=row><span>'+groups.size+(groups.size===1?' exercise':' exercises')+'</span><span>'+a.sets.length+(a.sets.length===1?' set':' sets')+'</span><span>'+volume(a)+' kg</span></div></div>'+
  awardMoment(a)+workoutPulseCard(a,pulse)+status+
  (a.note?'<p class=journalNote>'+safe(a.note)+'</p>':'')+'<h3>Exercises</h3>'+(details||'<p>No sets logged. Tap Edit to add a set.</p>')+
  '<button id=deleteWorkout class=danger>Delete session</button></div>','‹ History')
 bindWorkoutPulse(pulse)
 $('editWorkout').onclick=()=>editWorkout(id)
 $('deleteWorkout').onclick=()=>confirmDelete(a)
}
function sendReview(a){
 const message={id:a.id,revision:a.edited,sets:a.sets.map(({n,w,r})=>({n,w,r}))}
 window.Phone?.review?.(a.id,JSON.stringify(message))
}
function confirmDelete(a){
 journalPage('<h1>Delete session?</h1><div class=liftCard><b>'+safe(sessionName(a))+'</b><p>'+journalDate(a.id)+' · '+a.sets.length+' sets</p></div><p>This removes the workout from history, records and recovery. Separate health readings stay intact. You cannot undo this.</p><button id=deleteNow class=danger>Delete permanently</button><button class=saveJournal id=keepWorkout>Keep session</button><p role=alert id=saveError></p>','‹ History')
 $('keepWorkout').onclick=()=>review(a.id)
 $('deleteNow').onclick=()=>{
  const next={...data,past:data.past.filter(x=>x.id!==a.id),removed:{...data.removed,[a.id]:true}}
  if(!commitJournal(next))return
  window.Phone?.review?.(a.id,JSON.stringify({id:a.id,deleted:true}))
  historyView(false)
 }
}
function commitJournal(next){
 next.live=s
 try{localStorage.motion=JSON.stringify(next)}
 catch{$('saveError').textContent='Unable to save. Check available storage.';return false}
 data=next
 render()
 return true
}
function cancelEdit(close){
 show('Discard changes?', '<p>Your saved workout will stay unchanged.</p><button class=danger id=discardDraft>Discard changes</button><button id=resumeDraft>Keep editing</button>')
 $('resumeDraft').onclick=()=>$('modal').close()
 $('discardDraft').onclick=()=>{
  $('modal').close()
  editing=false
  if(close)journal.close()
  else review(pageId)
 }
}
function editWorkout(id){
 const a=workout(id)
 editing=true
 const originalCount=a.sets.length
 const originalDuration=duration(a)
 journalPage('<h1>Edit session</h1><form id=workoutForm><label>Workout name<input id=workoutName maxlength=60></label>'+
  '<label>Duration · hh:mm:ss<input id=elapsed required maxlength=10></label>'+
  '<label>Notes<textarea id=workoutNotes maxlength=600 rows=2 placeholder="How did it feel?"></textarea></label>'+
  '<h3>Sets</h3><div id=editRows></div><button type=button id=appendSet>＋ Add set</button><p role=alert id=saveError></p>'+
  '<div class=editDock><button class=saveJournal>Save changes</button></div></form>','Cancel')
 $('workoutName').value=sessionName(a)
 $('workoutNotes').value=a.note||''
 $('elapsed').value=originalDuration
 const container=$('editRows')
 const options=catalog().sort((l,r)=>l.name.localeCompare(r.name)).map(e=>'<option value="'+e.id+'">'+safe(e.name)+'</option>').join('')
 function add(x){
  const row=document.createElement('div')
  row.className='liftCard'
  row.innerHTML='<div class=row><select aria-label="Exercise" required>'+options+'</select><button type=button aria-label="Remove set">×</button></div>'+
   '<div class=row><label>Weight · kg<input type=number inputmode=decimal min=0 max=2000 step=.01 required></label><label>Reps<input type=number inputmode=numeric min=1 max=999 required></label></div>'
  const [pick,remove,w,r]=row.querySelectorAll('select,button,input')
  if(!exercise(x.n))pick.add(new Option('Custom exercise',String(x.n)))
  pick.value=x.n
  w.value=x.w
  r.value=x.r
  row.setData=()=>({...x,n:+pick.value,w:+w.value,r:+r.value})
  remove.onclick=()=>row.remove()
  container.append(row)
 }
 a.sets.forEach(add)
 $('appendSet').onclick=()=>{
  const last=container.lastElementChild?.setData()
  add({n:last?.n??0,w:last?.w??0,r:last?.r||10})
  container.lastElementChild.scrollIntoView({block:'center'})
 }
 $('workoutForm').onsubmit=e=>{
  e.preventDefault()
  const raw=$('elapsed').value.trim()
  if(!/^\d{1,4}:[0-5]\d:[0-5]\d$/.test(raw)){
   $('elapsed').focus();$('saveError').textContent='Use hours, minutes and seconds, for example 01:05:30.';return
  }
  const [h,m,sec]=raw.split(':').map(Number)
  const end=raw===originalDuration?a.end:id+1000*(h*3600+m*60+sec)
  if(raw!==originalDuration&&(end<=id||end>Date.now())){
   $('elapsed').focus();$('saveError').textContent='Enter a positive duration that ends in the past.';return
  }
  const updated={...a,recordedEnd:a.recordedEnd??a.end,title:$('workoutName').value.trim(),note:$('workoutNotes').value.trim(),end,
    edited:Math.max(Date.now(),(a.edited||0)+1),
    sets:[...Array.from(container.children,row=>row.setData()),...a.sets.slice(originalCount)]}
  if(!commitJournal({...data,past:data.past.map(x=>x.id===id?updated:x)}))return
  sendReview(updated)
  review(id)
 }
}
