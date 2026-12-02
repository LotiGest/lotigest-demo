import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./quick-collection-ui.js',import.meta.url),'utf8');
function boot(){
 const dom=new JSDOM('<div class="modal pm-reference-payment"><form id="multi-payment-form"><section class="pm-reference-client"><h3>Cliente</h3><input id="multi-payment-search"></section><section class="pm-reference-entry"><h3>Datos</h3><div class="pm-fields"><div id="pm-amount-slot"><input data-payment-amount="S"></div><select id="pm-apply"><option value="auto">Auto</option><option value="settlement">Liquidar</option></select></div><button class="pm-save">Guardar</button></section></form></div>',{runScripts:'outside-only'});
 const w=dom.window;
 w.eval(`var page='payments',paymentDraft={amounts:{S:''}},cloudReady=true,cloudBusy=false,cloudBlocked=false,cloudOffline=false,cloudQueue={latest:'a',confirmed:'a',pending:null};
 var sales=[{id:'S',downPayment:30000}],rows=[{saleId:'S',dueDate:'2026-11-01',remainingCents:120000},{saleId:'S',dueDate:'2026-12-01',remainingCents:350000}];
 var prints=0,next=0,printOk=true;
 function pmSales(){return sales} function balance(){return 10000} function paidAmount(){return 30000}
 function pmActualSchedule(){return rows} function money(n){return 'L '+n.toFixed(2)} function toast(){}
 function pmNode(tag,c='',text=''){const el=document.createElement(tag);el.className=c;el.textContent=text;return el}
 function pmReferenceRefresh(){} function cloudStatus(){}
 function receiptSavedOptions(){document.body.innerHTML='<div class="modal"><section class="lg-receipt-saved"><p>Guardado</p><select data-lg-receipt-paper><option>half</option></select></section><button data-lg-print-receipt="P" data-lg-print-kind="sale">Imprimir</button></div>'}
 function lgSingleReceiptDownload(){return {blob:new Blob(['pdf'])}}
 function lgPrintReceiptPair(){prints++;return printOk} function lgContinueSavedReceipt(){next++}
 document.querySelector('[data-payment-amount]').addEventListener('input',e=>paymentDraft.amounts.S=e.target.value);
 `);
 w.URL.createObjectURL=()=> 'blob:recibo-real';w.URL.revokeObjectURL=()=>{};
 w.eval(source);w.pmReferenceRefresh();return {w,d:w.document,close:()=>w.close()};
}
test('cuota completa cobra el faltante más antiguo y muestra saldo sin guardar',async()=>{
 const {w,d,close}=boot();try{
  assert.equal(d.querySelector('.pm-save').textContent,'Guardar, imprimir y siguiente');
  d.querySelector('[data-qc-amount=quota]').click();
  assert.equal(w.paymentDraft.amounts.S,'1200.00');
  assert.equal(d.querySelector('[data-qc-after]').textContent,'L 8800.00');
  w.pmReferenceRefresh();assert.equal(d.querySelectorAll('.qc-amount-actions').length,1);
  d.querySelector('[data-qc-amount=other]').click();assert.equal(d.activeElement,d.querySelector('[data-payment-amount]'));
 }finally{close();}
});
test('cuota conjunta respeta cada solar y prima pendiente impide atajo mensual',()=>{
 const {w,d,close}=boot();try{
  w.sales.push({id:'S2',downPayment:0});w.rows.push({saleId:'S2',dueDate:'2026-10-01',remainingCents:350000});
  d.querySelector('[data-payment-amount]').removeAttribute('data-payment-amount');
  const total=d.createElement('input');total.id='pm-client-total';
  total.oninput=()=>{w.paymentDraft.amounts={S:'1200',S2:'3500'};};d.querySelector('#pm-amount-slot').append(total);
  w.pmReferenceRefresh();d.querySelector('[data-qc-amount=quota]').click();assert.equal(total.value,'4700.00');
  w.paidAmount=()=>0;w.pmReferenceRefresh();assert.equal(d.querySelector('[data-qc-amount=quota]').disabled,true);
 }finally{close();}
});
test('confirmación usa PDF real, estado sincero y solo continúa al preparar impresión',()=>{
 const {w,d,close}=boot();try{
  w.cloudQueue.latest='b';w.receiptSavedOptions('sale','P');
  assert.equal(d.querySelector('#qc-saved-status').dataset.confirmed,'false');
  assert.equal(d.querySelector('iframe').src,'blob:recibo-real');
  w.cloudQueue.confirmed='b';w.cloudStatus('Guardado');
  assert.equal(d.querySelector('#qc-saved-status').dataset.confirmed,'true');
  const before=JSON.stringify(w.paymentDraft);
  w.printOk=false;d.querySelector('[data-qc-print-next]').click();assert.equal(w.next,0);
  w.printOk=true;d.querySelector('[data-qc-print-next]').click();assert.equal(w.next,1);assert.equal(w.prints,2);
  assert.equal(JSON.stringify(w.paymentDraft),before);
 }finally{close();}
});

test('cobro ofrece cuota acordada mayor sin superar el saldo restante',()=>{
 const {w,d,close}=boot();try{
  w.sales[0].monthlyAgreed=4000;w.pmReferenceRefresh();
  assert.equal(d.querySelector('[data-qc-amount=quota]').textContent,'Cuota acordada');
  d.querySelector('[data-qc-amount=quota]').click();assert.equal(w.paymentDraft.amounts.S,'4000.00');
  w.balance=()=>1500;d.querySelector('[data-qc-amount=quota]').click();assert.equal(w.paymentDraft.amounts.S,'1500.00');
 }finally{close();}
});
