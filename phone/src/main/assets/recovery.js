// Muscle indices match the exercise catalog. Mirror each half about x=60.
const commonRegions=[
 [17,'M54 28L60 34V45L51 39Z'],
 [4,'M39 44Q24 43 24 65L34 60L43 47Z'],
 [7,'M18 91Q12 98 9 123L15 125Q27 104 27 96Z'],
 [11,'M33 203Q26 224 40 248L46 248Q45 238 49 227L46 205Z']
]
const frontRegions=[
 ...commonRegions,
 [14,'M52 36L37 44L56 44Z'],
 [0,'M59 46Q38 40 34 61Q41 75 59 67Z'],
 [5,'M25 65L33 61Q35 84 26 93L19 89Z'],
 [13,'M35 65L47 72L49 110L39 104Q41 94 35 80Z'],
 [12,'M48 72L59 69V81H49ZM49 82H59V92H50ZM50 93H59V104H50ZM50 105H59V123L51 114Z'],
 [16,'M39 106L44 110L34 147Q31 124 39 106Z'],
 [15,'M45 111L59 126L55 164Z'],
 [8,'M44 114Q24 151 36 188L48 191L55 166Z']
]
const backRegions=[
 ...commonRegions,
 [14,'M52 36L39 44L59 79V39Z'],
 [2,'M41 49L33 62L55 74Z'],
 [1,'M34 64L54 75L48 99L40 94Z'],
 [3,'M55 76L59 81V118L45 107Z'],
 [13,'M40 94L47 99L44 109L39 112Z'],
 [6,'M25 65L34 61L27 92L19 89Z'],
 [16,'M39 111L44 109L34 140Q31 124 39 111Z'],
 [10,'M44 109L59 120V140Q47 148 35 139Z'],
 [9,'M34 141Q44 149 58 142L48 192L36 188Q29 164 34 141Z']
]
const fills=['#dce4df','#398962','#efb54e','#de7158']
const stageNames=['No log','Rested','Recovering','Recent']
function muscleReport(history,active,now=Date.now()){
 const result=muscles.map((name,id)=>({id,name,stage:0,last:0,until:0,p:0,q:0,week:0}))
 for(const a of active?[active,...history]:history){
  const end=a===active?now:a.end
  if(!end||end>now)continue
  const counts=new Map()
  for(const set of a.sets){
   const ex=exercise(set.n)
   if(!ex)continue
   for(const kind of ['primary','secondary'])for(const name of ex[kind]){
    if(!counts.has(name))counts.set(name,{p:0,q:0})
    counts.get(name)[kind==='primary'?'p':'q']++
   }
  }
  for(const [name,{p,q}] of counts){
   const row=result[muscles.indexOf(name)]
   if(!row)continue
   if(now-end<7*86400000)row.week+=p+q/2
   const hours=Math.min(72,24+4*p+2*q)
   row.until=Math.max(row.until,end+hours*3600000)
   if(end>row.last)Object.assign(row,{last:end,p,q,live:a===active})
  }
 }
 for(const row of result){
  row.left=Math.max(0,Math.ceil((row.until-now)/3600000))
  row.stage=!row.last?0:!row.left?1:now-row.last<86400000?3:2
 }
 return result
}
function figure(parts,rows,label){
 const base='M60 4Q45 3 49 22L55 31L52 36L33 45Q24 47 23 67L18 90L9 122L4 134L6 145L12 141L16 126L28 96L35 68L40 96L34 127L32 165L36 196Q28 222 40 247L33 259Q34 263 48 261L47 246Q54 218 48 198L60 143Z'
 const paths=parts.map(([id,d])=>'<path data-muscle="'+id+'" fill="'+fills[rows[id].stage]+'" d="'+d+'"><title>'+muscles[id]+'</title></path>').join('')
 const half='<path fill="#cbd7d1" stroke="none" d="'+base+'"/>'+paths
 return '<div><svg viewBox="0 0 120 268" aria-label="'+label+' muscle map" stroke="white" stroke-width="1" stroke-linejoin="round">'+half+'<g transform="translate(120 0) scale(-1 1)">'+half+'</g></svg>'+label+'</div>'
}
function openRecovery(){
 tab(false)
 $('training').hidden=true
 $('train').classList.remove('on')
 $('recover').classList.add('on')
 $('recovery').hidden=false
 drawRecovery()
}
function drawRecovery(){
 const root=$('recovery')
 const rows=muscleReport(data.past,s)
 const recent=rows.filter(x=>x.last).sort((a,b)=>b.last-a.last)
 const ideas=rows.filter(x=>x.stage===1).sort((a,b)=>a.week-b.week||a.last-b.last).slice(0,3)
 const buttons=items=>items.map(x=>'<button data-muscle="'+x.id+'"><span style="background:'+fills[x.stage]+'"></span>'+x.name+'</button>').join('')
 root.innerHTML='<h2>Muscle recovery</h2><div class="card anatomy"><div class=figures>'+figure(frontRegions,rows,'Front')+figure(backRegions,rows,'Back')+'</div><div class=legend>'+stageNames.map((name,i)=>'<div><span style="background:'+fills[i]+'"></span>'+name+'</div>').join('')+'</div></div>'+
 '<div class="card focus"><div class=row><b>Today’s options</b><em>Estimated</em></div>'+
 (ideas.length?'<p>Rested groups with the fewest weighted sets over seven days.</p>'+buttons(ideas):'<p>'+(recent.length?'All logged groups are still within their rest windows. Consider a rest day.':'Log a workout to see your first estimates.')+'</p>')+
 '<p>Use soreness and how you feel to guide training. This is a planning estimate, not a physical measurement.</p></div>'+
 '<details class=card><summary>How estimates work</summary><p>Each workout starts a 24-hour window plus 4 hours per primary set and 2 per secondary set, capped at 72 hours. The latest expiry across workouts wins. Active sets count from now until you finish.</p><p>Recent means trained within 24 hours. Recovering means more time remains. Rested means the window has passed. Unlogged groups stay gray.</p><p>Suggestions count primary sets once and secondary sets half over the last seven days. Ties favor the longest rest.</p></details>'+
 '<h2>All muscles</h2><div class=card>'+[...recent,...rows.filter(x=>!x.last)].map(x=>'<button class="item row" data-muscle="'+x.id+'"><span style="background:'+fills[x.stage]+'"></span>'+x.name+'<em>'+stageNames[x.stage]+(x.left?' · ~'+x.left+'h':'')+'</em></button>').join('')+'</div>'
 root.onclick=e=>{
  const node=e.target.closest('[data-muscle]')
  if(!node)return
  const x=rows[+node.dataset.muscle]
  const choices=catalog().filter(ex=>ex.primary.includes(x.name))
  show(x.name,'<b>'+stageNames[x.stage]+(x.left?' · ~'+x.left+' hours left':'')+'</b><p>'+(x.last?(x.live?'Current workout':date(x.last))+' · '+x.p+' primary and '+x.q+' secondary sets':'No recorded sets')+'</p><p>Last 7 days · '+x.week+' weighted sets</p>'+
   (choices.length?'<h3>Exercises</h3>'+choices.map(ex=>'<button class="row item" onclick="tab(false);entry('+ex.id+')">'+safe(ex.name)+' <b>＋</b></button>').join(''):'<button onclick="createExercise()">Create exercise</button>'))
 }
}
setInterval(()=>{if(!$('recovery').hidden&&!$('modal').open&&!$('recovery').querySelector('details[open]'))drawRecovery()},60000)
