package io.motion.gym

import android.app.Activity
import android.os.Bundle
import android.webkit.*
import com.google.android.gms.wearable.*
import org.json.JSONObject

class Main : Activity(), DataClient.OnDataChangedListener {
    private val client by lazy { Wearable.getDataClient(this) }
    private lateinit var web: WebView
    @JavascriptInterface fun shareRecap(encoded:String){
        // This bridge runs on the WebView worker thread. Only expose generated PNGs.
        try {
            require(encoded.length in 1..4000000)
            val bytes=android.util.Base64.decode(encoded,android.util.Base64.DEFAULT)
            val options=android.graphics.BitmapFactory.Options().apply { inJustDecodeBounds=true }
            android.graphics.BitmapFactory.decodeByteArray(bytes,0,bytes.size,options)
            require(options.outMimeType=="image/png" && options.outWidth==1080 && options.outHeight==1350)
            val dir=java.io.File(cacheDir,"recaps").apply { mkdirs() }
            dir.listFiles()?.filter { it.lastModified()<System.currentTimeMillis()-86400000 }?.forEach { it.delete() }
            val image=java.io.File.createTempFile("motion-", ".png",dir)
            image.writeBytes(bytes)
            val uri=androidx.core.content.FileProvider.getUriForFile(this,"io.motion.gym.recaps",image)
            val share=android.content.Intent(android.content.Intent.ACTION_SEND).apply {
                type="image/png"
                putExtra(android.content.Intent.EXTRA_STREAM,uri)
                clipData=android.content.ClipData.newUri(contentResolver,"Motion OS",uri)
                addFlags(android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            runOnUiThread { if(!isFinishing)startActivity(android.content.Intent.createChooser(share,"Share recap")) }
        }catch(e:Exception){
            runOnUiThread { android.widget.Toast.makeText(this,"Could not prepare recap",0).show() }
        }
    }
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        web = WebView(this)
        web.settings.apply { javaScriptEnabled=true; domStorageEnabled=true; allowContentAccess=false }
        web.webViewClient=object:WebViewClient(){
            override fun shouldOverrideUrlLoading(v:WebView,r:WebResourceRequest)=true
            override fun onPageFinished(v:WebView,url:String){ refresh() }
        }
        web.addJavascriptInterface(this,"Phone")
        setContentView(web)
        web.setOnApplyWindowInsetsListener { v,i ->
            val b=i.getInsets(android.view.WindowInsets.Type.systemBars() or android.view.WindowInsets.Type.ime())
            v.setPadding(b.left,b.top,b.right,b.bottom)
            android.view.WindowInsets.CONSUMED
        }
        web.loadUrl("file:///android_asset/index.html")
    }
    @Suppress("DEPRECATION","OVERRIDE_DEPRECATION")
    override fun onBackPressed(){
        web.evaluateJavascript("window.handleBack && handleBack()"){
            if(it!="true" && !isFinishing)super.onBackPressed()
        }
    }
    @JavascriptInterface fun suggestions(json:String){
        client.putDataItem(PutDataRequest.create("/suggestions").setData(json.toByteArray()).setUrgent())
            .addOnFailureListener { web.evaluateJavascript("syncError()",null) }
    }
    @JavascriptInterface fun rest(json:String){
        client.putDataItem(PutDataRequest.create("/rest").setData(json.toByteArray()).setUrgent())
            .addOnFailureListener { web.evaluateJavascript("syncError()",null) }
    }
    @JavascriptInterface fun guidebook(json:String){
        val bytes=json.toByteArray()
        if(bytes.size>99000){
            web.post { android.widget.Toast.makeText(this,"Too many routines to sync. Start the routine on your phone.",0).show() }
            return
        }
        client.putDataItem(PutDataRequest.create("/guidebook").setData(bytes).setUrgent())
            .addOnFailureListener { web.evaluateJavascript("syncError()",null) }
    }
    @JavascriptInterface fun routine(json:String){
        client.putDataItem(PutDataRequest.create("/routine").setData(json.toByteArray()).setUrgent())
            .addOnFailureListener { web.evaluateJavascript("syncError()",null) }
    }
    @JavascriptInterface fun session(id:Long,active:Boolean,stoppedAt:Long){
        val command=if(active)"$id,true" else "$id,$stoppedAt,false"
        client.putDataItem(PutDataRequest.create("/session").setData(command.toByteArray()).setUrgent())
            .addOnFailureListener { web.evaluateJavascript("syncError()",null) }
    }
    @JavascriptInterface fun review(id:Long,json:String){
        if(id<=0)return
        client.putDataItem(PutDataRequest.create("/review/$id").setData(json.toByteArray()).setUrgent())
            .addOnFailureListener { web.evaluateJavascript("syncError()",null) }
    }
    @JavascriptInterface fun exercise(key:Int,name:String,primary:String){
        if(key<1000 || name.length !in 1..48)return
        client.putDataItem(PutDataRequest.create("/primary/$key").setData(primary.toByteArray()).setUrgent())
            .addOnFailureListener { web.evaluateJavascript("syncError()",null) }
        client.putDataItem(PutDataRequest.create("/exercise/$key").setData(name.toByteArray()).setUrgent())
            .addOnFailureListener { web.evaluateJavascript("syncError()",null) }
    }
    fun read(item:DataItem){
        if(item.uri.path=="/stats" || item.uri.path?.startsWith("/log/")==true) item.data?.let {
            web.evaluateJavascript("window.receive && receive(JSON.parse("+JSONObject.quote(String(it))+"))",null)
        }
    }
    fun refresh(){ client.dataItems.addOnSuccessListener { items -> try { items.forEach(::read) } finally { items.release() } } }
    override fun onResume(){ super.onResume(); client.addListener(this); refresh() }
    override fun onPause(){ client.removeListener(this); super.onPause() }
    override fun onDataChanged(events:DataEventBuffer){ events.forEach { read(it.dataItem) } }
}
