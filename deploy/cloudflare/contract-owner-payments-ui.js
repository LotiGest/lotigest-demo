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

// Explicitly join purchases for future receipts; never redistribute saved payments.
(function installPurchaseGrouping(){
 let groupSnapshot=null;
 function available(){const anchor=pmPurchaseAnchor();if(!anchor)return [];const rid=getLot(anchor.lotId)?.residenceId;return (db.sales||[]).filter(s=>s.clientId===anchor.clientId&&getLot(s.lotId)?.residenceId===rid&&s.type==='credit'&&!s.voidedAt&&!s.cancelledAt&&!s.deletedAt&&!['voided','cancelled','annulled'].includes(s.status)&&balance(s)>.009);}
 function decorate(){const host=document.querySelector('.pm-reference-client .pm-card-body');if(!host||!paymentDraft)return;
  const anchor=pmPurchaseAnchor(),sales=anchor?purchasePaymentSales(db,anchor).filter(s=>s.type==='credit'):[];
  let box=host.querySelector('.pm-solar-arrears');if(!box){box=document.createElement('section');box.className='pm-solar-arrears';host.append(box);}box.replaceChildren();
  if(sales.length){const title=document.createElement('h4');title.textContent='Cuotas vencidas por solar';box.append(title);
   try{const ledger=pmReconciled(sales),today=businessToday();for(const sale of sales){const row=document.createElement('p');row.dataset.arrearsSale=sale.id;
    const info=monthlyPaymentInfo(db,[sale.lotId]),late=ledger.rows.filter(r=>r.saleId===sale.id&&r.dueDate<today&&r.remainingCents>0);
    const label=!info.known?'Por conciliar':info.primaRemainingCents>0?'Prima pendiente: '+money(info.primaRemainingCents/100):late.length+' cuota(s) vencida(s) · '+money(late.reduce((n,r)=>n+r.remainingCents,0)/100);
    row.textContent=pmPurchaseLabel([sale])+' · '+label;box.append(row);
   }}catch{box.append(document.createTextNode('Revisa la conciliación de los recibos antes de confirmar la mora.'));}
  }
  if(available().length<2)return;if(!host.querySelector('[data-purchase-group-open]')){const button=document.createElement('button');button.type='button';button.className='btn btn-outline';button.dataset.purchaseGroupOpen='true';button.textContent='Unir o separar compras';host.append(button);}}
 const refresh=pmReferenceRefresh;pmReferenceRefresh=function(...args){const result=refresh(...args);decorate();return result;};
 function open(){
  if(cloudUser?.role!=='admin'||!cloudReady||cloudBlocked||cloudBusy||cloudQueue?.pending||cloudQueue?.latest!==cloudQueue?.confirmed){toast('Sincroniza antes de unir compras.','error');return;}
  if(!pmCanLeave(document.querySelector('.lg-payment-modern'),'¿Descartar el abono sin guardar para revisar las compras?'))return;
  const anchor=pmPurchaseAnchor(),rows=available(),chosen=new Set(purchasePaymentSales(db,anchor).map(s=>s.id));if(!anchor||rows.length<2)return;
  groupSnapshot={raw:JSON.stringify(db),clientId:anchor.clientId,rid:getLot(anchor.lotId)?.residenceId,anchorId:anchor.id};
  showModal('Unir compras para pagar juntas','<p>Selecciona los solares del mismo cliente que recibirán el próximo pago. Los contratos conservan sus fechas; los recibos anteriores no se modifican.</p><form id="purchase-group-form">'+rows.map(s=>'<label style="display:block;margin:12px 0"><input type="checkbox" name="saleId" value="'+esc(s.id)+'" '+(chosen.has(s.id)?'checked':'')+'> '+esc(pmPurchaseLabel([s]))+' · Contrato '+esc(s.date)+' · Cuota '+esc(money(monthlyLotTerms(db,s.lotId)?.monthlyCents/100))+'</label>').join('')+'<p>Primero se cubre la cuota de cada solar. El sobrante se reparte por igual, sin superar los saldos.</p><p id="purchase-group-error" role="alert"></p></form>','<button type="button" class="btn btn-outline" data-action="close-modal">Cancelar</button>'+(anchor.paymentPurchaseGroup?'<button type="button" class="btn btn-outline" data-purchase-group-separate>Separar por fecha original</button>':'')+'<button type="submit" form="purchase-group-form" class="btn btn-primary">Unir seleccionados</button>',true);
 }
 async function save(form,separate=false){
  const error=document.getElementById('purchase-group-error');try{
   if(!groupSnapshot||groupSnapshot.raw!==JSON.stringify(db)||cloudUser?.role!=='admin'||cloudBlocked||cloudBusy)throw Error('Los datos cambiaron. Abre nuevamente las compras.');
   const rows=available(),ids=separate?[]:new FormData(form).getAll('saleId');
   if(!separate&&(ids.length<2||ids.some(id=>!rows.some(s=>s.id===id))))throw Error('Selecciona al menos dos solares del mismo cliente y residencial.');
   const snapshot=groupSnapshot,next=JSON.parse(JSON.stringify(db)),anchor=next.sales.find(s=>s.id===snapshot.anchorId),old=anchor.paymentPurchaseGroup,group='PG-'+crypto.randomUUID();
   for(const sale of next.sales){if(sale.clientId!==snapshot.clientId||getLot(sale.lotId)?.residenceId!==snapshot.rid)continue;
    if(old&&sale.paymentPurchaseGroup===old)delete sale.paymentPurchaseGroup;
    if(ids.includes(sale.id))sale.paymentPurchaseGroup=group;
   }
   cloudWrite(JSON.stringify(next));db=next;await cloudFlush();
   if(cloudBlocked||cloudOffline||cloudQueue?.latest!==cloudQueue?.confirmed)throw Error('Cambio pendiente de sincronización. Espera la confirmación antes de registrar el pago.');
   groupSnapshot=null;closeModal();baseNewPayment(ids[0]||snapshot.anchorId);const sale=getSale(ids[0]||snapshot.anchorId);paymentDraft.clientId=sale.clientId;paymentDraft.purchaseAnchorId=sale.id;paymentDraft.amounts=Object.fromEntries(purchasePaymentSales(db,sale).filter(s=>s.type==='credit'&&balance(s)>.009).map(s=>[s.id,'']));renderPaymentResults();renderPaymentSelected();toast(separate?'Compras separadas por fecha.':'Compras unidas para los siguientes pagos.');
  }catch(e){if(error?.isConnected)error.textContent=e.message;else toast(e.message,'error');}
 }
 document.addEventListener('click',event=>{if(event.target.closest?.('[data-purchase-group-open]'))open();if(event.target.closest?.('[data-purchase-group-separate]'))void save(document.getElementById('purchase-group-form'),true);});
 document.addEventListener('submit',event=>{if(event.target.id!=='purchase-group-form')return;event.preventDefault();void save(event.target);});
})();
