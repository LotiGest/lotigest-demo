package hn.lotigest.preview;

import android.app.Activity;
import android.app.KeyguardManager;
import android.hardware.biometrics.BiometricPrompt;
import android.os.Build;
import android.os.CancellationSignal;
import android.os.SystemClock;
import android.view.View;
import android.view.Gravity;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Button;
import android.widget.ImageView;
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
 private static final int PICK=40, SAVE=41, DEVICE_AUTH=42;
 private FrameLayout container;
 private LinearLayout lockPanel;
 private WebMessagePort biometricPort;
 private CancellationSignal biometricCancel;
 private boolean webStarted=false,locked=false,authPending=false;
 private long stoppedAt=0;
 private Runnable authSuccess;
 private Bundle initialState;
 private boolean biometricEnabled(){return getSharedPreferences("local_access",MODE_PRIVATE).getBoolean("enabled",false);}
 private void setBiometricEnabled(boolean enabled){getSharedPreferences("local_access",MODE_PRIVATE).edit().putBoolean("enabled",enabled).apply();}
 private int dp(int value){return Math.round(value*getResources().getDisplayMetrics().density);}
 private void startWeb(){
  if(webStarted)return;webStarted=true;
  if(initialState==null||web.restoreState(initialState)==null)web.loadUrl(ORIGIN+"/");
  initialState=null;
 }
 private void reveal(){
  locked=false;stoppedAt=0;lockPanel.setVisibility(View.GONE);web.setVisibility(View.VISIBLE);startWeb();
 }
 private void showLock(){
  locked=true;web.setVisibility(View.GONE);lockPanel.setVisibility(View.VISIBLE);
 }
 private void setupLockPanel(){
  lockPanel=new LinearLayout(this);lockPanel.setOrientation(LinearLayout.VERTICAL);lockPanel.setGravity(Gravity.CENTER);
  lockPanel.setPadding(dp(28),dp(24),dp(28),dp(24));lockPanel.setBackgroundColor(Color.rgb(245,242,233));
  ImageView logo=new ImageView(this);logo.setImageResource(getResources().getIdentifier("lotigest","drawable",getPackageName()));
  lockPanel.addView(logo,new LinearLayout.LayoutParams(dp(112),dp(112)));
  TextView title=new TextView(this);title.setText("LOTIGEST Premium");title.setTextSize(26);title.setTextColor(Color.rgb(21,59,43));title.setGravity(Gravity.CENTER);
  lockPanel.addView(title);
  TextView hint=new TextView(this);hint.setText("Acceso protegido. Desbloquea con tu huella, rostro compatible o código de seguridad del dispositivo.");hint.setTextSize(16);hint.setTextColor(Color.rgb(73,99,85));hint.setGravity(Gravity.CENTER);hint.setPadding(0,dp(14),0,dp(16));lockPanel.addView(hint);
  Button unlock=new Button(this);unlock.setText("Desbloquear LOTIGEST");unlock.setOnClickListener(v->authenticateDevice(()->reveal()));lockPanel.addView(unlock);
  Button exit=new Button(this);exit.setText("Salir");exit.setOnClickListener(v->finish());lockPanel.addView(exit);
  container.addView(lockPanel,new FrameLayout.LayoutParams(-1,-1));lockPanel.setVisibility(View.GONE);
 }
 private void finishAuth(boolean success){
  Runnable done=authSuccess;authSuccess=null;authPending=false;biometricCancel=null;
  if(success&&done!=null&&!isFinishing())done.run();
 }
 private void deviceCredential(){
  KeyguardManager km=(KeyguardManager)getSystemService(KEYGUARD_SERVICE);
  Intent intent=km==null?null:km.createConfirmDeviceCredentialIntent("LOTIGEST","Confirma el código de seguridad de tu teléfono");
  if(intent==null){finishAuth(false);notice("Configura primero un PIN o biometría en Android.");return;}
  try{startActivityForResult(intent,DEVICE_AUTH);}catch(Exception ex){finishAuth(false);notice("No se pudo abrir la seguridad del dispositivo.");}
 }
 private void authenticateDevice(Runnable success){
  if(authPending||isFinishing())return;
  KeyguardManager km=(KeyguardManager)getSystemService(KEYGUARD_SERVICE);
  if(km==null||!km.isDeviceSecure()){notice("Configura un bloqueo seguro en Android.");return;}
  authPending=true;authSuccess=success;
  if(Build.VERSION.SDK_INT<28){deviceCredential();return;}
  try{
   BiometricPrompt.Builder b=new BiometricPrompt.Builder(this).setTitle("LOTIGEST · Acceso seguro").setSubtitle("Usa tu huella o reconocimiento facial compatible");
   if(Build.VERSION.SDK_INT>=30)b.setAllowedAuthenticators(15|32768);
   else b.setNegativeButton("Usar PIN",getMainExecutor(),(dialog,which)->deviceCredential());
   biometricCancel=new CancellationSignal();
   b.build().authenticate(biometricCancel,getMainExecutor(),new BiometricPrompt.AuthenticationCallback(){
    @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result){finishAuth(true);}
    @Override public void onAuthenticationError(int code,CharSequence message){
     if(code==13&&Build.VERSION.SDK_INT<30)return;
     finishAuth(false);
     if(locked)notice("Acceso bloqueado. Intenta nuevamente.");
    }
   });
  }catch(Exception ex){deviceCredential();}
 }
 private void installBiometricPort(){
  if(biometricPort!=null)biometricPort.close();
  WebMessagePort[] ports=web.createWebMessageChannel();biometricPort=ports[0];
  biometricPort.setWebMessageCallback(new WebMessagePort.WebMessageCallback(){
   @Override public void onMessage(WebMessagePort port,WebMessage message){
    if(locked||web.getUrl()==null||!trusted(Uri.parse(web.getUrl()))||!"toggle".equals(message.getData()))return;
    boolean next=!biometricEnabled();
    authenticateDevice(()->{setBiometricEnabled(next);notice(next?"Acceso biométrico activado.":"Acceso biométrico desactivado.");});
   }
  });
  web.postWebMessage(new WebMessage("LOTIGEST_BIOMETRIC_PORT",new WebMessagePort[]{ports[1]}),Uri.parse(ORIGIN));
 }
 @Override protected void onStop(){super.onStop();if(webStarted&&!locked&&biometricEnabled())stoppedAt=SystemClock.elapsedRealtime();}
 @Override protected void onStart(){super.onStart();if(webStarted&&!locked&&biometricEnabled()&&stoppedAt>0&&SystemClock.elapsedRealtime()-stoppedAt>=60000){showLock();authenticateDevice(()->reveal());}}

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
  web=new WebView(this);web.setBackgroundColor(Color.rgb(245,242,233));
  container=new FrameLayout(this);container.addView(web,new FrameLayout.LayoutParams(-1,-1));setupLockPanel();setContentView(container);initialState=state;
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
   @Override public void onPageFinished(WebView v,String url){if(trusted(Uri.parse(url))){installDownloadPort();installBiometricPort();}}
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
  if(biometricEnabled()){showLock();lockPanel.post(()->authenticateDevice(()->reveal()));}else reveal();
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
  if(request==DEVICE_AUTH){finishAuth(result==RESULT_OK);return;}
  if(request==PICK&&chooser!=null){chooser.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data));chooser=null;}
  if(request==SAVE){
   byte[] bytes=pendingFile;pendingFile=null;
   if(result==RESULT_OK&&data!=null&&data.getData()!=null&&bytes!=null)
    try(OutputStream out=getContentResolver().openOutputStream(data.getData())){out.write(bytes);notice("Archivo guardado.");}catch(Exception e){notice("No se pudo guardar el archivo.");}
  }
 }
 @Override protected void onSaveInstanceState(Bundle state){super.onSaveInstanceState(state);web.saveState(state);}
 @Override public void onBackPressed(){if(locked){finish();return;}if(web.canGoBack())web.goBack();else super.onBackPressed();}
 @Override protected void onDestroy(){if(biometricCancel!=null)biometricCancel.cancel();if(biometricPort!=null)biometricPort.close();if(downloadPort!=null)downloadPort.close();if(chooser!=null)chooser.onReceiveValue(null);web.destroy();super.onDestroy();}
}