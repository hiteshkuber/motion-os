// Run node tests/sessionPulse.cjs at the repository root.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const asset=name=>fs.readFileSync('phone/src/main/assets/'+name,'utf8')
const days={}
const context=vm.createContext({localStorage:{getItem:()=>JSON.stringify(days)},
 window:{},data:{past:[]},render(){},tick(){},receiveRest(){},refreshJournal(){}})
const run=code=>vm.runInContext(code,context)
run(asset('sessionPulse.js'))
const html=asset('index.html')
run('let s=null;'+html.slice(html.indexOf('function save()'),html.indexOf('function syncError()')))
const {sessionPulse,pulseGraph,receive}=context
const id=Date.UTC(2026,0,1,23,59,10)
const startMinute=Math.floor(id/60000)
const a={id,end:id+120000,sets:[]}
// Workout spans midnight. Exclude pre-start, post-stop and background samples.
days.one={pulse:{[startMinute-1]:[167,1,59],[startMinute]:[107,1,11]}}
days.two={pulse:{[startMinute+1]:[201,0,15],[startMinute+2]:[152,1,8],[startMinute+3]:[180,1,10]}}
let p=sessionPulse(a)
assert.equal(p.samples.length,2)
assert.equal(p.mean,130)
assert.equal(p.high,152)
assert.equal(p.low,107)
assert.equal(pulseGraph(p).line.match(/M/g).length,2)
assert.equal(sessionPulse({...a,bpm:[]}).samples.length,0)
const msg={...a,bpm:[-1,211,0,99,15500,123,31000,0,49000,266,89000,145,120000,110,120001,209],peak:165,rev:1,time:a.end,status:'Stopped'}
receive(msg)
receive(msg)
receive({id,time:a.end+5000,hr:102,status:'Tracking'})
const saved=JSON.parse(context.localStorage.motion).past
assert.equal(saved.length,1)
assert.equal(saved[0].m.status,'Stopped')
assert.equal(saved[0].m.bpm,undefined)
p=sessionPulse(saved[0])
assert.equal(p.samples.length,4)
assert.equal(p.mean,119)
assert.equal(p.low,99)
assert.equal(p.high,165)
assert.equal(pulseGraph(p).line.match(/M/g).length,3)
assert.equal(pulseGraph(p).xy.at(-1)[0],294)
const short=sessionPulse({...saved[0],end:id+20000,recordedEnd:a.end})
assert.equal(short.samples.length,2)
assert.equal(short.high,123)
assert.equal(sessionPulse({...saved[0],end:id+200000}).samples.length,4)
assert.equal(sessionPulse({...a,bpm:[0,82]}).mean,82)
assert.equal(sessionPulse({...a,bpm:[15000,88,15000,110]}).samples.length,1)
assert.equal(html.includes('id=healthTab'),false)
const manifest=fs.readFileSync('watch/src/main/AndroidManifest.xml','utf8')
assert.doesNotMatch(manifest,/DailyListener|DailyBoot|BODY_SENSORS_BACKGROUND/)
console.log('Session-only heart rate, late sync, legacy samples, gaps and duration changes passed.')
