package hn.lotigest.preview;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.webkit.*;
import android.widget.Toast;
import android.graphics.Color;
import android.util.Base64;
import org.json.JSONObject;
import java.io.*;
import java.util.*;

public class MainActivity extends Activity {
 private static final String HOST="lotigestpro.pages.dev";
 private static final String ORIGIN="https://"+HOST;
 private static final int PICK=40, SAVE=41;
 private WebView web;
 private Set<String> bundled=new HashSet<>();
 private ValueCallback<Uri[]> chooser;
 private WebMessagePort downloadPort;
 private byte[] pendingFile;
 private static boolean trusted(Uri u){return "https".equals(u.getScheme())&&HOST.equals(u.getHost())&&(u.getPort()==-1||u.getPort()==443)&&u.getUserInfo()==null;}
 private String mime(String path){
  if(path.endsWith(".html"))return "text/html";
  if(path.endsWith(".js")||path.endsWith(".mjs"))return "application/javascript";
  if(path.endsWith(".css"))return "text/css";
  if(path.endsWith(".json")||path.endsWith(".webmanifest"))return "application/json";
  if(path.endsWith(".svg"))return "image/svg+xml";
  if(path.endsWith(".png"))return "image/png";
  if(path.endsWith(".webp"))return "image/webp";
  if(path.endsWith(".woff2"))return "font/woff2";
  if(path.endsWith(".gz"))return "application/gzip";
  return "application/octet-stream";
 }
 private void index(String dir,String relative)throws IOException {
  for(String name:getAssets().list(dir)){
   String file=dir+"/"+name, key=relative+name;
   if(getAssets().list(file).length>0)index(file,key+"/");
   else bundled.add(key);
  }
 }
 private WebResourceResponse local(WebResourceRequest request){
  if(!"GET".equals(request.getMethod())||!trusted(request.getUrl()))return null;
  String path=request.getUrl().getPath();
  if(path==null||path.startsWith("/api/"))return null;
  if(path.equals("/")||path.isEmpty())path="/index.html";
  String key=path.substring(1);
  if(!bundled.contains(key))return null;
  try{
   String type=mime(key);
   Map<String,String> headers=new HashMap<>();
   headers.put("Cache-Control","no-store");
   if(key.equals("service-worker.js"))headers.put("Service-Worker-Allowed","/");
   return new WebResourceResponse(type,type.startsWith("text/")||type.contains("javascript")||type.contains("json")?"UTF-8":null,200,"OK",headers,getAssets().open("site/"+key));
  }catch(IOException e){return null;}
 }
 private boolean external(Uri u){
  if(trusted(u))return false;
  String s=u.getScheme();
  if("https".equals(s)||"http".equals(s)||"whatsapp".equals(s)||"tel".equals(s)||"mailto".equals(s)){
   try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception e){notice("No hay una aplicación para abrir este enlace.");}
  }
  return true;
 }
 private void notice(String s){Toast.makeText(this,s,Toast.LENGTH_LONG).show();}
 @Override public void onCreate(Bundle state){
  super.onCreate(state);
  try{index("site","");}catch(IOException e){notice("No se pudo leer la interfaz local.");}
  web=new WebView(this);web.setBackgroundColor(Color.rgb(245,242,233));setContentView(web);
  WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
  s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
  s.setCacheMode(WebSettings.LOAD_DEFAULT);s.setSupportMultipleWindows(false);
  CookieManager.getInstance().setAcceptCookie(true);
  CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
  ServiceWorkerController sw=ServiceWorkerController.getInstance();
  sw.getServiceWorkerWebSettings().setAllowFileAccess(false);
  sw.getServiceWorkerWebSettings().setAllowContentAccess(false);
  sw.setServiceWorkerClient(new ServiceWorkerClient(){@Override public WebResourceResponse shouldInterceptRequest(WebResourceRequest r){return local(r);}});
  web.setWebViewClient(new WebViewClient(){
   @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){return local(r);}
   @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return r.isForMainFrame()&&external(r.getUrl());}
   @Override public void onPageFinished(WebView v,String url){if(trusted(Uri.parse(url)))installDownloadPort();}
  });
  web.setWebChromeClient(new WebChromeClient(){
   @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams params){
    if(chooser!=null)chooser.onReceiveValue(null);
    chooser=cb;
    try{startActivityForResult(params.createIntent(),PICK);}catch(Exception e){chooser.onReceiveValue(null);chooser=null;notice("No se pudo abrir el selector.");}
    return true;
   }
  });
  web.setDownloadListener((url,ua,disposition,type,length)->{
   Uri u=Uri.parse(url);if(!trusted(u)){external(u);return;}
   try{
    DownloadManager.Request req=new DownloadManager.Request(u);
    String cookies=CookieManager.getInstance().getCookie(url);
    if(cookies!=null)req.addRequestHeader("Cookie",cookies);
    req.addRequestHeader("User-Agent",ua);
    req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
    String name=URLUtil.guessFileName(url,disposition,type).replaceAll("[^a-zA-Z0-9._ -]","_");
    req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,name);
    ((DownloadManager)getSystemService(DOWNLOAD_SERVICE)).enqueue(req);
   }catch(Exception e){notice("No se pudo descargar el archivo.");}
  });
  if(state==null||web.restoreState(state)==null)web.loadUrl(ORIGIN+"/");
 }
 private void installDownloadPort(){
  if(downloadPort!=null)downloadPort.close();
  WebMessagePort[] ports=web.createWebMessageChannel();downloadPort=ports[0];
  downloadPort.setWebMessageCallback(new WebMessagePort.WebMessageCallback(){
   @Override public void onMessage(WebMessagePort port,WebMessage message){
    if(web.getUrl()==null||!trusted(Uri.parse(web.getUrl()))||pendingFile!=null)return;
    try{
     String raw=message.getData();if(raw==null||raw.length()>18000000)throw new IOException("Archivo demasiado grande");
     JSONObject j=new JSONObject(raw);String name=j.getString("name").replaceAll("[^a-zA-Z0-9._ -]","_");
     byte[] data=Base64.decode(j.getString("data"),Base64.DEFAULT);
     if(data.length>12000000)throw new IOException("Archivo demasiado grande");
     pendingFile=data;
     Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT);intent.addCategory(Intent.CATEGORY_OPENABLE);
     intent.setType("application/octet-stream");intent.putExtra(Intent.EXTRA_TITLE,name.isEmpty()?"lotigest-descarga":name);
     startActivityForResult(intent,SAVE);
    }catch(Exception e){pendingFile=null;notice("No se pudo preparar la descarga.");}
   }
  });
  String js="(()=>{if(window.__lgAndroidDownload)return;window.__lgAndroidDownload=true;let port=null;window.addEventListener('message',e=>{if(e.data==='LOTIGEST_DOWNLOAD_PORT'&&e.ports.length)port=e.ports[0]});const original=HTMLAnchorElement.prototype.click;function send(a){if(!port||!a.download||!a.href.startsWith('blob:'))return false;fetch(a.href).then(r=>r.blob()).then(b=>{if(b.size>12000000)throw Error('Archivo mayor de 12 MB');const f=new FileReader();f.onload=()=>port.postMessage(JSON.stringify({name:a.download,data:String(f.result).split(',')[1]}));f.readAsDataURL(b)}).catch(()=>alert('No se pudo preparar el archivo.'));return true}HTMLAnchorElement.prototype.click=function(){if(!send(this))return original.apply(this,arguments)};document.addEventListener('click',e=>{const a=e.target.closest?.('a');if(a&&send(a))e.preventDefault()},true)})();";
  web.evaluateJavascript(js,ignored->{if(web.getUrl()!=null&&trusted(Uri.parse(web.getUrl())))web.postWebMessage(new WebMessage("LOTIGEST_DOWNLOAD_PORT",new WebMessagePort[]{ports[1]}),Uri.parse(ORIGIN));});
 }
 @Override protected void onActivityResult(int request,int result,Intent data){
  super.onActivityResult(request,result,data);
  if(request==PICK&&chooser!=null){chooser.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data));chooser=null;}
  if(request==SAVE){
   byte[] bytes=pendingFile;pendingFile=null;
   if(result==RESULT_OK&&data!=null&&data.getData()!=null&&bytes!=null)
    try(OutputStream out=getContentResolver().openOutputStream(data.getData())){out.write(bytes);notice("Archivo guardado.");}catch(Exception e){notice("No se pudo guardar el archivo.");}
  }
 }
 @Override protected void onSaveInstanceState(Bundle state){super.onSaveInstanceState(state);web.saveState(state);}
 @Override public void onBackPressed(){if(web.canGoBack())web.goBack();else super.onBackPressed();}
 @Override protected void onDestroy(){if(downloadPort!=null)downloadPort.close();if(chooser!=null)chooser.onReceiveValue(null);web.destroy();super.onDestroy();}
}