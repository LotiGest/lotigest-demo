// Offline audit only. Do not import into a Pages Function or Worker.
import {recordRange,decode} from '../functions/api/app/state-records.js';

export const MAX_FRAGMENTS_PER_COLLECTION = 6000;
const names = ['sales','payments'];
const subset = names.flatMap(name=>[name,'$order:'+name]);
const bounded = 'SELECT key,payload FROM app_records WHERE key >= ? AND key < ? ORDER BY key LIMIT ?';
export const query = ["SELECT key,payload FROM app_records WHERE key = '$shape'",
  ...subset.map(()=>`SELECT key,payload FROM (${bounded})`)].join(' UNION ALL ');

function decodeSnapshot(rows, cap){
  const shape = JSON.parse(rows.find(row=>row.key==='$shape')?.payload ?? 'null');
  if(!shape || names.some(name=>!Number.isSafeInteger(shape[name]) || shape[name]<0 || shape[name]>cap))
    throw new Error('Copia incompleta o fuera del límite. No se emite un total parcial.');
  const buckets = new Map(subset.map(name=>[name,new Map()]));
  for(const {key} of rows){
    if(key==='$shape')continue;
    const [name,slot,part]=JSON.parse(key);
    const bucket=buckets.get(name), order=name.startsWith('$order:');
    if(!bucket || !Number.isSafeInteger(slot) || (order?slot!==-1:slot<0 || slot>=shape[name]) ||
       !Number.isSafeInteger(part) || part<0 || part>=cap)
      throw new Error('Fragmentos de copia incompatibles.');
    const prior=bucket.get(slot)??new Set();prior.add(part);bucket.set(slot,prior);
  }
  for(const [name,bucket] of buckets){
    if((!name.startsWith('$order:')&&bucket.size!==shape[name]) ||
       [...bucket.values()].reduce((n,parts)=>n+parts.size,0)>cap ||
       [...bucket.values()].some(parts=>Math.max(...parts)!==parts.size-1))
      throw new Error('Faltan fragmentos o se excedió el límite. No se emite un total parcial.');
  }
  return decode(rows.map(row=>row.key==='$shape'?{...row,payload:JSON.stringify({sales:shape.sales,payments:shape.payments})}:row));
}

export function sumClientPayments(db, clientIds, {fragmentLimit=MAX_FRAGMENTS_PER_COLLECTION}={}){
  if(!Array.isArray(clientIds)||clientIds.length<1||clientIds.length>50||
     clientIds.some(id=>typeof id!=='string'||!id.trim()||id.length>200)||new Set(clientIds).size!==clientIds.length)
    throw new Error('Indique de 1 a 50 IDs de cliente distintos.');
  if(!Number.isSafeInteger(fragmentLimit)||fragmentLimit<1||fragmentLimit>MAX_FRAGMENTS_PER_COLLECTION)
    throw new Error('Límite de fragmentos inválido.');
  const {sales,payments}=decodeSnapshot(db.prepare(query).all(...subset.flatMap(name=>[...recordRange(name),fragmentLimit+1])),fragmentLimit);
  const byClient=new Map(clientIds.map(clientId=>[clientId,{clientId,rows:0,totalCents:0}]));
  const bySale=new Map();
  for(const sale of sales){
    if(!sale||typeof sale.id!=='string'||!sale.id||bySale.has(sale.id))
      throw new Error('Identificador de venta ausente o duplicado.');
    bySale.set(sale.id,byClient.get(sale.clientId)??null);
  }
  for(const payment of payments){
    if(!payment || !bySale.has(payment.saleId))throw new Error('Abono sin venta en la copia.');
    const item=bySale.get(payment.saleId);
    if(!item)continue;
    if(typeof payment.amount!=='number'||!Number.isFinite(payment.amount)||payment.amount<=0)
      throw new Error('Monto de abono inválido.');
    const cents=Math.round(payment.amount*100);
    if(!Number.isSafeInteger(cents)||cents<1||!Number.isSafeInteger(item.totalCents+cents))
      throw new Error('Monto fuera del rango de auditoría.');
    item.rows++;item.totalCents+=cents;
  }
  // The observed legacy query returns only clients with a matching payment.
  return [...byClient.values()].filter(row=>row.rows>0);
}
