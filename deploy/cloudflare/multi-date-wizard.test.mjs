import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {planAutomaticClientPayment,assertMonthlyPayment,assertPrimaPayment,partialPaymentDetails,makePartialPaymentConfirmation,monthlyOwnerLotIds,validateNewMonthlyPayments,monthlyPaymentInfo} from '../../monthly-payment-rules.mjs';
const source=await readFile(new URL('./multi-date-abonos-ui.js',import.meta.url),'utf8');
const monthlyUI=await readFile(new URL('./monthly-payment-ui.js',import.meta.url),'utf8');
const partialUI=monthlyUI.slice(monthlyUI.indexOf('function partialAdvanceFor('),monthlyUI.indexOf('function partialFormEntries('));
function boot(){
 const dom=new JSDOM('<div id="modal-root"></div><div class="workspace-inner"></div>',{runScripts:'outside-only',url:'https://example.test'}),w=dom.window;
 w.HTMLElement.prototype.scrollIntoView=()=>{};
 w.eval(`var db={sales:[{id:'s1',clientId:'c1',lotId:'l1',type:'credit',price:10000,downPayment:0,months:10,date:'2026-01-01'}],lots:[{id:'l1',residenceId:'r1'}],clients:[{id:'c1',name:'Ana'}],payments:[]},cloudReady=true,cloudUser={role:'admin',name:'admin'},cloudBlocked=false,cloudBusy=false,cloudOffline=false,cloudQueue={pending:false,latest:1,confirmed:1,revision:1},writes=0,page='collections',errors=[],seq=0;
 function businessToday(){return '2026-11-25'}function money(n){return 'L '+Number(n).toFixed(2)}function esc(x){return String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')}function toast(x){errors.push(x)}function paymentReceiptPreview(){}function ownerPaymentPreview(){}function getSale(id){return db.sales.find(s=>s.id===id)}function getLot(id){return db.lots.find(s=>s.id===id)}function getClient(id){return db.clients.find(s=>s.id===id)}function balance(s){return s.price-db.payments.reduce((n,p)=>n+p.amount,0)}function uid(){return 'G'+(++seq)}function planMonthlyClientPayment(state,ids,cents){return {minimumCents:100000,excessCents:cents-100000,allocations:[{saleId:'s1',cents,amount:cents/100}]}}function buildReceiptInfo(){return {}}function cloudWrite(){writes++}async function cloudFlush(){}async function cloudApi(){return {revision:cloudQueue.revision,state:db}}function closeModal(){document.getElementById('modal-root').innerHTML=''}function render(){}function newPayment(){}function showModal(title,body,footer){document.getElementById('modal-root').innerHTML='<div class="modal-cover"><section class="modal"><div class="modal-header"><h2>'+title+'</h2></div><div class="modal-content">'+body+'</div><div class="modal-footer">'+footer+'</div></section></div>'}`);
 w.lotigestOwnerPayments={requireReceiptCorrelativo:x=>{if(!/^\d+$/.test(x))throw Error('Correlativo inválido');return String(BigInt(x));},normalizeReceiptCorrelativo:x=>/^\d+$/.test(x)?String(BigInt(x)):'',findReceiptCorrelativo:()=>null};
 Object.assign(w,{planAutomaticClientPayment,assertMonthlyPayment,assertPrimaPayment,partialPaymentDetails,makePartialPaymentConfirmation,monthlyOwnerLotIds,monthlyPaymentInfo,validateNewMonthlyPayments});
 w.eval(partialUI);
 w.eval(source.replace(/\}\)\(\);\s*$/,`window.wizardTest={start(state){mdState=state;mdShow();},save:mdSave,review:mdReview,importFile:mdImportFile};})();`));
 const rows=[{id:'a',date:'2026-10-25',dateText:'25 Octubre 2026',amount:'2500',receiptRef:'4421',expanded:true},{id:'b',date:'2026-11-25',dateText:'25 Noviembre 2026',amount:'2500',receiptRef:'4422',expanded:false}];
 w.wizardTest.start({kind:'sale',saleId:'s1',saleIds:['s1'],clientId:'c1',residenceId:'r1',clientName:'Ana',lotLabel:'Etapa 1 • A-12',docs:[],snapshot:JSON.stringify(w.db),rows});return dom;
}
test('wizard shows one receipt, review writes nothing, confirmed save returns to Abonos with total and separate receipts',async()=>{
 const dom=boot(),w=dom.window,d=w.document;
 assert.equal([...d.querySelectorAll('[data-md-row]')].filter(x=>!x.hidden).length,1);
 d.querySelector('[data-md-next]').click();assert.equal(d.querySelector('[data-md-row="b"]').hidden,false);
 d.querySelector('[data-md-review]').click();assert.equal(d.querySelector('#md-review').hidden,false);assert.equal(d.querySelectorAll('#md-review tbody tr').length,2);assert.equal(w.writes,0);
 await w.wizardTest.save();assert.equal(w.writes,0);assert.match(w.errors.at(-1),/Confirma/);
 d.getElementById('md-review-confirm').checked=true;await w.wizardTest.save();
 assert.equal(w.writes,1);assert.equal(w.db.payments.length,2);assert.deepEqual(new Set(w.db.payments.map(p=>p.receiptReference)),new Set(['4421','4422']));assert.equal(w.page,'payments');assert.match(d.querySelector('.md-result-banner').textContent,/5000\.00/);dom.window.close();
});
test('editing after review invalidates approval and changed values require a fresh review',async()=>{
 const dom=boot(),w=dom.window,d=w.document;w.wizardTest.review();d.getElementById('md-review-confirm').checked=true;
 d.querySelector('[data-md-goto="a"]').click();assert.equal(d.querySelector('#md-review').hidden,true);
 const amount=d.querySelector('[data-md-id="a"][data-md-field="amount"]');amount.value='3000';amount.dispatchEvent(new w.Event('input',{bubbles:true}));
 await w.wizardTest.save();assert.equal(w.writes,0);assert.equal(d.querySelector('#md-review').hidden,false);assert.equal(d.getElementById('md-review-confirm').checked,false);assert.match(d.querySelector('.md-review-total').textContent,/5500\.00/);dom.window.close();
});
test('duplicates block review without registering payments',()=>{
 const dom=boot(),w=dom.window,d=w.document;const ref=d.querySelector('[data-md-id="b"][data-md-field="receiptRef"]');ref.value='00004421';ref.dispatchEvent(new w.Event('input',{bubbles:true}));w.wizardTest.review();assert.equal(w.writes,0);assert.equal(d.querySelector('#md-review').hidden,true);assert.match(w.errors.at(-1),/repetido/);dom.window.close();
});
test('unconfirmed cloud save keeps receipts pending and does not show successful return',async()=>{
 const dom=boot(),w=dom.window,d=w.document;w.cloudFlush=async()=>{w.cloudQueue.pending=true;};w.wizardTest.review();d.getElementById('md-review-confirm').checked=true;await w.wizardTest.save();assert.equal(w.writes,1);assert.equal(d.querySelector('.md-result-banner'),null);assert.match(d.querySelector('.md-success').textContent,/pendientes de sincronización/);assert.equal(d.querySelector('[data-md-share-all]'),null);dom.window.close();
});

test('reference skin puts the stepper before client and keeps last payment compact',()=>{
 const dom=boot(),d=dom.window.document,modal=d.querySelector('.md-reference-wizard');assert.ok(modal);assert.equal(modal.classList.contains('lg-payment-modern'),false);assert.equal(modal.querySelector('.modal-content').firstElementChild.className,'md-wizard-steps');assert.equal(modal.querySelectorAll('.md-wizard-steps [data-md-step-label]').length,3);assert.ok(modal.querySelector('.md-client-reference'));assert.ok(modal.querySelector('.md-last-inline'));assert.equal(modal.querySelector('.modal-footer [data-action="close-modal"]'),null);assert.match(modal.querySelector('.md-row-toggle strong').textContent,/Abono 1 de 2/);dom.window.close();
});

test('calendar button opens picker without covering editable date on PC',()=>{
 const dom=boot(),w=dom.window,d=w.document,button=d.querySelector('[data-md-open-picker="a"]'),picker=d.querySelector('[data-md-picker="a"]'),input=d.querySelector('[data-md-field="date"][data-md-id="a"]');let opened=0;
 picker.showPicker=()=>{opened++};button.click();assert.equal(opened,1);assert.equal(button.type,'button');assert.equal(picker.tabIndex,-1);
 input.focus();input.value='251125';input.dispatchEvent(new w.Event('input',{bubbles:true}));assert.equal(input.value,'25/11/25');assert.equal(d.activeElement,input);dom.window.close();
});

test('partial wizard payment can be cancelled and then explicitly approved without duplicate writes',async()=>{
 const dom=boot(),w=dom.window,d=w.document;
 try{
  w.wizardTest.review();
  d.querySelector('[data-md-goto="b"]').click();
  const amount=d.querySelector('[data-md-id="b"][data-md-field="amount"]');
  amount.value='900';amount.dispatchEvent(new w.Event('input',{bubbles:true}));
  w.wizardTest.review();d.getElementById('md-review-confirm').checked=true;
  const cancel=w.wizardTest.save();
  const dialog=d.querySelector('.lg-partial-dialog');assert.ok(dialog);assert.match(dialog.textContent,/Cuota contractual/);assert.match(dialog.textContent,/Diferencia/);
  dialog.querySelector('[data-partial-correct]').click();await cancel;
  assert.equal(w.writes,0);assert.equal(w.db.payments.length,0);assert.equal(d.querySelector('[data-md-id="b"][data-md-field="amount"]').value,'900');
  w.wizardTest.review();d.getElementById('md-review-confirm').checked=true;
  const apply=w.wizardTest.save();const dialog2=d.querySelector('.lg-partial-dialog');assert.ok(dialog2);
  dialog2.querySelector('textarea').value='Parcial de prueba';dialog2.querySelector('[data-partial-apply]').click();await apply;
  assert.equal(w.writes,1);assert.equal(w.db.payments.length,2);
  const approved=w.db.payments.find(p=>p.receiptReference==='4422').partialPaymentConfirmation;
  assert.equal(approved.amountCents,90000);assert.equal(approved.contractualCents,100000);assert.equal(approved.differenceCents,10000);assert.equal(approved.note,'Parcial de prueba');assert.equal(approved.actor,'admin');
 }finally{dom.window.close();}
});
test('retry verifies the original saved receipts without creating another payment',async()=>{
 const dom=boot(),w=dom.window,d=w.document;
 try{
  w.cloudApi=async()=>({revision:1,state:{...w.db,payments:[]}});
  w.wizardTest.review();d.getElementById('md-review-confirm').checked=true;await w.wizardTest.save();
  assert.equal(w.writes,1);assert.equal(w.db.payments.length,2);assert.equal(d.querySelector('[data-md-share-all]'),null);
  w.cloudApi=async()=>({revision:1,state:w.db});
  d.querySelector('[data-md-sync]').click();await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(w.writes,1);assert.equal(w.db.payments.length,2);assert.ok(d.querySelector('.md-result-banner'));
 }finally{dom.window.close();}
});

test('Importar Excel muestra el icono y agrega un borrador revisable sin guardar pagos',async()=>{
 const dom=boot(),w=dom.window,d=w.document;
 try{
  const input=d.getElementById('md-import-file');assert.ok(input);assert.match(input.parentElement.textContent,/Importar Excel/);assert.ok(d.querySelector('[data-md-import-template]'));
  w.readExcelRows=async()=>[{sheet:'Pagos',rows:[['Fecha','Monto (L)','Correlativo','Cliente'],['2026-11-20',1000,'9001','Ana'],['2026-11-21',1000,'9002','Ana']]}];
  Object.defineProperty(input,'files',{value:[{name:'pagos.xlsx',size:100}],configurable:true});
  await w.wizardTest.importFile(input);assert.equal(w.writes,0);assert.equal(w.db.payments.length,0);
  assert.match(d.querySelector('[data-md-import-status]').textContent,/2 abonos importados/);
  w.wizardTest.review();assert.equal(d.querySelectorAll('#md-review tbody tr').length,4);assert.equal(w.writes,0);
  d.getElementById('md-review-confirm').checked=true;await w.wizardTest.save();assert.equal(w.writes,1);assert.equal(w.db.payments.length,4);
 }finally{dom.window.close();}
});
test('un Excel con correlativo repetido conserva íntegro el borrador anterior',async()=>{
 const dom=boot(),w=dom.window,d=w.document;
 try{
  w.readExcelRows=async()=>[{sheet:'Pagos',rows:[['Fecha','Monto','Correlativo'],['2026-11-20',1000,'9001'],['2026-11-21',1000,'00004421']]}];
  const input=d.getElementById('md-import-file');Object.defineProperty(input,'files',{value:[{name:'pagos.xlsx',size:100}]});
  await w.wizardTest.importFile(input);assert.equal(w.writes,0);assert.match(d.querySelector('[data-md-import-status]').textContent,/repetido/);
  w.wizardTest.review();assert.equal(d.querySelectorAll('#md-review tbody tr').length,2);
 }finally{dom.window.close();}
});

test('Excel mixto guarda prima separada y abono mensual, incluso si el abono aparece antes en la hoja',async()=>{
 const dom=boot(),w=dom.window,d=w.document;
 try{
  w.db.sales[0].downPayment=3000;const financialBefore=JSON.parse(JSON.stringify(w.db));
  w.wizardTest.start({kind:'sale',saleId:'s1',saleIds:['s1'],clientId:'c1',residenceId:'r1',clientName:'Ana',lotLabel:'A-12',docs:[],snapshot:JSON.stringify(w.db),rows:[{id:'empty',date:'',amount:'',receiptRef:'',expanded:true}]});
  w.readExcelRows=async()=>[{sheet:'Pagos',rows:[['Fecha','Monto (L)','Correlativo','TIPO DE PAGO'],['2026-01-01',1000,'9002','ABONO'],['2026-01-01',3000,'9001','PRIMA']]}];
  const input=d.getElementById('md-import-file');Object.defineProperty(input,'files',{value:[{name:'primas-y-abonos.xlsx',size:100}]});
  await w.wizardTest.importFile(input);assert.equal(w.writes,0);
  w.wizardTest.review();assert.equal(d.querySelectorAll('#md-review tbody tr').length,2);assert.match(d.querySelector('#md-review tbody tr').textContent,/PRIMA/);
  d.getElementById('md-review-confirm').checked=true;await w.wizardTest.save();
  assert.equal(w.writes,1);assert.equal(w.db.payments.length,2);
  const prima=w.db.payments.find(p=>p.receiptReference==='9001'),abono=w.db.payments.find(p=>p.receiptReference==='9002');
  assert.equal(prima.paymentApplication,'prima');assert.equal(prima.concept,'Prima');assert.equal(prima.amount,3000);
  assert.notEqual(abono.paymentApplication,'prima');assert.equal(abono.amount,1000);
  assert.doesNotThrow(()=>validateNewMonthlyPayments(financialBefore,w.db,{partialActor:'admin'}));assert.equal(monthlyPaymentInfo(w.db,['l1']).primaRemainingCents,0);assert.equal(monthlyPaymentInfo(w.db,['l1']).remainingCents,600000);
 }finally{dom.window.close();}
});
test('tipo PRIMA con prima completa y tipo ABONO con prima pendiente bloquean revisión sin guardar',async()=>{
 for(const [down,type,message] of [[0,'PRIMA',/prima ya está completa/],[3000,'ABONO',/completa la prima/]]){
  const dom=boot(),w=dom.window,d=w.document;
  try{
   w.db.sales[0].downPayment=down;
   w.wizardTest.start({kind:'sale',saleId:'s1',saleIds:['s1'],clientId:'c1',residenceId:'r1',clientName:'Ana',lotLabel:'A-12',docs:[],snapshot:JSON.stringify(w.db),rows:[{id:'empty',date:'',amount:'',receiptRef:'',expanded:true}]});
   w.readExcelRows=async()=>[{sheet:'Pagos',rows:[['Fecha','Monto','Correlativo','TIPO DE PAGO'],['2026-01-01',1000,'9001',type]]}];
   const input=d.getElementById('md-import-file');Object.defineProperty(input,'files',{value:[{name:'pagos.xlsx',size:100}]});await w.wizardTest.importFile(input);
   w.wizardTest.review();assert.equal(w.writes,0);assert.equal(w.db.payments.length,0);assert.match(w.errors.at(-1),message);
  }finally{dom.window.close();}
 }
});

test('Excel con recibos atrasados presenta y guarda primera cuota en contrato sin cambiar fechas de recibos',async()=>{
 const dom=boot(),w=dom.window,d=w.document;
 try{
  w.db.sales[0].firstDueDate='2026-04-01';w.db.contractTexts=[{id:'D',saleId:'s1',status:'active',structured:{date:'2026-01-01',firstDueDate:'2026-04-01'}}];
  w.wizardTest.start({kind:'sale',saleId:'s1',saleIds:['s1'],clientId:'c1',residenceId:'r1',clientName:'Ana',lotLabel:'A-12',docs:[],snapshot:JSON.stringify(w.db),rows:[{id:'empty',date:'',amount:'',receiptRef:'',expanded:true}]});
  w.readExcelRows=async()=>[{sheet:'Pagos',rows:[['Fecha','Monto','Correlativo','TIPO DE PAGO'],['2026-03-01',1000,'9102','ABONO'],['2026-02-01',1000,'9101','ABONO']]}];
  const input=d.getElementById('md-import-file');Object.defineProperty(input,'files',{value:[{name:'atrasados.xlsx',size:100}]});await w.wizardTest.importFile(input);
  assert.equal(d.getElementById('md-align-first-due').checked,true);w.wizardTest.review();assert.match(d.getElementById('md-review').textContent,/2026-02-01/);assert.equal(w.writes,0);
  d.getElementById('md-review-confirm').checked=true;await w.wizardTest.save();assert.equal(w.writes,1);
  assert.equal(w.db.sales[0].firstDueDate,'2026-02-01');assert.equal(w.db.contractTexts[0].structured.firstDueDate,'2026-02-01');assert.equal(w.db.sales[0].date,'2026-01-01');
  assert.deepEqual(new Set(w.db.payments.map(p=>p.date)),new Set(['2026-02-01','2026-03-01']));
 }finally{dom.window.close();}
});

test('Excel muestra todas las tarjetas con PRIMA y ABONO numerados y guarda por revisión',async()=>{
 const dom=boot(),w=dom.window,d=w.document;
 try{
  w.db.sales[0].downPayment=3000;
  w.wizardTest.start({kind:'sale',saleId:'s1',saleIds:['s1'],clientId:'c1',residenceId:'r1',clientName:'Ana',lotLabel:'A-12',docs:[],snapshot:JSON.stringify(w.db),rows:[{id:'empty',date:'',amount:'',receiptRef:'',expanded:true}]});
  w.readExcelRows=async()=>[{sheet:'Pagos',rows:[['Fecha','Monto','Correlativo','TIPO DE PAGO'],['2026-03-01',1000,'9003','ABONO'],['2026-01-01',3000,'9001','PRIMA'],['2026-02-01',1000,'9002','ABONO']]}];
  const input=d.getElementById('md-import-file');Object.defineProperty(input,'files',{value:[{name:'pagos.xlsx',size:100}]});
  await w.wizardTest.importFile(input);
  assert.deepEqual([...d.querySelectorAll('[data-md-row]:not([hidden]) [data-md-row-label]')].map(x=>x.textContent),['PRIMA','ABONO 1','ABONO 2']);
  assert.equal(w.writes,0);
  assert.match(d.querySelector('[data-md-review]').textContent,/guardar todos/i);
  d.querySelector('[data-md-review]').click();
  assert.equal(d.querySelector('[data-md-save]').hidden,false);
  assert.match(d.querySelector('[data-md-save]').textContent,/Guardar todos/);
  d.getElementById('md-review-confirm').checked=true;await w.wizardTest.save();
  assert.equal(w.writes,1);assert.equal(w.db.payments.length,3);
  assert.equal(w.db.payments.find(p=>p.receiptReference==='9001').paymentApplication,'prima');
  assert.ok(d.querySelector('.md-result-banner'));
 }finally{dom.window.close();}
});
