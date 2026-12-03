import {monthlyLotTerms} from './monthly-payment-rules.mjs';
import {contractPaymentReadView} from './contract-owner-payments.mjs';
// Maintenance-only plan for explicitly reviewed historical receipt amounts.
// Never run automatically on page load or infer a client's intent from a name.
const active=p=>!p.voidedAt&&!p.cancelledAt&&!p.deletedAt&&!['voided','cancelled','annulled'].includes(p.status);
const cents=v=>Math.round(Number(v)*100);
export function uniqueHistoricalAllocation(total,bases,max=24){
 if(!Number.isSafeInteger(total)||total<=0||bases.length<2||bases.length>6||bases.some(x=>!Number.isSafeInteger(x)||x<=0))throw Error('Importes históricos no válidos.');
 let found=null,count=0,visited=0;
 function walk(index,left,values){
  if(count>1)return;if(++visited>100000)throw Error('Demasiadas combinaciones; requiere revisión individual.');
  if(index===bases.length-1){if(left%bases[index]===0&&left/bases[index]<=max){count++;found=[...values,left];}return;}
  for(let n=0;n<=Math.min(max,Math.floor(left/bases[index]));n++)walk(index+1,left-n*bases[index],[...values,n*bases[index]]);
 }
 walk(0,total,[]);return count===1?found:null;
}
export function planHistoricalJointRepair(state,{clientId,residenceId,contractDate,monthlyByLot,repairId,at,actor}){
 if(!repairId||!at||!actor)throw Error('La reparación requiere identificador, fecha y responsable.');
 const ids=Object.keys(monthlyByLot),lots=new Map(state.lots.map(l=>[l.id,l]));
 const sales=ids.map(lotId=>state.sales.find(s=>s.lotId===lotId&&s.clientId===clientId&&s.type==='credit'&&active(s)));
 if(ids.length<2||sales.some(s=>!s||s.date!==contractDate||lots.get(s.lotId)?.residenceId!==residenceId))throw Error('Solo se reparan solares confirmados del mismo cliente, residencial y fecha.');
 const bases=ids.map(id=>monthlyByLot[id]),saleIds=new Set(sales.map(s=>s.id)),groups=new Map();
 for(const p of state.payments.filter(p=>active(p)&&saleIds.has(p.saleId))){const key=p.groupId||p.id;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(p);}
 const replacements=new Map(),review=[],changes=[];
 for(const [key,rows] of groups){
  if(rows.length!==1||rows.some(p=>p.paymentApplication==='prima'||/prima/i.test(p.concept||'')))continue;
  const p=rows[0];if(p.historicalImportId){review.push({id:p.id,reason:'Vinculado al historial importado'});continue;}
  const values=uniqueHistoricalAllocation(cents(p.amount),bases);
  if(!values){review.push({id:p.id,reference:p.receiptReference,reason:'Distribución ambigua'});continue;}
  const allocations=values.map((value,i)=>({sale:sales[i],value})).filter(x=>x.value>0);
  if(allocations.length===1&&allocations[0].sale.id===p.saleId)continue;
  const group=p.groupId||'RC-REPAIR-'+p.id;
  // Keep the original payment ID and QR as the first row of the same receipt.
  const order=allocations.slice().sort((a,b)=>Number(b.sale.id===p.saleId)-Number(a.sale.id===p.saleId)||a.sale.id.localeCompare(b.sale.id));
  const next=order.map((a,i)=>{const row={...p,id:i?p.id+'-R'+(ids.indexOf(a.sale.lotId)+1):p.id,groupId:group,saleId:a.sale.id,amount:a.value/100,paymentApplication:'monthly',allocationRepair:{repairId,at,actor,originalPaymentId:p.id,originalSaleId:p.saleId,originalAmount:p.amount,reason:'Distribución histórica confirmada por solar'}};delete row.receiptInfo;delete row.partialPaymentConfirmation;return row;});
  if(next.some((r,i)=>i&&state.payments.some(old=>old.id===r.id)))throw Error('Ya existe un identificador de reparación.');
  replacements.set(p.id,next);changes.push({originalId:p.id,reference:p.receiptReference,date:p.date,totalCents:cents(p.amount),allocations:next.map(p=>({id:p.id,saleId:p.saleId,amount:p.amount}))});
 }
 const payments=state.payments.flatMap(p=>replacements.get(p.id)||[p]);
 if(payments.reduce((n,p)=>n+cents(p.amount),0)!==state.payments.reduce((n,p)=>n+cents(p.amount),0))throw Error('La reparación no conserva el total recibido.');
 return {state:{...state,payments},changes,review,saleIds:[...saleIds]};
}

// A screening report, not permission to redistribute an ambiguous receipt.
export function auditJointAllocationSkew(state){
 const view=contractPaymentReadView(state),groups=new Map(),lots=new Map(view.lots.map(l=>[l.id,l]));
 for(const sale of view.sales.filter(s=>s.type==='credit'&&active(s))){
  const doc=(view.contractTexts||[]).find(d=>d.status==='active'&&(d.saleId===sale.id||d.id===sale.documentId));
  if(!doc||!/^\d{4}-\d{2}-\d{2}$/.test(sale.date||''))continue;
  const key=JSON.stringify([sale.clientId,lots.get(sale.lotId)?.residenceId,sale.date]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(sale);
 }
 const alerts=[];let multipleGroups=0;
 for(const sales of groups.values()){
  if(sales.length<2)continue;multipleGroups++;
  const allocations=sales.map(s=>({saleId:s.id,lotId:s.lotId,monthly:monthlyLotTerms(view,s.lotId)?.monthlyCents||0,paid:view.payments.filter(p=>active(p)&&p.saleId===s.id&&p.paymentApplication!=='prima'&&!/prima/i.test(p.concept||'')).reduce((n,p)=>n+cents(p.amount),0)}));
  const total=allocations.reduce((n,x)=>n+x.paid,0),weight=allocations.reduce((n,x)=>n+x.monthly,0);
  if(total>0&&weight>0&&allocations.some(x=>x.monthly>0&&x.paid<total*x.monthly/weight*.2))alerts.push({clientId:sales[0].clientId,date:sales[0].date,allocations});
 }
 return {clientsReviewed:state.clients.length,multipleGroups,alerts};
}
