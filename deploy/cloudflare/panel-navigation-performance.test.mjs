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
