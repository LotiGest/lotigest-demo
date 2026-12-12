import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {optimizeNavigationReads} from './navigation-reads.mjs';
const base=readFileSync(new URL('../../prueba-diseno-v08.html',import.meta.url),'utf8');
const patched=optimizeNavigationReads(base);
function run(html,db){
 const start=html.indexOf('function schedule(){'),end=html.indexOf('const lotCounts=',start);
 const calls={today:0,client:0,lot:0};
 const dateKey=d=>d.toISOString().slice(0,10);
 const addMonths=(value,j)=>{const d=new Date(value+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+j);return d;};
 const rows=new Function('db','businessToday','getClient','getLot','paidAmount','installmentDueCents','dateKey','addMonths',html.slice(start,end)+';return schedule()')(
  db,()=>{calls.today++;return '2026-12-12'},id=>{calls.client++;return {id}},id=>{calls.lot++;return {id}},id=>id.endsWith('0')?1200:0,()=>100000,dateKey,addMonths);
 return {rows,calls};
}
test('600 contratos de 84 meses: mismos vencimientos, saldos y cuotas, con menos lecturas',()=>{
 const db={sales:Array.from({length:600},(_,i)=>({id:'S'+i,clientId:'C'+i,lotId:'L'+i,type:'credit',months:84,downPayment:100,price:84100,date:'2025-01-15',firstDueDate:'2025-02-15'}))};
 const snapshot=JSON.stringify(db),original=run(base,db),optimized=run(patched,db);
 assert.deepEqual(optimized.rows,original.rows);assert.equal(optimized.rows.length,50400);
 assert.equal(optimized.calls.today,1);assert.equal(optimized.calls.client,600);assert.equal(optimized.calls.lot,600);
 assert.equal(original.calls.client,50400);assert.equal(original.calls.lot,50400);assert.ok(original.calls.today>50000-100);
 assert.equal(JSON.stringify(db),snapshot);
});
test('se conserva el editor GPS separado y la fecha se calcula con la zona de Honduras',()=>{
 assert.match(patched,/function gpsPage\(/);assert.match(patched,/businessToday\.lgFormatter=new Intl.DateTimeFormat\('en-CA',\{timeZone:'America\/Tegucigalpa'/);
 assert.match(patched,/const asOf=businessToday\(\)/);
});

test('fecha disponible incluso antes de inicializar el resto de módulos',()=>{const start=patched.indexOf('function businessToday(){'),end=patched.indexOf('function validSolarDate(',start);const run=new Function('return businessToday();'+patched.slice(start,end));assert.match(run(),/^\d{4}-\d{2}-\d{2}$/);});
