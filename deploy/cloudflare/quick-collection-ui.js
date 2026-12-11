// Cobro rápido: reutiliza los campos, validadores y recibos del sistema.
(()=>{
 function quickBalance(){
  const modal=document.querySelector('.pm-reference-payment'),out=modal?.querySelector('[data-qc-after]');
  if(!out)return;
  const sales=pmSales(),remaining=sales.reduce((n,s)=>n+Math.round(balance(s)*100),0);
  const amount=sales.reduce((n,s)=>n+Math.round(Number(paymentDraft?.amounts?.[s.id]||0)*100),0);
  out.textContent=!sales.length&&!paymentDraft?.clientId?'Selecciona un cliente':!Number.isFinite(amount)||amount<0||amount>remaining?'Revisa el monto recibido':money((remaining-amount)/100);
 }
 function decorate(){
  const modal=document.querySelector('.pm-reference-payment');
  if(!modal||page!=='payments')return;
  modal.classList.add('qc-payment');
  const sales=pmSales(),entry=modal.querySelector('.pm-reference-entry'),fields=entry?.querySelector('.pm-fields');
  if(!entry||!fields)return;
  const clientHeading=modal.querySelector('.pm-reference-client > h3');
  if(clientHeading){const text=[...clientHeading.childNodes].find(n=>n.nodeType===3);if(text)text.textContent='Cliente y terreno';}
  const search=modal.querySelector('#multi-payment-search');
  if(search){search.placeholder='Buscar cliente por nombre o identidad…';search.setAttribute('aria-label','Buscar cliente por nombre o identidad');}
  const heading=entry.querySelector(':scope > h3');
  if(heading){let title=heading.querySelector('.qc-entry-title');if(!title){
   title=document.createElement('span');title.className='qc-entry-title';title.textContent='Registrar pago';
   // Conservar los accesos de historial y estado de cuenta.
   [...heading.childNodes].filter(n=>n.nodeType===3).forEach(n=>n.remove());heading.prepend(title);
  }}
  let quick=entry.querySelector('.qc-amount-actions');
  if(!quick){
   quick=pmNode('div','qc-amount-actions');
   for(const [label,action] of [['Cuota completa','quota'],['Otro monto','other']]){
    const b=pmNode('button','btn btn-outline',label);b.type='button';b.dataset.qcAmount=action;quick.append(b);
   }
   fields.querySelector('#pm-amount-slot')?.after(quick);
  }
  const quota=quick.querySelector('[data-qc-amount=quota]');
  quota.textContent=sales.some(s=>Number(s.monthlyAgreed)>0)?'Cuota acordada':'Cuota completa';
  const prima=sales.reduce((n,s)=>n+Math.max(0,Number(s.downPayment||0)-paidAmount(s.id)),0);
  quota.disabled=!sales.length||prima>.009;
  quota.title=prima>.009?'Hay prima pendiente. Ingresa el monto que el cliente entrega para la prima.':'Completar una cuota pendiente por cada solar seleccionado';
  let after=entry.querySelector('.qc-after');
  if(!after){after=pmNode('div','qc-after');after.append(pmNode('span','','Saldo después del pago'),pmNode('strong'));after.lastChild.dataset.qcAfter='true';fields.after(after);}
  const save=modal.querySelector('.pm-save');
  if(save)save.textContent='Guardar, imprimir y siguiente';
  quickBalance();
 }
 document.addEventListener('click',e=>{
  const b=e.target.closest?.('[data-qc-amount]');if(!b||b.disabled)return;
  const form=b.closest('.pm-reference-payment')?.querySelector('#multi-payment-form');if(!form)return;
  if(b.dataset.qcAmount==='quota'){
   const rows=pmActualSchedule(pmSales()),sales=pmSales();
   let cents=0;
   for(const sale of sales){
    const first=rows.filter(r=>r.saleId===sale.id&&r.remainingCents>0).sort((a,b)=>String(a.dueDate).localeCompare(String(b.dueDate)))[0];
    if(first)cents+=Math.min(Math.round(balance(sale)*100),sale.monthlyAgreed?Math.max(first.remainingCents,Math.round(Number(sale.monthlyAgreed)*100)):first.remainingCents);
   }
   if(!cents){toast('No hay cuotas pendientes para esta selección. Revisa el calendario.');return;}
   const apply=form.querySelector('#pm-apply');if(apply?.value==='settlement'){apply.value='auto';apply.dispatchEvent(new Event('change',{bubbles:true}));}
   const total=form.querySelector('#pm-client-total'),single=form.querySelector('[data-payment-amount]');
   const input=total||single;if(!input)return;
   input.value=(cents/100).toFixed(2);input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));
  }else{
   const field=form.querySelector('#pm-client-total')||form.querySelector('[data-payment-amount]');
   const visible=field?.closest('.pm-currency-control,.lg-money-control')?.querySelector('.pm-currency-visible,[data-lg-money-display]')||field;
   visible?.focus();visible?.select();
  }
  quickBalance();
 });

 function receiptStatus(){
  const status=document.getElementById('qc-saved-status');if(!status)return;
  const pending=typeof cloudQueue==='undefined'||!cloudQueue||cloudQueue.pending||cloudQueue.latest!==cloudQueue.confirmed;
  const confirmed=typeof cloudReady!=='undefined'&&cloudReady&&!cloudBlocked&&!cloudOffline&&!pending;
  status.textContent=confirmed?'✓ Pago guardado y sincronizado':'Pago registrado en este equipo · pendiente de confirmar en la nube';
  status.dataset.confirmed=String(Boolean(confirmed));
 }
 const status=cloudStatus;
 cloudStatus=function(...args){const result=status(...args);receiptStatus();return result;};
 const saved=receiptSavedOptions;
 receiptSavedOptions=function(kind,id){
  const result=saved(kind,id),section=document.querySelector('.lg-receipt-saved');
  if(!section)return result;
  section.classList.add('qc-saved');
  const first=section.querySelector('p');if(first){first.id='qc-saved-status';first.setAttribute('role','status');}
  const modal=section.closest('.modal');modal?.classList.add('qc-saved-modal');
  const print=modal?.querySelector('[data-lg-print-receipt]')||document.querySelector('[data-lg-print-receipt]');
  if(print){
   // Normal printing must keep this receipt open. Preserve the existing
   // explicit shortcut as a separate action for high-volume cashiers.
   print.textContent='Imprimir · Original y copia';
   const next=print.cloneNode(true);
   next.classList.remove('btn-primary');next.classList.add('btn-outline');
   next.dataset.qcPrintNext='true';next.textContent='Imprimir y buscar siguiente cliente';
   print.after(next);
  }
  let previewUrl=null;
  function preview(){
   try{
    const pdf=lgSingleReceiptDownload(kind,id,false);
    const url=URL.createObjectURL(pdf.blob),frame=section.querySelector('iframe')||document.createElement('iframe');
    frame.title='Vista previa del recibo guardado';frame.className='qc-receipt-preview';frame.src=url;section.append(frame);
    if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=url;
    setTimeout(()=>URL.revokeObjectURL(url),300000);
   }catch{ /* Imprimir y descargar conservan su manejo de errores. */ }
  }
  preview();receiptStatus();
  section.querySelector('[data-lg-receipt-paper]')?.addEventListener('change',preview);
  return result;
 };
 const refresh=pmReferenceRefresh;
 pmReferenceRefresh=function(...args){const result=refresh(...args);decorate();return result;};
 document.addEventListener('input',e=>{if(e.target.closest?.('#multi-payment-form'))setTimeout(quickBalance,0);});
 document.addEventListener('change',e=>{if(e.target.closest?.('#multi-payment-form'))setTimeout(quickBalance,0);});
 // Solo continuar si el PDF pudo prepararse. Nunca vuelve a registrar el pago.
 window.addEventListener('click',e=>{
  const b=e.target.closest?.('[data-qc-print-next]');if(!b)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(b.disabled)return;
  b.disabled=true;
  try{if(lgPrintReceiptPair(b.dataset.lgPrintKind,b.dataset.lgPrintReceipt))lgContinueSavedReceipt();}
  finally{if(b.isConnected)b.disabled=false;}
 },true);
})();
