package io.motion.gym

import android.content.*
import android.os.SystemClock
import androidx.health.services.client.*
import androidx.health.services.client.data.*
import com.google.android.gms.wearable.*
import kotlinx.coroutines.*
import kotlinx.coroutines.guava.await
import org.json.JSONObject
import java.time.*

internal fun Context.dailyPrefs()=getSharedPreferences("daily",0)
internal fun watchDay(time:Long)=Instant.ofEpochMilli(time).atZone(ZoneId.systemDefault()).toLocalDate().toString()
internal fun bootTime()=Instant.ofEpochMilli(System.currentTimeMillis()-SystemClock.elapsedRealtime())

// A day is a replaceable snapshot. Batches can arrive late or more than once.
internal object Daily {
    private val scope=CoroutineScope(SupervisorJob()+Dispatchers.Main)
    private val mutex=kotlinx.coroutines.sync.Mutex()
    fun enabled(c:Context)=c.dailyPrefs().getBoolean("enabled",false)
    fun read(c:Context,key:String)=JSONObject(c.dailyPrefs().getString(key,"{}")!!)
    @Synchronized fun update(c:Context,key:String,urgent:Boolean=false,change:(JSONObject)->Unit){
        val item=read(c,key)
        change(item)
        val now=System.currentTimeMillis()
        val json=item.put("day",key).put("updated",maxOf(now,item.optLong("updated")+1)).toString()
        c.dailyPrefs().edit().putString(key,json).apply()
        val request=PutDataRequest.create("/well/$key").setData(json.toByteArray())
        if(urgent)request.setUrgent()
        val client=Wearable.getDataClient(c)
        client.putDataItem(request)
        val cutoff=LocalDate.now().minusDays(29).toString()
        c.dailyPrefs().all.keys.filter { it.length==10 && it[4]=='-' && it<cutoff }.forEach {
            client.deleteDataItems(android.net.Uri.parse("wear://*/well/$it"))
                .addOnSuccessListener { _ -> c.dailyPrefs().edit().remove(it).apply() }
        }
    }
    fun status(c:Context,message:String){
        update(c,"status",true){it.put("message",message).put("pulseStatus","Workout only").put("sleepStatus","Auto sleep off")}
    }
    fun configure(context:Context,on:Boolean,done:()->Unit={}){
        val c=context.applicationContext
        c.dailyPrefs().edit().putBoolean("enabled",on).apply()
        scope.launch {
            mutex.lock()
            try {
                val client=HealthServices.getClient(c).passiveMonitoringClient
                if(!enabled(c)){
                    c.dailyPrefs().edit().putBoolean("pulseEnabled",false).putBoolean("autoSleep",false).apply()
                    client.clearPassiveListenerServiceAsync().await()
                    status(c,"Activity off")
                    return@launch
                }
                check(c.checkSelfPermission("android.permission.ACTIVITY_RECOGNITION")==0)
                val caps=client.getCapabilitiesAsync().await()
                val supported=caps.supportedDataTypesPassiveMonitoring
                val types=setOf<DataType<*,*>>(DataType.STEPS_DAILY,DataType.CALORIES_DAILY,
                    DataType.DISTANCE_DAILY,DataType.STEPS).intersect(supported).toMutableSet()
                val pulseStatus=when {
                    !c.dailyPrefs().getBoolean("pulseEnabled",false) -> "Workout only"
                    !c.canReadPulse() -> "Background permission needed"
                    DataType.HEART_RATE_BPM !in supported -> "Daily HR unavailable"
                    else -> {types.add(DataType.HEART_RATE_BPM); "Daily HR enabled"}
                }
                val states=caps.supportedUserActivityStates
                val available=UserActivityState.USER_ACTIVITY_ASLEEP in states &&
                    UserActivityState.USER_ACTIVITY_PASSIVE in states
                c.dailyPrefs().edit().putBoolean("sleepAvailable",available).apply()
                val auto=available && c.dailyPrefs().getBoolean("autoSleep",false)
                val sleepStatus=when {
                    !available -> "Auto sleep unavailable"
                    auto -> "Auto sleep enabled"
                    else -> "Auto sleep off"
                }
                val config=PassiveListenerConfig.Builder().setShouldUserActivityInfoBeRequested(auto)
                if(types.isEmpty() && !auto){
                    status(c,"Daily readings unavailable")
                    return@launch
                }
                client.setPassiveListenerServiceAsync(DailyListener::class.java,config.setDataTypes(types).build()).await()
                update(c,"status",true){
                    it.put("message","Activity enabled").put("pulseStatus",pulseStatus).put("sleepStatus",sleepStatus)
                }
            } catch(e:Exception){
                status(c,"Check permissions and retry")
            } finally {
                mutex.unlock()
                done()
            }
        }
    }
}

class DailyBoot:BroadcastReceiver(){
    override fun onReceive(context:Context,intent:Intent){
        if(!Daily.enabled(context))return
        val pending=goAsync()
        Daily.configure(context,true){pending.finish()}
    }
}

class DailyListener:PassiveListenerService(){
    override fun onUserActivityInfoReceived(info:UserActivityInfo){
        sleepEvent(info)
    }
    override fun onPermissionLost(){
        Daily.status(this,"Check permissions and retry")
    }
    override fun onNewDataPointsReceived(dataPoints:DataPointContainer){
        if(!Daily.enabled(this))return
        val boot=bootTime()
        val changes=mutableMapOf<String,MutableList<(JSONObject)->Unit>>()
        fun record(time:Long,edit:(JSONObject)->Unit){
            changes.getOrPut(watchDay(time)){mutableListOf()}.add(edit)
        }
        fun total(key:String,time:Long,value:Number){
            if(value.toDouble()<0 || !value.toDouble().isFinite())return
            record(time){row->
                if(time>=row.optLong(key+"At"))row.put(key,value).put(key+"At",time)
            }
        }
        dataPoints.getData(DataType.STEPS_DAILY).forEach {total("steps",it.getEndInstant(boot).toEpochMilli(),it.value)}
        dataPoints.getData(DataType.DISTANCE_DAILY).forEach {total("meters",it.getEndInstant(boot).toEpochMilli(),it.value)}
        dataPoints.getData(DataType.CALORIES_DAILY).forEach {total("kcal",it.getEndInstant(boot).toEpochMilli(),it.value)}
        // Count only short intervals averaging at least 30 steps/minute.
        dataPoints.getData(DataType.STEPS).forEach {
            val start=it.getStartInstant(boot).toEpochMilli()
            val end=it.getEndInstant(boot).toEpochMilli()
            val span=end-start
            if(span in 1000L..300000L && it.value>=maxOf(10.0,span/2000.0)){
                for(minute in start/60000..maxOf(start,end-30000)/60000){
                    record(minute*60000){row->
                        val m=row.optJSONObject("moving")?:JSONObject()
                        row.put("moving",m.put(minute.toString(),1))
                    }
                }
            }
        }
        if(dailyPrefs().getBoolean("pulseEnabled",false) && canReadPulse()){
            dataPoints.getData(DataType.HEART_RATE_BPM).forEach {
                val bpm=it.pulseValue()?:return@forEach
                val time=it.getTimeInstant(boot).toEpochMilli()
                record(time){row->recordPulse(row,time,bpm,false)}
            }
        }
        for((day,edits) in changes)Daily.update(this,day){row->edits.forEach{it(row)}}
    }
}

internal fun Main.healthMenu(){
    clear()
    label("Daily activity")
    val ctx=this
    val row=Daily.read(this,LocalDate.now().toString())
    label(row.optString("steps","—")+" steps")
    label(Daily.read(this,"status").optString("message","Activity off")).textSize=12f
    fun change(on:Boolean){
        if(on && checkSelfPermission("android.permission.ACTIVITY_RECOGNITION")!=0){
            requestPermissions(arrayOf("android.permission.ACTIVITY_RECOGNITION"),7)
            return
        }
        clear()
        label("Updating…")
        Daily.configure(ctx,on){if(!isDestroyed && Tracker.id==0L)healthMenu()}
    }
    if(Daily.enabled(this)){
        action("Heart rate"){pulseMenu()}
        action("Retry setup"){change(true)}
        action("Turn off"){change(false)}
    }else{
        label("Sync watch activity to your phone in the background.").textSize=12f
        action("Enable activity"){change(true)}
    }
    action(if(dailyPrefs().contains("bedtime"))"Wake up" else "Sleep"){sleepMenu()}
    action("Back"){home()}
}
