import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../../prueba-diseno-v08.html',import.meta.url),'utf8');
const build=readFileSync(new URL('../../cloudflare-pages/index.html',import.meta.url),'utf8');
function engine(html,counters,db){
 const start=html.indexOf('function schedule(){let rows=[];'),end=html.indexOf('\nconst lotCounts',start);
 assert.ok(start>=0&&end>start);
 const body=html.slice(start,end);
 const compile=new Function('db','paidAmount','installmentDueCents','dateKey','addMonths','businessToday','getClient','getLot',body+'\nreturn schedule;');
 return compile(db,id=>db.paid[id],()=>100000,d=>d.toISOString().slice(0,10),(date,i)=>{
  const d=new Date(date+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+i);return d;
 },()=>{counters.date++;return '2026-06-01';},id=>{counters.client++;return {id};},id=>{counters.lot++;return {id};});
}
test('Vencimientos conserva todas las cuotas y consulta la fecha solo una vez',()=>{
 const sales=Array.from({length:176},(_,i)=>({id:'S'+i,lotId:'L'+i,clientId:'C'+(i%8),type:'credit',date:'2024-01-15',firstDueDate:i%2?'2024-02-15':'',price:94000,downPayment:10000,months:84}));
 sales.push({id:'contado',lotId:'contado',clientId:'C0',type:'cash',price:10000});
 const state={sales,paid:Object.fromEntries(sales.map(({id},i)=>[id,i%2?11500:9000]))};
 const before={date:0,client:0,lot:0},after={date:0,client:0,lot:0};
 assert.deepEqual(engine(build,after,state)(),engine(source,before,state)());
 assert.ok(before.date>=14000);
 assert.deepEqual(after,{date:1,client:176,lot:176});
});
test('Contratos no muestra la tarjeta retirada y conserva las acciones y el diagnóstico en Terrenos',()=>{
 assert.ok(!build.includes('<h3>Revisar solares sin contrato</h3>'));
 assert.ok(build.includes('Acciones de contratos'));
 assert.ok(build.includes('Liberar solares sin contrato'));
 assert.ok(build.includes('data-owner-cleanup-single'));
});
test('El formato de fechas es idéntico y reutiliza el formateador',()=>{
 function get(html,counter){
  const start=html.indexOf('const lgDateFormatter=')>=0?html.indexOf('const lgDateFormatter='):html.indexOf('const fmtDate=');
  const end=html.indexOf('\nconst dateKey=',start);
  assert.ok(start>=0&&end>start);
  return new Function('Intl','toDate',html.slice(start,end)+';return fmtDate;')({
   DateTimeFormat:function(...args){counter.n++;return new Intl.DateTimeFormat(...args);}
  },d=>new Date(d));
 }
 const before={n:0},after={n:0},orig=get(source,before),fast=get(build,after);
 for(let i=0;i<100;i++){
  const date=Date.UTC(2026,i%12,i%28+1,12);
  assert.equal(fast(date),orig(date));
 }
 assert.equal(before.n,100);
 assert.equal(after.n,1);
});
test('Abonos: la lista de propietarios conserva el orden y aplica las mismas reglas de solar y residencia',()=>{
 const file=readFileSync(new URL('./manual-owner-history-ui.js',import.meta.url),'utf8');
 const ownerLots=file.slice(file.indexOf('  function ownerLots('),file.indexOf('  function legalLot('));
 const contractOwners=file.slice(file.indexOf('  function contractOwners('),file.indexOf('  collectionOwnershipGroups='));
 const db={clients:['A','B','C','D','E','F','G'].map(id=>({id})),lots:[
   {id:'1',residenceId:'R',ownerClientId:'A'},{id:'2',residenceId:'R',status:'sold'},
   {id:'3',residenceId:'R',ownerClientId:'C',type:'private'},
   {id:'4',residenceId:'OTHER',ownerClientId:'D'},
   {id:'5',residenceId:'R',status:'private',ownerClientId:'D'},
   {id:'6',residenceId:'R',ownerClientId:'A',status:'reserved'}
 ],sales:[{lotId:'2',clientId:'B'},{lotId:'3',clientId:'F'},{lotId:'1',clientId:'B'},{lotId:'4',clientId:'F'}],
 ownershipStatements:[{residenceId:'R',clientId:'E'},{residenceId:'OTHER',clientId:'G'}]};
 const expected=(key,rid,without)=>db.lots.filter(l=>l.residenceId===rid&&l.type!=='private'&&l.status!=='private'&&
 (l.ownerClientId===key||db.sales.some(s=>s.lotId===l.id&&s.clientId===key))&&(!without||!db.sales.some(s=>s.lotId===l.id)));
 const actual=new Function('db',ownerLots+contractOwners+';return {ownerLots,contractOwners};')(db);
 for(const rid of ['R','OTHER','NONE']){
  assert.deepEqual(actual.contractOwners(rid),db.clients.filter(c=>expected(c.id,rid,false).length||db.ownershipStatements.some(d=>d.clientId===c.id&&d.residenceId===rid)));
  for(const c of db.clients)for(const mode of [true,false])assert.deepEqual(actual.ownerLots(c.id,rid,mode),expected(c.id,rid,mode));
 }
});
test('Finanzas: índice no mezcla historiales, conserva orden, anulados, filtros y primer valor coincidente',()=>{
 const file=readFileSync(new URL('./finance-dashboard-ui.js',import.meta.url),'utf8');
 const fn=file.slice(file.indexOf(' financeMovements=function(){'),file.indexOf(' // El panel permite'));
 const db={ownerPayments:[{id:'A',receiptRef:'OA',status:'cancelled'},{id:'A',receiptRef:'DUP'}],payments:[{id:'A',receiptReference:'PA'},{id:'B',originalReceiptRef:'PB',voidedAt:'2026-12-04'},{id:'B',receiptRef:'DUP'}]};
 const movement=(id,paymentId,extra={})=>({id,paymentId,date:'2026-12-02',amount:100,reference:'BASE',...extra});
 const source=[movement('owner:A','B'),movement('payment:A','A'),movement('payment:B','B'),movement('other','none'),movement('invalid','none',{date:'no'}),movement('zero','none',{amount:0})];
 const actual=new Function('db','originalMovements','validSolarDate','financeMovements',fn+';return financeMovements;')(db,()=>source,d=>/^\d{4}-\d{2}-\d{2}$/.test(d));
 assert.deepEqual(actual().map(m=>[m.id,m.reference,m.voidedAt]),[
  ['owner:A','OA','anulado'],['payment:A','PA',null],['payment:B','PB','2026-12-04'],['other','BASE',null]
 ]);
 assert.equal(source[0].reference,'BASE');
});
