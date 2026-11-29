// Leaflet is needed only on the GPS map, never to enter a password.
(()=>{
 let loading=null;
 window.lotigestLoadMap=()=>{
  if(window.L?.Draw)return Promise.resolve();
  if(loading)return loading;
  function script(src){return new Promise((resolve,reject)=>{const el=document.createElement('script');el.src=src;el.onload=resolve;el.onerror=()=>{el.remove();reject(Error('No se pudo cargar el mapa.'));};document.head.append(el);});}
  loading=(async()=>{
   for(const href of ['https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css','https://cdn.jsdelivr.net/npm/leaflet-draw@1.0.4/dist/leaflet.draw.css']){
    if(document.querySelector('link[href="'+href+'"]'))continue;
    const el=document.createElement('link');el.rel='stylesheet';el.href=href;document.head.append(el);
   }
   if(!window.L)await script('https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js');
   if(!window.L.Draw)await script('https://cdn.jsdelivr.net/npm/leaflet-draw@1.0.4/dist/leaflet.draw.js');
  })().catch(error=>{loading=null;throw error;});return loading;
 };
})();
