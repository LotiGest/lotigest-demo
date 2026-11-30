// Reconcile legacy owner receipts in READS, never in the state sent to D1.
(function installContractOwnerReadModel(){
 let cache=new WeakMap();
 function read(state){
  if(!(state.ownerPayments||[]).length)return state;
  const prior=cache.get(state),keys=[state.payments,state.payments?.length,state.ownerPayments,state.ownerPayments?.length,state.sales,state.contractTexts];
  if(prior&&keys.every((v,i)=>v===prior.keys[i]))return prior.view;
  const view=contractPaymentReadView(state);cache.set(state,{keys,view});return view;
 }
 function withRead(fn,args){const original=db;db=read(original);try{return fn(...args);}finally{db=original;}}
 const originalRender=render;
 render=function(...args){cache=new WeakMap();return originalRender(...args);};
 const originalPaid=paidAmount;
 paidAmount=function(...args){return withRead(originalPaid,args);};
 const originalCalendar=pmReconciled;
 pmReconciled=function(...args){return withRead(originalCalendar,args);};
 const originalHistory=pmHistoryRows;
 pmHistoryRows=function(...args){return withRead(originalHistory,args);};
 const originalLatest=pmLatestClientPayments;
 pmLatestClientPayments=function(...args){return withRead(originalLatest,args);};
 const originalPrima=lotigestPrimaStatus;
 lotigestPrimaStatus=function(...args){return withRead(originalPrima,args);};
 const originalReceipt=paymentReceiptPreview;
 paymentReceiptPreview=function(id){
  const projected=read(db).payments.find(p=>p.id===id&&p.contractOwnerView);
  return originalReceipt(projected?.sourceOwnerPaymentId||id);
 };
 const originalOpen=openOwnerAbono;
 openOwnerAbono=function(clientId,requestedResidenceId=null){
  const rid=requestedResidenceId||residence().id,scope=contractCollectionsScope(db,rid);
  const allSales=scope.sales.filter(s=>s.clientId===clientId);
  const sales=allSales.filter(s=>balance(s)>.009);
  const docs=(db.ownershipStatements||[]).filter(s=>s.clientId===clientId&&s.residenceId===rid);
  const ids=new Set(scope.sales.filter(s=>s.clientId===clientId).map(s=>s.lotId));
  const groups=[...new Map(allSales.map(s=>[purchasePaymentKey(db,s),s])).values()].sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  const legacy=docs.some(d=>!d.references?.length||d.references.some(r=>!ids.has(r.lotId)));
  if(groups.length>1||(groups.length&&legacy)){
   if(db.residences.some(r=>r.id===rid))db.currentResidence=rid;
   const list=groups.map(anchor=>{
    const members=allSales.filter(s=>purchasePaymentKey(db,s)===purchasePaymentKey(db,anchor)),pending=members.reduce((n,s)=>n+Math.max(0,balance(s)),0);
    return '<button type="button" class="btn btn-outline" data-pm-purchase="'+esc(anchor.id)+'" style="display:block;width:100%;text-align:left;margin:8px 0;white-space:normal"><strong>Compra '+esc(anchor.date)+'</strong><br>'+esc(pmPurchaseLabel(members))+'<br>'+esc(pending>.009?'Saldo: '+money(pending):'Liquidado · Ver historial')+'</button>';
   }).join('');
   showModal('Elegir compra del cliente','<h3>'+esc(getClient(clientId)?.name||'Cliente')+'</h3><p>Las compras de fechas distintas se pagan por separado. Selecciona el crédito que deseas consultar.</p><div id="pm-purchase-picker">'+list+(legacy?'<button type="button" class="btn btn-outline" data-pm-legacy>Fichas históricas independientes</button>':'')+'</div>','<button type="button" class="btn btn-soft" data-action="close-modal">Cancelar</button>',true);
   const picker=document.getElementById('pm-purchase-picker');picker?.addEventListener('click',e=>{
    const button=e.target.closest('[data-pm-purchase],[data-pm-legacy]');if(!button)return;
    if(button.hasAttribute('data-pm-legacy'))return originalOpen(clientId,rid);
    const anchor=allSales.find(s=>s.id===button.dataset.pmPurchase),key=purchasePaymentKey(db,anchor);
    const members=allSales.filter(s=>purchasePaymentKey(db,s)===key);
    const active=members.find(s=>balance(s)>.009);
    if(!active)return pmOpenClosedCredit(clientId,rid,members.map(s=>s.id));
    ownerPaymentDraft=null;baseNewPayment(active.id,false);
   });return;
  }
  // A settled verified credit is always available for consultation.
  if(!sales.length&&ids.size&&docs.every(d=>d.references?.length&&d.references.every(r=>ids.has(r.lotId))))return pmOpenClosedCredit(clientId,rid);
  // Only replace the legacy form when every referenced lot has a verified contract.
  if(sales.length&&docs.length&&docs.every(d=>d.references?.length&&d.references.every(r=>ids.has(r.lotId)))){
   if(requestedResidenceId&&db.residences.some(r=>r.id===rid))db.currentResidence=rid;
   ownerPaymentDraft=null;baseNewPayment(sales[0].id);
   if(!paymentDraft||!document.getElementById('multi-payment-form'))return;
   paymentDraft.clientId=clientId;paymentDraft.purchaseAnchorId=sales[0].id;paymentDraft.amounts=Object.fromEntries(sales.filter(s=>purchasePaymentKey(db,s)===purchasePaymentKey(db,sales[0])).map(s=>[s.id,'']));
   const input=document.getElementById('multi-payment-search');if(input)input.value=getClient(clientId)?.name||'';
   renderPaymentResults();renderPaymentSelected();return;
  }
  return originalOpen(clientId,requestedResidenceId);
 };
})();
