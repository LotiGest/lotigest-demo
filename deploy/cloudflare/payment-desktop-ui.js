// Reorganiza controles existentes solo en PC. No modifica cálculos ni guardado.
(()=>{
 const desktop=matchMedia('(min-width:901px)');
 const moved=new Map();
 function restore(){
  for(const [node,anchor] of moved){if(anchor.isConnected){anchor.replaceWith(node);}else anchor.remove();}
  moved.clear();
  document.querySelectorAll('.pd-payment-quick').forEach(el=>el.remove());
 }
 function move(node,target){
  if(!node||!target||moved.has(node))return;
  const anchor=document.createComment('posición móvil');node.before(anchor);moved.set(node,anchor);target.append(node);
 }
 function decorate(){
  const modal=document.querySelector('#modal-root .pm-reference-payment');
  if(!modal||!desktop.matches||page!=='payments'){restore();return;}
  for(const [node,anchor] of moved)if(!anchor.isConnected){moved.delete(node);}
  const form=modal.querySelector('#multi-payment-form');if(!form)return;
  const sales=pmSales(),client=sales.length?getClient(sales[0].clientId):null;
  let toolbar=modal.querySelector('.pd-toolbar');
  if(!toolbar){
   toolbar=pmNode('nav','pd-toolbar');toolbar.setAttribute('aria-label','Documentos del abono');
   for(const [label,action] of [['Historial de pagos','history'],['Estado de cuenta','statement'],['Imprimir recibo','receipt'],['Enviar por WhatsApp','share']]){
    const b=pmNode('button','btn btn-outline',label);b.type='button';b.dataset.pdAction=action;
    b.addEventListener('click',()=>{
     if(action==='history')pmOpenPaymentHistory();
     else if(action==='statement'||action==='share')pmOpenStatement(b);
     else{
      const ids=new Set(pmSales().map(s=>s.id));
      const last=(db.payments||[]).filter(p=>ids.has(p.saleId)&&!p.voidedAt&&!p.deletedAt&&!p.cancelledAt&&!['voided','cancelled','annulled'].includes(p.status)).sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.recordedAt||'').localeCompare(String(a.recordedAt||'')))[0];
      if(last)lgPrintReceiptPair('sale',last.id);else toast('Este contrato todavía no tiene recibos registrados.');
     }
    });
    toolbar.append(b);
   }
   modal.querySelector('.modal-header')?.append(toolbar);
  }
  toolbar.hidden=true;
  toolbar.querySelectorAll('button').forEach(b=>b.disabled=!sales.length);
  let info=modal.querySelector('.pd-client-info');
  if(!info){info=pmNode('div','pd-client-info');modal.querySelector('.pm-reference-client .pm-card-body')?.append(info);}
  info.replaceChildren();
  const docs=(db.contractTexts||[]).filter(d=>d.status!=='voided'&&sales.some(s=>d.saleId===s.id||d.id===s.documentId));
  for(const [label,value] of [['Cliente',client?.name||'Selecciona un cliente'],['Identidad',client?.identity||'—'],['Contrato',docs.map(d=>d.number||d.id).join(' / ')||sales.map(s=>s.id).join(' / ')||'—'],['Residencial',sales.length?residence().name:'—'],['Solares',sales.map(s=>{const l=getLot(s.lotId);return l?'Etapa '+(l.stage||'—')+' · '+(l.block||'—')+'-'+(l.sourceNumber||l.id):s.lotId;}).join(' / ')||'—']])info.append(pmSummaryRow(label,value));
  const fields=modal.querySelector('.pm-reference-entry .pm-fields'),options=fields?.querySelector('.pm-payment-options');
  const conceptInput=options?.querySelector('[name="concept"]');
  const concept=conceptInput?.closest('.field-group')||conceptInput?.closest('label');
  move(concept,fields);
  const method=options?.querySelector('.pm-method-buttons')?.parentElement;
  move(method,fields);
  const monthly=form.querySelector('[data-monthly-banner]');
  const clientBody=modal.querySelector('.pm-reference-client .pm-card-body');
  let quick=clientBody?.querySelector('.pd-payment-quick');
  if(!quick&&clientBody){quick=pmNode('div','pd-payment-quick');clientBody.append(quick);}
  move(monthly,quick);
  const lastCard=modal.querySelector('#pm-last-payment')?.closest('.pm-card');
  move(lastCard,quick);
  const side=modal.querySelector('.pm-reference-side'),progress=modal.querySelector('.pm-reference-progress');
  move(progress,side);
  const summaryHeading=side?.querySelector('.pm-reference-summary > h3');
  if(summaryHeading){
   let report=summaryHeading.querySelector('[data-pd-all-payments]');
   if(!report){
    report=pmNode('button','btn btn-outline pd-all-payments');report.type='button';report.dataset.pdAllPayments='true';
    report.innerHTML=pmIcon('fileCheck')+'<span>Todos los pagos · PDF / WhatsApp</span>';
    report.setAttribute('aria-haspopup','dialog');report.title='Descargar o enviar el estado de cuenta completo';
    report.addEventListener('click',()=>pmOpenStatement(report));summaryHeading.append(report);
   }
   report.disabled=!sales.length;
  }
  const actions=modal.querySelector('.pm-reference-actions');
  if(actions){
   for(const button of actions.querySelectorAll('button'))button.hidden=!button.matches('.pm-save,.pm-many-client,[data-pd-another]');
   let another=actions.querySelector('[data-pd-another]');
   if(!another){another=pmNode('button','btn btn-outline pd-another','Guardar y registrar otro');another.type='submit';another.setAttribute('form',form.id);another.dataset.pmSaveMode='save';another.dataset.pdAnother='true';actions.append(another);}
  }
  const calendar=modal.querySelector('#pm-calendar-body');
  if(calendar){
   let fold=calendar.querySelector('.pd-calendar-detail');
   if(!fold){fold=pmFold('Ver detalle de conciliación');fold.classList.add('pd-calendar-detail');calendar.append(fold);}
   move(calendar.querySelector(':scope > .pm-progress'),fold);
   move(calendar.querySelector(':scope > .pm-current-date'),fold);
   const rows=pmActualSchedule(sales);
   if(side&&progress){
    let notice=side.querySelector('.pd-payment-notice');
    if(!notice){notice=pmNode('section','pd-payment-notice');notice.setAttribute('role','status');side.append(notice);}
    notice.replaceChildren();notice.hidden=!sales.length;notice.dataset.tone='neutral';
    if(sales.length){
     const today=businessToday(),month=today.slice(0,7),ids=new Set(sales.map(s=>s.id));
     const payments=(db.payments||[]).filter(p=>ids.has(p.saleId)&&p.date&&p.date<=today&&!p.voidedAt&&!p.deletedAt&&!p.cancelledAt&&!['voided','cancelled','annulled'].includes(p.status));
     const last=payments.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.recordedAt||'').localeCompare(String(a.recordedAt||'')))[0];
     const group=last&&(last.groupId||last.id),lastMonth=last?.date.slice(0,7);
     const touched=last?rows.filter(r=>r.receipts.some(x=>(x.groupId||x.paymentId)===group)):[];
     const partial=touched.filter(r=>r.remainingCents>0&&r.dueDate.slice(0,7)<=month);
     const covered=touched.filter(r=>!r.remainingCents&&(r.receipts.at(-1)?.groupId||r.receipts.at(-1)?.paymentId)===group&&r.dueDate.slice(0,7)<lastMonth);
     const future=touched.filter(r=>r.dueDate.slice(0,7)>lastMonth);
     const overdue=rows.filter(r=>r.dueDate<today&&r.remainingCents>0);
     const current=rows.filter(r=>r.dueDate.slice(0,7)===month&&r.remainingCents>0);
     const amount=arr=>arr.reduce((n,r)=>n+r.remainingCents,0);
     const months=arr=>[...new Set(arr.map(r=>pmStatementMonth(r.dueDate.slice(0,7))))].join(', ');
     notice.append(pmNode('strong','','Notificación de abono'));
     if(partial.length){
      notice.dataset.tone='warning';notice.append(pmNode('b','','Faltan '+money(amount(partial)/100)+' para completar '+(partial.length===1?'la cuota':'las cuotas')+'.'),pmNode('p','',months(partial)+'. El faltante permanece en el calendario.'));
     }else if(covered.length){
      notice.dataset.tone='success';notice.append(pmNode('b','','El último abono cubrió '+covered.length+' cuota(s) de meses anteriores.'),pmNode('p','',months(covered)+' · Recibo '+(pmHistoryReference(last)||'sin correlativo')));
     }else if(current.length){
      notice.dataset.tone='warning';notice.append(pmNode('b','','Saldo pendiente del mes: '+money(amount(current)/100)),pmNode('p','','Consulta el calendario para completar las cuotas.'));
     }else if(last&&touched.length){
      notice.dataset.tone='success';notice.append(pmNode('b','','Último abono aplicado al calendario.'));
     }else notice.append(pmNode('p','','Sin abonos mensuales aplicados para esta selección.'));
     if(future.length)notice.append(pmNode('p','','Adelanto del último recibo: '+months(future)+'.'));
     if(overdue.length)notice.append(pmNode('p','pd-overdue-detail',overdue.length+' cuota(s) vencida(s) con saldo: '+money(amount(overdue)/100)));
    }
   }
   for(const month of calendar.querySelectorAll('[data-pm-month]')){
    let amount=month.querySelector('.pd-month-amount');if(!amount){amount=pmNode('small','pd-month-amount');month.append(amount);}
    const scheduled=rows.filter(r=>r.dueDate.slice(0,7)===month.dataset.pmMonth);
    amount.textContent=scheduled.length?money(scheduled.reduce((n,r)=>n+r.dueCents,0)/100):'—';
   }
  }
 }
 // Reabrir solamente después de que el guardado original creó un pago.
 if(typeof submitMultiPayment==='function'){
  const submit=submitMultiPayment;
  submitMultiPayment=async function(form,...args){
   const another=form.dataset.pdAnother==='true';delete form.dataset.pdAnother;
   const before=(db.payments||[]).length;
   const result=await submit(form,...args);
   if(another&&(db.payments||[]).length>before)newPayment(null,false);
   return result;
  };
 }
 document.addEventListener('submit',event=>{
  if(event.target.id==='multi-payment-form')event.target.dataset.pdAnother=String(Boolean(event.submitter?.matches('[data-pd-another]')));
 },true);
 const refresh=pmReferenceRefresh;
 pmReferenceRefresh=function(...args){const result=refresh(...args);decorate();return result;};
 // Los cambios de año reconstruyen el calendario, pero no el formulario.
 document.addEventListener('click',e=>{if(e.target.closest('[data-pm-year],[data-pm-month]'))decorate();});
 desktop.addEventListener('change',decorate);
})();

// Regresar al selector de clientes desde la cabecera de Cuotas y pagos.
// No usa el historial del navegador y no modifica recibos ni contratos guardados.
function pdBackToPaymentClients(){
 if(page!=='payments')return false;
 const modal=document.querySelector('#modal-root .lg-payment-modern');
 if(!modal||!modal.querySelector('#multi-payment-form,#owner-abono-form'))return false;
 if(typeof cloudBusy!=='undefined'&&cloudBusy){toast('El pago se está guardando. Intenta regresar cuando termine.','error');return false;}
 if(!pmCanLeave(modal,'Hay datos de un abono sin guardar. ¿Descartarlos y regresar a la selección de clientes?'))return false;
 newPayment(null,false);
 const input=document.getElementById('owner-payment-search')||document.getElementById('multi-payment-search');
 if(input){input.focus();}
 return true;
}
function pdPaintPaymentBack(){
 const title=document.querySelector('.lg-topbar .lg-top-title');
 if(!title)return;
 const button=title.querySelector('[data-pd-back-clients]');
 const visible=page==='payments'&&matchMedia('(min-width:901px)').matches&&Boolean(document.querySelector('#modal-root .lg-payment-modern #multi-payment-form,#modal-root .lg-payment-modern #owner-abono-form'));
 title.classList.toggle('pd-has-back',visible);
 if(!visible){if(button)button.remove();return;}
 if(button)return;
 const back=document.createElement('button');
 back.type='button';back.className='pd-back-clients';back.dataset.pdBackClients='true';
 back.title='Regresar a Abonos · Seleccionar otro cliente';back.setAttribute('aria-label','Regresar a la selección de clientes');
 back.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 19-7-7 7-7M5 12h14"/></svg>';
 back.addEventListener('click',pdBackToPaymentClients);title.prepend(back);
}
(()=>{
 let queued=false;
 const schedule=()=>{if(queued)return;queued=true;queueMicrotask(()=>{queued=false;pdPaintPaymentBack();});};
 const app=document.getElementById('app'),root=document.getElementById('modal-root');
 const observer=new MutationObserver(schedule);
 if(app)observer.observe(app,{childList:true,subtree:true});
 if(root&&!app?.contains(root))observer.observe(root,{childList:true,subtree:true});
 // El modal puede volver a su contenedor original al cambiar de módulo.
 matchMedia('(min-width:901px)').addEventListener('change',schedule);
 schedule();
})();
