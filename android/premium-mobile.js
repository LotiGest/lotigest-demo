// Acceso móvil al mismo flujo de varios abonos, sin copiar el motor financiero.
(()=>{
 document.documentElement.classList.add('lg-android-preview','lg-fluid-mode');
 let biometricPort=null;
 window.addEventListener('message',e=>{if(e.origin===location.origin&&e.data==='LOTIGEST_BIOMETRIC_PORT'&&e.ports.length){biometricPort=e.ports[0];decorateSecurity();}});
 function decorateSecurity(){
  if(!biometricPort||typeof cloudReady==='undefined'||!cloudReady||typeof page==='undefined'||page!=='settings')return;
  const root=document.querySelector('.workspace-inner');if(!root||root.querySelector('[data-lg-biometric]'))return;
  const card=document.createElement('section');card.className='card card-padding';
  const title=document.createElement('h3');title.textContent='Acceso biométrico';
  const info=document.createElement('p');info.textContent='Protege esta APK con huella o rostro compatible. La sesión de LOTIGEST debe seguir vigente.';
  const btn=document.createElement('button');btn.type='button';btn.className='btn btn-primary';btn.dataset.lgBiometric='';btn.textContent='Activar o desactivar biometría';
  btn.addEventListener('click',()=>biometricPort.postMessage('toggle'));
  card.append(title,info,btn);root.prepend(card);
 }
 function decorateAndroid(){
  decorateSecurity();
  if(typeof page==='undefined'||page!=='dashboard'||typeof cloudReady==='undefined'||!cloudReady||typeof cloudUser==='undefined'||cloudUser?.role!=='admin')return;
  const actions=document.querySelector('.workspace-inner .page-head .head-actions');
  if(!actions||actions.querySelector('[data-lg-android-many]'))return;
  if(typeof window.lotigestMultiDate?.openMulti!=='function')return;
  const b=document.createElement('button');b.type='button';b.className='btn btn-outline';b.dataset.lgAndroidMany='';
  b.textContent='＋ Abonos varios';
  b.addEventListener('click',()=>window.lotigestMultiDate.openMulti(true));
  actions.append(b);
 }
 if(typeof render==='function'){
  const original=render;render=function(...args){
   const started=performance.now();const result=original.apply(this,args);decorateAndroid();
   const elapsed=performance.now()-started;
   if(typeof page==='string'){window.__lgAndroidRenderTime={page,ms:Math.round(elapsed)};}
   return result;
  };
 }
 decorateAndroid();
})();
