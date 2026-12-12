import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {installmentSalesFromContracts,reconcileInstallments} from '../../installment-status.mjs';

const modal=readFileSync(new URL('./payment-modal-ui.js',import.meta.url),'utf8');
const history=readFileSync(new URL('./payment-history-ui.js',import.meta.url),'utf8');
const picker=history.slice(history.indexOf('function pmReportCurrentMonthFirst'),history.indexOf('// Saldo anticipado al corte'));
const fn=modal.slice(modal.indexOf(' let pmLedgerPass=null;'),modal.indexOf('function pmMonthLabel'));
const cutoff='2026-11-25';
const addMonths=(date,index)=>{
 const d=new Date(date+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+index);return d;
};
const dateKey=d=>d.toISOString().slice(0,10),due=()=>100000;
const sale={id:'QA-S',type:'credit',months:84,date:'2025-01-15',firstDueDate:'2025-02-15',downPayment:0};
const makeup=(id,saleId,amount,date='2025-02-15')=>({id,saleId,amount,date,receiptRef:id.replace(/[A-Z-]/g,'')||'100',concept:'Abono'});
const makeDb=()=>({contractTexts:[],payments:[
 ...Array.from({length:25000},(_,i)=>makeup('P-'+i,'OTHER-'+i,100)),
 makeup('P-32011',sale.id,400),
 makeup('P-32012',sale.id,1500,'2025-03-15'),
 {...makeup('P-32013',sale.id,600),voidedAt:'2025-02-16'},
 makeup('P-32014',sale.id,1000,'2026-12-01')
]});
function read(db){
 let reportReads=0,reported=0;
 const api=new Function('db','businessToday','installmentSalesFromContracts','reconcileInstallments','installmentDueCents','dateKey','addMonths','report',picker+fn+
  'function pmHistoryReference(p){return p.receiptRef;}const baseReport=pmReportCurrentMonthFirst;pmReportCurrentMonthFirst=(rows,payments,asOf)=>{report(payments);return baseReport(rows,payments,asOf);};return {pmReconciled,pmWithLedgerPass,pmActualSchedule,baseReport};')(
  db,()=>cutoff,installmentSalesFromContracts,reconcileInstallments,due,dateKey,addMonths,payments=>{reportReads++;reported+=payments.length;});
 return {...api,reportStats:()=>[reportReads,reported]};
}
test('Abono normal concilia solo los solares elegidos y reutiliza el mismo calendario al pintar',()=>{
 const db=makeDb(),before=JSON.stringify(db),api=read(db);
 const all=db.payments.filter(p=>!p.voidedAt&&!p.deletedAt&&!p.cancelledAt&&!['voided','cancelled'].includes(p.status)&&p.date<=cutoff);
 const baseline=reconcileInstallments(installmentSalesFromContracts([sale],db.contractTexts,all),all,cutoff,due,(d,i)=>dateKey(addMonths(d,i)),{requireReference:true,repairExplicitAbonos:true});
 const expected=api.baseReport(baseline.rows,all,cutoff);
 api.pmWithLedgerPass(()=>{
  assert.deepEqual(api.pmReconciled([sale]).rows,expected);
  assert.equal(api.pmActualSchedule([sale]),api.pmReconciled([sale]).rows);
 });
 assert.deepEqual(api.reportStats(),[1,2],'no se ordenan pagos ajenos ni se repite el cálculo');
 assert.equal(JSON.stringify(db),before,'no escribe en los registros');
 db.payments.at(-4).amount=300; // mutación sin reemplazar arreglo ni cambiar su tamaño
 const after=api.pmReconciled([sale]);
 assert.notDeepEqual(after.rows,expected);
 assert.equal(after.rows[0].appliedCents,80000);
});
test('el resultado de una conciliación no se reutiliza para otro solar o documento',()=>{
 const db=makeDb(),api=read(db),other={...sale,id:'OTHER-9'};
 api.pmWithLedgerPass(()=>{
  assert.notEqual(api.pmReconciled([sale]),api.pmReconciled([other]));
  db.contractTexts=[{saleId:sale.id,status:'active',structured:{date:sale.date,firstDueDate:'2025-03-15'}}];
  assert.equal(api.pmReconciled([sale]).rows[0].dueDate,'2025-03-15');
 });
 assert.equal(api.reportStats()[0],3);
});

test('el recibo conserva importes, cuotas y etiquetas exactas sin formatear meses ajenos al pago',()=>{
 const readAlloc=(file,stats)=>{
  const html=readFileSync(new URL(file,import.meta.url),'utf8'),begin=html.indexOf('function receiptAllocation(sale,priorPaid,amount)'),end=html.indexOf('function receiptNextDate',begin);
  assert.ok(begin>=0&&end>begin);
  return new Function('installmentDueCents','dateKey','addMonths','Intl',html.slice(begin,end)+';return receiptAllocation;')(
   due,dateKey,addMonths,{DateTimeFormat:function(...args){stats.count++;return new Intl.DateTimeFormat(...args);}});
 };
 const baseStats={count:0},currentStats={count:0};
 const before=readAlloc('../../prueba-diseno-v08.html',baseStats),after=readAlloc('../../cloudflare-pages/index.html',currentStats);
 const credit={...sale,price:94000,downPayment:10000};
 for(const [info,prior,amount] of [[credit,0,100],[credit,9900,150],[credit,10000,1000],[credit,10450,2000],[credit,93010,990],[{...credit,type:'cash'},0,1234]]){
  assert.deepEqual(after(info,prior,amount),before(info,prior,amount));
 }
 assert.ok(baseStats.count>=420);
 assert.ok(currentStats.count<=8);
});
