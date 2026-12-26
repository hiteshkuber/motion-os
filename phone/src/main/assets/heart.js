function pulseRows(row){
 return Object.entries(row.pulse||{}).map(([minute,[bpm,source,seconds]])=>({
  t:Number(minute)*60000+seconds*1000,bpm,gym:source===1
 })).sort((a,b)=>a.t-b.t)
}
function zoneCounts(points,limit){
 const counts=[0,0,0,0,0,0]
 for(const p of points)if(p.gym){
  const index=Math.max(0,Math.min(5,Math.floor(p.bpm*10/limit)-4))
  counts[index]++
 }
 return counts
}
function editMax(){
 show('Training zones','<p>Use a known maximum heart rate. Leave this blank to hide zones. Your highest observed reading may differ from your maximum.</p>'+
  '<form id=maxForm><label>Maximum bpm<input name=limit type=number min=80 max=250 step=1 value="'+(Number(localStorage.motionMax)||'')+'"></label><button>Save</button></form>')
 $('maxForm').onsubmit=e=>{
  e.preventDefault()
  const limit=Number(e.target.elements.limit.value)
  if(limit)localStorage.motionMax=String(limit)
  else localStorage.removeItem('motionMax')
  $('modal').close()
  drawHealth()
 }
}
function zonePanel(points){
 const limit=Number(localStorage.motionMax)
 const total=points.filter(x=>x.gym).length
 let body='<p>Set your maximum heart rate to see your workout zones.</p>'
 if(limit && total){
  const names=['Below 50%','Z1 · 50–59%','Z2 · 60–69%','Z3 · 70–79%','Z4 · 80–89%','Z5 · 90%+']
  body=zoneCounts(points,limit).map((n,i)=>
   '<div class=zone><span>'+names[i]+'</span><progress max="'+total+'" value="'+n+'"></progress><b>'+Math.round(n*100/total)+'%</b></div>'
  ).join('')+'<p>Share of '+total+' sampled workout minutes by % of max. Missing minutes are excluded.</p>'
 }else if(limit)body='<p>No sampled workout minutes on this date.</p>'
 return '<div class=card><div class=row><h3>Workout zones</h3><button onclick="editMax()">'+(limit?limit+' bpm':'Set max')+'</button></div>'+body+'</div>'
}
const pulseTime=t=>new Date(t).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})
function pulsePlot(points){
 if(!points.length)return '<p>Open Motion OS on your watch and log a workout, or enable daily readings in Health → Heart rate.</p>'
 const top=Math.ceil(max(points,p=>p.bpm)/10)*10+5
 const bottom=Math.max(0,Math.floor(Math.min(...points.map(p=>p.bpm))/10)*10-5)
 const start=points[0].t,end=points.at(-1).t
 const dots=points.map(p=>{
  const x=end===start?150:5+290*(p.t-start)/(end-start)
  const y=6+96*(top-p.bpm)/(top-bottom)
  return '<circle cx="'+x+'" cy="'+y+'" r="2.8" fill="'+(p.gym?'#ce563e':'#25865e')+'"/>'
 }).join('')
 return '<div class=card><h3>Readings · '+points.length+'</h3>'+
 '<svg class=pulsePlot viewBox="0 0 300 108" role="img" aria-label="Heart rate observations in date order"><path d="M0 6H300 M0 54H300 M0 102H300" stroke="#dce6de" stroke-dasharray="4 4"/>'+dots+'</svg>'+
 '<div class=row><em>'+pulseTime(start)+'</em><em>'+pulseTime(end)+'</em></div>'+
 '<p><b style="color:#25865e">● Daily</b>　<b style="color:#ce563e">● Workout</b></p></div>'
}
healthPages.set('Heart',row=>{
 const points=pulseRows(row)
 const last=points.at(-1)
 const numbers=points.map(p=>p.bpm)
 const summary=last?'<div class=healthTiles>'+healthTile('Low',Math.min(...numbers))+healthTile('Mean',Math.round(sum(points,p=>p.bpm)/points.length))+healthTile('High',Math.max(...numbers))+'</div>':''
 const trend=Array.from({length:7},(_,i)=>{
  const sample=pulseRows(snapshots[healthDate(healthDay-6+i)]||{})
  return sample.length?Math.round(sum(sample,p=>p.bpm)/sample.length):null
 })
 return '<div class="dailyHero"><small>LAST READING · BPM</small><strong>'+(last?last.bpm:'—')+'</strong>'+
 (last?pulseTime(last.t)+' · ':'')+safe(snapshots.status?.pulseStatus||'Workout only')+'</div>'+
 summary+pulsePlot(points)+zonePanel(points)+
 '<div class=card><h3>Mean bpm · 7 days</h3>'+healthBars(trend)+'</div>'+
 '<details class=card><summary>Sampling and permissions</summary><p>One reading per observed minute. Workout samples take priority. Daily readings depend on device support and background sensor access. Sparse sampling can miss peaks. These are sample averages, not resting heart rate or medical readings.</p><p>On the watch, enable activity, then open Health → Heart rate. If available, allow sensor access all the time in Settings, then return and enable daily HR. Select Workout only to stop background readings.</p></details>'
})
