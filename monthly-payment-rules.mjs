import {contractOwnerPaymentRows} from './contract-owner-payments.mjs';
const monthlyActive=p=>!p.voidedAt&&!p.deletedAt&&!p.cancelledAt&&!['voided','cancelled','annulled'].includes(p.status);
const monthlyCents=v=>v!=null&&v!==''&&Number.isFinite(Number(v))?Math.round(Number(v)*100):null;
// Una compra se agrupa por cliente, residencial y fecha contractual, no por fecha del recibo.
export function purchasePaymentKey(state,sale){
 if(!sale)return '';
 const lot=(state.lots||[]).find(l=>l.id===sale.lotId);
 const date=String(sale.date||'');
 if(typeof sale.paymentPurchaseGroup==='string'&&sale.paymentPurchaseGroup)return JSON.stringify([sale.clientId,lot?.residenceId||null,'manual',sale.paymentPurchaseGroup]);
 // No unir ventas de fecha desconocida por suposición.
 return JSON.stringify([sale.clientId,lot?.residenceId||null,/^\d{4}-\d{2}-\d{2}$/.test(date)?date:'sin-fecha:'+sale.id]);
}
export function purchasePaymentSales(state,anchor){
 const key=purchasePaymentKey(state,anchor);
 return key?(state.sales||[]).filter(s=>monthlyActive(s)&&purchasePaymentKey(state,s)===key):[];
}
export function assertPurchasePaymentGroup(state,saleIds){
 const ids=[...new Set(saleIds)],sales=ids.map(id=>(state.sales||[]).find(s=>s.id===id));
 if(sales.some(s=>!s)||new Set(sales.map(s=>purchasePaymentKey(state,s))).size>1)throw Error('Los solares pertenecen a compras de fechas distintas. Registra un pago separado para cada compra.');
}

// Una mensualidad seleccionada desde un solo solar representa la compra completa.
export function expandPurchaseCreditIds(state,saleIds){
 const ids=[...new Set(saleIds)];
 assertPurchasePaymentGroup(state,ids);
 const anchor=(state.sales||[]).find(s=>s.id===ids[0]);
 const lot=(state.lots||[]).find(l=>l.id===anchor?.lotId);
 // No inferir una compra si falta el cliente o la residencial.
 if(!anchor?.clientId||!lot?.residenceId||!/^\d{4}-\d{2}-\d{2}$/.test(String(anchor.date||'')))return ids;
 const siblings=purchasePaymentSales(state,anchor).filter(s=>s.type==='credit'&&monthlyActive(s));
 return [...new Set([...ids,...siblings.map(s=>s.id)])];
}

export function monthlyLotTerms(state,lotId){
 const sale=(state.sales||[]).find(s=>s.lotId===lotId&&s.type==='credit');
 const doc=(state.contractTexts||[]).find(d=>d.lotId===lotId&&['photo+ocr','manual'].includes(d.format)&&d.status!=='voided');
 const p=sale?{price:sale.price,down:sale.downPayment??0,months:sale.months}:doc?.structured;
 if(!p)return null;
 const price=monthlyCents(p.price),down=monthlyCents(p.down),months=Number(p.months);
 const stated=monthlyCents(p.monthly||p.monthlyCalculated);
 const monthly=Number.isSafeInteger(price)&&Number.isSafeInteger(down)&&price>down&&down>=0&&Number.isInteger(months)&&months>0?Math.round((price-down)/months):stated;
 if(!(monthly>0))return null;
 return {lotId,saleId:sale?.id||null,priceCents:price,downCents:down,monthlyCents:monthly,openingCents:monthlyCents(sale?.openingPaid||0)};
}
export function monthlyPaymentInfo(state,lotIds){
 const ids=[...new Set(lotIds)],terms=ids.map(id=>monthlyLotTerms(state,id));
 if(!ids.length||terms.some(t=>!t))return {known:false,monthlyCents:null,remainingCents:null,primaRemainingCents:null};
 const wanted=new Set(ids),saleIds=new Set(terms.map(t=>t.saleId).filter(Boolean));
 const hasOwnerReceipts=(state.ownerPayments||[]).some(p=>monthlyActive(p)&&(p.allocations||[]).some(a=>(a.references||[]).some(r=>wanted.has(r.lotId))));
 const existingIds=hasOwnerReceipts?new Set((state.payments||[]).map(p=>p.id)):null,allProjected=hasOwnerReceipts?contractOwnerPaymentRows(state):[],projected=allProjected.filter(p=>!existingIds.has(p.id)),projectedOwners=new Set(allProjected.map(p=>p.sourceOwnerPaymentId));
 let paid=terms.reduce((n,t)=>n+t.openingCents,0),ambiguous=false;
 for(const p of state.payments||[])if(monthlyActive(p)&&saleIds.has(p.saleId))paid+=monthlyCents(p.amount)||0;
 for(const p of projected)if(saleIds.has(p.saleId))paid+=monthlyCents(p.amount)||0;
 for(const p of (state.ownerPayments||[]).filter(p=>monthlyActive(p)&&!projectedOwners.has(p.id)))for(const a of p.allocations||[]){
  const refs=(a.references||[]).map(r=>r.lotId).filter(Boolean);
  if(!refs.some(id=>wanted.has(id)))continue;
  if(refs.length!==(a.references||[]).length||!refs.every(id=>wanted.has(id)))ambiguous=true;
  else paid+=Number(a.amountCents)||0;
 }
 const price=terms.reduce((n,t)=>n+(t.priceCents||0),0),down=terms.reduce((n,t)=>n+(t.downCents||0),0);
 const complete=terms.every(t=>Number.isSafeInteger(t.priceCents)&&t.priceCents>0&&Number.isSafeInteger(t.downCents)&&t.downCents>=0)&&!ambiguous;
 return {known:true,monthlyCents:terms.reduce((n,t)=>n+t.monthlyCents,0),remainingCents:complete?Math.max(0,price-paid):null,primaRemainingCents:complete?Math.max(0,down-paid):null};
}
export function assertMonthlyPayment(state,lotIds,amountCents,{prima=false}={}){
 if(!Number.isSafeInteger(amountCents)||amountCents<=0)throw Error('Ingresa un monto positivo con máximo dos decimales.');
 const info=monthlyPaymentInfo(state,lotIds);
 if(prima||!info.known)return info;
 // La prima se registra aparte; no aceptar abonos mensuales antes de completarla.
 if(info.primaRemainingCents==null)throw Error('Verifica la distribución de la prima por solar antes de registrar abonos.');
 const pending=info.primaRemainingCents;
 if(pending>0)throw Error('Primero completa la prima pendiente. Registra este pago como Prima, no como abono.');
 if(info.remainingCents!==null&&amountCents>info.remainingCents)throw Error('El abono supera el saldo pendiente del solar.');
 // Un pago parcial conserva el faltante de la cuota en su calendario.
 return info;
}
// A partial payment is not a discount, a new installment or a change to the contract.
// The audit describes the actual cash received; it never applies advances twice.
export function partialPaymentDetails(state,lotIds,amountCents,{prima=false}={}){
 if(prima||!Number.isSafeInteger(amountCents)||amountCents<=0)return null;
 const ids=[...new Set(lotIds)].sort(),info=monthlyPaymentInfo(state,ids);
 if(!info.known||info.primaRemainingCents!==0||amountCents>=info.monthlyCents)return null;
 return {lotIds:ids,contractualCents:info.monthlyCents,amountCents,differenceCents:info.monthlyCents-amountCents};
}
export function monthlyOwnerLotIds(state,statementId,referenceIndex){
 const statement=(state.ownershipStatements||[]).find(s=>s.id===statementId);
 const refs=referenceIndex==null?statement?.references:[statement?.references?.[Number(referenceIndex)]];
 return refs?.length&&refs.every(r=>r?.lotId)?[...new Set(refs.map(r=>r.lotId))]:[];
}
export function makePartialPaymentConfirmation(details,{date,actor,note='',confirmedAt=new Date().toISOString()}={}){
 if(!details)return null;
 return {version:1,confirmed:true,...details,date,actor,note:String(note||'').trim().slice(0,300),confirmedAt};
}
export function assertPartialPaymentConfirmation(details,confirmation,date,actor){
 if(!details)return;
 const c=confirmation;
 if(!c||c.version!==1||c.confirmed!==true||typeof actor!=='string'||!actor||c.actor!==actor||c.date!==date||
  JSON.stringify(c.lotIds)!==JSON.stringify(details.lotIds)||c.contractualCents!==details.contractualCents||c.amountCents!==details.amountCents||c.differenceCents!==details.differenceCents||
  typeof c.note!=='string'||c.note.length>300||typeof c.confirmedAt!=='string'||c.confirmedAt.length>30||!Number.isFinite(Date.parse(c.confirmedAt)))
  throw Error('Confirma expresamente el abono inferior a la cuota contractual antes de guardarlo. El monto, contrato y usuario deben coincidir.');
}
// La clasificación se decide por solar, antes de validar la mensualidad.
export function assertFullSettlement(state,lotId,amountCents){
 const sale=(state.sales||[]).find(s=>s.lotId===lotId&&s.type==='credit'&&monthlyActive(s));
 const info=monthlyPaymentInfo(state,[lotId]);
 if(!sale||!info.known||!Number.isSafeInteger(info.remainingCents)||!Number.isSafeInteger(info.primaRemainingCents)||!Number.isSafeInteger(amountCents)||amountCents<=0||amountCents!==info.remainingCents)throw Error('La liquidación debe coincidir exactamente con el saldo pendiente del solar.');
 return info;
}
export function fullSettlementRows(state,saleIds){
 assertPurchasePaymentGroup(state,saleIds);
 const rows=[];
 for(const id of [...new Set(saleIds)]){
  const s=(state.sales||[]).find(x=>x.id===id);
  if(!s||s.type!=='credit'||!monthlyActive(s))throw Error('Selecciona un crédito vigente.');
  const info=monthlyPaymentInfo(state,[s.lotId]);
  if(!info.known||!Number.isSafeInteger(info.remainingCents)||!Number.isSafeInteger(info.primaRemainingCents))throw Error('Verifica la prima y saldo de cada solar antes de liquidar.');
  if(info.remainingCents>0)rows.push({saleId:id,amount:info.remainingCents/100,cents:info.remainingCents,paymentApplication:'settlement',concept:'Liquidación total'});
 }
 if(!rows.length)throw Error('El crédito ya está liquidado.');
 return rows;
}

export function classifyAutomaticPayment(state,lotId,amountCents,application='auto'){
 const info=monthlyPaymentInfo(state,[lotId]);
 if(application==='settlement'){assertFullSettlement(state,lotId,amountCents);return {paymentApplication:'settlement',concept:'Liquidación total'};}
 if(application==='prima'||(application==='auto'&&info.primaRemainingCents>0)){
  assertPrimaPayment(state,lotId,amountCents);
  return {paymentApplication:'prima',concept:'Prima'};
 }
 assertMonthlyPayment(state,[lotId],amountCents);
 return {};
}
export function assertPrimaPayment(state,lotId,amountCents){
 const info=monthlyPaymentInfo(state,[lotId]);
 if(!info.known||info.primaRemainingCents==null)throw Error('No se pudo verificar la prima pendiente del solar.');
 if(!Number.isSafeInteger(amountCents)||amountCents<=0||amountCents>info.primaRemainingCents)
  throw Error('El importe supera la prima pendiente del solar. Revisa la distribución.');
 return info;
}
export function validateNewMonthlyPayments(before,after,{partialActor=null}={}){
 if(!before)return; // Carga inicial/restauración: no invalidar recibos anteriores.
 const oldSales=new Map((before.payments||[]).map(p=>[p.id,p]));
 const newReceiptGroups=new Map();for(const p of after.payments||[]){if(oldSales.has(p.id)||p.historicalImportId||!String(p.groupId||'').startsWith('RC-'))continue;if(!newReceiptGroups.has(p.groupId))newReceiptGroups.set(p.groupId,[]);newReceiptGroups.get(p.groupId).push(p.saleId);}
 for(const ids of newReceiptGroups.values())assertPurchasePaymentGroup(after,ids);
 const working={...after,payments:[...(before.payments||[])],ownerPayments:[...(before.ownerPayments||[])]};
 // Los abonos por fechas se guardan con el más reciente al inicio. Validar
 // cronológicamente para que la prima anterior habilite el siguiente abono.
 const ordered=[...(after.payments||[])].sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||Number(b.paymentApplication==='prima')-Number(a.paymentApplication==='prima'));
 for(const p of ordered){
  const prior=oldSales.get(p.id);
  if(prior&&partialActor!==null&&JSON.stringify(prior.partialPaymentConfirmation??null)!==JSON.stringify(p.partialPaymentConfirmation??null))throw Error('La confirmación original del abono no puede modificarse.');
  if(prior&&prior.amount===p.amount&&prior.saleId===p.saleId)continue;
  const recorded=(before.historicalPayments||[]).find(h=>h.id===p.historicalImportId&&h.amountCents===monthlyCents(p.amount)&&h.date===p.date);
  const posted=(after.historicalPayments||[]).find(h=>h.id===recorded?.id&&h.postedPaymentId===p.id);
  const importedContract=posted&&(after.historicalContracts||[]).find(c=>c.id===posted.contractId&&c.saleId===p.saleId);
  if(recorded&&posted&&importedContract){working.payments=working.payments.filter(x=>x.id!==p.id).concat(p);continue;}
  const sale=(after.sales||[]).find(s=>s.id===p.saleId);
  if(sale){const test={...working,payments:working.payments.filter(x=>x.id!==p.id)};const prima=p.paymentApplication==='prima'||/^PRIMA\b/i.test(p.concept||'');if(p.paymentApplication==='settlement'){assertFullSettlement(test,sale.lotId,monthlyCents(p.amount));}else if(!prior&&sale.type==='credit'&&(p.paymentApplication==='prima'||(partialActor!==null&&prima)))assertPrimaPayment(test,sale.lotId,monthlyCents(p.amount));else assertMonthlyPayment(test,[sale.lotId],monthlyCents(p.amount),{prima});if(!prior&&partialActor!==null&&p.paymentApplication!=='settlement')assertPartialPaymentConfirmation(partialPaymentDetails(test,[sale.lotId],monthlyCents(p.amount),{prima}),p.partialPaymentConfirmation,p.date,partialActor);}
  working.payments=working.payments.filter(x=>x.id!==p.id).concat(p);
 }
 const oldOwners=new Map((before.ownerPayments||[]).map(p=>[p.id,p]));
 for(const p of [...(after.ownerPayments||[])].sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||Number(/^PRIMA\b/i.test(b.concept||''))-Number(/^PRIMA\b/i.test(a.concept||'')))){
  const prior=oldOwners.get(p.id);
  if(prior&&partialActor!==null){
   const approvals=x=>(x.allocations||[]).filter(a=>a.partialPaymentConfirmation).map(a=>[a.statementId,a.referenceIndex??null,a.partialPaymentConfirmation]);
   if(JSON.stringify(approvals(prior))!==JSON.stringify(approvals(p)))throw Error('La confirmación original del abono no puede modificarse.');
  }if(prior&&JSON.stringify(prior.allocations)===JSON.stringify(p.allocations)&&prior.concept===p.concept)continue;
  const test={...working,ownerPayments:working.ownerPayments.filter(x=>x.id!==p.id)};
  for(const a of p.allocations||[]){const ids=(a.references||[]).map(r=>r.lotId).filter(Boolean),prima=/^PRIMA\b/i.test(p.concept||'');
   if(!prior&&partialActor!==null){
    const statement=(after.ownershipStatements||[]).find(s=>s.id===a.statementId);
    const refs=a.referenceIndex==null?statement?.references:[statement?.references?.[a.referenceIndex]];
    if(!refs?.length||JSON.stringify(refs.map(x=>x?.lotId||null))!==JSON.stringify((a.references||[]).map(x=>x.lotId||null)))throw Error('Los solares del recibo no coinciden con la ficha.');
    const info=monthlyPaymentInfo(test,ids);
    if(prima&&info.known&&info.primaRemainingCents!==null&&a.amountCents>info.primaRemainingCents)throw Error('El importe supera la prima pendiente. Registra el pago como abono.');
   }
   if(ids.length===(a.references||[]).length)assertMonthlyPayment(test,ids,a.amountCents,{prima});
   if(!prior&&partialActor!==null)assertPartialPaymentConfirmation(partialPaymentDetails(test,ids,a.amountCents,{prima}),a.partialPaymentConfirmation,p.date,partialActor);}
  working.ownerPayments=working.ownerPayments.filter(x=>x.id!==p.id).concat(p);
 }
}

// Cubre cada cuota y reparte el excedente por igual. Los parciales conservan
// el peso de las cuotas; las primas se distribuyen por su importe pendiente.
export function splitClientPayment(state,saleIds,totalCents,date=null,application='auto'){
 const ids=expandPurchaseCreditIds(state,saleIds);
 if(!ids.length||!Number.isSafeInteger(totalCents)||totalCents<=0)throw Error('Ingresa un total de abono válido.');
 const rows=ids.map(id=>{
  const sale=state.sales.find(s=>s.id===id),lot=state.lots.find(l=>l.id===sale?.lotId);
  if(!sale||!lot||sale.type!=='credit')throw Error('Contrato de crédito no válido.');
  const terms=monthlyLotTerms(state,lot.id);
  if(!terms?.monthlyCents)throw Error('Revisa la cuota mensual de cada solar.');
  const info=monthlyPaymentInfo(state,[lot.id]);
  if(info.remainingCents===null||info.primaRemainingCents===null)throw Error('Verifica la distribución de los recibos por solar.');
  const paid=Math.round(Number(sale.price)*100)-info.remainingCents;
  return {saleId:id,clientId:sale.clientId,residenceId:lot.residenceId,date:sale.date,weight:terms.monthlyCents,primaRemaining:Math.max(0,terms.downCents-paid),remaining:Math.max(0,Math.round(Number(sale.price)*100)-paid),cents:0};
 });
 if(new Set(rows.map(r=>r.clientId)).size!==1||new Set(rows.map(r=>r.residenceId)).size!==1)throw Error('El abono debe pertenecer a un cliente y una residencial.');
 const primaTotal=rows.reduce((n,r)=>n+r.primaRemaining,0);
 // No distribuir una prima por el peso de las mensualidades: cada solar
 // recibe solamente lo que aún le falta de prima, en centavos.
 const isPrima=application==='prima'||(application==='auto'&&primaTotal>0);
 if(isPrima){
  if(totalCents>primaTotal)throw Error('El monto supera la prima pendiente. Prima pendiente total: L '+(primaTotal/100).toFixed(2));
  for(const row of rows){row.remaining=row.primaRemaining;row.weight=row.primaRemaining;}
 }
 if(totalCents>rows.reduce((n,r)=>n+r.remaining,0))throw Error('El total supera el saldo pendiente de los solares.');
 let rest=totalCents;
 const base=rows.reduce((n,r)=>n+Math.min(r.weight,r.remaining),0);
 if(!isPrima&&totalCents>=base){
  for(const row of rows){row.cents=Math.min(row.weight,row.remaining);rest-=row.cents;row.weight=1;}
 }
 while(rest>0){
  const active=rows.filter(r=>r.remaining>r.cents),weight=active.reduce((n,r)=>n+r.weight,0),budget=rest;
  for(const r of active){const part=Math.min(r.remaining-r.cents,Number(BigInt(budget)*BigInt(r.weight)/BigInt(weight)));r.cents+=part;rest-=part;}
  const ranked=active.filter(r=>r.remaining>r.cents).sort((a,b)=>{const ar=BigInt(budget)*BigInt(a.weight)%BigInt(weight),br=BigInt(budget)*BigInt(b.weight)%BigInt(weight);return ar===br?a.saleId.localeCompare(b.saleId):ar>br?-1:1;});
  for(const r of ranked){if(!rest)break;r.cents++;rest--;}
 }
 const allocated=rows.filter(r=>r.cents>0);
 if(date&&allocated.some(r=>date<r.date))throw Error('La fecha del abono es anterior a uno de los contratos.');
 return allocated.map(r=>({saleId:r.saleId,amount:r.cents/100,cents:r.cents}));
}

/* Abonos por fechas: validar la cuota conjunta antes de dividir el recibo. */
export function planMonthlyClientPayment(state,saleIds,totalCents,date=null){
 const ids=expandPurchaseCreditIds(state,saleIds),rows=[];
 if(!ids.length||!Number.isSafeInteger(totalCents)||totalCents<=0)throw Error('Ingresa un monto válido.');
 for(const id of ids){
  const sale=(state.sales||[]).find(s=>s.id===id),lot=(state.lots||[]).find(l=>l.id===sale?.lotId);
  if(!sale||!lot||sale.type!=='credit')throw Error('Contrato de crédito no válido.');
  const info=monthlyPaymentInfo(state,[lot.id]);
  if(!info.known||info.remainingCents==null||info.primaRemainingCents==null)throw Error('Verifica la cuota, saldo y distribución de la prima del solar '+(lot.sourceNumber||lot.id)+'.');
  if(info.remainingCents===0)continue;
  if(info.primaRemainingCents>0)throw Error('Completa primero la prima del solar '+(lot.sourceNumber||lot.id)+'. Registra ese pago como Prima.');
  rows.push({saleId:id,lotId:lot.id,clientId:sale.clientId,residenceId:lot.residenceId,minimumCents:Math.min(info.monthlyCents,info.remainingCents),remainingCents:info.remainingCents});
 }
 if(!rows.length)throw Error('Los solares seleccionados ya están pagados.');
 if(new Set(rows.map(r=>r.clientId)).size!==1||new Set(rows.map(r=>r.residenceId)).size!==1)throw Error('Selecciona solares de un mismo cliente y residencial.');
 const minimumCents=rows.reduce((n,r)=>n+r.minimumCents,0),remainingCents=rows.reduce((n,r)=>n+r.remainingCents,0);
 const format=n=>'L '+(n/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 if(totalCents>remainingCents)throw Error('El abono supera el saldo pendiente total de '+format(remainingCents)+'.');
 // Preserve the existing proportional allocation and enforce the individual limits.
 const allocations=splitClientPayment(state,rows.map(r=>r.saleId),totalCents,date,'monthly');
 for(const row of rows){
  const allocation=allocations.find(a=>a.saleId===row.saleId);
  if(allocation)assertMonthlyPayment(state,[row.lotId],allocation.cents);
 }
 return {minimumCents,remainingCents,excessCents:Math.max(0,totalCents-minimumCents),shortfallCents:Math.max(0,minimumCents-totalCents),allocations};
}

/* Registro automático por fechas: conservar la prima separada de las cuotas. */
export function planAutomaticClientPayment(state,saleIds,totalCents,date=null){
 const ids=expandPurchaseCreditIds(state,saleIds);
 const terms=ids.map(id=>{const sale=(state.sales||[]).find(s=>s.id===id);if(!sale)throw Error('Contrato no válido.');return monthlyPaymentInfo(state,[sale.lotId]);});
 if(terms.some(t=>!t.known||t.primaRemainingCents==null))throw Error('Verifica la prima y cuota pactada de cada solar.');
 const pending=terms.reduce((n,t)=>n+t.primaRemainingCents,0);
 if(!pending)return planMonthlyClientPayment(state,ids,totalCents,date);
 const allocations=splitClientPayment(state,ids,totalCents,date,'prima').map(a=>({...a,paymentApplication:'prima',concept:'Prima'}));
 return {paymentApplication:'prima',minimumCents:pending,remainingCents:pending,excessCents:0,shortfallCents:pending-totalCents,allocations};
}
