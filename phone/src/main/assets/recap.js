// Only aggregate training totals and dates are drawn. No names, health data or notes.
function openRecap(){
 const r=report
 if(!r.selected.length)return
 show('Your recap','<canvas id=recapPoster width=1080 height=1350></canvas><div class=recapButtons><button>Volume</button><button>Reps</button><button>Time</button></div><button id=sharePoster>Share image</button>')
 const c=$('recapPoster'),ctx=c.getContext('2d')
 const a=r.selected
 const repCount=metrics.Reps(a),kg=sum(a,total),minutes=metrics.Minutes(a)
 const themes=[
  ['#0a3025','#c5fe91','#3c895d','Volume lifted',nice(kg)+' kg','Equivalent to '+nice(kg/20)+' × 20 kg plates'],
  ['#3f254b','#ffd3a3','#c28091','Total reps',fmt(repCount),'Across '+fmt(r.sets.length)+' logged sets'],
  ['#172e59','#b3efff','#497bcb','Time training',describeMinutes(minutes),'Across '+new Set(a.map(x=>day(x.id))).size+' active days']
 ]
 const buttons=[...$('modal').querySelectorAll('.recapButtons button')]
 function draw(i){
  const [bg,accent,mid,title,big,below]=themes[i]
  buttons.forEach((b,n)=>b.classList.toggle('on',i===n))
  ctx.fillStyle=bg;ctx.fillRect(0,0,1080,1350)
  function textAt(str,x,y,size,weight=500,color='white',maxWidth=925){
   ctx.font=weight+' '+size+'px Arial,sans-serif'
   ctx.fillStyle=color;ctx.fillText(str,x,y,maxWidth)
  }
  ctx.save()
  ctx.translate(13,-26);ctx.scale(1.8,1.8)
  ctx.strokeStyle=accent;ctx.lineWidth=8;ctx.lineJoin='round';ctx.lineCap='round'
  ctx.stroke(new Path2D('M31,68 L42,43 C44.7,36.9 51.2,37.8 51.7,44.3 L53,61 Q53.3,64 55,61 L66.3,42.5 C69.7,36.9 75.5,38.3 75.8,44.8 L77,68'))
  ctx.restore()
  textAt('Motion OS',177,90,44,700)
  textAt('TRAINING RECAP',687,87,31,600,accent,310)
  textAt(date(local(r.first))+'  –  '+date(local(r.today)),72,211,37)
  textAt(title.toUpperCase(),72,352,36,600,accent)
  textAt(big,64,518,157,700,accent)
  textAt(below,72,606,41)
  // A contour for each slice of the poster, phase shifted by the workout count.
  const gradient=ctx.createLinearGradient(0,660,0,1100)
  gradient.addColorStop(0,accent);gradient.addColorStop(1,mid)
  ctx.strokeStyle=gradient;ctx.lineWidth=3
  for(let j=0;j<36;j++){
   ctx.beginPath()
   for(let x=-10;x<=1090;x+=5){
    const y=784+j*6+81*Math.sin(x/155+j*.065+a.length*.15)+48*Math.sin(x/109-j*.055+i)
    ctx.lineTo(x,y)
   }
   ctx.stroke()
  }
  ;[['WORKOUTS',a.length],['SETS',r.sets.length],['WEIGHT PRs',r.prs.length]].forEach(([key,value],n)=>{
   textAt(key,72+n*331,1180,29,600,accent)
   textAt(fmt(value),72+n*331,1276,76,700,'white',289)
  })
  c.setAttribute('aria-label',title+' '+big+'. '+below)
 }
 buttons.forEach((b,i)=>b.onclick=()=>draw(i))
 draw(kg?0:1)
 if(!window.Phone?.shareRecap)$('sharePoster').textContent='Download image'
 $('sharePoster').onclick=()=>{
  const png=c.toDataURL('image/png')
  if(window.Phone?.shareRecap)window.Phone.shareRecap(png.split(',')[1])
  else{
   const link=document.createElement('a')
   link.download='MotionOS-recap.png';link.href=png;link.click()
  }
 }
}
