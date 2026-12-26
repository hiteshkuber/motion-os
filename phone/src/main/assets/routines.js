data.plans ??= [
 ['Push',[0,17,1,18,22]],
 ['Pull',[5,8,19,20,21]],
 ['Legs',[9,12,10,13,15]]
].map(([name,ids])=>({name,steps:ids.map(n=>({n,c:3,r:10}))}))

let sentPlan,expandedFor
function renderPlans(){
 const box=$('plans')
 if(!s?.plan){
  const collapsed=s&&expandedFor!==s.id
  box.innerHTML='<div class=row>'+(s?'<button id="routineToggle" aria-expanded="'+!collapsed+'" onclick="expandedFor=expandedFor===s.id?null:s.id;renderPlans()">Routines '+(collapsed?'＋':'−')+'</button>':'<h2>Routines</h2>')+'<button onclick="editPlan()">＋ New</button></div><div class=planList '+(collapsed?'hidden':'')+'>'+
   data.plans.map((p,i)=>'<button onclick="previewPlan('+i+')"><span class=planIcon>'+motionIcon(p.name)+'</span><b>'+safe(p.name)+'</b><em>'+p.steps.length+' exercises</em></button>').join('')+'</div>'
  return
 }
 const p=s.plan
 if(sentPlan!==s.id){
  window.Phone?.routine(JSON.stringify({id:s.id,...p}))
  sentPlan=s.id
 }
 const done=n=>s.sets.filter(x=>x.n===n).length
 const completed=sum(p.steps,x=>Math.min(done(x.n),x.c))
 const target=sum(p.steps,x=>x.c)
 box.innerHTML='<div class=row><h2>'+safe(p.name)+'</h2><b>'+completed+' / '+target+' sets</b></div>'+
 '<progress max="'+target+'" value="'+completed+'"></progress><div class=card>'+
 p.steps.map(x=>'<button class="item row" onclick="entry('+x.n+')"><span>'+safe(titleOf(x.n))+'<em>'+x.r+' reps per set</em></span>'+(done(x.n)>=x.c?'✓ ':'')+done(x.n)+' / '+x.c+'</button>').join('')+'</div>'
}

function previewPlan(i){
 const p=data.plans[i]
 show(safe(p.name),p.steps.map(x=>'<p class=row>'+safe(titleOf(x.n))+'<b>'+x.c+' × '+x.r+'</b></p>').join('')+
 '<form><button type=button id=usePlan>'+(s?'Use in current workout':'Start routine')+'</button></form>'+
 '<button onclick="editPlan('+i+')">Edit</button><button id=removePlan>Delete</button>')
 $('usePlan').onclick=()=>{
  $('modal').close()
  if(!s)start(p)
  else if(!s.plan){s.plan=p;save();render()}
 }
 $('removePlan').onclick=()=>{
  show('Delete routine?','<p>Completed workouts will stay in History.</p><button id=confirmDelete>Delete</button><button onclick="previewPlan('+i+')">Cancel</button>')
  $('confirmDelete').onclick=()=>{data.plans.splice(i,1);save();renderPlans();$('modal').close()}
 }
}

function editPlan(i){
 const p=data.plans[i]
 show(p?'Edit routine':'New routine','<form id=planForm><input id=planName placeholder="Routine name" maxlength=32 required><div id=steps></div><p id=planError role=alert></p><button type=button id=addStep>＋ Add exercise</button><button>Save routine</button></form>')
 $('planName').value=p?.name||''
 function add(x){
  const row=document.createElement('div')
  row.className='step'
  row.innerHTML='<select aria-label="Exercise">'+catalog().map(e=>'<option value="'+e.id+'">'+safe(e.name)+'</option>').join('')+'</select><div class=row><label>Sets<input required type=number min=1 max=50></label><label>Reps<input required type=number min=1 max=999></label><button type=button aria-label="Move up">↑</button><button type=button aria-label="Remove">×</button></div>'
  const [pick,c,r,up,remove]=row.querySelectorAll('select,input,button')
  const used=Array.from($('steps').querySelectorAll('select'),el=>+el.value)
  pick.value=x?.n??catalog().find(e=>!used.includes(e.id))?.id??0
  c.value=x?.c??3;r.value=x?.r??10
  up.onclick=()=>{if(row.previousElementSibling)row.previousElementSibling.before(row)}
  remove.onclick=()=>row.remove()
  $('steps').append(row)
 }
 if(p)p.steps.forEach(add)
 else add()
 $('addStep').onclick=()=>add()
 $('planForm').onsubmit=e=>{
  e.preventDefault()
  const name=$('planName').value.trim()
  const steps=Array.from($('steps').children,row=>{
   const [n,c,r]=row.querySelectorAll('select,input')
   return {n:+n.value,c:+c.value,r:+r.value}
  })
  if(!name||!steps.length||new Set(steps.map(x=>x.n)).size!==steps.length){
   $('planError').textContent='Enter a name and choose at least one exercise. Use each exercise once.'
   return
  }
  data.plans[i??data.plans.length]={name,steps}
  if(s)expandedFor=s.id
  save();renderPlans();$('modal').close()
 }
}
