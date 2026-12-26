package io.motion.gym

import android.graphics.*
import android.graphics.drawable.Drawable
import android.view.Gravity
import android.widget.*
import androidx.core.graphics.PathParser
import org.json.JSONObject
import java.util.Locale

// IDs follow the phone catalog and never depend on how either screen is sorted.
internal val muscleNames=listOf("Chest","Lats","Upper back","Lower back","Shoulders",
    "Biceps","Triceps","Forearms","Quads","Hamstrings","Glutes","Calves","Abs",
    "Obliques","Traps","Adductors","Abductors","Neck","Other")
internal val builtInPrimary=listOf(0,0,0,0,10,1,2,1,2,8,8,8,9,9,8,11,10,4,4,4,5,5,6,6,12,12,13)

// Half silhouettes from the recovery chart. Crop to the relevant region, then mirror.
private class MuscleIcon(val muscle:Int):Drawable(){
    private val upper="M60 4Q45 3 49 22L55 31L52 36L33 45Q24 43 23 67L18 90L9 122L4 134L6 145L12 141L16 126L28 96L35 68L40 96L34 127L60 138Z"
    private val legs="M60 93L41 93L33 127Q27 156 36 196Q27 221 40 247L33 259Q34 263 48 261L47 246Q54 218 48 198L60 143Z"
    private val regions=listOf(
        "M59 46Q38 40 34 61Q41 75 59 67Z",
        "M34 63L53 74L46 102L40 94Z",
        "M41 48L32 63L56 78Z",
        "M53 75L59 81V118L42 107Z",
        "M39 44Q24 43 23 66L34 60L43 47Z",
        "M24 65L33 61Q35 84 26 93L19 89Z",
        "M25 65L34 61L28 79L26 75L19 89Z",
        "M18 91Q12 98 9 123L15 125Q27 104 27 96Z",
        "M44 114Q24 151 36 188L48 191L55 166Z",
        "M34 141Q44 149 58 142L48 192L36 188Q29 164 34 141Z",
        "M44 109L59 120V140Q47 148 35 139Z",
        "M35 202Q27 224 40 244L46 244Q45 238 49 227L47 205Z",
        "M48 72L59 69V81H49ZM49 83H59V93H50ZM50 95H59V105H50ZM50 107H59V122L51 115Z",
        "M35 66L46 72L49 110L39 104Q41 94 35 80Z",
        "M52 36L37 44L59 76V35Z",
        "M44 113L59 133L54 168Z",
        "M38 106L46 113L32 156Q29 128 38 106Z",
        "M53 29L60 32V46L50 40Z","M46 64H58V87H46Z")
    private val lower=muscle in listOf(8,9,10,11,15,16)
    private val body=PathParser.createPathFromPathData(if(lower)legs else upper)!!
    private val highlight=PathParser.createPathFromPathData(regions[muscle])!!
    private val back=muscle in listOf(1,2,3,6,9,10,11,14)
    private val contour=PathParser.createPathFromPathData(when{
        lower && back -> "M34 140Q46 147 59 140V120"
        lower -> "M40 107L59 126L55 159"
        back -> "M38 47L58 76V38"
        else -> "M35 62Q46 74 59 67V47"
    })!!
    private val paint=Paint(Paint.ANTI_ALIAS_FLAG)
    override fun draw(canvas:Canvas){
        val y=when(muscle){11->222;8,9->157;10,15,16->132;7->97;12,13,3->84;17->40;else->62}
        val scale=bounds.width()/(if(lower)106f else 119f)
        for(side in 1 downTo -1 step 2){
            canvas.save()
            canvas.translate(bounds.exactCenterX(),bounds.exactCenterY())
            canvas.scale(scale*side,scale)
            canvas.translate(-60f,-y.toFloat())
            paint.color=0xff578477.toInt()
            canvas.drawPath(body,paint)
            paint.style=Paint.Style.STROKE
            paint.strokeWidth=2.5f
            paint.color=0xff193e34.toInt()
            canvas.drawPath(contour,paint)
            paint.style=Paint.Style.FILL
            paint.color=0xffceffa4.toInt()
            canvas.drawPath(highlight,paint)
            canvas.restore()
        }
    }
    override fun setAlpha(alpha:Int){paint.alpha=alpha}
    override fun setColorFilter(filter:ColorFilter?){paint.colorFilter=filter}
    @Deprecated("Drawable opacity") override fun getOpacity()=PixelFormat.TRANSLUCENT
}

internal fun Main.musclePicker(offset:Int=0){
    clear()
    backAction={home()}
    val targets=getSharedPreferences("primary",0)
    val groups=mutableMapOf<Int,MutableList<Int>>()
    fun add(n:Int,group:Int){groups.getOrPut(group){mutableListOf()}.add(n)}
    builtInPrimary.forEachIndexed { n,g->add(n,g) }
    for(key in custom.all.keys){
        val n=key.toIntOrNull()?:continue
        val ids=targets.getString(key,"")!!.split(",").mapNotNull{it.toIntOrNull()}
            .filter{it in 0..17}.distinct().ifEmpty{listOf(18)}
        ids.forEach{add(n,it)}
    }
    val plan=JSONObject(getSharedPreferences("gym",0).getString("routine","{}")!!)
    val steps=plan.optJSONArray("steps")?.takeIf { plan.optLong("id")==shown }
    fun pick(n:Int,back:()->Unit){
        if(n!=current){weight=0;reps=10}
        current=n;count=1
        if(steps!=null)for(i in 0 until steps.length()){
            val step=steps.getJSONObject(i)
            if(step.getInt("n")==n)reps=step.getInt("r")
        }
        pickerBack=back
        editor()
    }
    label("Muscle group").apply { setTextColor(lime);textSize=16f }
    if(steps!=null)action("Routine · "+plan.optString("name")){
        clear()
        backAction={musclePicker()}
        label(plan.optString("name"))
        for(i in 0 until steps.length()){
            val x=steps.getJSONObject(i)
            val n=x.getInt("n")
            action(exerciseName(n)+"\n"+x.getInt("c")+" × "+x.getInt("r")){pick(n){musclePicker()}}
        }
        action("Back"){musclePicker()}
    }
    fun choices(group:Int,position:Int){
        clear()
        backAction={musclePicker(position)}
        label(muscleNames[group]).setTextColor(lime)
        val ids=groups.getValue(group).sortedBy { exerciseName(it).lowercase(Locale.ROOT) }
        for(n in ids)action(exerciseName(n)){pick(n){choices(group,position)}}
        action("‹  All muscles"){musclePicker(position)}
    }
    val columns=if(resources.displayMetrics.widthPixels/dp>=192f && resources.configuration.fontScale<=1.15f)3 else 2
    val size=(48*dp).toInt()
    for(chunk in groups.keys.sortedBy{muscleNames[it]}.chunked(columns)){
        val row=LinearLayout(this).apply {gravity=Gravity.CENTER_HORIZONTAL}
        panel.addView(row,-1,-2)
        for(g in chunk){
            val name=muscleNames[g]
            val cell=LinearLayout(this).apply {
                orientation=LinearLayout.VERTICAL
                gravity=Gravity.CENTER_HORIZONTAL
                isFocusable=true
                contentDescription="$name, "+groups.getValue(g).size+" exercises"
                setPadding(0,(6*dp).toInt(),0,(4*dp).toInt())
                setOnClickListener { choices(g,scroll.scrollY) }
            }
            val icon=ImageView(this).apply {
                setImageDrawable(MuscleIcon(g))
                background=android.graphics.drawable.GradientDrawable().apply {
                    shape=android.graphics.drawable.GradientDrawable.OVAL
                    setColor(0xff193e34.toInt())
                }
                clipToOutline=true
                isDuplicateParentStateEnabled=true
                foreground=android.graphics.drawable.RippleDrawable(
                    android.content.res.ColorStateList.valueOf(0x4493cd78),null,null)
            }
            cell.addView(icon,size,size)
            cell.addView(TextView(this).apply {
                text=name;textSize=10f;gravity=Gravity.CENTER
                setTextColor(0xffe5f4e7.toInt())
                importantForAccessibility=android.view.View.IMPORTANT_FOR_ACCESSIBILITY_NO
            },-1,-2)
            row.addView(cell,LinearLayout.LayoutParams(0,-2,1f))
        }
    }
    action("Back"){home()}
    scroll.post { scroll.scrollTo(0,offset) }
}
