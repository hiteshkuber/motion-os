// Each session starts at 90 seconds. Sync absolute deadlines so reconnects
// never restart a full interval. A skip is a newer event with no deadline.
function updateRest(seconds,run,auto=false){
 if(!s)return
 const stamp=Math.max(Date.now(),(s.rest?.stamp||0)+1)
 s.rest={id:s.id,stamp,seconds,auto,until:run&&seconds?stamp+seconds*1000:0}
 save()
 window.Phone?.rest(JSON.stringify(s.rest))
 renderRest()
}
function receiveRest(event){
 if(s && event?.id===s.id && event.stamp>(s.rest?.stamp||0)){
  s.rest=event
  save()
  renderRest()
 }
}
function renderRest(){
 $('restPanel').hidden=!s
 if(!s)return
 const {until=0,seconds=90}=s.rest||{}
 const left=Math.max(0,Math.ceil((until-Date.now())/1000))
 $('autoRest').hidden=!s.plan
 $('restSeconds').value=automatic(s)?-1:seconds
 $('restSkip').hidden=!left
 $('restClock').textContent=left?Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):until?'Ready':'Rest timer'
 $('restBar').hidden=!left
 $('restBar').max=seconds||1
 $('restBar').value=left
}
$('restSeconds').onchange=e=>{
 const v=+e.target.value
 updateRest(v<0?restFor(s.sets.at(-1)?.n):v,s.rest?.until>Date.now(),v<0)
 if(s.plan)renderGuide()
}
$('restSkip').onclick=()=>updateRest(s.rest.seconds,false,automatic(s))
