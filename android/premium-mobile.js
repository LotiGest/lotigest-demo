// Acceso móvil al mismo flujo de varios abonos, sin copiar el motor financiero.
(()=>{
 document.documentElement.classList.add('lg-android-preview','lg-fluid-mode');
 // Measure real click-to-render plus the next paint opportunity; no stored client data.
 const navSamples=new Map();let navigation=null,navSequence=0;
 const clock=()=>performance.now();
 document.addEventListener('click',event=>{
  const link=event.target.closest?.('[data-page]');
  if(!link||link.disabled||!link.dataset.page)return;
  navigation={id:++navSequence,page:link.dataset.page,start:clock()};
 },true);
 function finishNavigation(){
  if(!navigation||typeof page!=='string'||navigation.page!==page)return;
  const sample=navigation;navigation=null;
  const record=()=>{if(sample.id!==navSequence||page!==sample.page||document.visibilityState==='hidden')return;
   const elapsed=Math.round(clock()-sample.start);
   navSamples.set(sample.page,{page:sample.page,ms:elapsed});
   window.__lgAndroidNavigationTimes=Array.from(navSamples.values());
  };
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(()=>requestAnimationFrame(record));
 }
 function renderPerformance(){
  if(typeof page==='undefined'||page!=='settings'||typeof cloudReady==='undefined'||!cloudReady)return;
  const root=document.querySelector('.workspace-inner');if(!root||root.querySelector('[data-lg-nav-performance]'))return;
  const section=document.createElement('details');section.className='card card-padding';section.dataset.lgNavPerformance='';
  const title=document.createElement('summary');title.textContent='Rendimiento de paneles';
  const body=document.createElement('div');
  const draw=()=>{body.replaceChildren();const note=document.createElement('p');note.textContent='Objetivo: 400 ms. Última medición local por panel, desde clic hasta la siguiente oportunidad de pintura. No mide sincronización ni guardado.';body.append(note);
   for(const row of navSamples.values()){const line=document.createElement('p');line.textContent=(typeof pages!=='undefined'?pages[row.page]?.[0]||row.page:row.page)+': '+row.ms+' ms'+(row.ms<=400?' · dentro del objetivo':' · requiere optimización');body.append(line);}
   if(!navSamples.size){const empty=document.createElement('p');empty.textContent='Abre otros paneles para obtener mediciones.';body.append(empty);}
  };
  section.addEventListener('toggle',()=>{if(section.open)draw();});section.append(title,body);root.append(section);
 }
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
  decorateSecurity();renderPerformance();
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
   finishNavigation();return result;
  };
 }
 decorateAndroid();
})();
