package io.motion.gym

import android.app.Activity
import android.os.Bundle
import android.webkit.*
import com.google.android.gms.wearable.*
import org.json.JSONObject

class Main : Activity(), DataClient.OnDataChangedListener {
    private val client by lazy { Wearable.getDataClient(this) }
    private lateinit var web: WebView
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
    @JavascriptInterface fun routine(json:String){
        client.putDataItem(PutDataRequest.create("/routine").setData(json.toByteArray()).setUrgent())
            .addOnFailureListener { web.evaluateJavascript("syncError()",null) }
    }
    @JavascriptInterface fun session(id:Long,active:Boolean){
        client.putDataItem(PutDataRequest.create("/session").setData("$id,$active".toByteArray()).setUrgent())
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
        if(item.uri.path?.startsWith("/well/")==true) item.data?.let {
            web.evaluateJavascript("window.dailyUpdate && dailyUpdate(JSON.parse("+JSONObject.quote(String(it))+"))",null)
        }
        if(item.uri.path=="/stats" || item.uri.path?.startsWith("/log/")==true) item.data?.let {
            web.evaluateJavascript("window.receive && receive(JSON.parse("+JSONObject.quote(String(it))+"))",null)
        }
    }
    fun refresh(){ client.dataItems.addOnSuccessListener { items -> try { items.forEach(::read) } finally { items.release() } } }
    override fun onResume(){ super.onResume(); client.addListener(this); refresh() }
    override fun onPause(){ client.removeListener(this); super.onPause() }
    override fun onDataChanged(events:DataEventBuffer){ events.forEach { read(it.dataItem) } }
}
