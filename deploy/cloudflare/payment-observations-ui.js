// Observations are derived from receipts. Only evidence and review decisions are persisted.
function paymentObservationRows(state, residenceId, normalizeRef){
 const sales=new Map((state.sales||[]).map(row=>[row.id,row]));
 const lots=new Map((state.lots||[]).map(row=>[row.id,row]));
 const clients=new Map((state.clients||[]).map(row=>[row.id,row]));
 const receipts=new Map(),similar=new Map(),folios=new Map(),rows=[];
 const active=row=>row&&!row.voidedAt&&!row.cancelledAt&&!row.deletedAt&&!['voided','annulled','cancelled','deleted'].includes(row.status);
 const cents=value=>value!=null&&value!==''&&Number.isSafeInteger(Math.round(Number(value)*100))?Math.round(Number(value)*100):null;
 const lotLabel=id=>{
  const lot=lots.get(id);
  return lot?'Etapa '+(lot.stage||'—')+' · '+lot.block+'-'+(lot.sourceNumber||lot.number||lot.id):id||'Solar por confirmar';
 };
 function add(key,kind,payment,clientId,lotIds,amount,unpaid,monthly,excluded,applied){
  if(!receipts.has(key))receipts.set(key,{
   key,kind,clientId,name:clients.get(clientId)?.name||payment.clientName||'Cliente por confirmar',date:payment.date,
   ref:String(payment.receiptReference||payment.receiptRef||payment.originalReceiptRef||payment.sourceRaw?.receiptRef||payment.sourceRaw?.folio||payment.receiptReferenceNormalized||'').trim(),
   paymentId:payment.id,parts:[],lotIds:new Set(),saleIds:new Set(),amount:0
  });
  const receipt=receipts.get(key);
  for(const id of lotIds)if(id)receipt.lotIds.add(id);
  if(applied)receipt.saleIds.add(applied);
  receipt.amount+=amount;
  receipt.parts.push({id:payment.id,amount,unpaid,monthly,excluded,lotIds});
 }
 for(const p of state.payments||[]){
  const sale=sales.get(p.saleId),lot=lots.get(sale?.lotId);
  if(!active(p)||!active(sale)||lot?.residenceId!==residenceId)continue;
  const monthly=cents(sale.monthlyAgreed)|| (sale.type==='credit'&&Number(sale.months)>0?
   Math.round((cents(sale.price)-cents(sale.downPayment||0))/Number(sale.months)):null);
  const excluded=p.paymentApplication==='prima'||p.paymentApplication==='settlement'||/^(prima|liquidaci[oó]n)\b/i.test(p.concept||'');
  add('sale:'+(p.groupId||p.id),'sale',p,sale.clientId,[lot.id],cents(p.amount)||0,cents(p.receiptInfo?.after),monthly,excluded,sale.id);
 }
 for(const p of state.ownerPayments||[]){
  if(!active(p)||p.residenceId!==residenceId)continue;
  add('owner:'+p.id,'owner',p,p.clientId,(p.allocations||[]).flatMap(a=>(a.references||[]).map(r=>r.lotId)),p.amountCents,null,null,true,null);
 }
 for(const p of state.historicalPayments||[]){
  if(!active(p)||p.postedPaymentId||p.residenceId!==residenceId||!p.clientId)continue;
  add('history:'+p.id,'history',p,p.clientId,[p.lotId,...(p.references||[]).map(r=>r.lotId)],p.amountCents,null,null,true,null);
 }
 const evidence=new Map((state.paymentObservationEvidence||[]).filter(r=>r.residenceId===residenceId).map(r=>[r.id,r]));
 function observation(receipt,type,detail,comparison=null){
  const id=JSON.stringify([receipt.key,type,receipt.date,receipt.amount,detail,comparison?.documentKey||null]);
  rows.push({id,receipt,type,detail,comparison,informative:type==='prefix'});
 }
 for(const receipt of receipts.values()){
  receipt.location=[...receipt.lotIds].map(lotLabel).join(' / ');
  receipt.refKey=normalizeRef(receipt.ref);
  if(receipt.refKey){
   const same=folios.get(receipt.refKey)||[];
   same.push(receipt);folios.set(receipt.refKey,same);
   if(/^[A-Z]/.test(receipt.refKey))observation(receipt,'prefix',[receipt.ref]);
  }else if(!receipt.ref)observation(receipt,'missing',['Recibo sin correlativo']);
  if(receipt.clientId&&receipt.date&&receipt.lotIds.size){
   const signature=JSON.stringify([receipt.clientId,receipt.date,receipt.amount,[...receipt.lotIds].sort()]);
   const same=similar.get(signature)||[];
   same.push(receipt);similar.set(signature,same);
  }
  const high=receipt.parts.filter(part=>!part.excluded&&part.monthly>0&&part.amount>part.monthly);
  if(high.length)observation(receipt,'quota',high.map(part=>[part.lotIds.map(lotLabel).join(' / '),part.monthly,part.amount]));
  const source=evidence.get(receipt.key);
  if(!source||source.refKey!==receipt.refKey||source.clientId!==receipt.clientId)continue;
  // Compare at the receipt date using its saved snapshots, including all shares of a joint payment.
  const system=receipt.parts.every(part=>part.unpaid!=null)?receipt.parts.reduce((sum,part)=>sum+part.unpaid,0):null;
  const expected=source.before==null||source.amount==null?null:source.before-source.amount;
  if((system!=null&&source.after!==system)||(expected!=null&&source.after!==expected)||(source.amount!=null&&source.amount!==receipt.amount)){
   const comparison={...source,system,expected,systemAmount:receipt.amount};
   observation(receipt,'balance',[source.after,system,expected,source.amount,receipt.amount],comparison);
  }
 }
 for(const [index,type] of [[folios,'folio'],[similar,'duplicate']]){
  for(const matches of index.values())if(matches.length>1)for(const receipt of matches){
   observation(receipt,type,matches.filter(other=>other!==receipt).map(other=>[other.key,other.ref||'Sin correlativo',other.name]).sort());
  }
 }
 return {receipts,folios,rows:rows.sort((a,b)=>Number(a.informative)-Number(b.informative)||String(b.receipt.date).localeCompare(String(a.receipt.date)))};
}

(function installPaymentObservations(){
 const titles={quota:'Cuota superior a la pactada',balance:'Diferencia con el PDF',folio:'Correlativo repetido',duplicate:'Posible pago duplicado',missing:'Recibo sin correlativo',prefix:'Correlativo con letras'};
 const allowed=()=>cloudReady&&cloudUser?.role==='admin';
 const normalizeRef=raw=>lotigestOwnerPayments.normalizeReceiptCorrelativo(raw);
 const format=cents=>cents==null?'Sin saldo guardado':money(cents/100);
 const button=(label,action,primary=false)=>'<button type="button" class="btn '+(primary?'btn-primary':'btn-outline')+'" data-observation="'+action+'">'+label+'</button>';
 let selected='',offset=0,query='',filter='all';
 function data(){return paymentObservationRows(db,residence().id,normalizeRef);}
 function snapshot(){return new Set((db.paymentObservationReviews||[]).map(row=>row.id));}
 function summary(row){
  const {type,detail}=row;
  if(type==='quota')return detail.map(([lot,quota,paid])=>lot+' · Pactada '+format(quota)+' · Pagada '+format(paid)).join(' / ');
  if(type==='balance')return 'PDF '+format(detail[0])+' · LOTIGEST '+format(detail[1]);
  if(type==='duplicate'||type==='folio')return detail.map(([,ref,name])=>ref+' · '+name).join(' / ');
  return detail[0];
 }
 function fill(){
  const list=document.getElementById('obs-list');if(!list)return;
  const {rows}=data(),reviewed=snapshot(),search=normalizeClientLookup(query);
  const searchRef=normalizeRef(query);
  const found=rows.filter(row=>{
   const match=!search||normalizeClientLookup([row.receipt.name,row.receipt.ref,row.receipt.location,titles[row.type]].join(' ')).includes(search)||
    (searchRef!==null&&searchRef===row.receipt.refKey);
   return match&&(filter==='all'||filter===row.type||(filter==='reviewed'&&reviewed.has(row.id))||
    (filter==='pending'&&!row.informative&&!reviewed.has(row.id)));
  });
  if(offset>=found.length)offset=Math.max(0,Math.floor((found.length-1)/25)*25);
  list.innerHTML=found.length?'<table class="obs-table"><thead><tr><th>Cliente / solar</th><th>Observación</th><th>Detalle</th><th>Estado</th></tr></thead><tbody>'+
   found.slice(offset,offset+25).map(row=>{
    const status=reviewed.has(row.id)?'Revisado':row.informative?'Informativo':'Por revisar';
    return '<tr'+(row.id===selected?' class="obs-selected"':'')+'><td><button type="button" class="btn btn-outline obs-select" data-observation-row="'+esc(row.id)+'" aria-pressed="'+(row.id===selected)+'">'+esc(row.receipt.name)+'</button><small>'+esc(row.receipt.location||'')+'</small></td><td>'+titles[row.type]+'</td><td>'+esc(summary(row))+'<small>'+esc([row.receipt.date,row.receipt.ref].filter(Boolean).join(' · '))+'</small></td><td><span class="obs-status" data-status="'+status+'">'+status+'</span></td></tr>';
   }).join('')+'</tbody></table>':'<p class="empty">No hay observaciones con estos filtros.</p>';
  const nav=document.getElementById('obs-paging');
  nav.innerHTML=found.length>25?button('Anterior','prev')+'<span>'+String(offset+1)+'–'+String(Math.min(offset+25,found.length))+' de '+found.length+'</span>'+button('Siguiente','next'):'';
  if(nav.firstElementChild){nav.firstElementChild.disabled=offset===0;nav.lastElementChild.disabled=offset+25>=found.length;}
  const row=found.find(item=>item.id===selected),detail=document.getElementById('obs-detail');
  detail.hidden=!row;
  if(!row){detail.replaceChildren();return;}
  const comparison=row.comparison;
  const values=comparison?[
   ['Saldo en PDF',format(comparison.after)],['Saldo en LOTIGEST al emitir el recibo',format(comparison.system)],
   ['Diferencia de saldos',comparison.system==null?'Por confirmar':format(Math.abs(comparison.system-comparison.after))],
   ...(comparison.expected==null?[]:[['Saldo calculado con la resta del PDF',format(comparison.expected)]]),
   ...(comparison.amount==null?[]:[['Abono en PDF',format(comparison.amount)],['Abono en LOTIGEST',format(comparison.systemAmount)]])]:[];
  detail.innerHTML='<h2>'+esc(titles[row.type]+' · '+row.receipt.name)+'</h2><p>'+esc(summary(row))+'</p>'+
   (values.length?'<dl class="obs-balances">'+values.map(([name,value])=>'<div><dt>'+esc(name)+'</dt><dd>'+esc(value)+'</dd></div>').join('')+'</dl>':'')+
   '<div class="obs-actions">'+(comparison?.documentKey?button('Ver PDF original','pdf'):'')+
   (row.receipt.kind==='history'?'':button('Ver recibo de LOTIGEST','receipt'))+button('Ver historial','history')+
   button(reviewed.has(row.id)?'Volver a dejar pendiente':'Marcar revisado','review',true)+'</div>';
 }
 function view(){
  if(!allowed())return '<p>No tienes acceso a Observaciones.</p>';
  const options=[['all','Todas las observaciones'],['pending','Por revisar'],['reviewed','Revisadas'],...Object.entries(titles)];
  const rid=residence().id;
  const locations=(db.residences||[]).filter(item=>!item.hidden).map(item=>
   '<option value="'+esc(item.id)+'"'+(item.id===rid?' selected':'')+'>'+esc(item.name)+'</option>');
  return '<section class="obs-panel"><div class="page-head"><h1>Observaciones</h1>'+button('Comparar con PDF','evidence',true)+'</div>'+
   '<div class="obs-filters"><label>Buscar cliente o correlativo<input id="obs-search" type="search" placeholder="Nombre, solar o correlativo" value="'+esc(query)+'"></label>'+
   '<label>Residencial<select data-residence-picker>'+locations.join('')+'</select></label>'+
   '<label>Filtrar observaciones<select id="obs-filter">'+options.map(([value,label])=>'<option value="'+value+'"'+(filter===value?' selected':'')+'>'+label+'</option>').join('')+'</select></label></div>'+
   '<p class="sm muted">Los abonos superiores a la cuota pueden ser adelantos. Revisa el recibo antes de hacer correcciones.</p>'+
   '<div class="card table-scroll" id="obs-list"></div><div class="obs-actions" id="obs-paging"></div><section class="card card-padding" id="obs-detail" hidden></section></section>';
 }
 const base=pageContent;
 pageContent=function(){return page==='observations'?view():base();};
 const renderBase=render;
 render=function(...args){
  if(allowed())pages.observations=['Observaciones','info'];
  else {delete pages.observations;if(page==='observations')page='dashboard';}
  const result=renderBase(...args);
  if(page==='observations')fill();
  return result;
 };
 function evidenceForm(){
  showModal('Comparar saldo con el PDF',`<form id="observation-evidence-form" class="form-grid">
   <label>Correlativo del recibo en LOTIGEST<input name="ref" maxlength="80" required></label>
   <label>Saldo que dice el PDF (L)<input name="after" type="number" min="0" step=".01" required></label>
   <label>Saldo anterior en el PDF (opcional)<input name="before" type="number" min="0" step=".01"></label>
   <label>Abono en el PDF (opcional)<input name="amount" type="number" min=".01" step=".01"></label>
   <label class="full">Adjuntar PDF original (opcional)<input name="document" type="file" accept="application/pdf,.pdf"></label>
   <p class="full sm muted">Copia las cifras del recibo correspondiente. La comparación usa el saldo guardado en ese recibo.</p>
   <p class="full" data-observation-error role="alert"></p>
  </form>`,'<button type="button" class="btn btn-outline" data-action="close-modal">Cerrar</button><button type="submit" class="btn btn-primary" form="observation-evidence-form">Comparar y guardar</button>');
 }
 function persist(next){cloudWrite(JSON.stringify(next));db=next;render();}
 document.addEventListener('submit',async event=>{
  const form=event.target;if(form.id!=='observation-evidence-form')return;
  event.preventDefault();
  const error=form.querySelector('[data-observation-error]');
  const submit=document.querySelector('[form="observation-evidence-form"]');
  if(!allowed()||submit.disabled)return;
  submit.disabled=true;
  try{
   const fields=new FormData(form),rid=residence().id,refKey=lotigestOwnerPayments.requireReceiptCorrelativo(fields.get('ref'));
   const matches=data().folios.get(refKey)||[];
   if(matches.length!==1)throw Error(matches.length?'Hay varios recibos con ese correlativo. Aclara cuál corresponde antes de comparar.':'No se encontró ese recibo en esta residencial.');
   const receipt=matches[0],number=name=>{
    const value=String(fields.get(name)||'');
    if(!value&&name!=='after')return null;
    const amount=Math.round(Number(value)*100);
    if(!/^\d+(?:\.\d{1,2})?$/.test(value)||!Number.isSafeInteger(amount)||amount<0)throw Error('Revisa los montos del PDF y sus centavos.');
    return amount;
   };
   const after=number('after'),before=number('before'),amount=number('amount');
   if(amount===0)throw Error('El abono del PDF debe ser mayor que cero.');
   const previous=(db.paymentObservationEvidence||[]).find(row=>row.id===receipt.key);
   let documentKey=previous?.documentKey||null;
   const file=fields.get('document');
   if(file?.size){
    if(file.size>12*1024*1024||!new TextDecoder().decode(await file.slice(0,1024).arrayBuffer()).includes('%PDF-'))throw Error('Selecciona un PDF válido de hasta 12 MB.');
    documentKey='Observacion_'+crypto.randomUUID();
    await cloudPdfStore('put',store=>store.put(file,documentKey));
   }
   if(!form.isConnected||!allowed()||residence().id!==rid||cloudBlocked)throw Error('La sesión o la residencial cambió. Abre la comparación de nuevo.');
   const current=data().folios.get(refKey)||[];
   if(current.length!==1||current[0].key!==receipt.key||current[0].clientId!==receipt.clientId)throw Error('El recibo cambió. Abre la comparación de nuevo.');
   const evidence={id:receipt.key,residenceId:rid,clientId:receipt.clientId,refKey,after,before,amount,documentKey};
   const next={...db,paymentObservationEvidence:[...(db.paymentObservationEvidence||[]).filter(row=>row.id!==evidence.id),evidence]};
   const result=paymentObservationRows(next,rid,normalizeRef).rows.find(row=>row.receipt.key===evidence.id&&row.type==='balance');
   if(result){selected=result.id;filter='all';query='';offset=0;}
   persist(next);closeModal();
   toast(result?'Diferencia agregada a Observaciones.':receipt.parts.some(part=>part.unpaid==null)?'Comparación guardada. Este recibo no tiene saldo registrado en LOTIGEST.':'Comparación guardada. Los valores coinciden.');
  }catch(e){error.textContent=e.message;}
  finally{submit.disabled=false;}
 });
 function refreshFilters(event){
  if(event.target.id==='obs-search')query=event.target.value;
  else if(event.target.id==='obs-filter')filter=event.target.value;
  else return;
  offset=0;fill();
 }
 document.addEventListener('input',refreshFilters);
 document.addEventListener('change',refreshFilters);
 document.addEventListener('click',async event=>{
  const control=event.target.closest?.('[data-observation-row],[data-observation]');
  if(!control||page!=='observations'||!allowed())return;
  if(control.dataset.observationRow){
   selected=control.dataset.observationRow;fill();
   document.querySelector('.obs-selected button')?.focus({preventScroll:true});return;
  }
  const action=control.dataset.observation;
  if(action==='evidence'){evidenceForm();return;}
  if(action==='prev'||action==='next'){offset+=action==='prev'?-25:25;fill();return;}
  const row=data().rows.find(item=>item.id===selected);if(!row)return;
  const receipt=row.receipt;
  try{
   if(action==='review'){
    const current=db.paymentObservationReviews||[];
    const reviews=current.some(item=>item.id===row.id)?current.filter(item=>item.id!==row.id):
     [...current,{id:row.id,residenceId:residence().id,reviewedAt:new Date().toISOString(),reviewedBy:cloudUser.name}];
    persist({...db,paymentObservationReviews:reviews});
   }else if(action==='history'){
    if(!receipt.clientId)throw Error('Este recibo aún no está vinculado a un cliente.');
    pmOpenPaymentHistory(false,{clientId:receipt.clientId,rid:residence().id,saleIds:receipt.saleIds.size?[...receipt.saleIds]:null});
   }else if(action==='receipt'){
    lgDownloadOriginalReceipt(receipt.kind,receipt.paymentId);
   }else if(action==='pdf'&&row.comparison?.documentKey){
    const blob=await cloudPdfStore('get',store=>store.get(row.comparison.documentKey));
    download('Recibo_original.pdf',blob,'application/pdf');
   }
  }catch(e){toast(e.message,'error');}
 });
})();
