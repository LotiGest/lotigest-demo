// Presentation-only; existing business handlers and authorization remain authoritative.
(()=>{
 document.documentElement.classList.add('lg-windows-desktop','lg-fluid-mode');
 function decorate(){
  const root=document.querySelector('.workspace-inner');if(!root)return;
  for(const details of root.querySelectorAll('.lg-panel-fold')){
   const summary=details.querySelector(':scope > summary'),heading=details.querySelector(':scope > .card h2,:scope > .card h3');
   if(summary&&heading&&summary.textContent.trim()===heading.textContent.trim()&&!heading.closest('button,a'))heading.dataset.lgWinDuplicateHeading='';
  }
  if(typeof page==='undefined'||page!=='dashboard'||typeof cloudReady==='undefined'||!cloudReady||typeof cloudUser==='undefined'||cloudUser?.role!=='admin')return;
  const actions=root.querySelector('.page-head .head-actions');
  if(!actions||actions.querySelector('[data-lg-win-many]')||typeof window.lotigestMultiDate?.openMulti!=='function')return;
  const b=document.createElement('button');b.type='button';b.className='btn btn-outline';b.dataset.lgWinMany='';b.textContent='+ Abonos varios';
  b.addEventListener('click',()=>window.lotigestMultiDate.openMulti(true));actions.append(b);
 }
 if(typeof render==='function'){
  const original=render;render=function(...args){const start=performance.now();const result=original.apply(this,args);decorate();if(typeof page==='string')window.__lgWindowsRenderTime={page,ms:Math.round(performance.now()-start)};return result;};
 }
 decorate();
})();
