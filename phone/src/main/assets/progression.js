// Use completed workouts only. Compare the last two appearances of an exercise.
function progression(history,n,step,session,now=Date.now()){
 const recent=history.filter(a=>a.end && a.end<=now && a.id!==session &&
  a.sets.some(x=>x.n===n)).sort((a,b)=>b.end-a.end).slice(0,2)
 if(!recent.length)return null
 const end=recent[0].end
 if(now-end>28*86400000)return null
 const sets=recent.map(a=>a.sets.filter(x=>x.n===n))
 const last=sets[0],w=last[0].w
 // A pyramid or warm-up cannot reliably identify the working weight.
 if(last.some(x=>x.w!==w))return null
 const low=Math.min(...last.map(x=>x.r))
 const target=step?.r??12
 const required=step?.c??2
 const hit=xs=>xs.length>=required && xs.every(x=>x.w===w && x.r>=target)
 const tip={end,w,r:Math.min(low,target),session:step?session:0,
  reason:'Repeat your last load',detail:'Build consistency before increasing the load.'}
 if(last.length<required && step){
  tip.reason='Keep the same load'
  tip.detail='Last time you logged '+last.length+' of '+required+' planned sets.'
 }else if(low<target && last.length>=2 && low>=5){
  tip.r=low+1
  tip.reason='Try one more rep'
  tip.detail='Your lowest set was '+low+' reps. Aim for '+tip.r+' with steady form.'
 }else if(hit(last) && sets[1] && now-recent[1].end<=28*86400000 && hit(sets[1])){
  if(w===0 && target<999){
   tip.r=target+1
   tip.reason='Try one more bodyweight rep'
   tip.detail='You reached '+target+' reps across all sets twice.'
  }else if(w>=10 && w<=1997.5 && target>=5 && target<=15){
   const increase=Math.min(2.5,Math.floor(w/10)*0.5)
   tip.w=Math.round((w+increase)*100)/100
   tip.r=step?target:10
   tip.reason='Try +'+increase+' kg'
   tip.detail='You hit at least '+required+' × '+target+' at '+w+' kg in both recent workouts.'
  }
 }else if(hit(last)){
  tip.reason='Repeat the target'
  tip.detail='Confirm this result in another workout before increasing.'
 }
 return tip
}

let lastSuggestions=''
function syncSuggestions(){
 if(!window.Phone?.suggestions)return
 const tips={}
 // Bound the wearable payload and prioritize the active routine.
 const steps=s?.plan?.steps||[]
 const ids=new Set([...steps.map(x=>x.n),...data.past.slice(0,50).flatMap(a=>a.sets.map(x=>x.n))])
 for(const n of ids){
  const tip=progression(data.past,n,steps.find(x=>x.n===n),s?.id)
  if(!tip)continue
  const {end,w,r,reason,session}=tip
  tips[n]={end,w,r,reason,session}
  if(Object.keys(tips).length>=150)break
 }
 const json=JSON.stringify(tips)
 if(json!==lastSuggestions){window.Phone.suggestions(json);lastSuggestions=json}
}

function offerProgression(n){
 if(s.sets.some(x=>x.n===n))return
 const tip=progression(data.past,n,s.plan?.steps.find(x=>x.n===n),s.id)
 if(!tip)return
 const panel=document.createElement('aside')
 panel.id='progression'
 const load=tip.w?tip.w+' kg':'Bodyweight'
 panel.innerHTML='<em>LAST TRAINED · '+date(tip.end)+'</em><h3>'+tip.reason+'</h3><p>'+tip.detail+' Only if it feels comfortable.</p><button type="button">Use '+load+' × '+tip.r+' reps</button>'
 const form=$('f')
 panel.querySelector('button').onclick=()=>{
  form.elements.w.value=tip.w
  form.elements.r.value=tip.r
  form.elements.c.value=1
  panel.querySelector('button').textContent='Applied · Review below'
 }
 form.before(panel)
}
