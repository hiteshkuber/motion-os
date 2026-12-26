// Run from the repository root with node tests/guided.cjs.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const asset=name=>fs.readFileSync('phone/src/main/assets/'+name,'utf8')
const html=asset('index.html'),plus=asset('plus.js')
const context=vm.createContext({data:{past:[],plans:[]},window:{},localStorage:{},
 render(){},receiveRest(){},refreshJournal(){},tick(){}})
const run=code=>vm.runInContext(code,context)
run(html.slice(html.indexOf('const groups='),html.indexOf('let data=')))
run(html.slice(html.indexOf('function total('),html.indexOf('function rows(')))
run(plus.slice(0,plus.indexOf('data.custom.forEach(publish)')))
run(plus.slice(plus.indexOf('const date='),plus.indexOf('let muscleKey=')))
for(const f of ['insights','progression','guide','awards'])run(asset(f+'.js'))
run('let s=null;function $(){return null}')
run(html.slice(html.indexOf('function save()'),html.indexOf('function syncError()')))
run(`
 const template={name:'Push',steps:[{n:0,c:2,r:10},{n:2,c:2,r:12}]}
 data.plans=[template]
 s={id:1,sets:[],plan:copyRoutine(template)}
 const state=()=>guideState(s)
`)
assert.equal(run('state().current.n'),0)
assert.equal(run('state().seconds'),4*45+120*2+60)
run('s.plan.steps[0].skip=true')
assert.equal(run('state().current.n'),2)
assert.equal(run('state().remaining'),2)
assert.equal(run('template.steps[0].skip'),undefined)
run('s.plan.steps[0].skip=false;s.rest={seconds:0,stamp:1,auto:false}')
assert.equal(run('state().seconds'),4*45)
run(`
 s.sets=[{n:0,r:8,w:45}]
 window.Phone={routine:j=>window.sent=JSON.parse(j),guidebook:j=>window.book=JSON.parse(j)}
 const event={id:1,sets:[{n:0,r:10,w:50,key:1}],rev:1}
 receive(event);receive(event);syncGuide()
`)
assert.equal(run('window.sent.covered'),1)
assert.equal(run('window.sent.steps[0].done'),2)
assert.equal(run('window.book[0].steps[0].rest'),120)
assert.equal(run('state().current.n'),2)
run('s.sets.pop();syncGuide()')
assert.equal(run('window.sent.steps[0].done'),1)
assert.equal(run('window.sent.covered'),1)
assert.equal(run('state().current.n'),0)
run(`receive({...event,rev:2,plan:{...template,version:99,steps:template.steps.slice().reverse()}})
receive({...event,rev:3,plan:{...template,version:1}})`)
assert.equal(run('state().current.n'),2)
assert.equal(run('s.sets.length'),1)
run(`
 const today=day(new Date(2026,6,12))
 const history=Array.from({length:100},(_,i)=>{
  const id=local(today-99+i)+(i===0?5:i===1?21:12)*3600000
  return {id,end:id+3600000,sets:[{n:0,w:100,r:50},{n:9,w:100,r:50}]}
 })
 const earned=xs=>awardBook(xs,today).earned.map(x=>x.name)
`)
assert.equal(run('earned(history).length'),8)
assert.equal(run('earned(history.slice(1)).includes("Century")'),false)
assert.equal(run('earned(history.slice(1)).includes("The million")'),false)
assert.equal(run('earned(history.slice(1)).includes("Early bird")'),false)
assert.equal(run('earned(history.slice(-9)).includes("Leg day loyalist")'),false)
assert.equal(run('earned(history.slice(-10)).includes("Leg day loyalist")'),true)
assert.equal(run('earned(history.slice(-7)).includes("Four in a row")'),false)
assert.equal(run('earned([{id:1,sets:[]},{...history[0],sets:[]}]).length'),0)
run('history.forEach(a=>a.sets[0].w=95)')
assert.equal(run('earned(history).includes("Bench club")'),false)
assert.equal(run('earned(history).includes("The million")'),false)
console.log('Guided progress, rest, mixed-device logs, routine revisions and all eight achievements passed.')
