// Keep one mounted payment form so the existing controls and validators keep their IDs.
(function installWorkspaceTabs(){
 const tabs=new Map();
 const labels={dashboard:'Inicio',payments:'Abonos',contracts:'Contratos',arrayan:'Terrenos'};
 const root=()=>document.getElementById('modal-root');
 const formSelector='#multi-payment-form,#owner-abono-form,#md-abonos-form';
 let active=null,serial=0,account=null,bar,items,menu,menuButton,shown='';

 function makeButton(text){
  const button=document.createElement('button');
  button.type='button';button.textContent=text;
  return button;
 }
 function capture(cover){
  const form=cover?.querySelector(formSelector);
  if(form?.id==='md-abonos-form'){
   const batch=window.lotigestMultiDate.tabState();
   return batch.state?{draft:batch.state,batch}:null;
  }
  if(form?.id==='owner-abono-form')return {draft:ownerPaymentDraft,mode:'owner',year:pmYear,month:pmSelectedMonth};
  if(form)return {draft:paymentDraft,mode:'sale',year:pmYear,month:pmSelectedMonth};
  if(cover?.querySelector('#multi-payment-search')&&typeof paymentDraft!=='undefined'&&paymentDraft)return {draft:paymentDraft,mode:'sale',year:pmYear,month:pmSelectedMonth};
  if(cover?.querySelector('#owner-payment-search,#md-shortcut-search,#multi-payment-search'))return {};
  return null;
 }
 function dispose(tab){
  for(const row of tab.state?.batch?.state?.rows||[]){
   if(row.preview?.startsWith('blob:'))URL.revokeObjectURL(row.preview);
  }
  tabs.delete(tab.key);
 }
 function discardActive(){
  if(!active)return;
  dispose(active);active=null;
 }
 function dirty(tab){
  if(tab.state?.batch)return window.lotigestMultiDate.tabDirty(tab.state.batch);
  return pmHasUnsaved(tab.cover.querySelector('#multi-payment-form,#owner-abono-form'));
 }
 function canClose(tab){
  return !dirty(tab)||window.confirm('Este abono tiene datos sin guardar. ¿Cerrar su pestaña?');
 }
 function currentClient(tab){
  const draft=tab.state?.draft;
  return draft?.clientId?getClient(draft.clientId):null;
 }
 function title(tab){
  if(!tab.cover)return labels[tab.page]||pages[tab.page]?.[0]||tab.page;
  const kind=tab.state?.batch||tab.cover.querySelector('#md-shortcut-search')?'Abonos varios':'Abonos';
  const client=currentClient(tab);
  return client?kind+' · '+client.name:kind+' · Buscar cliente';
 }
 function sync(){
  const owner=cloudReady&&cloudUser&&document.querySelector('.lotigest-shell')?cloudUser.name+':'+cloudUser.role:null;
  if(owner!==account){
   for(const tab of tabs.values())dispose(tab);
   if(active?.cover.isConnected)closeModal();
   shown='';
   active=null;account=owner;
  }
  if(!owner){bar.remove();return;}
  const cover=root()?.firstElementChild;
  if(active&&active.cover!==cover)discardActive();
  const state=capture(cover);
  if(state){
   if(!active){
    const key='payment-'+(++serial);
    active={key,page,residenceId:residence().id,cover,state};
    tabs.set(key,active);
   }else active.state=state;
  }
  if(!active&&!tabs.has(page))tabs.set(page,{key:page,page});
  paint();
 }

 function paint(){
  const cover=active?.cover;
  const overlay=cover&&(page!=='payments'||matchMedia('(max-width:700px)').matches||
   cover.querySelector('#md-abonos-form,#md-shortcut-search'));
  const workspace=document.querySelector('.workspace'),modal=cover?.querySelector('.modal');
  if(overlay&&modal){if(bar.parentNode!==modal)modal.prepend(bar);}
  else if(workspace&&bar.parentNode!==workspace)workspace.querySelector('.workspace-inner')?.before(bar);

  const available=[...tabs.values()].filter(tab=>tab.cover||pages[tab.page]);
  const selected=active?.key||page;
  const view=available.map(tab=>[tab.key,title(tab),tab.key===selected]);
  const signature=JSON.stringify(view);
  if(signature===shown)return;
  shown=signature;
  const focused=document.activeElement?.dataset.workspaceTab;
  const scroll=items.scrollLeft;
  items.replaceChildren();
  for(const [key,label,isSelected] of view){
   const tab=document.createElement('div');
   tab.className='lg-workspace-tab';
   const select=makeButton(label),close=makeButton('×');
   select.dataset.workspaceTab=key;select.title=label;
   select.setAttribute('aria-pressed',String(isSelected));
   select.addEventListener('click',()=>activate(tabs.get(key)));
   close.setAttribute('aria-label','Cerrar '+label);
   close.addEventListener('click',()=>remove(tabs.get(key)));
   tab.append(select,close);items.append(tab);
   if(focused===key)select.focus({preventScroll:true});
  }
  items.scrollLeft=scroll;
  items.querySelector('[aria-pressed="true"]')?.scrollIntoView?.({block:'nearest',inline:'nearest'});
 }

 function busy(){
  return pmBatchBusy||document.querySelector('.lg-partial-dialog')||
   root()?.querySelector('.pm-history-layer,[type="submit"]:disabled,#md-import-file:disabled')||
   window.lotigestMultiDate.tabBusy();
 }
 function park(){
  if(!active)return;
  active.state=capture(active.cover);
  active.modalTitle=activeModal;
  active.cover.remove();
  active=null;activeModal=null;
 }
 function restore(tab){
  // Entering Abonos can open its default picker before the saved tab is attached.
  discardActive();
  const {state}=tab;
  if(state.batch)window.lotigestMultiDate.restoreTab(state.batch);
  if(state.mode){
   if(state.mode==='sale')paymentDraft=state.draft;else ownerPaymentDraft=state.draft;
   pmActive=state.mode;pmYear=state.year;pmSelectedMonth=state.month;pmSaveOnly=false;
  }
  refreshWorkspaceDraft(state.draft);
  active=tab;activeModal=tab.modalTitle;
  root().replaceChildren(tab.cover);
 }
 function openPage(id,after){
  if(!pages[id])return;
  const target=document.querySelector('.lg-nav [data-page="'+id+'"]');
  if(!target)return;
  target.click();
  if(page===id)after?.();
 }
 function activate(tab){
  if(!tab||tab===active||(!active&&tab.page===page&&!tab.cover))return;
  if(busy())return toast('Espera a que termine la operación de abonos.','error');
  if(tab.cover&&!db.residences.some(row=>row.id===tab.residenceId&&!row.hidden))return toast('La residencial de este abono ya no está disponible.','error');
  park();
  if(tab.cover){
   const changeResidence=tab.residenceId!==residence().id;
   if(changeResidence)db.currentResidence=tab.residenceId;
   if(tab.page!==page||changeResidence)openPage(tab.page,()=>restore(tab));else restore(tab);
   sync();
  }else openPage(tab.page);
 }
 function remove(tab){
  if(!tab||(tab===active&&busy())||(tab.cover&&!canClose(tab)))return;
  const selected=tab===active||(!active&&tab.page===page&&!tab.cover);
  if(tab===active){closeModal();active=null;}
  dispose(tab);
  if(selected){
   const next=[...tabs.values()].at(-1);
   if(next)activate(next);else openPage('dashboard');
  }
  sync();
 }

 function openNew(kind){
  if(busy())return toast('Espera a que termine la operación de abonos.','error');
  park();
  if(kind==='single')openPage('payments');
  else window.lotigestMultiDate.openMulti(true);
  sync();
 }

 function init(){
  bar=document.createElement('nav');bar.className='lg-workspace-tabs';bar.setAttribute('aria-label','Paneles abiertos');
  items=document.createElement('div');items.className='lg-workspace-items';
  menu=document.createElement('div');menu.className='lg-workspace-menu';menu.id='lg-workspace-menu';menu.hidden=true;
  menuButton=makeButton('+ Abrir panel');menuButton.className='lg-workspace-add';
  menuButton.setAttribute('aria-expanded','false');menuButton.setAttribute('aria-controls',menu.id);
  const toggle=open=>{menu.hidden=!open;menuButton.setAttribute('aria-expanded',String(open));};
  menuButton.addEventListener('click',()=>{
   sync();
   if(!menu.hidden){toggle(false);return;}
   menu.replaceChildren();
   const add=(label,fn)=>{const button=makeButton(label);button.onclick=()=>{toggle(false);fn();};menu.append(button);};
   if(cloudUser?.role==='admin'){
    add('Nuevo abono',()=>openNew('single'));
    add('Nuevos abonos varios',()=>openNew('multiple'));
   }
   for(const nav of document.querySelectorAll('.lg-nav [data-page]')){
    const id=nav.dataset.page;
    if(id==='payments'&&cloudUser?.role==='admin')continue;
    add(labels[id]||pages[id]?.[0]||nav.title,()=>activate({page:id}));
   }
   toggle(true);menu.firstElementChild?.focus();
  });
  bar.append(items,menuButton,menu);
  document.addEventListener('click',event=>{if(!bar.contains(event.target))toggle(false);},true);
  window.addEventListener('click',event=>{
   const backdrop=event.target===active?.cover;
   const target=event.target.closest?.('[data-page],[data-action="close-modal"],[data-action="logout"]')||(backdrop?event.target:null);
   if(!target)return;
   if(target.dataset.action==='logout'&&[...tabs.values()].some(tab=>tab.cover&&dirty(tab))&&
    !window.confirm('Hay abonos sin guardar en pestañas abiertas. ¿Cerrar sesión y descartar esos borradores?')){
    event.preventDefault();event.stopImmediatePropagation();return;
   }
   if(!active)return;
   // Selecting ordinary Abonos must not leave a batch dialog over the new module.
   // Park the existing draft, with its original controls and state, instead of discarding it.
   if(target.dataset.page==='payments'&&active.cover?.querySelector('#md-abonos-form,#md-shortcut-search')){
    if(busy()){event.preventDefault();event.stopImmediatePropagation();toast('Espera a que termine la operación de abonos.','error');return;}
    park();return;
   }
   if(target.hasAttribute('data-page')&&target.dataset.page!==page&&busy()){
    event.preventDefault();event.stopImmediatePropagation();
    toast('Espera a que termine la operación de abonos.','error');
   }else if((backdrop||target.dataset.action==='close-modal'&&active.cover.contains(target))&&(busy()||!canClose(active))){
    event.preventDefault();event.stopImmediatePropagation();
   }
  },true);
  window.addEventListener('keydown',event=>{
   if(event.key!=='Escape')return;
   if(!menu.hidden){
    toggle(false);menuButton.focus();event.stopImmediatePropagation();return;
   }
   if(active&&!document.querySelector('.lg-partial-dialog,.pm-history-layer')&&(busy()||!canClose(active)))event.stopImmediatePropagation();
  },true);
  const previousRender=render;
  render=function(...args){
   if(active&&active.cover.isConnected&&(active.page!==page||active.residenceId!==residence().id))park();
   const result=previousRender(...args);sync();return result;
  };
  // Rendering tabs itself creates mutations. Ignore those and coalesce modal updates.
  let queued=false;
  new MutationObserver(records=>{
   if(queued||records.every(record=>bar.contains(record.target)))return;
   queued=true;queueMicrotask(()=>{queued=false;sync();});
  }).observe(root(),{childList:true,subtree:true,characterData:true});
  matchMedia('(max-width:700px)').addEventListener('change',sync);
  window.addEventListener('beforeunload',event=>{
   if(![...tabs.values()].some(tab=>tab.cover&&dirty(tab)))return;
   event.preventDefault();event.returnValue='';
  });
  document.addEventListener('submit',event=>{
   if(event.target.matches('#multi-payment-form,#owner-abono-form'))refreshWorkspaceDraft(capture(root().firstElementChild)?.draft);
  },true);
  sync();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();

// Accept changes from other clients only if the financial records and settings
// for this draft still match. Submission still validates the receipt against the current database.
function refreshWorkspaceDraft(draft){
 if(!draft?.snapshot||!cloudReady||cloudBlocked)return;
 const now=JSON.stringify(db);
 if(now===draft.snapshot)return;
 const id=draft.clientId;
 if(id){
  const scope=state=>{
   const sales=(state.sales||[]).filter(sale=>sale.clientId===id);
   const saleIds=new Set(sales.map(sale=>sale.id));
   const lotIds=new Set(sales.map(sale=>sale.lotId));
   const statements=(state.ownershipStatements||[]).filter(row=>row.clientId===id);
   for(const statement of statements)for(const ref of statement.references||[])lotIds.add(ref.lotId);
   const relevant=row=>row.clientId===id||saleIds.has(row.saleId)||lotIds.has(row.lotId);
   const contracts=(state.historicalContracts||[]).filter(relevant);
   const contractIds=new Set(contracts.map(row=>row.id));
   return JSON.stringify([
    state.company,state.residences?.find(row=>row.id===draft.residenceId),
    state.clients?.find(row=>row.id===id),sales,state.lots?.filter(row=>lotIds.has(row.id)),
    state.payments?.filter(relevant),state.ownerPayments?.filter(relevant),statements,
    state.contractTexts?.filter(relevant),contracts,
    state.historicalPayments?.filter(row=>relevant(row)||contractIds.has(row.contractId))
   ]);
  };
  try{if(scope(JSON.parse(draft.snapshot))!==scope(db))return;}catch{return;}
 }
 draft.snapshot=now;
 if('stored' in draft)draft.stored=localStorage.getItem(STORAGE);
}
