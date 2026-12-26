// Calendar math uses the existing local day index, including across DST.
const shortDate=t=>new Date(t).toLocaleDateString('en',{month:'short',day:'numeric'})
const weekStart=d=>d-(d+3)%7
const nice=n=>n.toLocaleString(undefined,{maximumFractionDigits:2})
const kilo=n=>nice(n)+' kg'
const describeMinutes=n=>n<60?Math.round(n)+' min':Math.floor(Math.round(n)/60)+'h '+Math.round(n)%60+'m'
const insightPages=['Overview','Strength','Muscles','Body']
let insightPage='Overview',report
const timeLabels=['Night','Morning','Afternoon','Evening']
const weekdays=['Mon','Tue','Wed','Thu','Fri','Sat','Sun']

function trainingReport(history,today,span){
 const all=history.filter(a=>a.end&&a.sets.length&&day(a.id)<=today).sort((a,b)=>a.id-b.id)
 const first=span?today-span+1:day(all[0]?.id??local(today))
 const selected=all.filter(a=>day(a.id)>=first)
 const previous=span?all.filter(a=>day(a.id)>=first-span&&day(a.id)<first):[]
 const weeks=new Set(all.map(a=>weekStart(day(a.id))))
 const thisWeek=weekStart(today)
 let streak=0,longest=0,run=0,last
 for(const w of weeks){
  run=w===last+7?run+1:1
  last=w
  longest=Math.max(longest,run)
 }
 for(let w=weeks.has(thisWeek)?thisWeek:thisWeek-7;weeks.has(w);w-=7)streak++
 const days=new Set(all.map(a=>day(a.id)))
 const schedule=Array.from({length:28},()=>[])
 const records=[],best=new Map(),frequency=new Map()
 for(const a of all){
  const inRange=day(a.id)>=first
  if(inRange)schedule[Math.floor(new Date(a.id).getHours()/6)*7+(day(a.id)+3)%7].push(a)
  const session=new Map()
  for(const x of a.sets)session.set(x.n,Math.max(x.w,session.get(x.n)||0))
  for(const [n,w] of session){
   if(inRange)frequency.set(n,(frequency.get(n)||0)+1)
   const old=best.get(n)||0
   if(w>old){
    if(inRange)records.unshift({n,w,old,id:a.id})
    best.set(n,w)
   }
  }
 }
 const ranking=[...frequency].sort((a,b)=>b[1]-a[1]||a[0]-b[0])
 return {all,today,first,span,selected,previous,days,thisWeek,streak,longest,records,
  prs:records.filter(x=>x.old>0),ranking,schedule,sets:selected.flatMap(a=>a.sets)}
}
function compareText(a,b){
 if(!b)return 'No prior baseline'
 const p=(a/b-1)*100
 return (p>0?'+':'')+fmt(p)+'% vs previous '+range+' days'
}
function trendBuckets(r,key){
 const size=r.span===7?1:r.span===28?2:r.span===84?7:r.span===365?28:7*Math.max(1,Math.ceil((r.today-r.first+1)/196))
 const buckets=new Map()
 for(const a of r.selected){
  const i=Math.floor((r.today-day(a.id))/size)
  if(!buckets.has(i))buckets.set(i,[])
  buckets.get(i).push(a)
 }
 const output=[]
 for(let i=Math.floor((r.today-r.first)/size);i>=0;i--){
  const to=r.today-size*i,from=Math.max(to-size+1,r.first)
  const label=shortDate(local(from))+(to!==from?' – '+(r.span?shortDate:date)(local(to)):'')
  const list=buckets.get(i)||[]
  const missing=(key==='Calories'||key==='Peak bpm')&&!list.some(a=>a.m?.[key==='Calories'?'kcal':'peak']>0)
  output.push([label,missing?null:metrics[key](list)])
 }
 return output
}

// A transparent range control lets touch and keyboard users inspect each point.
const tracks=new Map()
function plot(id,points,unit='',zoom=false){
 const valid=points.filter(p=>p[1]!=null)
 if(!valid.length)return '<p>No readings in this period.</p>'
 const hi=max(valid,p=>p[1]),lo=zoom?Math.min(...valid.map(p=>p[1])):0
 const coords=points.map(([label,v],i)=>[points.length===1?150:6+288*i/(points.length-1),
  hi===lo?60:101-88*(v-lo)/(hi-lo),label,v])
 tracks.set(id,{coords,unit})
 let line='',area='',dots=''
 coords.forEach(([x,y,_,v],i)=>{
  if(v==null)return
  const start=i===0||coords[i-1][3]==null
  if(start)area+='M'+x+' 108'
  line+=(start?'M':'L')+x+' '+y
  area+='L'+x+' '+y
  if(i===coords.length-1||coords[i+1][3]==null)area+='L'+x+' 108Z'
  if(coords.length<=32||start)dots+=`<circle cx="${x}" cy="${y}" r="2.6"/>`
 })
 return `<div class=plot><svg viewBox="0 0 300 110" aria-hidden="true">
 <defs><linearGradient id="${id}G" x1="0" y1="0" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".39"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
 <path stroke="currentColor" opacity=".24" stroke-dasharray="3 5" d="M4 13H296M4 57H296M4 101H296"/>
 <path d="${area}" fill="url(#${id}G)"/><path d="${line}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>
 <g fill="currentColor">${dots}</g><circle id="${id}Dot" r="5" fill="currentColor" stroke="white" stroke-width="2"/></svg>
 <input type=range aria-label="Explore chart" min=0 max="${points.length-1}" value="${points.length-1}" oninput="inspectPoint('${id}',+this.value)"></div>
 <div class=pointLine id="${id}"></div>`
}
function inspectPoint(id,i){
 const {coords,unit}=tracks.get(id)
 const [x,y,label,v]=coords[i],dot=$(id+'Dot')
 dot.setAttribute('cx',x);dot.setAttribute('cy',y);dot.style.visibility=v==null?'hidden':'visible'
 const value=v==null?'No reading':nice(v)+unit
 $(id).innerHTML='<span>'+safe(label)+'</span><b>'+value+'</b>'
 $(id).previousElementSibling.querySelector('input').setAttribute('aria-valuetext',label+', '+value)
}
function changeInsight(name){
 insightPage=name
 analytics()
 window.scrollTo(0,0)
}
function exploreRecords(){
 changeInsight('Strength')
 if(report.prs.length)$('weightRecords').scrollIntoView({block:'start'})
}
function seeLift(n){focusId=n;changeInsight('Strength')}
function overview(r){
 const {selected:a,previous,all,streak,longest,thisWeek,today,days}=r
 const amount=metrics[metric](a),prior=metrics[metric](previous)
 const sensor=['Calories','Peak bpm'].includes(metric)
 const metricNames={'Volume (kg)':'kg lifted','Workouts':'workouts','Sets':'sets','Reps':'reps','Minutes':'min','Calories':'kcal','Peak bpm':'bpm'}
 const current=Array.from({length:7},(_,i)=>days.has(thisWeek+i))
 const monthly=day(new Date(new Date().getFullYear(),new Date().getMonth(),1))
 const month=all.filter(x=>day(x.id)>=monthly)
 const prevStart=day(new Date(new Date().getFullYear(),new Date().getMonth()-1,1))
 const priorMonth=all.filter(x=>day(x.id)>=prevStart&&day(x.id)<monthly)
 const biggest=a.reduce((big,x)=>!big||total(x)>total(big)?x:big,null)
 const goal=data.weekGoal||3
 const trained=current.filter(Boolean).length
 const points=trendBuckets(r,metric)
 const chartLabel=range===7?'Daily':range===28?'2-day trend':range===84?'Weekly':range===365?'4-week trend':'All time'
 return `<div class=trendHero>
 <div class=row><select aria-label="Training metric" onchange="metric=this.value;analytics()">${options(Object.fromEntries(Object.entries(metrics).filter(([k])=>k!=='Peak bpm')),metric)}</select><small>${chartLabel}</small></div>
 <div class=bigResult>${sensor&&!amount?'—':fmt(amount)} <span>${metricNames[metric]}</span></div>
 <div class=delta>${sensor?'Available watch readings':range?compareText(amount,prior):'Since your first workout'}</div>
 ${a.length?plot('trainingPoint',points,' '+metricNames[metric]):'<p>Log a set and finish a workout to see your trend.</p>'}
 </div>
 <div class=quickStats>${[['Workouts',a.length],['Sets',metrics.Sets(a)],['Gym time',describeMinutes(metrics.Minutes(a))]].map(([k,v])=>`<div>${k}<b>${v}</b></div>`).join('')}</div>
 ${awardLink()}
 <div class="card weekly"><div class=row><h3>This week</h3><button onclick="goalPicker()">${trained} / ${goal} days　✎</button></div>
 <div class=weekDays>${current.map((hit,i)=>`<button class="${hit?'hit':''}" onclick="dailyView(${thisWeek+i})" ${thisWeek+i>today?'disabled':''} aria-label="${weekdays[i]} ${hit?'trained':'rest'}"><span>${hit?'✓':new Date(local(thisWeek+i)).getDate()}</span>${weekdays[i]}</button>`).join('')}</div>
 <div class="row streak"><b>${streak} week streak</b><em>Best · ${longest} weeks</em></div></div>
 ${a.length?`<button class=recordBanner onclick="exploreRecords()"><span>✦</span><div><b>${r.prs.length?r.prs.length+' new weight record'+(r.prs.length===1?'':'s'):'Explore your lifts'}</b><em>${r.prs.length?safe(titleOf(r.prs[0].n))+' · +'+kilo(r.prs[0].w-r.prs[0].old):r.ranking.length+' exercises in this period'}</em></div>›</button>`:''}
 <div class=card><h3>Training totals</h3><div class=pairs>${[['Reps',fmt(metrics.Reps(a))],['Avg time',a.length?describeMinutes(metrics.Minutes(a)/a.length):'—'],['Volume',kilo(sum(a,total))],['Exercises',r.ranking.length],['Calories',metrics.Calories(a)?fmt(metrics.Calories(a))+' kcal':'—'],['Peak pulse',metrics['Peak bpm'](a)||'—']].map(([k,v])=>`<div>${k}<b>${v}</b></div>`).join('')}</div>
 ${biggest&&total(biggest)>0?`<button class=statLink onclick="review(${biggest.id})">Biggest volume · ${shortDate(biggest.id)}　${kilo(total(biggest))} ›</button>`:''}</div>
 ${a.length?scheduleCard(r):''}
 ${calendar(all)}
 <div class=card><h3>Monthly report</h3><p>This month · ${month.length} workouts · ${kilo(sum(month,total))}</p><p>Last month · ${priorMonth.length} workouts · ${kilo(sum(priorMonth,total))}</p></div>
 ${milestones(r)}`
}
function goalPicker(){
 show('Weekly goal','<p>Choose how many days to train each week. Multiple sessions on the same day count once. The streak counts weeks with at least one active day.</p><div class=goalPicker>'+weekdays.map((_,i)=>`<button class="${(data.weekGoal||3)===i+1?'on':''}" onclick="data.weekGoal=${i+1};save();$('modal').close();analytics()">${i+1}</button>`).join('')+'</div>')
}
function scheduleCard(r){
 const high=max(r.schedule,x=>x.length)
 const idx=r.schedule.findIndex(x=>x.length===high)
 return `<div class=card><h3>When you train</h3>
 <div class=hours><span></span>${weekdays.map(d=>'<span>'+d[0]+'</span>').join('')}
 ${r.schedule.map((list,i)=>`${i%7===0?'<span>'+['00–06','06–12','12–18','18–24'][i/7]+'</span>':''}<button aria-label="${weekdays[i%7]} ${timeLabels[Math.floor(i/7)]}, ${list.length} workouts" onclick="hourDetail(${i})" style="background:${!list.length?'#edf2ed':list.length===high?'#13523c':list.length/high<.5?'#c3eeae':'#74c286'};color:${list.length===high?'white':'#173626'}">${list.length||''}</button>`).join('')}</div>
 <p>${high>1?'Most frequent start · '+weekdays[idx%7]+' '+timeLabels[Math.floor(idx/7)].toLowerCase()+'. ':''}Tap a time slot to see sessions.</p></div>`
}
function hourDetail(i){
 const list=report.schedule[i]
 show(weekdays[i%7]+' '+timeLabels[Math.floor(i/7)].toLowerCase(),list.map(a=>`<button class="row item" onclick="$('modal').close();review(${a.id})"><span>${safe(sessionName(a))}<em>${journalDate(a.id)}</em></span>›</button>`).join('')||'<p>No sessions started here.</p>')
}
function milestones(r){
 const badges=[['Sessions',r.all.length,[1,5,10,25,50,100,250,500]],['Reps',metrics.Reps(r.all),[100,500,1000,5000,10000,50000,100000]],['Tonnes lifted',sum(r.all,total)/1000,[1,10,50,100,250,500,1000]]]
 return '<div class=card><h3>Lifetime milestones</h3>'+badges.map(([k,v,goals])=>{
  const next=goals.find(n=>n>v)
  return `<div class=badgeLine><div class=row><b>${k}</b><em>${fmt(v)} / ${next?fmt(next):'Complete ✓'}</em></div><progress value="${v}" max="${next||v}"></progress></div>`
 }).join('')+'</div>'
}


function strength(r){
 const ranked=r.ranking.map(([n])=>n)
 if(focusId==null)focusId=ranked[0]??0
 const ids=[...new Set([...ranked,...catalog().map(x=>x.id)])]
 const current=r.selected.map(a=>[a,a.sets.filter(x=>x.n===focusId)]).filter(x=>x[1].length)
 const points=current.map(([a,sets])=>[journalDate(a.id),lifts[lift](sets)||(lift==='Est. 1RM (kg)'?null:0)])
 const best=Object.fromEntries(Object.entries(lifts).map(([k,f])=>{
  const value=max(current,x=>f(x[1]))
  return [k,current.length&&(value||k!=='Est. 1RM (kg)')?nice(value):'—']
 }))
 const peakLoad=max(current,x=>lifts['Heaviest (kg)'](x[1]))
 const ladder=new Map()
 for(const [a,sets] of current)for(const set of sets){
  if(!set.w)continue
  if((ladder.get(set.r)?.w||0)<set.w)ladder.set(set.r,{w:set.w,id:a.id})
 }
 const unit=lift.includes('kg')?' kg':''
 return `<div class="card strength">
 <select aria-label="Exercise" id=exerciseSelect onchange="focusId=+this.value;analytics()">${ids.map(id=>`<option value="${id}" ${focusId===id?'selected':''}>${safe(titleOf(id))}</option>`).join('')}</select>
 <div class=row><h3>Best · ${best[lift]}${unit}</h3><select aria-label="Exercise metric" onchange="lift=this.value;analytics()">${options(lifts,lift)}</select></div>
 ${plot('exercisePoint',points,unit,true)}
 <p>${lift==='Est. 1RM (kg)'?'Epley estimate for 2–12 reps or a logged single. Ineligible sets are skipped.':'One point per session, in workout order.'}</p></div>
 <h3>Best session by metric</h3>${cards(best)}
 ${ladder.size?`<div class=card><h3>Rep ladder</h3><p>Heaviest set at each exact rep count</p>
 ${[...ladder].sort((a,b)=>a[0]-b[0]).map(([reps,x])=>`<button class="row ladder" onclick="review(${x.id})"><span>${reps} ${reps===1?'rep':'reps'}</span><div class=bar><div style="width:${100*x.w/peakLoad}%"></div></div>${kilo(x.w)} ›</button>`).join('')}</div>`:''}
 <div class=card id=weightRecords><h3>Weight records · ${r.prs.length}</h3><p>All exercises · first weights are baselines</p>
 ${r.prs.map(x=>`<button class="row item" onclick="review(${x.id})"><span>${safe(titleOf(x.n))}<em>${date(x.id)} · ${kilo(x.old)} → ${kilo(x.w)}</em></span><b>+${kilo(x.w-x.old)}</b></button>`).join('')||'<p>No previous weight beaten in this period.</p>'}
 <details><summary>New baselines · ${r.records.length-r.prs.length}</summary>${r.records.filter(x=>!x.old).map(x=>`<button class="row item" onclick="review(${x.id})">${safe(titleOf(x.n))} · ${kilo(x.w)} ›</button>`).join('')}</details></div>
 <div class=card><h3>Most trained</h3>${r.ranking.slice(0,8).map(([n,v],i)=>`<button class="row item" onclick="seeLift(${n})"><em>0${i+1}</em><span>${safe(titleOf(n))}</span>${v} sessions ›</button>`).join('')||'<p>Log your first workout to start ranking exercises.</p>'}</div>`
}
const muscleRegions={Chest:[0],Arms:[5,6,7],Core:[12,13],Legs:[8,9,10,11,15,16],Back:[1,2,3,14],Shoulders:[4,17]}
function regionCounts(sets){
 return Object.values(muscleRegions).map(ids=>sets.filter(x=>ids.some(i=>exercise(x.n)?.primary.includes(muscles[i]))).length)
}
function radar(r){
 const values=regionCounts(r.sets),before=regionCounts(r.previous.flatMap(a=>a.sets))
 const highest=Math.max(...values,...before,1)
 const xy=(i,radius)=>[160+radius*Math.sin(i*Math.PI/3),131-radius*Math.cos(i*Math.PI/3)]
 const shape=lengths=>lengths.map((v,i)=>xy(i,v).join(',')).join(' ')
 const line=values=>shape(values.map(x=>82*x/highest))
 return `<svg class=radar viewBox="0 0 320 260" role="img" aria-label="Primary set counts by region">
 ${[1,2,3,4].map(i=>`<polygon points="${shape(values.map(()=>20.5*i))}" stroke="#d2dfd6" fill="none"/>`).join('')}
 ${values.map((v,i)=>`<line x1="160" y1="131" x2="${xy(i,82)[0]}" y2="${xy(i,82)[1]}" stroke="#d2dfd6"/>`).join('')}
 ${r.previous.length?`<polygon points="${line(before)}" stroke="#ac784f" stroke-width="2" stroke-dasharray="4 3" fill="none"/>`:''}
 <polygon points="${line(values)}" stroke="#155c40" fill="#9bde8a" fill-opacity=".55" stroke-width="2.5"/>
 ${values.map((v,i)=>`<circle cx="${xy(i,82*v/highest)[0]}" cy="${xy(i,82*v/highest)[1]}" r="4" fill="#155c40"/>
 <text x="${xy(i,119)[0]}" y="${xy(i,109)[1]-3}" font-size="12" text-anchor="middle" fill="#375445">${Object.keys(muscleRegions)[i]}</text>
 <text x="${xy(i,119)[0]}" y="${xy(i,109)[1]+14}" font-weight="bold" font-size="15" text-anchor="middle" fill="#123f2d">${v}</text>`).join('')}</svg>`
}
function musclePanel(r){
 const counts=muscles.map(m=>[m,...['primary','secondary'].map(k=>r.sets.filter(x=>exercise(x.n)?.[k].includes(m)).length)]).filter(a=>a[1]+a[2]).sort((a,b)=>b[1]-a[1]||b[2]-a[2])
 const top=max(counts,a=>a[1]+a[2])
 const byWeek=new Map()
 for(const a of r.selected){
  const monday=weekStart(day(a.id))
  const count=a.sets.filter(x=>exercise(x.n)?.primary.includes(muscleKey)).length
  byWeek.set(monday,(byWeek.get(monday)||0)+count)
 }
 const weekly=[]
 for(let d=weekStart(r.first);d<=r.today;d+=7){
  weekly.push(['Week of '+(range?shortDate(local(d)):date(local(d))),byWeek.get(d)||0])
 }
 return `<div class=card><h3>Training balance</h3><p>Primary sets by region</p>${radar(r)}
 <div class=key><b>● Current</b>${r.previous.length?'<span>┄ Previous period</span>':''}</div>
 <p>Each set counts once per primary region. Neck is grouped with shoulders.</p></div>
 <div class=card><div class=row><h3>Weekly sets</h3><select aria-label="Primary muscle" onchange="muscleKey=this.value;analytics()">${options(Object.fromEntries(muscles.map(m=>[m,1])),muscleKey)}</select></div>
 ${plot('musclePoint',weekly,' sets')}<p>Primary sets · Monday to Sunday, within the selected dates.</p></div>
 <div class=card><h3>Muscle distribution</h3><div class=key><b>● Primary</b><span style="color:#547938">● Secondary</span></div>
 ${counts.map(([m,p,s])=>`<button class=muscleBar onclick="muscleKey=this.dataset.name;analytics();$('musclePoint').closest('.card').scrollIntoView({block:'center'})" data-name="${m}"><div class=row><b>${m}</b>${p} · ${s}</div><div class=bar><div style="width:${100*p/top}%"></div><div style="width:${100*s/top}%"></div></div></button>`).join('')||'<p>No targeted sets yet.</p>'}
 <p>A set can target multiple muscles. Tap a muscle to explore its weekly trend.</p></div>`
}
function bodyPanel(r){
 const items=(data.body||[]).filter(x=>(!range||day(x.id)>=r.first)&&day(x.id)<=r.today).sort((a,b)=>a.id-b.id)
 const rows=items.filter(x=>x.key===bodyKey)
 const delta=rows.length>1?rows.at(-1).value-rows[0].value:null
 return `<div class=card><div class=row><h3>Measurements</h3><button class=soft onclick="measure()">＋ Log</button></div>
 <select aria-label="Measurement" onchange="bodyKey=this.value;analytics()">${options(measures,bodyKey)}</select>
 <h2>${rows.length?nice(rows.at(-1).value):'—'}</h2>
 ${delta!==null?`<em>${delta>0?'+':''}${nice(delta)} since ${date(rows[0].id)}</em>`:''}
 ${plot('measurementPoint',rows.map(x=>[date(x.id),x.value]),'',true)}</div>
 <div class=card><h3>Latest in this period</h3>${[...new Set(items.map(x=>x.key))].map(k=>{
  const x=items.filter(x=>x.key===k).at(-1)
  return `<button class="row item" onclick="bodyKey=this.dataset.key;analytics()" data-key="${k}"><span>${k}<em>${date(x.id)}</em></span>${nice(x.value)} ›</button>`
 }).join('')||'<p>Log your first measurement to start a trend.</p>'}</div>`
}
function analytics(){
 tracks.clear()
 report=trainingReport(data.past,day(Date.now()),range)
 const draw={Overview:overview,Strength:strength,Muscles:musclePanel,Body:bodyPanel}
 $('insights').innerHTML=`<div class="row insightsHead"><h2>Analytics</h2><button class=recapLaunch onclick="openRecap()" ${report.selected.length?'':'disabled'}>✦　Recap</button></div>
 <div class=insightNav>${insightPages.map(p=>`<button aria-pressed="${insightPage===p}" onclick="changeInsight(this.textContent)">${p}</button>`).join('')}</div>
 <div class=rangeNav>${[7,28,84,365,0].map((d,i)=>`<button aria-pressed="${range===d}" onclick="range=${d};analytics()">${['7D','4W','12W','1Y','All'][i]}</button>`).join('')}</div>
 ${draw[insightPage](report)}`
 for(const [key,series] of tracks)inspectPoint(key,series.coords.length-1)
 if($('heat'))$('heat').scrollLeft=year===new Date().getFullYear()?Math.max(0,Math.floor((report.today-day(new Date(year,0,1)))/7)*12-$('heat').clientWidth+50):0
}
