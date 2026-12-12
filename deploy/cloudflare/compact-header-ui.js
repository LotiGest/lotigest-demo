// Mantiene las acciones originales. Solo cambia qué se ve en la barra.
(()=>{
 const find=(selector,scope=document)=>scope.querySelector(selector);
 function control(label,sv){
  const b=document.createElement('button');b.type='button';b.className='lg-iconbtn lg-search-trigger';
  b.setAttribute('aria-label',label);b.title=label;b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls','lgSearchPanel');
  b.innerHTML=sv;return b;
 }
 function closeSearch(search,returnFocus=false){
  const panel=find('#lgSearchPanel',search),button=find('[data-lg-search-trigger]',search);
  if(!panel||panel.hidden)return;
  panel.hidden=true;button.setAttribute('aria-expanded','false');
  if(returnFocus)button.focus();
 }
 // Navegación premium: reorganiza solamente los botones ya autorizados por el sistema.
 const primaryOrder=['dashboard','lots','arrayan','clients','contracts','collections','payments','reports','accounting','users','settings'];
 const primaryLabels={dashboard:'Inicio',lots:'Lotes y terrenos',arrayan:'Mapa de solares',collections:'Cobros',payments:'Abonos'};
 let moreOpen=false;
 function organizeNavigation(){
  const nav=find('.lg-nav');if(!nav||nav.dataset.lgPremiumNav)return;
  const buttons=[...nav.children].filter(node=>node.matches('button[data-page]'));
  // Si otra extensión creó una estructura diferente, no intervenir.
  if(!buttons.length||buttons.length!==nav.children.length)return;
  nav.dataset.lgPremiumNav='true';
  const primary=primaryOrder.flatMap(id=>buttons.filter(b=>b.dataset.page===id));
  const secondary=buttons.filter(b=>!primary.includes(b));
  for(const button of primary){
   const label=primaryLabels[button.dataset.page];
   if(label){button.title=label;button.setAttribute('aria-label',label);const em=button.querySelector('em');if(em)em.textContent=label;}
   if(button.classList.contains('active'))button.setAttribute('aria-current','page');
   nav.append(button);
  }
  if(secondary.length){
   const more=document.createElement('details');more.className='lg-premium-more';
   const summary=document.createElement('summary');summary.title='Más opciones';summary.setAttribute('aria-label','Más opciones');
   const icon=document.createElement('span');icon.className='lg-more-icon';icon.setAttribute('aria-hidden','true');icon.textContent='⋯';
   const label=document.createElement('span');label.className='lg-more-label';label.textContent='Más opciones';
   summary.append(icon,label);more.append(summary);
   const active=secondary.some(b=>b.classList.contains('active'));
   more.open=moreOpen||active;
   for(const button of secondary){if(button.classList.contains('active'))button.setAttribute('aria-current','page');more.append(button);}
   more.addEventListener('toggle',()=>{if(more.isConnected)moreOpen=more.open;});
   nav.append(more);
  }
 }
 function decorate(){
  organizeNavigation();
  const bar=find('.lg-topbar');if(!bar||bar.hasAttribute('data-lg-compact-header'))return;
  const title=find('.lg-top-title',bar),account=find('#lgUserPopup',bar),search=find('.lg-search',bar);
  const input=find('#lgModuleSearch',bar),results=find('#lgSearchResults',bar);
  if(!title||!account||!search||!input||!results)return;
  bar.dataset.lgCompactHeader='';
  const username=find('[data-lg-action="user"]',bar);
  if(username){
   username.setAttribute('aria-label','Cuenta y configuración');
   username.setAttribute('aria-controls','lgUserPopup');username.title='Cuenta y configuración';
   for(const node of [...username.childNodes])if(node.nodeType===3)node.remove();
  }
  const label=find(':scope > span',title),version=document.createElement('small');
  const accountTitle=find(':scope > strong',account);
  version.className='lg-account-version';version.textContent='LOTIGEST '+CLOUD_BUILD_VERSION;accountTitle?.after(version);
  label?.remove();
  const quickContract=document.createElement('button');
  quickContract.type='button';quickContract.className='lg-popup-action lg-account-new-contract';
  quickContract.textContent='Nuevo contrato';
  quickContract.addEventListener('click',()=>{account.hidden=true;username?.setAttribute('aria-expanded','false');find('[data-ct-new-contract]',bar)?.click();});
  account.insertBefore(quickContract,find('[data-action="logout"]',account));
  const theme=find('.lg-top-tools > [data-lg-action="theme"]',bar);
  if(theme){theme.classList.remove('lg-iconbtn');theme.classList.add('lg-popup-action','lg-theme-choice');account.insertBefore(theme,find('[data-action="logout"]',account));}
  // El PIN y el medidor se muestran bajo demanda, con los mismos estados y controles.
  if(!find('[data-lg-system-indicators]',account)){
   const box=document.createElement('div');box.dataset.lgSystemIndicators='';box.setAttribute('aria-label','PIN y consumo de Cloudflare');
   account.insertBefore(box,find('[data-action="logout"]',account));
   for(const el of bar.querySelectorAll('.ct-activation-pin,.ct-d1-usage'))box.append(el);
  }
  const panel=document.createElement('div');panel.id='lgSearchPanel';panel.hidden=true;
  const button=control('Buscar módulo','<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10.8" cy="10.8" r="6.4"/><path d="m16 16 4.2 4.2"/></svg>');
  button.dataset.lgSearchTrigger='';
  panel.append(input,results);search.replaceChildren(button,panel);
  button.addEventListener('click',()=>{
   if(!panel.hidden){closeSearch(search);return;}
   for(const id of ['lgNotifications','lgUserPopup']){
    const other=document.getElementById(id);if(other)other.hidden=true;
   }
   panel.hidden=false;button.setAttribute('aria-expanded','true');input.focus();
  });
 }
 const original=render;
 render=function(...args){const result=original.apply(this,args);decorate();return result;};
 document.addEventListener('click',event=>{
  if(!event.target.closest?.('.lg-search')){
   const search=find('.lg-topbar[data-lg-compact-header] .lg-search');if(search)closeSearch(search);
  }
 },true);
 document.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  const search=find('.lg-topbar[data-lg-compact-header] .lg-search');
  if(search&&search.contains(document.activeElement))closeSearch(search,true);
 },true);
 decorate();
})();
