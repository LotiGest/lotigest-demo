import {readFileSync,writeFileSync} from 'node:fs';
const target='android-out/assets/site/index.html';
const html=readFileSync(target,'utf8');
// Reject any package that would reintroduce the satellite GPS in Home.
const dashboardStart=html.indexOf('function dashboard(){'),dashboardEnd=html.indexOf('function initials(',dashboardStart);
if(dashboardStart<0||dashboardEnd<0)throw Error('Missing dashboard');
const dashboard=html.slice(dashboardStart,dashboardEnd);
if(dashboard.includes('id="geo-map"')||!dashboard.includes('dashboardSolarPreview()'))throw Error('Dashboard must use the real solar plan, not GPS');
const css=readFileSync('android/premium-mobile.css','utf8');
const js=readFileSync('android/premium-mobile.js','utf8');
if(!html.includes('</head>')||!html.includes('</body>'))throw Error('No se encuentra la estructura de LOTIGEST.');
const icon=html.match(/<link rel="icon" href="data:image\/webp;base64,([A-Za-z0-9+/=]+)"/);
if(icon){
 const bytes=Buffer.from(icon[1],'base64');
 if(bytes.subarray(0,4).toString()!=='RIFF'||bytes.subarray(8,12).toString()!=='WEBP')throw Error('Icono inválido');
 writeFileSync('android-out/res/drawable/lotigest.webp',bytes);
 writeFileSync('android-out/assets/site/app-icon-premium.webp',bytes);
 const manifestPath='android-out/assets/site/manifest.webmanifest';
 const manifest=JSON.parse(readFileSync(manifestPath,'utf8'));
 manifest.icons=[{src:'/app-icon-premium.webp',sizes:'112x112',type:'image/webp',purpose:'any'}];
 writeFileSync(manifestPath,JSON.stringify(manifest));
}else throw Error('No se encuentra el icono premium.');
writeFileSync(target,html.replaceAll('/app-icon-192.png','/app-icon-premium.webp').replace('</head>',()=>'<style id="lg-android-premium">'+css+'</style></head>').replace('</body>',()=>'<script id="lg-android-premium-ui">'+js+'</script></body>'));
