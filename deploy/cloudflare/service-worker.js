const VERSION='__LOTIGEST_VERSION__';
const SHELL='lotigest-shell-'+VERSION;
const RESOURCES='lotigest-resources-v1';
const CORE=['/','/acceso-nube.js','/payment-fields.mjs','/version.json','/manifest.webmanifest','/offline-files.js','/mobile-layout.css','/mobile-layout.js','/lotigestLedger.js','/lotigestCadastre.js','/lotigestOwnerPayments.js','/qr-generator.js','/payment-modal.css','/multi-date-abonos.css','/shortcut-settings.css','/sidebar-click.css','/finance-dashboard.css','/global-money.css','/verificar-recibo.html','/seleccionar-solar.html','/app-icon.svg','/app-icon-192.png','/app-icon-512.png'];
const OPTIONAL=['/altos-arrayan-vista-proyecto.webp'];
self.addEventListener('install',event=>event.waitUntil(caches.open(SHELL).then(cache=>cache.addAll(CORE))));
self.addEventListener('message',event=>{if(event.data?.type==='ACTIVATE_UPDATE')self.skipWaiting();});
// La nueva versión espera la instalación manual; al activarse limpia solo cachés antiguas de la aplicación.
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const name of await caches.keys())if(((name.startsWith('lotigest-shell-')&&name!==SHELL)||(name.startsWith('lotigest-resources-')&&name!==RESOURCES)))await caches.delete(name);await self.clients.claim();})()));
async function network(request,ms=5000){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),ms);try{return await fetch(request,{signal:controller.signal});}finally{clearTimeout(timer);}}
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||(url.origin===self.location.origin&&url.pathname.startsWith('/api/')))return;
 if(request.mode==='navigate'&&url.origin===self.location.origin&&['/','/index.html','/verificar-recibo.html','/seleccionar-solar.html'].includes(url.pathname)){event.respondWith((async()=>{const target=url.pathname==='/verificar-recibo.html'?'/verificar-recibo.html':url.pathname==='/seleccionar-solar.html'?'/seleccionar-solar.html':'/';const cache=await caches.open(SHELL),saved=await cache.match(target);const manual=url.searchParams.has('manual')||url.searchParams.has('lotigestVersion');if(target==='/'&&!manual&&saved)return saved;try{const r=await network(request);if(r.ok){await cache.put(target,r.clone());return r;}throw Error('unavailable');}catch{if(saved)return saved;return target==='/'?Response.error():new Response('El mapa público no está disponible sin conexión. Vuelve a intentarlo con internet.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});}})());return;}
 if(url.origin===self.location.origin&&url.pathname==='/version.json'){event.respondWith((async()=>{const cache=await caches.open(SHELL);try{const response=await network(request);if(!response.ok)throw Error('unavailable');await cache.put('/version.json',response.clone());return response;}catch{return await cache.match('/version.json')||Response.error();}})());return;}
 if(url.origin===self.location.origin&&[...CORE,...OPTIONAL].includes(url.pathname)){event.respondWith((async()=>{const cache=await caches.open(SHELL),cached=await cache.match(url.pathname);if(cached)return cached;const response=await fetch(request);if(response.ok)await cache.put(url.pathname,response.clone());return response;})());return;}
 const external=['cdn.jsdelivr.net','tessdata.projectnaptha.com','fonts.googleapis.com','fonts.gstatic.com','tile.openstreetmap.org','server.arcgisonline.com'].includes(url.hostname);
 if(!external)return;
 event.respondWith((async()=>{const cache=await caches.open(RESOURCES),cached=await cache.match(request);if(cached)return cached;const response=await fetch(request);if(response.ok||response.type==='opaque'){await cache.put(request,response.clone());const keys=await cache.keys();while(keys.length>100)await cache.delete(keys.shift());}return response;})());
});
