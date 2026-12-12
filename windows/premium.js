// Presentation-only; existing business handlers and authorization remain authoritative.
(()=>{
 document.documentElement.classList.add('lg-windows-desktop','lg-fluid-mode');
 function dashboardLayout(root){
  if(root.dataset.winDashboardReady)return;
  const grid=root.querySelector('.main-grid'),map=grid?.querySelector('.lg-dashboard-solar'),kpis=root.querySelector('.cards-four:not(.money-row)');
  if(!grid||!map||!kpis)return;
  root.dataset.winDashboardReady='';
  const wrapped=node=>node?.closest('.lg-panel-fold')||node;
  const top=wrapped(kpis),finance=root.querySelector('[data-action="finance-open-current"]')?.closest('section');
  const right=document.createElement('div');right.className='win-dashboard-side';
  const upcoming=wrapped(grid.querySelector('.upcoming-list')?.closest('.card'));
  const recent=wrapped(grid.querySelector('.panel-table-head')?.closest('.card'));
  const quick=wrapped(grid.querySelector('.quick-grid')?.closest('.card'));
  const distribution=wrapped(grid.querySelector('.donut')?.closest('.card'));
  const money=wrapped(root.querySelector('.money-row'));
  const header=root.querySelector('.page-head');
  if(header?.parentElement===root&&top.parentElement===root)header.after(top);
  if(header){const h=header.querySelector('h1');if(h)h.textContent='Bienvenido a LOTIGEST';}
  // Move the original nodes (including handlers), never clone or recalculate any figures.
  const layout=document.createElement('div');layout.className='win-dashboard-layout';
  grid.before(layout);layout.append(map,right);
  for(const node of [upcoming,recent])if(node){right.append(node);if(node.matches('details'))node.open=true;}
  const lower=document.createElement('div');lower.className='win-dashboard-lower';layout.after(lower);
  for(const node of [money,quick,distribution])if(node){lower.append(node);if(node.matches('details'))node.open=true;}
  if(finance&&finance.parentElement===root)lower.after(finance);
  // Preserve anything else inserted by another extension, including warnings.
  for(const stack of grid.querySelectorAll(':scope > .stack'))if(!stack.children.length)stack.remove();
  if(!grid.children.length)grid.remove();
 }
 function decorate(){
  const root=document.querySelector('.workspace-inner');if(!root)return;
  for(const details of root.querySelectorAll('.lg-panel-fold')){
   const summary=details.querySelector(':scope > summary'),heading=details.querySelector(':scope > .card h2,:scope > .card h3');
   if(summary&&heading&&summary.textContent.trim()===heading.textContent.trim()&&!heading.closest('button,a'))heading.dataset.lgWinDuplicateHeading='';
  }
  if(typeof page!=='undefined'){
   root.dataset.winPage=page;
   if(page==='dashboard')dashboardLayout(root);
   if(page==='contracts'){
    const tools=root.querySelector('.ct-contract-actions');
    if(tools&&!tools.dataset.winActionsReady){tools.dataset.winActionsReady='';tools.open=true;}
   }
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
