// Legacy day snapshots are read-only. Only exercise samples (source 1)
// within this session are eligible, even when the session spans midnight.
function legacyBpm(a){
 let days
 try{days=JSON.parse(localStorage.getItem('motion.days')||'{}')}catch{return []}
 const pairs=[]
 for(const row of Object.values(days||{})){
  for(const [minute,value] of Object.entries(row?.pulse||{})){
   if(value?.[1]!==1)continue
   const elapsed=Number(minute)*60000+value[2]*1000-a.id
   if(elapsed>=0&&elapsed<=a.end-a.id)pairs.push([elapsed,value[0]])
  }
 }
 return pairs.sort((a,b)=>a[0]-b[0]).flat()
}
function sessionPulse(a){
 const length=a.end-a.id
 const end=Math.min(a.end,a.recordedEnd??a.end,a.m?.end??a.end)
 const legacy=!Array.isArray(a.bpm)
 const raw=legacy?legacyBpm(a):a.bpm
 const samples=[]
 for(let i=0;i+1<raw.length;i+=2){
  const t=raw[i],v=raw[i+1]
  if(!Number.isInteger(t)||t<0||t>end-a.id||t<=(samples.at(-1)?.t??-1))continue
  if(Number.isInteger(v)&&v>=20&&v<=250)samples.push({t,v})
 }
 const peak=a.m?.peak
 // Don't attribute a watch-wide peak to a shortened workout.
 const watchPeak=peak>=20&&peak<=250&&a.end>=(a.m?.end??a.recordedEnd??a.end)?peak:0
 const high=Math.max(watchPeak,...samples.map(p=>p.v))
 const low=samples.length?Math.min(...samples.map(p=>p.v)):0
 const mean=samples.length?Math.round(samples.reduce((n,p)=>n+p.v,0)/samples.length):0
 return {samples,high,low,mean,length,gap:legacy?100000:30000}
}
function pulseClock(ms){
 const s=Math.floor(ms/1000),h=Math.floor(s/3600)
 const pad=n=>String(n).padStart(2,'0')
 return (h?h+':':'')+pad(Math.floor(s/60)%60)+':'+pad(s%60)
}
function pulseGraph(series){
 const {samples,low,high,gap,length}=series
 const top=Math.ceil((high+1)/10)*10,bottom=Math.floor((low-1)/10)*10
 const xy=samples.map(({t,v})=>[+(6+288*t/Math.max(1,length)).toFixed(2),+(9+90*(top-v)/(top-bottom)).toFixed(2)])
 let line='',fill='',dots=''
 for(let i=0;i<samples.length;i++){
  const [x,y]=xy[i]
  const start=i===0||samples[i].t-samples[i-1].t>gap
  const finish=i===samples.length-1||samples[i+1].t-samples[i].t>gap
  line+=(start?'M':'L')+x+' '+y
  if(start)fill+='M'+x+' 106'
  fill+='L'+x+' '+y
  if(finish)fill+='L'+x+' 106Z'
  if(start&&finish)dots+='<circle cx="'+x+'" cy="'+y+'" r="3"/>'
 }
 return {xy,line,fill,dots}
}
function workoutPulseCard(a,series){
 const {samples,mean,high,low,length}=series
 const kcal=a.m?.kcal>0?'<em>'+a.m.kcal+' kcal</em>':''
 const heading='<div class="row pulseTitle"><b><span aria-hidden="true">♥</span> Heart rate</b>'+kcal+'</div>'
 if(!samples.length)return '<div class=pulseCard>'+heading+'<p>'+(high?'Peak '+high+' bpm · ':'')+'No workout samples available.</p></div>'
 const {line,fill,dots}=pulseGraph(series)
 return `<div class=pulseCard>${heading}
 <div class=pulseStats>${[['Average',mean],['Low',low],['Peak',high]].map(([k,v])=>'<div>'+k+'<b>'+v+' <small>bpm</small></b></div>').join('')}</div>
 <div class=pulseChart>
 <svg viewBox="0 0 300 110" aria-hidden="true">
 <defs><linearGradient id="rose" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f37589" stop-opacity=".4"/><stop offset="1" stop-color="#fb8798" stop-opacity=".03"/></linearGradient></defs>
 <path d="M6 9H294M6 54H294M6 99H294" stroke="#efd9da" stroke-dasharray="3 5"/>
 <path d="${fill}" fill="url(#rose)"/>
 <g fill="#db506b"><path d="${line}" stroke="#db506b" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round" fill="none"/>${dots}
 <g id=pulseCursor><path stroke="#c44960" stroke-dasharray="3 3" d="M0 6V105"/><circle r="5" stroke="white" stroke-width="2"/></g></g>
 </svg>
 <input id=pulseSeek type=range aria-label="Explore workout heart rate" min=0 max="${length}" value=0 step=1>
 </div>
 <div class="row pulseScale"><span>00:00</span><output id=pulseReadout></output><span>${pulseClock(length)}</span></div>
 <p>${samples.length} watch reading${samples.length===1?'':'s'} · ${samples.length>1?'Drag to inspect':'One sample only'}</p></div>`
}
function bindWorkoutPulse(series){
 const input=$('pulseSeek')
 if(!input)return
 const {samples}=series,{xy}=pulseGraph(series)
 let current=0
 function select(i){
  current=i
  const {t,v}=samples[i]
  const cursor=$('pulseCursor')
  cursor.setAttribute('transform','translate('+xy[i][0]+' 0)')
  cursor.querySelector('circle').setAttribute('cy',xy[i][1])
  const value=v+' bpm · '+pulseClock(t)
  $('pulseReadout').textContent=value
  input.setAttribute('aria-valuetext',value)
 }
 input.oninput=()=>{
  const t=+input.value
  select(samples.reduce((best,p,i)=>Math.abs(t-p.t)<Math.abs(t-samples[best].t)?i:best,0))
 }
 input.onkeydown=e=>{
  const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:1,ArrowDown:-1}[e.key]
  if(!step)return
  e.preventDefault()
  select(Math.min(samples.length-1,Math.max(0,current+step)))
  input.value=samples[current].t
 }
 select(samples.reduce((best,p,i)=>p.v>samples[best].v?i:best,0))
 input.value=samples[current].t
}

// Only preview traces packaged with their own workout. Legacy snapshots
// are looked up on demand when the user opens an older session.
function pulseThumbnail(a){
 if(!a.bpm?.length)return ''
 const series=sessionPulse(a)
 if(series.samples.length<2)return ''
 const {line,fill,dots}=pulseGraph(series)
 return '<svg class="pulseThumbnail" role="img" aria-label="Workout heart rate" viewBox="0 0 300 110"><path fill="#ffe6e9" d="'+fill+'"/><path fill="none" stroke="#d94c66" stroke-width="5" stroke-linejoin="round" d="'+line+'"/><g fill="#d94c66">'+dots+'</g></svg>'
}
