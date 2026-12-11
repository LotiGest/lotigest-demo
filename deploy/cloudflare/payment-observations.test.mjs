import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeReceiptCorrelativo} from '../../owner-payments.mjs';
import {setup,boot,login,saved,until} from './test-ui.mjs';

test('las observaciones agrupan recibos conjuntos y comparan el saldo histórico completo',()=>{
 const source=readFileSync(new URL('./payment-observations-ui.js',import.meta.url),'utf8').split('(function installPaymentObservations')[0];
 const observe=new Function(source+';return paymentObservationRows;')();
 const part={groupId:'G',receiptReference:'AB0001',amount:300,date:'2026-09-01',receiptInfo:{after:1000}};
 const state={
  sales:['1','2'].map(id=>({id,lotId:id,clientId:'C',type:'credit',monthlyAgreed:200})),
  lots:['1','2'].map(id=>({id,residenceId:'R',block:'A',number:id})),
  clients:[{id:'C',name:'Cliente de prueba'}],
  payments:[{...part,id:'P1',saleId:'1'},{...part,id:'P2',saleId:'2'}],
  paymentObservationEvidence:[{id:'sale:G',residenceId:'R',clientId:'C',refKey:'AB1',before:260000,amount:60000,after:199000}]
 };
 const result=observe(state,'R',normalizeReceiptCorrelativo);
 assert.equal(result.receipts.size,1);
 assert.deepEqual(result.rows.map(row=>row.type).sort(),['balance','prefix','quota']);
 assert.equal(result.rows.find(row=>row.type==='balance').comparison.system,200000);
 assert.equal(result.rows.find(row=>row.type==='balance').comparison.expected,200000);
 state.payments.push({...part,id:'P3',saleId:'1',groupId:'G2',receiptReference:'ab1'});
 assert.equal(observe(state,'R',normalizeReceiptCorrelativo).rows.filter(row=>row.type==='folio').length,2);
});

test('observaciones muestra nuevos abonos, permite comparar con el PDF y conserva la revisión',async()=>{
 const server=await setup(),app=boot(server);
 try{
  await login(app,server);
  app.click('[data-page=observations]');
  assert.match(app.d.querySelector('#obs-list').textContent,/No hay observaciones/);
  app.click('[data-page=clients]');app.click('[data-action=new-client]');
  app.submit('#modal-form',{name:'CLIENTE OBSERVACIONES',identity:'0801199901791',phone:'99999999'});await saved(app);
  const client=(await server.read()).state.clients[0];
  app.click('[data-page=lots]');app.click('[data-action=new-lot]');
  app.submit('#modal-form',{id:'OBS-001',block:'QA',areaMode:'manual',area:'250',price:'100000',status:'available'});await saved(app);
  app.click('[data-page=sales]');app.click('[data-action=new-sale]');
  app.submit('#modal-form',{clientId:client.id,lotId:'OBS-001',type:'credit',downPayment:'10000',months:'12',date:'2026-01-15'});await saved(app);
  const sale=(await server.read()).state.sales[0];
  app.click('[data-page=payments]');
  if(app.d.querySelector('#owner-payment-search'))app.click('[data-action=owner-payment-person][data-id="'+client.id+'"]');
  app.click('[data-action=multi-payment-add][data-id="'+sale.id+'"]');
  app.input('#pm-amount-slot .pm-currency-visible','9000');app.input('[name=receiptRef]','AB8001');
  app.click('[data-pm-batch-continue]');
  await saved(app);
  app.click('[data-page=observations]');
  assert.match(app.d.querySelector('#obs-list').textContent,/Cuota superior a la pactada/);
  assert.match(app.d.querySelector('#obs-list').textContent,/AB8001.*Informativo/s);
  app.input('#obs-search','ab0008001');
  assert.equal(app.d.querySelectorAll('#obs-list tbody tr').length,2);
  app.click('[data-observation=evidence]');
  app.submit('#observation-evidence-form',{ref:'AB8001',before:'90000',amount:'9000',after:'79900'});
  await until(()=>app.d.querySelector('#obs-detail')?.textContent.includes('Diferencia de saldos'),'detalle del PDF');
  await saved(app);
  assert.match(app.d.querySelector('#obs-detail').textContent,/1,100\.00/);
  app.click('[data-observation=history]');
  assert.ok(app.d.querySelector('.pm-history-layer'));
  app.click('[data-pm-history-close]');
  app.click('[data-observation=review]');
  await saved(app);
  app.change('#obs-filter','reviewed');
  assert.match(app.d.querySelector('#obs-list').textContent,/Revisado/);
  const stored=(await server.read()).state;
  assert.equal(stored.paymentObservationEvidence.length,1);
  assert.equal(stored.paymentObservationReviews.length,1);
  assert.equal(stored.payments.filter(row=>row.receiptReference==='AB8001').length,1);
  assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});
