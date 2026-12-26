package io.motion.gym

import androidx.health.services.client.data.UserActivityInfo
import androidx.health.services.client.data.UserActivityState
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import org.json.JSONObject

// Keep timestamped transitions so delayed and duplicate events are harmless.
// An unknown state breaks the interval instead of being treated as waking.
internal fun DailyListener.sleepEvent(event:UserActivityInfo){
    if(!Daily.enabled(this)||!dailyPrefs().getBoolean("autoSleep",false))return
    val time=event.stateChangeTime.toEpochMilli()
    val state=when(event.userActivityState){
        UserActivityState.USER_ACTIVITY_ASLEEP -> "sleep"
        UserActivityState.USER_ACTIVITY_PASSIVE,UserActivityState.USER_ACTIVITY_EXERCISE -> "awake"
        else -> "unknown"
    }
    Daily.update(this,watchDay(time)){row->
        val events=row.optJSONObject("transitions")?:JSONObject()
        row.put("transitions",events.put(time.toString(),state))
    }
}

internal fun Main.sleepMenu(){
    clear()
    val prefs=dailyPrefs()
    val start=prefs.getLong("bedtime",0)
    label("Bedtime timer")
    if(start==0L){
        label("Records time in bed. Stop it when you wake up.").textSize=12f
        action("Start bedtime"){
            prefs.edit().putLong("bedtime",System.currentTimeMillis()).apply()
            sleepMenu()
        }
    }else{
        val since=Instant.ofEpochMilli(start).atZone(ZoneId.systemDefault())
        label("Since "+since.format(DateTimeFormatter.ofPattern("MMM d · HH:mm")))
        action("Wake up"){
            val end=System.currentTimeMillis()
            if(end-start in 60000L..86400000L){
                Daily.update(this,watchDay(end),true){row->
                    val beds=row.optJSONObject("beds")?:JSONObject()
                    row.put("beds",beds.put(start.toString(),end))
                }
                prefs.edit().remove("bedtime").apply()
                clear()
                label("Time in bed saved")
                action("Done"){home()}
            }else{
                label("Use 1 min to 24 hours, or discard and log on phone.")
            }
        }
        action("Discard"){
            clear()
            action("Confirm discard"){
                prefs.edit().remove("bedtime").apply()
                sleepMenu()
            }
            action("Cancel"){sleepMenu()}
        }
    }
    if(Daily.enabled(this)){
        val auto=prefs.getBoolean("autoSleep",false)
        label(Daily.read(this,"status").optString("sleepStatus","Auto sleep off")).textSize=12f
        if(prefs.getBoolean("sleepAvailable",false)||auto){
            action(if(auto)"Turn off auto" else "Enable auto"){
                prefs.edit().putBoolean("autoSleep",!auto).apply()
                Daily.configure(this,true){if(!isDestroyed&&Tracker.id==0L)sleepMenu()}
            }
        }
    }else label("Enable activity to check auto sleep support.").textSize=12f
    action("Back"){healthMenu()}
}
