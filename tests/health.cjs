// Run from the repo root with Node 18+. No packages or connected devices needed.
const fs = require('node:fs')
const vm = require('node:vm')
const assert = require('node:assert/strict')
const context = vm.createContext({
  localStorage: {getItem(){return null},setItem(){}},
  day: t => Math.floor(t/86400000), local: d => d*86400000,
  sum: (xs,f) => xs.reduce((n,x)=>n+f(x),0), data:{past:[]},
  setInterval(){}, setTimeout(){}, clearTimeout(){}
})
const run = code => vm.runInContext(code,context)
for(const name of ['health','heart','sleep']){
  run(fs.readFileSync('phone/src/main/assets/'+name+'.js','utf8'))
}
run(`
 const todayKey=healthDate(healthDay)
 const midnight=local(healthDay)
 const start=midnight/60000
 dailyUpdate({day:todayKey,updated:2,steps:500,moving:{[start]:1,[start+1]:1}})
 dailyUpdate({day:todayKey,updated:1,steps:300})
 data.past=[{id:midnight,end:midnight+180000,sets:[{}]}]
`)
assert.equal(run('snapshots[todayKey].steps'),500)
assert.equal(run('activeMinutes(healthDay)'),3)
assert.equal(run('zoneCounts([99,100,120,140,160,180,205].map(bpm=>({bpm,gym:true})),200).join()'),'1,1,1,1,1,2')
assert.equal(run('zoneCounts([{bpm:170,gym:false}],200).join()'),'0,0,0,0,0,0')
run(`
 const h=3600000, wake=midnight+7*h
 const rows={
   today:{beds:{[wake-9*h]:wake},transitions:{[wake]:'awake'}},
   yesterday:{transitions:{[wake-8*h]:'sleep'}}
 }
 const night=()=>nightSummary('today',watchNights(rows))
`)
assert.equal(run('night().minutes'),480)
run("rows.today.transitions[wake-h]='unknown'")
assert.equal(run('night().kind'),'timer')
run("delete rows.today.transitions[wake-h]; rows.today.transitions[wake-5*h]='awake'; rows.today.transitions[wake-4*h]='sleep'")
assert.equal(run('night().minutes'),420)
run('sleepDiary.today={minutes:400}')
assert.equal(run('night().minutes'),400)
assert.equal(run('night().kind'),'manual')
console.log('Activity, workout zones, overnight estimates and manual overrides passed.')
