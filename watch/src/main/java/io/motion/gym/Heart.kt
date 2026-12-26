package io.motion.gym

import android.content.Context
import android.os.Build
import androidx.health.services.client.data.*
import org.json.JSONArray
import org.json.JSONObject

internal fun Context.canReadPulse()=checkSelfPermission("android.permission.BODY_SENSORS")==0 &&
    (Build.VERSION.SDK_INT<33 || checkSelfPermission("android.permission.BODY_SENSORS_BACKGROUND")==0)

internal fun SampleDataPoint<Double>.pulseValue():Int?{
    val quality=(accuracy as? HeartRateAccuracy)?.sensorStatus
    if(quality==HeartRateAccuracy.SensorStatus.NO_CONTACT ||
        quality==HeartRateAccuracy.SensorStatus.UNRELIABLE)return null
    return value.toInt().takeIf { it in 20..250 }
}

// One timestamped reading per observed minute. Workout samples take priority
// over passive readings regardless of the order that batches arrive.
internal fun recordPulse(row:JSONObject,time:Long,bpm:Int,workout:Boolean){
    val points=row.optJSONObject("pulse")?:JSONObject()
    val key=(time/60000).toString()
    val old=points.optJSONArray(key)
    val source=if(workout)1 else 0
    val second=(time/1000)%60
    if(old!=null && (old.getInt(1)>source ||
        (old.getInt(1)==source && old.getLong(2)>=second)))return
    points.put(key,JSONArray().put(bpm).put(source).put(second))
    row.put("pulse",points)
}

internal fun Main.pulseMenu(){
    clear()
    label("Daily heart rate")
    val on=dailyPrefs().getBoolean("pulseEnabled",false)
    label(Daily.read(this,"status").optString("pulseStatus","Workout only")).textSize=12f
    fun change(value:Boolean){
        dailyPrefs().edit().putBoolean("pulseEnabled",value).apply()
        Daily.configure(this,true){if(!isDestroyed && Tracker.id==0L)healthMenu()}
    }
    if(on)action("Workout only"){change(false)}
    if(!canReadPulse()){
        label("Allow sensor access all the time in Settings if available. Return here to enable daily readings.").textSize=12f
        action("Settings"){
            startActivity(android.content.Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                android.net.Uri.parse("package:"+packageName)))
        }
    }else if(!on){
        label("Save occasional background readings and sync to your phone for 30 days.").textSize=12f
        action("Enable daily HR"){change(true)}
    }
    action("Back"){healthMenu()}
}
