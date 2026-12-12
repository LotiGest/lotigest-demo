// Acceso móvil al mismo flujo de varios abonos, sin copiar el motor financiero.
(()=>{
 document.documentElement.classList.add('lg-android-preview','lg-fluid-mode');
 function decorateAndroid(){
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
  const original=render;render=function(...args){const result=original.apply(this,args);decorateAndroid();return result;};
 }
 decorateAndroid();
})();
