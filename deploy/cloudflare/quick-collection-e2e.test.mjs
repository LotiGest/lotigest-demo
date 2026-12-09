import test from 'node:test';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {setup,boot,login,saved,until} from './test-ui.mjs';
test('cobro real: cuota, guardado único, recibo y siguiente cliente sin duplicar',async()=>{
 const server=await setup(),app=boot(server,undefined,{},html=>html.replace("const desktop=matchMedia('(min-width:901px)');","const desktop={matches:true,addEventListener(){}};"));
 try{
  await login(app,server);
  app.click('[data-page=clients]');app.click('[data-action=new-client]');
  app.submit('#modal-form',{name:'CLIENTE COBRO RAPIDO',identity:'0801199900001',phone:'99999999'});await saved(app);
  const client=(await server.read()).state.clients[0];
  app.click('[data-page=lots]');app.click('[data-action=new-lot]');
  app.submit('#modal-form',{id:'COBRO-001',block:'QA',areaMode:'manual',area:'250',price:'100000',status:'available'});await saved(app);
  app.click('[data-page=sales]');app.click('[data-action=new-sale]');
  app.submit('#modal-form',{clientId:client.id,lotId:'COBRO-001',type:'credit',downPayment:'10000',months:'12',date:'2026-01-15'});await saved(app);
  const sale=(await server.read()).state.sales[0];
  app.click('[data-page=payments]');app.click('[data-action=payment-options]');
  if(app.d.querySelector('#owner-payment-search')){app.input('#owner-payment-search','CLIENTE COBRO RAPIDO');app.click('[data-action=owner-payment-person]');}
  app.click('[data-action=multi-payment-add][data-id="'+sale.id+'"]');
  assert.ok(app.d.querySelector('.qc-payment'));
  app.click('[data-qc-amount=quota]');
  const amount=Number(app.d.querySelector('[data-payment-amount]').value);assert.ok(amount>0);
  app.input('[name=receiptRef]','91001');
  if(process.env.QA_CAPTURE_DIR)writeFileSync(process.env.QA_CAPTURE_DIR+'/quick-form.html',app.dom.serialize().replace(/<script[\s\S]*?<\/script>/g,''));
  assert.equal(app.d.querySelector('#multi-payment-form').checkValidity(),true,JSON.stringify([...app.d.querySelectorAll('#multi-payment-form :invalid')].map(e=>({name:e.name,value:e.value,message:e.validationMessage}))));
  app.click('.pm-save');
  if(app.d.querySelector('.lg-partial-dialog'))app.click('[data-partial-apply]');
  await saved(app);await until(()=>app.d.querySelector('.qc-saved'),app.d.querySelector('#modal-root')?.textContent.slice(-1400));
  const snapshot=(await server.read()).state,receipt=snapshot.payments.find(p=>p.receiptReference==='91001');
  assert.ok(receipt);assert.equal(receipt.amount,amount);
  assert.equal(app.d.querySelector('#qc-saved-status').dataset.confirmed,'true');
  assert.ok(app.d.querySelector('.qc-receipt-preview'));
  assert.equal(app.d.querySelector('[data-qc-print-next]').textContent,'Imprimir y buscar siguiente cliente');
  if(process.env.QA_CAPTURE_DIR)writeFileSync(process.env.QA_CAPTURE_DIR+'/quick-saved.html',app.dom.serialize().replace(/<script[\s\S]*?<\/script>/g,''));
  let pdf;app.w.URL.createObjectURL=blob=>{pdf=blob;return 'blob:print';};
  app.click('[data-lg-print-receipt]:not([data-qc-print-next])');assert.ok(pdf);
  assert.ok(app.d.querySelector('.qc-saved'),'La impresión normal conserva el recibo');
  assert.equal((await server.read()).state.payments.length,snapshot.payments.length);
  app.click('[data-qc-print-next]');assert.ok(pdf);assert.ok(app.d.querySelector('#owner-payment-search,#multi-payment-search'));
  assert.equal((await server.read()).state.payments.length,snapshot.payments.length);
  assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});
