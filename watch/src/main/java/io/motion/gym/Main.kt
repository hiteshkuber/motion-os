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
 val panel by lazy { android.widget.LinearLayout(this).apply {
    orientation=1
    gravity=17
    val d=resources.displayMetrics.widthPixels
    setPadding(d/7,d/5,d/7,d/5)
 }}
 val scroll by lazy { android.widget.ScrollView(this).apply { addView(panel) } }
 fun clear(){ panel.removeAllViews();scroll.scrollTo(0,0) }
 fun action(title:String,click:()->Unit){
    panel.addView(Button(this).apply{
        text=title;isAllCaps=false;textSize=14f
        setTextColor(0xffccff78.toInt())
        setOnClickListener { click() }
    },-1,-2)
 }
 fun label(title:String)=android.widget.TextView(this).apply {
    text=title;gravity=17;textSize=15f;panel.addView(this,-1,-2)
 }
 var readout:android.widget.TextView?=null
 var shown=-1L
 var current=0
 var weight=0
 var reps=10
 var count=1
 fun home(){
    clear()
    shown=Tracker.id
    readout=label("Motion OS")
    if(shown==0L){
        action("Start Gym"){
            if(perms.any { checkSelfPermission(it)!=0 }) enable()
            else startForegroundService(Intent(this,Tracker::class.java).setAction("start"))
        }
        action("Last workout"){
            val prefs=getSharedPreferences("gym",0)
            val a=JSONObject(prefs.getString("last","{}")!!)
            clear()
            label(if(a.has("end")) java.util.Date(a.getLong("id")).toString() else "No workouts yet")
            a.optJSONArray("sets")?.let { list ->
                for(i in 0 until list.length()){
                    val x=list.getJSONObject(i)
                    label(names[x.getInt("n")]+"\n"+x.getInt("r")+" × "+x.getDouble("w")+" kg")
                }
            }
            action("Back"){home()}
        }
        action("Disconnect"){stopService(service);finish()}
    } else {
        action("Log exercise"){
            clear()
            action("Back"){home()}
            names.forEachIndexed { i,name -> action(name){
                if(i!=current){weight=0;reps=10}
                current=i;count=1;editor()
            }}
        }
        action("Repeat last set"){Tracker.instance?.repeatLast()}
        action("Stop Gym"){
            clear()
            action("Finish & save"){Tracker.stop=true;home()}
            action("Continue"){home()}
        }
    }
 }
 fun editor(){
    clear()
    label(names[current])
    fun step(title:String,change:(Int)->String){
        val line=android.widget.LinearLayout(this)
        panel.addView(line,-1,-2)
        val value=android.widget.TextView(this).apply {gravity=17;text=change(0)+title}
        fun adjust(sign:String,n:Int){
            line.addView(Button(this).apply{
                text=sign;setPadding(0,0,0,0)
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
    action("Cancel"){home()}
 }
 override fun onCreate(b:Bundle?){
    super.onCreate(b)
    setContentView(scroll)
    enable()
    panel.post(object:Runnable{
        override fun run(){
            if(isDestroyed)return
            if(shown!=Tracker.id)home()
            if(shown==0L)readout?.text="Motion OS\n"+Tracker.info
            else readout?.text=android.text.format.DateUtils.formatElapsedTime(((System.currentTimeMillis()-shown)/1000).coerceAtLeast(0))+"\n"+Tracker.info+"\n"+(Tracker.instance?.sets?.length()?:0)+" watch sets"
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
 var hr=0
 var kcal=0
 var peak=0
 var status="Starting"
 var ready=false
 val prefs by lazy { getSharedPreferences("gym",0) }
 var sets=org.json.JSONArray()
 fun logSet(n:Int,w:Double,r:Int){
    if(id==0L)return
    sets.put(JSONObject().put("n",n).put("w",w).put("r",r).put("key",sets.length()+1))
    persist(false)
 }
 fun repeatLast(){
    if(sets.length()==0){android.widget.Toast.makeText(this,"Log a set first",0).show();return}
    val x=sets.getJSONObject(sets.length()-1)
    logSet(x.getInt("n"),x.getDouble("w"),x.getInt("r"))
 }
 fun persist(done:Boolean){
    val now=System.currentTimeMillis()
    val a=JSONObject().put("id",id).put("sets",sets).put("rev",sets.length()+if(done)2 else 1)
        .put("time",now).put("status",status).put("peak",peak).put("kcal",kcal)
    if(done)a.put("end",now)
    prefs.edit().putString("last",a.toString()).putLong("closed",if(done)id else prefs.getLong("closed",0)).apply()
    client.putDataItem(PutDataRequest.create("/log/$id").setData(a.toString().toByteArray()).setUrgent())
 }
 override fun onStartCommand(intent:Intent?,flags:Int,startId:Int):Int{
    if(intent?.action=="start" && id==0L) desired=System.currentTimeMillis()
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
                    val saved=JSONObject(prefs.getString("last","{}")!!)
                    sets=if(saved.optLong("id")==id)saved.getJSONArray("sets") else org.json.JSONArray()
                    persist(false)
                    hr=0; kcal=0; peak=0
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
    status=result
    if(id!=0L){send();persist(true)}
    id=0
    info=result
 }
 fun read(item:DataItem){
    if(item.uri.path!="/session")return
    val parts=String(item.data?:return).split(",")
    val key=parts.first().toLongOrNull()?:return
    if(key<prefs.getLong("closed",0) || key<desired || (key==prefs.getLong("closed",0) && parts.last()=="true"))return
    desired=if(parts.last()=="true" && System.currentTimeMillis()-key<86400000) key else 0
 }
 override fun onDataChanged(events:DataEventBuffer){ events.forEach { read(it.dataItem) } }
 fun send(){
    info="$status\n$hr bpm · $kcal kcal"
    val data=JSONObject().put("id",id).put("hr",hr).put("peak",peak).put("kcal",kcal)
        .put("status",status).put("time",System.currentTimeMillis())
    client.putDataItem(PutDataRequest.create("/stats").setData(data.toString().toByteArray()).setUrgent())
 }
 override fun onRegistered(){ ready=true }
 override fun onRegistrationFailed(throwable:Throwable){ ready=true; info="Health Services unavailable" }
 override fun onLapSummaryReceived(lapSummary:ExerciseLapSummary){}
 override fun onAvailabilityChanged(dataType:DataType<*,*>,availability:Availability){}
 override fun onExerciseUpdateReceived(update:ExerciseUpdate){
    if(id==0L)return
    update.latestMetrics.getData(DataType.HEART_RATE_BPM).forEach {
        hr=it.value.toInt(); peak=maxOf(hr,peak)
    }
    update.latestMetrics.getData(DataType.CALORIES_TOTAL)?.let { kcal=it.total.toInt() }
    if(update.exerciseStateInfo.state.isEnded){ if(desired==id) desired=0; finishSession("Stopped") }
 }
 override fun onDestroy(){
    instance=null
    running=false
    scope.cancel()
    client.removeListener(this)
    health.clearUpdateCallbackAsync(this)
    super.onDestroy()
 }
}
