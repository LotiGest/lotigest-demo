using System.Diagnostics;
using System.IO.Compression;
using System.Reflection;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
namespace LotigestDesktop;
internal static class Program
{
 [STAThread]
 static void Main()
 {
  using var mutex=new Mutex(true,@"Local\LOTIGEST-Windows-Preview",out bool first);
  if(!first){MessageBox.Show("LOTIGEST ya está abierto.","LOTIGEST");return;}
  ApplicationConfiguration.Initialize();
  Application.Run(new DesktopWindow());
 }
}
internal sealed class DesktopWindow:Form
{
 const string Origin="https://lotigestpro.pages.dev";
 readonly WebView2 web=new(){Dock=DockStyle.Fill};
 readonly Label loading=new(){Dock=DockStyle.Fill,Text="Iniciando LOTIGEST Premium…",TextAlign=ContentAlignment.MiddleCenter,ForeColor=Color.FromArgb(21,59,43),Font=new Font("Segoe UI",18)};
 readonly Stream archiveStream=Assembly.GetExecutingAssembly().GetManifestResourceStream("LotigestDesktop.site.zip")??throw new InvalidOperationException("No se encuentra la interfaz.");
 readonly ZipArchive archive;
 public DesktopWindow()
 {
  archive=new ZipArchive(archiveStream,ZipArchiveMode.Read);
  Text="LOTIGEST Premium — Windows (prueba)";StartPosition=FormStartPosition.CenterScreen;
  MinimumSize=new Size(850,600);Size=new Size(1280,850);WindowState=FormWindowState.Maximized;
  BackColor=Color.FromArgb(245,242,233);Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
  Controls.Add(web);Controls.Add(loading);loading.BringToFront();
  Shown+=async (_,_)=>await StartAsync();
 }
 static bool Trusted(Uri uri)=>uri.Scheme=="https"&&uri.Host.Equals("lotigestpro.pages.dev",StringComparison.OrdinalIgnoreCase)&&uri.IsDefaultPort&&uri.UserInfo.Length==0;
 async Task StartAsync()
 {
  try
  {
   var profile=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"LOTIGEST","WindowsPreview","WebView");
   Directory.CreateDirectory(profile);
   var env=await CoreWebView2Environment.CreateAsync(null,profile);
   await web.EnsureCoreWebView2Async(env);
   var core=web.CoreWebView2;
   core.Settings.AreHostObjectsAllowed=false;core.Settings.IsWebMessageEnabled=false;
   core.Settings.AreDevToolsEnabled=false;core.Settings.IsStatusBarEnabled=false;
   core.AddWebResourceRequestedFilter(Origin+"/*",CoreWebView2WebResourceContext.All,CoreWebView2WebResourceRequestSourceKinds.All);
   core.WebResourceRequested+=(_,e)=>ServeLocal(env,e);
   core.NavigationStarting+=(_,e)=>{
    if(Uri.TryCreate(e.Uri,UriKind.Absolute,out var u)&&Trusted(u))return;
    e.Cancel=true;if(e.IsUserInitiated)OpenExternal(e.Uri);
   };
   core.NewWindowRequested+=(_,e)=>{e.Handled=true;if(e.IsUserInitiated)OpenExternal(e.Uri);};
   core.PermissionRequested+=(_,e)=>{e.State=CoreWebView2PermissionState.Deny;};
   core.NavigationCompleted+=(_,e)=>{
    loading.Visible=false;
    if(!e.IsSuccess)MessageBox.Show("No se pudo abrir LOTIGEST. Revisa la conexión y vuelve a abrir la aplicación.","LOTIGEST");
   };
   core.Navigate(Origin+"/");
  }
  catch(WebView2RuntimeNotFoundException){
   loading.Text="LOTIGEST necesita Microsoft Edge WebView2 Runtime.";
   if(MessageBox.Show("Instala Microsoft Edge WebView2 Runtime y vuelve a abrir LOTIGEST. ¿Abrir la página oficial?","LOTIGEST",MessageBoxButtons.YesNo)==DialogResult.Yes)
    OpenExternal("https://developer.microsoft.com/microsoft-edge/webview2/");
  }
  catch(Exception ex){loading.Text="No se pudo iniciar LOTIGEST.";MessageBox.Show(ex.Message,"LOTIGEST");}
 }
 void ServeLocal(CoreWebView2Environment env,CoreWebView2WebResourceRequestedEventArgs e)
 {
  if(e.Request.Method!="GET"||!Uri.TryCreate(e.Request.Uri,UriKind.Absolute,out var uri)||!Trusted(uri))return;
  var path=uri.AbsolutePath;
  if(path.Equals("/api",StringComparison.OrdinalIgnoreCase)||path.StartsWith("/api/",StringComparison.OrdinalIgnoreCase))return;
  var key=path=="/"?"index.html":Uri.UnescapeDataString(path.TrimStart('/'));
  if(key.Contains("..")||key.Contains('\\'))return;
  var entry=archive.GetEntry(key);if(entry==null)return;
  var data=new MemoryStream();using(var input=entry.Open())input.CopyTo(data);data.Position=0;
  string headers="Content-Type: "+Mime(key)+"\r\nCache-Control: no-store";
  if(key=="service-worker.js")headers+="\r\nService-Worker-Allowed: /";
  e.Response=env.CreateWebResourceResponse(data,200,"OK",headers);
 }
 static string Mime(string path)=>Path.GetExtension(path).ToLowerInvariant() switch{
 ".html"=>"text/html; charset=utf-8",".css"=>"text/css; charset=utf-8",".js" or ".mjs"=>"application/javascript; charset=utf-8",
 ".json" or ".webmanifest"=>"application/json; charset=utf-8",".svg"=>"image/svg+xml",".png"=>"image/png",".webp"=>"image/webp",".jpg" or ".jpeg"=>"image/jpeg",
 ".woff2"=>"font/woff2",".wasm"=>"application/wasm",".gz"=>"application/gzip",_=>"application/octet-stream"};
 static void OpenExternal(string address){
  if(!Uri.TryCreate(address,UriKind.Absolute,out var uri)||uri.Scheme is not ("https" or "http" or "mailto" or "tel" or "whatsapp"))return;
  try{Process.Start(new ProcessStartInfo(address){UseShellExecute=true});}catch{MessageBox.Show("No se pudo abrir el enlace externo.","LOTIGEST");}
 }
 protected override void Dispose(bool disposing){if(disposing){web.Dispose();archive.Dispose();archiveStream.Dispose();}base.Dispose(disposing);}
}
