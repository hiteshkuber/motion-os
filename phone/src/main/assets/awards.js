// Rebuild from completed sessions so edits and deletions don't leave stale badges.
function awardBook(history,today){
 const report=trainingReport(history,today,0)
 const awards=[
  ['First lift','Finish your first workout',1,'spark'],
  ['Early bird','Start before 7 am',1,'sun'],
  ['Night lifter','Start at 9 pm or later',1,'moon'],
  ['Four in a row','Train four weeks in a row',4,'fire'],
  ['Leg day loyalist','Train legs on 10 different days',10,'shoe'],
  ['Bench club','Bench press at least 100 kg',100,'weight'],
  ['Century','Complete 100 workouts',100,'cup'],
  ['The million','Lift 1,000,000 kg in total',1000000,'gem']
 ].map(([name,goal,target,icon])=>({name,goal,target,icon,value:0}))
 let weeks=0,lastWeek,bench=0,volume=0
 const legs=new Set()
 report.all.forEach((a,i)=>{
  const hour=new Date(a.id).getHours(),d=day(a.id),week=weekStart(d)
  if(week!==lastWeek){weeks=week===lastWeek+7?weeks+1:1;lastWeek=week}
  if(a.sets.some(x=>muscleRegions.Legs.some(i=>exercise(x.n)?.primary.includes(muscles[i]))))legs.add(d)
  bench=Math.max(bench,max(a.sets,x=>x.n===0?x.w:0))
  volume+=total(a)
  const values=[1,Number(hour<7),Number(hour>=21),weeks,legs.size,bench,i+1,volume]
  awards.forEach((badge,k)=>{
   badge.value=Math.max(badge.value,values[k])
   if(badge.value>=badge.target)badge.at??=a.id
  })
 })
 return {awards,earned:awards.filter(b=>b.at),report}
}
const medalPaths={
 spark:'M12 2Q13 11 22 12Q13 13 12 22Q11 13 2 12Q11 11 12 2Z',
 sun:'M6 12a6 6 0 1 0 12 0a6 6 0 1 0-12 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5M20 20l-1.5-1.5M4 20l1.5-1.5M20 4l-1.5 1.5',
 moon:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11ZM17 2v6M14 5h6',
 fire:'M13 2c1 6-6 7-5 12-2-1-2-4-2-4-6 15 18 16 13 0l-2 3C18 8 16 4 13 2Z',
 shoe:'M4 4h7l1 7 8 4q3 1 1 5H3l1-16ZM3 16l18 1M12 11l-3 2',
 weight:'M2 9v6m3-9v12m14-12v12m3-9v6M5 12h14',
 cup:'M6 3h12v6a6 6 0 0 1-12 0ZM6 5H2q0 7 5 7M18 5h4q0 7-5 7M12 15v5m-5 1h10',
 gem:'M6 4h12l4 6-10 11L2 10ZM2 10h20M12 4l-4 6 4 11 4-11Z'
}
function medal(icon){
 return '<svg class="glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2" aria-hidden="true"><path d="'+medalPaths[icon]+'"/></svg>'
}
function companion(mood){
 const sleep=mood==='sleep',rest=mood==='rest',win=mood==='record',strong=mood==='strong'
 const arms=strong?'M30 54Q4 62 13 36L18 40M70 54Q96 62 87 36L82 40':rest||sleep?'M32 56L23 66M68 56L77 66':'M32 55L14 35M68 55L86 35'
 const eyes=sleep||rest?'M34 47q4 5 8 0M58 47q4 5 8 0':win?'M34 48l4-4 4 4M58 48l4-4 4 4':'M38 46v3M62 46v3'
 const extra=win?'<path fill="#ffb535" d="M32 22l-4-16 14 8L50 2l8 12 14-8-4 16Z"/>':sleep?'<path stroke="#8860c0" stroke-width="3" d="M63 17h9l-9 8h9M76 4h13L76 16h13"/>':mood==='finish'?'<path fill="#5baec6" d="M72 21q-12 15 0 15t0-15"/>':rest?'<path stroke="#508772" stroke-width="3" stroke-linecap="round" d="M42 7h18M48 14h11"/>':'<path fill="#fdad37" d="M19 6l3 7 7 3-7 3-3 7-3-7-7-3 7-3zM80 9l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>'
 return `<svg class="pal" viewBox="0 0 100 84" aria-hidden="true"><ellipse cx="50" cy="77" rx="35" ry="4" fill="#264c3a" opacity=".13"/>
 <g stroke="#89c55b" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${arms}"/><path d="M40 66l-5 8h-5M60 66l5 8h5"/></g>
 <path d="M19 52C20 10 80 10 81 52Q82 72 50 72T19 52" fill="#c3f692" stroke="#94d468" stroke-width="1.5"/>
 <path d="${eyes}M46 53q4 5 8 0" stroke="#13392c" fill="none" stroke-linecap="round" stroke-width="3.5"/><path d="M29 54h4m34 0h4" stroke="#ff9f88" stroke-width="4" stroke-linecap="round"/>${extra}</svg>`
}
let collection,buddyMood
function refreshBuddy(){
 collection=awardBook(data.past,day(Date.now()))
 buddyMood=''
 const best=new Map()
 for(const a of collection.report.all)for(const x of a.sets)best.set(x.n,Math.max(best.get(x.n)||0,x.w))
 const pr=s?.sets.some(x=>best.get(x.n)>0&&x.w>best.get(x.n))
 const off=data.restDays?.includes((collection.report.today+3)%7)
 const first=!collection.report.all.some(a=>day(a.id)>=collection.report.thisWeek)
 const mood=pr?'record':!s&&off?'sleep':collection.report.streak>=4?'strong':first?'first':'finish'
 const labels={record:'New weight record!',sleep:'Rest day',strong:'On a streak',first:'A fresh week',finish:'Ready to go'}
 const host=$('buddyState')
 host.dataset.mood=mood
 host.dataset.label=labels[mood]
 updateBuddy()
}
function updateBuddy(){
 const host=$('buddyState')
 const mood=s?.rest?.until>Date.now()?'rest':host.dataset.mood
 if(!mood||mood===buddyMood)return
 buddyMood=mood
 host.innerHTML=companion(mood)
 host.setAttribute('aria-label',mood==='rest'?'Resting':host.dataset.label)
 host.hidden=!s&&mood==='finish'
 document.querySelector('.buddy').hidden=!host.hidden
}
function awardLink(){
 if(collection.report.today!==day(Date.now())||collection.report.all.length!==report.all.length)refreshBuddy()
 const {earned,awards}=collection
 return '<button class="row awardLink" onclick="showAwards()">'+medal('cup')+'<b>Achievements</b><span>'+earned.length+' / '+awards.length+'　›</span></button>'
}
function showAwards(){
 const {earned,awards}=collection
 show('Achievements',`<div class="row trophyHead"><div><b>${earned.length} of ${awards.length} collected</b><p>All completed workouts</p></div>${companion(earned.length?'record':'first')}</div>
 <div class=medals>${awards.map(b=>`<div class="badge ${b.at?'unlocked':''}"><div>${medal(b.icon)}</div><b>${b.name}</b><p>${b.goal}</p>
 ${b.at?'<em>✓ '+date(b.at)+'</em>':'<progress max="'+b.target+'" value="'+b.value+'"></progress><em>'+nice(b.value)+' / '+nice(b.target)+'</em>'}</div>`).join('')}</div>
 <details class=offDays><summary>Weekly rest days</summary><p>Pick days for your buddy to take a nap. You can still train.</p>
 ${weekdays.map((d,i)=>`<button aria-pressed="${!!data.restDays?.includes(i)}" onclick="toggleOffDay(${i},this)">${d}</button>`).join('')}</details>`)
 $('modal').scrollTop=0
}
function toggleOffDay(i,button){
 const days=new Set(data.restDays||[])
 if(!days.delete(i))days.add(i)
 data.restDays=[...days]
 button.setAttribute('aria-pressed',String(days.has(i)))
 save();refreshBuddy()
}
function awardMoment(a){
 if(!a.sets.length)return ''
 const {earned,report}=collection
 const badges=earned.filter(b=>b.at===a.id)
 const records=report.prs.filter(x=>x.id===a.id)
 const first=!report.all.some(x=>x.id<a.id&&weekStart(day(x.id))===weekStart(day(a.id)))
 const label=records.length?records.length+' weight record'+(records.length===1?'':'s'):first?'First workout this week':'Workout complete'
 return '<button class="row awardMoment" onclick="showAwards()">'+companion(records.length?'record':'finish')+'<div><b>'+label+'</b><em>'+(badges.length?'Unlocked · '+badges.map(x=>x.name).join(' · '):'View achievements')+'</em></div>›</button>'
}
