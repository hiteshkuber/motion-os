package io.motion.gym
import android.app.*
import android.content.Intent
import android.os.*
import android.widget.Button
import androidx.health.services.client.*
import androidx.health.services.client.data.*
import com.google.android.gms.wearable.*
import kotlinx.coroutines.*
import kotlinx.coroutines.guava.await
import org.json.JSONObject

class Main:Activity(){
 val perms=arrayOf("android.permission.BODY_SENSORS","android.permission.ACTIVITY_RECOGNITION")
 val service by lazy { Intent(this,Tracker::class.java) }
 fun enable(){
    if(perms.all { checkSelfPermission(it)==0 }) startForegroundService(service)
    else requestPermissions(perms,1)
 }
 override fun onRequestPermissionsResult(code:Int,p:Array<out String>,r:IntArray){
    super.onRequestPermissionsResult(code,p,r)
    if(perms.all { checkSelfPermission(it)==0 }) enable()
 }
 val names=listOf("Bench Press","Incline Dumbbell Press","Cable Fly","Push-Up","Deadlift","Lat Pulldown","Seated Row","Pull-Up","Barbell Row","Squat","Leg Press","Lunge","Romanian Deadlift","Leg Curl","Leg Extension","Calf Raise","Hip Thrust","Overhead Press","Lateral Raise","Face Pull","Biceps Curl","Hammer Curl","Triceps Pushdown","Dip","Crunch","Leg Raise","Russian Twist")
 val custom by lazy { getSharedPreferences("custom",0) }
 fun exerciseName(n:Int)=names.getOrNull(n)?:custom.getString(n.toString(),"Custom exercise")!!
 val dp get()=resources.displayMetrics.density
 val lime=0xffc9f6a5.toInt()
 val forest=0xff102a22.toInt()
 fun Button.pill(primary:Boolean=false){
    isAllCaps=false
    stateListAnimator=null
    typeface=android.graphics.Typeface.create("sans-serif-medium",0)
    setTextColor(if(primary)forest else 0xffe9f5e7.toInt())
    val shape=android.graphics.drawable.GradientDrawable().apply {
        cornerRadius=60*dp
        setColor(if(primary)lime else 0xff19372e.toInt())
    }
    background=android.graphics.drawable.RippleDrawable(android.content.res.ColorStateList.valueOf(0x4493cd78),shape,null)
    minHeight=(44*dp).toInt()
    includeFontPadding=false
    setPadding((8*dp).toInt(),(8*dp).toInt(),(8*dp).toInt(),(8*dp).toInt())
 }
 val panel by lazy { android.widget.LinearLayout(this).apply {
    orientation=1
    gravity=17
    val d=resources.displayMetrics.widthPixels
    setPadding(d/8,d/6,d/8,d/4)
 }}
 val scroll by lazy { android.widget.ScrollView(this).apply { setBackgroundColor(0xff081a15.toInt());isVerticalScrollBarEnabled=false;addView(panel) } }
 var backAction:(()->Unit)?=null
 @Suppress("DEPRECATION","OVERRIDE_DEPRECATION")
 override fun onBackPressed(){
    val callback=backAction
    if(callback==null)super.onBackPressed() else callback()
 }
 var homeVersion=-1L
 var onHome=false
 var guided=false
 fun clear(){ onHome=false;backAction=null;panel.removeAllViews();scroll.scrollTo(0,0) }
 fun action(title:String,click:()->Unit){
    panel.addView(Button(this).apply{
        text=title;isAllCaps=false;textSize=14f
        pill(title.startsWith("Log ·") || title=="Set weight & log" || title in listOf("Start Gym","Log exercise","Log sets","Finish & save"))
        if(title=="Stop Gym")setTextColor(0xffffbca6.toInt())
        setOnClickListener { click() }
    },android.widget.LinearLayout.LayoutParams(-1,-2).apply { topMargin=(7*dp).toInt() })
 }
 fun label(title:String)=android.widget.TextView(this).apply {
    text=title;gravity=17;textSize=14f;setTextColor(0xffdeefda.toInt())
    includeFontPadding=false
    setPadding(0,(3*dp).toInt(),0,(3*dp).toInt())
    panel.addView(this,-1,-2)
 }
 var readout:android.widget.TextView?=null
 var detail:android.widget.TextView?=null
 var shown=-1L
 var current=0
 var weight=0
 var reps=10
 var count=1
 var pickerBack:(()->Unit)?=null
 fun home(){
    pickerBack=null
    clear()
    shown=Tracker.id
    onHome=true
    guided=false
    homeVersion=Tracker.instance?.guideVersion?:0L
    if(shown==0L)panel.addView(android.widget.ImageView(this).apply {
        setImageResource(R.drawable.motion)
        clipToOutline=true
        background=android.graphics.drawable.GradientDrawable().apply {cornerRadius=15*dp;setColor(forest)}
    },(48*dp).toInt(),(48*dp).toInt())
    readout=label("Motion OS").apply {textSize=if(shown==0L)21f else 26f;letterSpacing=-.03f;setTextColor(lime);typeface=android.graphics.Typeface.DEFAULT_BOLD}
    detail=label("").apply {textSize=12f}
    if(shown==0L){
        action("Start Gym"){
            if(perms.any { checkSelfPermission(it)!=0 }) enable()
            else startForegroundService(Intent(this,Tracker::class.java).setAction("start"))
        }
        action("Routines"){chooseRoutine()}
        action("Last workout"){
            val prefs=getSharedPreferences("gym",0)
            val a=JSONObject(prefs.getString("last","{}")!!)
            clear()
            backAction={home()}
            label("Last workout").setTextColor(lime)
            if(a.has("end")){
                label(java.text.SimpleDateFormat("EEE, MMM d · HH:mm",java.util.Locale.getDefault()).format(java.util.Date(a.getLong("id")))).textSize=12f
                lastPulse(a)
            }else label("No workouts yet")
            a.optJSONArray("sets")?.let { list ->
                for(i in 0 until list.length()){
                    val x=list.getJSONObject(i)
                    label(exerciseName(x.getInt("n"))+"\n"+x.getInt("r")+" × "+x.getDouble("w")+" kg")
                }
            }
            action("Back"){home()}
        }
        action("Disconnect"){stopService(service);finish()}
    } else {
        val plan=getSharedPreferences("gym",0).planFor(shown)
        if(plan!=null){
            // Keep the primary logging action near the center of a round display.
            guided=true
            readout?.textSize=14f
            readout?.text="Workout"
            panel.removeView(detail)
            guidedHome(plan)
            panel.addView(detail,-1,-2)
        }
        action("Log exercise"){musclePicker()}
        if(plan==null)action("Routines"){chooseRoutine()}
        action("Repeat last set"){Tracker.instance?.repeatLast()}
        action("Rest timer"){
            clear()
            backAction={home()}
            action("Skip rest"){Tracker.instance?.let { it.changeRest(it.restSeconds,true,it.restAuto) };home()}
            label("Rest after sets")
            if(plan!=null)action("Auto by exercise"){
                Tracker.instance?.let { it.changeRest(it.restSeconds,true,true) }
                home()
            }
            for(seconds in listOf(30,60,90,120,180,0)){
                action(if(seconds==0)"Off" else "$seconds sec"){
                    Tracker.instance?.let { it.changeRest(seconds,seconds==0 || it.restUntil<=System.currentTimeMillis()) }
                    home()
                }
            }
            action("Back"){home()}
        }
        action("Stop Gym"){
            clear()
            backAction={home()}
            label("Finish workout?")
            action("Finish & save"){Tracker.instance?.requestStop();home()}
            action("Continue"){home()}
        }
    }
 }
 fun suggestion(){
    val prefs=getSharedPreferences("gym",0)
    val cache=JSONObject(prefs.getString("suggestions","{}")!!)
    val tip=cache.optJSONObject(current.toString())?:return
    val planId=tip.optLong("session")
    if(planId!=0L && planId!=shown)return
    val age=System.currentTimeMillis()-tip.optLong("end")
    if(age !in 0L..2419200000L)return
    val logged=Tracker.instance?.sets?:return
    for(i in 0 until logged.length())if(logged.getJSONObject(i).getInt("n")==current)return
    val w=tip.getDouble("w")
    val r=tip.getInt("r")
    val load=if(w==0.0)"Bodyweight" else "$w kg"
    label(tip.getString("reason")).apply {textSize=12f}
    if(w*2==(w*2).toInt().toDouble()){
        action("Use $load × $r"){
            weight=(w*2).toInt()
            reps=r
            count=1
            editor(false)
        }
    } else label("$load × $r")
 }
 fun editor(showTip:Boolean=true){
    clear()
    backAction=pickerBack
    label(exerciseName(current))
    if(showTip)suggestion()
    fun step(title:String,change:(Int)->String){
        val line=android.widget.LinearLayout(this)
        panel.addView(line,android.widget.LinearLayout.LayoutParams(-1,-2).apply { topMargin=(5*dp).toInt() })
        val value=android.widget.TextView(this).apply {gravity=17;text=change(0)+title;setTextColor(lime);textSize=14f}
        fun adjust(sign:String,n:Int){
            line.addView(Button(this).apply{
                pill();text=sign;setPadding(0,0,0,0)
                setOnClickListener {value.text=change(n)+title}
                setOnLongClickListener {value.text=change(n*10)+title;true}
            },android.widget.LinearLayout.LayoutParams(0,-2,1f))
        }
        adjust("−",-1)
        line.addView(value,android.widget.LinearLayout.LayoutParams(0,-2,2f))
        adjust("+",1)
    }
    step(" kg"){weight=(weight+it).coerceIn(0,4000);(weight/2.0).toString()}
    step(" reps"){reps=(reps+it).coerceIn(1,999);reps.toString()}
    step(" sets"){count=(count+it).coerceIn(1,50);count.toString()}
    action("Log sets"){
        if(shown==Tracker.id)repeat(count){Tracker.instance?.logSet(current,weight/2.0,reps)}
        home()
    }
    action("Cancel"){pickerBack?.invoke()?:home()}
 }
 override fun onCreate(b:Bundle?){
    super.onCreate(b)
    window.statusBarColor=0xff081a15.toInt()
    setContentView(scroll)
    // Retire the old passive registration on upgrade. Keep historical data.
    val daily=dailyPrefs()
    if(!daily.getBoolean("workoutOnly",false)){
        daily.edit().putBoolean("enabled",false).putBoolean("pulseEnabled",false)
            .putBoolean("autoSleep",false).apply()
        runCatching {
            val cleared=HealthServices.getClient(this).passiveMonitoringClient.clearPassiveListenerServiceAsync()
            cleared.addListener({
                runCatching { cleared.get() }.onSuccess { daily.edit().putBoolean("workoutOnly",true).apply() }
            },mainExecutor)
        }
    }
    enable()
    panel.post(object:Runnable{
        override fun run(){
            if(isDestroyed)return
            if(shown!=Tracker.id || (shown!=0L && onHome && homeVersion!=(Tracker.instance?.guideVersion?:0L)))home()
            if(shown==0L)detail?.text=if(Tracker.running && Tracker.info.startsWith("Start")) "Ready" else if(Tracker.running)Tracker.info else "Link off"
            else {
                val elapsed=android.text.format.DateUtils.formatElapsedTime(((System.currentTimeMillis()-shown)/1000).coerceAtLeast(0))
                val end=Tracker.instance?.restUntil?:0L
                val remaining=(end-System.currentTimeMillis()+999)/1000
                val rest=when {
                    end==0L -> ""
                    remaining<=0L -> " · Ready"
                    else -> " · Rest "+android.text.format.DateUtils.formatElapsedTime(remaining)
                }
                readout?.text=when {
                    !guided -> elapsed
                    remaining>0 -> "Rest "+android.text.format.DateUtils.formatElapsedTime(remaining)
                    Tracker.info.startsWith("Tracking") -> elapsed+" · "+Tracker.info.substringAfter("\n").substringBefore(" ·")
                    else -> elapsed
                }
                detail?.text=Tracker.info.removePrefix("Tracking\n")+"\n"+(Tracker.instance?.sets?.length()?:0)+" sets"+rest
            }
            panel.postDelayed(this,600)
        }
    })
 }
}
class Tracker:Service(), DataClient.OnDataChangedListener, ExerciseUpdateCallback {
 companion object {
    var instance:Tracker?=null
    var running=false
    var stop=false
    var id=0L
    var info="Start Gym on phone"
 }
 val scope=CoroutineScope(SupervisorJob()+Dispatchers.Main)
 val client by lazy { Wearable.getDataClient(this) }
 val health by lazy { HealthServices.getClient(this).exerciseClient }
 var desired=0L
 private var stopAt=0L
 fun requestStop(){
    if(id==0L)return
    stopAt=System.currentTimeMillis()
    stop=true
 }
 private var trace:SessionPulse?=null
 var pulseTime=0L
 var hr=0
 var kcal=0
 var peak=0
 var status="Starting"
 var ready=false
 val prefs by lazy { getSharedPreferences("gym",0) }
 var restUntil=0L
 var restStamp=0L
 var restSeconds=90
 var restAuto=true
 var guideVersion=0L
 private var startingPlan:JSONObject?=null
 private var timer:Job?=null
 private var lock:PowerManager.WakeLock?=null
 private fun cancelTimer(){
    timer?.cancel()
    timer=null
    if(lock?.isHeld==true)lock?.release()
    lock=null
 }
 private fun restoreRest(){
    restUntil=0L
    restStamp=0L
    restSeconds=90
    restAuto=true
    for(key in listOf("rest","remoteRest")){
        val event=JSONObject(prefs.getString(key,"{}")!!)
        if(event.optLong("id")==id)applyRest(event)
    }
 }
 private fun restData()=JSONObject().put("id",id).put("stamp",restStamp)
    .put("until",restUntil).put("seconds",restSeconds).put("auto",restAuto)
 fun changeRest(seconds:Int,skip:Boolean=false,auto:Boolean=false){
    val stamp=maxOf(System.currentTimeMillis(),restStamp+1)
    applyRest(JSONObject().put("id",id).put("stamp",stamp)
        .put("auto",auto).put("until",if(skip)0L else stamp+seconds*1000L).put("seconds",seconds))
 }
 private fun applyRest(event:JSONObject){
    if(id==0L || event.optLong("id")!=id || event.optLong("stamp")<=restStamp)return
    cancelTimer()
    restStamp=event.getLong("stamp")
    restAuto=event.optBoolean("auto",false)
    guideVersion++
    restSeconds=event.optInt("seconds",90).coerceIn(0,180)
    restUntil=event.optLong("until")
    prefs.edit().putString("rest",restData().toString()).apply()
    val remaining=restUntil-System.currentTimeMillis()
    if(remaining !in 1L..185000L)return
    val session=id
    // Keep only the CPU awake during the countdown, even with the display off.
    lock=getSystemService(PowerManager::class.java)
        .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"MotionOS:Rest")
        .apply { acquire(remaining+3000L) }
    timer=scope.launch {
        delay(remaining)
        try {
            if(id==session && desired==session && !stop){
                getSystemService(Vibrator::class.java).vibrate(
                    VibrationEffect.createWaveform(longArrayOf(0,160,120,240),-1))
            }
        } finally {
            if(lock?.isHeld==true)lock?.release()
            lock=null
        }
    }
 }

 var sets=org.json.JSONArray()
 fun logSet(n:Int,w:Double,r:Int){
    if(id==0L)return
    sets.put(JSONObject().put("n",n).put("w",w).put("r",r).put("key",sets.length()+1))
    val guide=prefs.planFor(id)?.let { Guide(it,sets) }
    val seconds=if(restAuto && guide!=null)guide.steps.find { it.getInt("n")==n }?.optInt("rest",90)?:90 else restSeconds
    changeRest(seconds,seconds==0 || (restAuto && guide!=null && guide.queue.isEmpty()),restAuto)
    persist(false)
 }
 fun repeatLast(){
    if(sets.length()==0){android.widget.Toast.makeText(this,"Log a set first",0).show();return}
    val x=sets.getJSONObject(sets.length()-1)
    logSet(x.getInt("n"),x.getDouble("w"),x.getInt("r"))
 }
 fun persist(done:Boolean){
    if(prefs.getLong("discard",0)==id)return
    val now=System.currentTimeMillis()
    val old=JSONObject(prefs.getString("last","{}")!!)
    val rev=if(old.optLong("id")==id)old.optLong("rev")+1 else 1L
    val a=JSONObject().put("id",id).put("sets",sets).put("rev",rev)
        .put("rest",restData()).put("time",now).put("status",status).put("peak",peak).put("kcal",kcal)
    prefs.planFor(id)?.let { a.put("plan",Guide(it,sets).summary()) }
    guideVersion++
    if(done){
        val end=if(stopAt in id..now)stopAt else now
        a.put("end",end)
        // Send the trace once, never with individual set or live stats messages.
        trace?.let { a.put("bpm",it.values) }
        if(a.toString().toByteArray().size>100000)a.remove("bpm")
    }
    prefs.edit().putString("last",a.toString()).putLong("closed",if(done)id else prefs.getLong("closed",0)).apply()
    client.putDataItem(PutDataRequest.create("/log/$id").setData(a.toString().toByteArray()).setUrgent())
 }
 override fun onStartCommand(intent:Intent?,flags:Int,startId:Int):Int{
    if(intent?.action=="start" && id==0L){
        desired=System.currentTimeMillis()
        startingPlan=intent.getStringExtra("plan")?.let { JSONObject(it).put("id",desired).put("version",desired) }
    }
    return START_STICKY
 }
 override fun onBind(i:Intent?)=null
 override fun onCreate(){
    super.onCreate()
    getSystemService(NotificationManager::class.java).createNotificationChannel(NotificationChannel("gym","Training",2))
    startForeground(1,Notification.Builder(this,"gym").setSmallIcon(android.R.drawable.ic_media_play)
        .setContentTitle("Motion OS").setContentText("Gym link enabled")
        .setContentIntent(PendingIntent.getActivity(this,0,Intent(this,Main::class.java),PendingIntent.FLAG_IMMUTABLE)).build())
    running=true
    instance=this
    val old=JSONObject(prefs.getString("last","{}")!!)
    if(!old.has("end"))desired=old.optLong("id",0)
    client.addListener(this)
    client.dataItems.addOnSuccessListener { items -> try { items.forEach(::read) } finally { items.release() } }
    health.setUpdateCallback(this)
    scope.launch {
        while(isActive){
            if(stop){ stop=false; desired=0 }
            if(ready && desired!=id){
                if(id!=0L){
                    if(status=="Logger only"){finishSession("Stopped");continue}
                    try {
                        health.endExerciseAsync().await()
                        finishSession("Stopped")
                    } catch(e:Exception){ status="Retrying stop" }
                } else {
                    id=desired
                    startingPlan?.takeIf { it.optLong("id")==id }?.let { prefs.acceptGuide(it) }
                    startingPlan=null
                    restoreRest()
                    val saved=JSONObject(prefs.getString("last","{}")!!)
                    sets=if(saved.optLong("id")==id)saved.getJSONArray("sets") else org.json.JSONArray()
                    pulseTime=0L;hr=0
                    kcal=if(saved.optLong("id")==id)saved.optInt("kcal") else 0
                    peak=if(saved.optLong("id")==id)saved.optInt("peak") else 0
                    trace=SessionPulse(prefs,id)
                    persist(false)
                    try {
                        val config=ExerciseConfig.builder(ExerciseType.STRENGTH_TRAINING)
                            .setDataTypes(setOf(DataType.HEART_RATE_BPM,DataType.CALORIES_TOTAL))
                            .setIsGpsEnabled(false).setIsAutoPauseAndResumeEnabled(false).build()
                        health.startExerciseAsync(config).await()
                        status="Tracking"
                    } catch(e:Exception){ status="Logger only" }
                }
            }
            if(id!=0L) send()
            delay(2000)
        }
    }
 }
 fun finishSession(result:String){
    cancelTimer()
    status=result
    if(id!=0L){
        if(stopAt>=id){
            val sampledPeak=trace?.trim(stopAt)?:0
            peak=if(pulseTime>stopAt)sampledPeak else maxOf(peak,sampledPeak)
        }
        send()
        persist(true)
    }
    stopAt=0L
    trace=null
    prefs.edit().remove("pulseBuffer").apply()
    id=0
    info=result
 }
 fun read(item:DataItem){
    if(item.uri.path?.startsWith("/primary/")==true){
        val key=item.uri.lastPathSegment?.toIntOrNull()?:return
        getSharedPreferences("primary",0).edit().putString(key.toString(),String(item.data?:return)).apply()
        return
    }
    if(item.uri.path?.startsWith("/review/")==true){
        val edit=JSONObject(String(item.data?:return))
        val key=edit.getLong("id")
        val last=JSONObject(prefs.getString("last","{}")!!)
        if(edit.optBoolean("deleted")){
            if(key==id || key==desired){
                prefs.edit().putLong("discard",key).apply()
                if(key==desired)desired=0
            }
            if(last.optLong("id")==key)prefs.edit().remove("last").putLong("closed",key).apply()
            client.deleteDataItems(android.net.Uri.parse("wear://*/log/$key"))
        }else if(last.optLong("id")==key && last.has("end") &&
            edit.optLong("revision")>last.optLong("revision")){
            last.put("sets",edit.getJSONArray("sets")).put("revision",edit.getLong("revision"))
            prefs.edit().putString("last",last.toString()).apply()
        }
        return
    }
    if(item.uri.path=="/suggestions"){
        prefs.edit().putString("suggestions",String(item.data?:return)).apply()
        return
    }
    if(item.uri.path=="/rest"){
        val event=JSONObject(String(item.data?:return))
        val prior=JSONObject(prefs.getString("remoteRest","{}")!!)
        if(event.optLong("stamp")>prior.optLong("stamp")){
            prefs.edit().putString("remoteRest",event.toString()).apply()
            applyRest(event)
        }
        return
    }
    if(item.uri.path=="/guidebook"){
        prefs.edit().putString("guidebook",String(item.data?:return)).apply()
        return
    }
    if(item.uri.path=="/routine"){
        if(prefs.acceptGuide(JSONObject(String(item.data?:return))))guideVersion++
        return
    }
    if(item.uri.path?.startsWith("/exercise/")==true){
        val key=item.uri.lastPathSegment?.toIntOrNull()?:return
        getSharedPreferences("custom",0).edit().putString(key.toString(),String(item.data?:return)).apply()
        return
    }
    if(item.uri.path!="/session")return
    val parts=String(item.data?:return).split(",")
    val key=parts.first().toLongOrNull()?:return
    if(key<prefs.getLong("closed",0) || key<desired || (key==prefs.getLong("closed",0) && parts.last()=="true"))return
    if(parts.last()=="false" && key==id){
        stopAt=parts.getOrNull(1)?.toLongOrNull()?:System.currentTimeMillis()
    }
    desired=if(parts.last()=="true" && System.currentTimeMillis()-key<86400000) key else 0
 }
 override fun onDataChanged(events:DataEventBuffer){ events.forEach { read(it.dataItem) } }
 fun send(){
    val live=if(System.currentTimeMillis()-pulseTime in 0L..30000L)hr else 0
    val displayPulse=if(live>0)live.toString() else "—"
    info="$status\n$displayPulse bpm · $kcal kcal"
    val data=JSONObject().put("id",id).put("hr",live).put("peak",peak).put("kcal",kcal)
        .put("status",status).put("time",System.currentTimeMillis()).put("rest",restData())
    client.putDataItem(PutDataRequest.create("/stats").setData(data.toString().toByteArray()).setUrgent())
 }
 override fun onRegistered(){ ready=true }
 override fun onRegistrationFailed(throwable:Throwable){ ready=true; info="Health Services unavailable" }
 override fun onLapSummaryReceived(lapSummary:ExerciseLapSummary){}
 override fun onAvailabilityChanged(dataType:DataType<*,*>,availability:Availability){}
 override fun onExerciseUpdateReceived(update:ExerciseUpdate){
    if(id==0L)return
    val boot=bootTime()
    update.latestMetrics.getData(DataType.HEART_RATE_BPM).sortedBy { it.timeDurationFromBoot }.forEach {
        val bpm=it.pulseValue()?:return@forEach
        val time=it.getTimeInstant(boot).toEpochMilli()
        if(time<id || time<=pulseTime || stop || desired!=id)return@forEach
        trace?.add(time,bpm)
        pulseTime=time
        hr=bpm; peak=maxOf(hr,peak)
    }
    update.latestMetrics.getData(DataType.CALORIES_TOTAL)?.let { kcal=it.total.toInt() }
    if(update.exerciseStateInfo.state.isEnded){ if(desired==id) desired=0; finishSession("Stopped") }
 }
 override fun onDestroy(){
    cancelTimer()
    instance=null
    running=false
    scope.cancel()
    client.removeListener(this)
    health.clearUpdateCallbackAsync(this)
    super.onDestroy()
 }
}
