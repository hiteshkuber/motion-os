package io.motion.gym

import android.content.SharedPreferences
import android.graphics.Canvas
import android.graphics.Paint
import android.view.View
import android.widget.LinearLayout
import org.json.JSONArray
import org.json.JSONObject

// Flat pairs of elapsed milliseconds and bpm. Keep the first valid sample in
// each 15-second window. No additional sensor subscriptions are required.
internal class SessionPulse(private val prefs:SharedPreferences,private val start:Long){
    private val saved=JSONObject(prefs.getString("pulseBuffer","{}")!!)
    val values=saved.takeIf { it.optLong("id")==start }?.optJSONArray("samples")?:JSONArray()
    private var last=values.optLong(values.length()-2,-15000L)
    private var checkpoint=last
    // A phone stop can arrive late after a disconnection.
    fun trim(end:Long):Int{
        while(values.length()>=2 && values.getLong(values.length()-2)>end-start){
            values.remove(values.length()-1)
            values.remove(values.length()-1)
        }
        return (1 until values.length() step 2).maxOfOrNull { values.getInt(it) }?:0
    }
    fun add(time:Long,bpm:Int){
        val elapsed=time-start
        if(time<start || elapsed>=86400000 || elapsed/15000<=last/15000)return
        values.put(elapsed).put(bpm)
        last=elapsed
        if(checkpoint<0 || last-checkpoint>=60000){
            val buffer=JSONObject().put("id",start).put("samples",values)
            prefs.edit().putString("pulseBuffer",buffer.toString()).apply()
            checkpoint=last
        }
    }
}

internal fun Main.lastPulse(a:JSONObject){
    val pairs=a.optJSONArray("bpm")
    val peak=a.optInt("peak")
    if(pairs==null || pairs.length()<2){
        if(peak>0)label("Peak $peak bpm")
        return
    }
    val readings=(1 until pairs.length() step 2).map { pairs.getInt(it) }
    val low=readings.min()
    val high=readings.max()
    val seconds=((a.getLong("end")-a.getLong("id"))/1000f).coerceAtLeast(1f)
    label("Heart rate · bpm").setTextColor(0xffffb4ac.toInt())
    val plot=object:View(this){
        val ink=Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color=0xffffb4ac.toInt()
            strokeWidth=2*dp
            strokeCap=Paint.Cap.ROUND
        }
        override fun onDraw(canvas:Canvas){
            var px=0f
            var py=0f
            var previous=-100000
            readings.forEachIndexed { i,bpm->
                val t=pairs.getInt(i*2)
                val x=2*dp+(width-4*dp)*t/1000f/seconds
                val y=height*(.5f-0.8f*(bpm-(high+low)/2f)/(high-low).coerceAtLeast(1))
                if(t-previous<=30000)canvas.drawLine(px,py,x,y,ink)
                else canvas.drawPoint(x,y,ink)
                px=x;py=y;previous=t
            }
        }
    }
    panel.addView(plot,LinearLayout.LayoutParams(-1,(44*dp).toInt()))
    label("Avg ${Math.round(readings.average())} · Peak ${maxOf(peak,high)}").textSize=12f
}
