package io.motion.gym

import android.content.Intent
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject

internal fun SharedPreferences.planFor(id:Long):JSONObject?{
    if(id==0L)return null
    return JSONObject(getString("routine","{}")!!).takeIf { it.optLong("id")==id && it.has("steps") }
}

internal fun SharedPreferences.acceptGuide(incoming:JSONObject):Boolean{
    val saved=JSONObject(getString("routine","{}")!!)
    if(saved.optLong("id")>incoming.getLong("id"))return false
    if(saved.optLong("id")==incoming.getLong("id")){
        val delta=incoming.optLong("version")-saved.optLong("version")
        if(delta<0 || (delta==0L && incoming.optLong("sync")<=saved.optLong("sync")))return false
    }
    edit().putString("routine",incoming.toString()).apply()
    return true
}

internal fun JSONArray.objects()=(0 until length()).map { getJSONObject(it) }

// A phone snapshot accounts for watch keys up to "covered". Unacknowledged
// sets stay visible while offline, without counting an echoed set twice.
internal class Guide(val plan:JSONObject,sets:JSONArray){
    val steps=plan.getJSONArray("steps").objects()
    private val extra=sets.objects().filter { it.optInt("key")>plan.optInt("covered") }.groupBy { it.getInt("n") }
    fun extraFor(x:JSONObject)=extra[x.getInt("n")].orEmpty()
    fun done(x:JSONObject)=x.optInt("done")+extraFor(x).size
    fun left(x:JSONObject)=if(x.optBoolean("skip"))0 else (x.getInt("c")-done(x)).coerceAtLeast(0)
    val queue=steps.filter { left(it)>0 }
    fun estimate(manual:Int?):Int{
        fun rest(x:JSONObject)=manual?:x.optInt("rest",90)
        return queue.sumOf { left(it)*(45+rest(it)) }-(queue.lastOrNull()?.let { rest(it) }?:0)
    }
    fun summary():JSONObject{
        val out=JSONArray()
        for(x in steps)out.put(JSONObject(x,arrayOf("n","c","r","skip")))
        return JSONObject(plan,arrayOf("name","version")).put("steps",out)
    }
}

internal fun Main.chooseRoutine(){
    clear()
    backAction={home()}
    val book=JSONArray(getSharedPreferences("gym",0).getString("guidebook","[]")!!)
    label("Routines").setTextColor(lime)
    if(book.length()==0)label("Open the phone app once to sync routines.").textSize=12f
    for(p in book.objects())action(p.getString("name")){
        if(shown==0L){
            if(perms.any { checkSelfPermission(it)!=0 })enable()
            else startForegroundService(Intent(this,Tracker::class.java).setAction("start").putExtra("plan",p.toString()))
        }else if(shown==Tracker.id){
            Tracker.instance?.selectRoutine(p)
        }
        home()
    }
    action("Back"){home()}
}

internal fun Tracker.selectRoutine(p:JSONObject){
    if(Tracker.id==0L)return
    p.put("id",Tracker.id).put("version",maxOf(System.currentTimeMillis(),p.optLong("version")+1))
    if(prefs.acceptGuide(p))persist(false)
}

internal fun Main.guidedHome(p:JSONObject){
    val tracker=Tracker.instance?:return
    val g=Guide(p,tracker.sets)
    val x=g.queue.firstOrNull()
    fun change(){
        if(shown==Tracker.id && tracker.guideVersion==homeVersion)tracker.selectRoutine(p)
        else android.widget.Toast.makeText(this,"Plan updated. Try again.",0).show()
        home()
    }
    if(x==null){
        label("End of routine").setTextColor(lime)
        action("Review plan"){planOrder(g,::change)}
        return
    }
    val n=x.getInt("n")
    val latest=g.extraFor(x).lastOrNull()
    val w=latest?.getDouble("w")?:x.optDouble("recentW",x.optDouble("lastW",Double.NaN))
    val r=latest?.getInt("r")?:x.optInt("recentR",x.optInt("lastR",x.getInt("r")))
    fun edit(wt:Double,repetitions:Int){
        current=n
        weight=if(wt.isNaN())0 else kotlin.math.round(wt*2).toInt()
        reps=repetitions
        count=1
        pickerBack={home()}
        editor(false)
    }
    fun load(v:Double)=if(v==0.0)"Bodyweight" else "${v.toString().removeSuffix(".0")} kg"
    label(exerciseName(n)).apply { setTextColor(lime);textSize=16f }
    label("Set ${g.done(x)+1}/${x.getInt("c")} · ${x.getInt("r")} reps").textSize=12f
    if(w.isNaN())action("Set weight & log"){edit(w,r)}
    else{
        action("Log · ${load(w)} × $r"){
            if(shown==Tracker.id && homeVersion==tracker.guideVersion)tracker.logSet(n,w,r)
            home()
        }
        action("Edit set"){edit(w,r)}
    }
    if(x.has("lastW"))label("Last · ${load(x.getDouble("lastW"))} × ${x.getInt("lastR")}").textSize=12f
    val tip=x.optJSONObject("tip")
    if(g.done(x)==0 && tip!=null && System.currentTimeMillis()-tip.optLong("end") in 0L..2419200000L &&
        (tip.getDouble("w")!=w || tip.getInt("r")!=r)){
        action(tip.getString("reason")+" ›"){edit(tip.getDouble("w"),tip.getInt("r"))}
    }
    val manual=if(tracker.restAuto)null else tracker.restSeconds
    val estimate=g.estimate(manual)*1000L+maxOf(tracker.restUntil,System.currentTimeMillis())
    val time=android.text.format.DateFormat.getTimeFormat(this).format(java.util.Date(estimate))
    val next=g.queue.getOrNull(1)?.let { "Next · "+exerciseName(it.getInt("n"))+"\n" }.orEmpty()
    label(next+"${g.queue.size} left · ~"+time).textSize=12f
    action("Adjust plan"){planOrder(g,::change)}
}

private fun Main.planOrder(g:Guide,change:()->Unit){
    clear()
    backAction={home()}
    label(g.plan.getString("name")).setTextColor(lime)
    g.steps.forEachIndexed { i,x->
        val n=x.getInt("n")
        val name=exerciseName(n)
        action(name+"\n"+(if(x.optBoolean("skip"))"Skipped" else "${g.done(x)} / ${x.getInt("c")}")){
            clear()
            backAction={planOrder(g,change)}
            label(name)
            action(if(x.optBoolean("skip"))"Restore" else "Skip"){
                x.put("skip",!x.optBoolean("skip"));change()
            }
            fun move(to:Int){
                val order=g.steps.toMutableList()
                order.add(to,order.removeAt(i))
                g.plan.put("steps",JSONArray(order));change()
            }
            if(i>0)action("Move up"){move(i-1)}
            if(i<g.steps.lastIndex)action("Move down"){move(i+1)}
            action("Replace"){
                clear()
                backAction={planOrder(g,change)}
                label("Replace with")
                val ids=names.indices.toList()+custom.all.keys.mapNotNull { it.toIntOrNull() }
                val book=JSONArray(getSharedPreferences("gym",0).getString("guidebook","[]")!!)
                val known=book.objects().flatMap { it.getJSONArray("steps").objects() }.associateBy { it.getInt("n") }
                for(k in ids.filter { id->g.steps.none { it.getInt("n")==id } }.sortedBy { exerciseName(it) }){
                    action(exerciseName(k)){
                        val step=known[k]?.let { JSONObject(it,arrayOf("lastW","lastR","rest")) }?:JSONObject()
                        step.put("n",k).put("c",maxOf(1,x.getInt("c")-g.done(x))).put("r",x.getInt("r"))
                        g.plan.getJSONArray("steps").put(i,step)
                        change()
                    }
                }
                action("Back"){planOrder(g,change)}
            }
            action("Back"){planOrder(g,change)}
        }
    }
    action("Done"){home()}
}
