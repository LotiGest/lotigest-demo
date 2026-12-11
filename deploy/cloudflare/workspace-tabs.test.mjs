import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {setup,boot,login,saved,until} from './test-ui.mjs';

test('Abonos, Abonos varios y Contratos conservan borradores independientes por cliente',async()=>{
 const server=await setup();
 let app=boot(server);
 const clickLabel=(selector,label)=>{
  const button=[...app.d.querySelectorAll(selector)].find(el=>el.textContent===label);
  assert.ok(button,label);
  button.click();
 };
 const tab=label=>clickLabel('[data-workspace-tab]',label);
 const add=label=>{
  app.click('.lg-workspace-add');
  clickLabel('.lg-workspace-menu button',label);
 };
 try{
  await login(app,server);
  const customers=[];
  for(const [i,name] of ['ANA TABULADA','MARTA TABULADA'].entries()){
   const lotId='TABS-00'+(i+1);
   app.click('[data-page=clients]');app.click('[data-action=new-client]');
   app.submit('#modal-form',{name,identity:'080119900020'+i,phone:'99999999'});await saved(app);
   const client=(await server.read()).state.clients.find(row=>row.name===name);
   app.click('[data-page=lots]');app.click('[data-action=new-lot]');
   app.submit('#modal-form',{id:lotId,block:'QA',areaMode:'manual',area:'250',price:'100000',status:'available'});await saved(app);
   app.click('[data-page=sales]');app.click('[data-action=new-sale]');
   app.submit('#modal-form',{clientId:client.id,lotId,type:'credit',downPayment:'10000',months:'12',date:'2026-01-15'});await saved(app);
   customers.push((await server.read()).state.sales.find(sale=>sale.lotId===lotId));
  }
  const initial=await server.read();
  initial.state.contractTexts=customers.map((sale,i)=>({
   id:'CT-TABS-'+i,number:'CM-000'+(i+1),status:'active',saleId:sale.id,lotId:sale.lotId,clientId:sale.clientId,
   residenceId:initial.state.lots.find(lot=>lot.id===sale.lotId).residenceId
  }));
  const seed=await server.write({state:initial.state,revision:initial.revision,mutation:randomUUID()});
  assert.equal(seed.status,200);
  app.close();app=boot(server);await login(app,server);
  const [ana,marta]=customers;
  const writes=server.writes;
  add('Nuevo abono');
  await until(()=>app.d.querySelector('#owner-payment-search,#multi-payment-search'),'buscador de abonos');
  if(app.d.querySelector('#owner-payment-search')){
   app.input('#owner-payment-search','ANA TABULADA');
   app.click('[data-action=owner-payment-person][data-id="'+ana.clientId+'"]');
  }
  app.input('#multi-payment-search','ANA TABULADA');
  app.click('[data-action=multi-payment-add][data-id="'+ana.id+'"]');
  app.click('[data-qc-amount=quota]');
  app.input('[name=receiptRef]','93601');
  const amount=Number(app.d.querySelector('[data-payment-amount]').value);
  assert.ok(amount>0);

  add('Nuevos abonos varios');
  assert.ok(app.d.querySelector('[data-md-shortcut-sale="'+marta.id+'"]'),
   [app.d.querySelector('#toast-root').textContent,app.d.querySelector('#modal-root').textContent.slice(0,650)].join(' / '));
  app.click('[data-md-shortcut-sale="'+marta.id+'"]');
  await until(()=>app.d.querySelector('#md-abonos-form'),'formulario de Marta');
  app.input('[data-md-field=date]','210126');
  app.input('[data-md-field=amount]','12000');
  app.input('[data-md-field=receiptRef]','93601');
  add('Nuevos abonos varios');
  app.click('[data-md-shortcut-sale="'+ana.id+'"]');
  await until(()=>app.d.querySelector('[data-md-field=amount]'),'abonos varios de Ana');
  app.input('[data-md-field=amount]','22000');
  tab('Abonos varios · MARTA TABULADA');
  assert.equal(app.d.querySelector('[data-md-field=receiptRef]').value,'93601');
  assert.equal(Number(app.d.querySelector('[data-md-field=amount]').value.replaceAll(',','')),12000);
  const closeAna='[aria-label="Cerrar Abonos varios · ANA TABULADA"]';
  app.click(closeAna);
  assert.ok(app.d.querySelector(closeAna),'cancelar el cierre conserva el borrador');
  app.w.confirm=()=>true;
  app.click(closeAna);
  app.w.confirm=()=>false;
  assert.equal(app.d.querySelector(closeAna),null);
  // The top-bar shortcut must park pending payments rather than replace them.
  app.click('[data-ct-new-contract]');
  assert.equal(app.d.querySelector('.lg-nav .active').dataset.page,'contracts');
  assert.ok(app.d.querySelector('#contract-intake-form'));
  app.click('#modal-root .modal-close');
  assert.equal(app.d.querySelector('#md-abonos-form,#multi-payment-form'),null);
  assert.equal(server.writes,writes);

  tab('Abonos · ANA TABULADA');
  assert.equal(app.d.querySelector('[name=receiptRef]').value,'93601');
  assert.equal(Number(app.d.querySelector('[data-payment-amount]').value),amount);
  app.click('.pm-save');
  if(app.d.querySelector('.lg-partial-dialog'))app.click('[data-partial-apply]');
  await saved(app);

  // El abono de Ana puede quedar guardado mientras el de Marta sigue abierto.
  app.click('.modal-close[data-action=close-modal]');
  tab('Abonos varios · MARTA TABULADA');
  assert.equal(app.d.querySelector('[data-md-field=receiptRef]').value,'93601');
  assert.equal(Number(app.d.querySelector('[data-md-field=amount]').value.replaceAll(',','')),12000);
  app.click('[data-md-review]');
  assert.match(app.d.querySelector('[data-md-error]').textContent,/93601/);
  app.input('[data-md-field=receiptRef]','93602');
  app.click('[data-md-review]');
  app.d.querySelector('#md-review-confirm').checked=true;
  app.click('[data-md-save]');
  await until(()=>app.d.querySelector('.md-result-banner'),'abono de Marta guardado');
  const receipts=(await server.read()).state.payments;
  assert.deepEqual(receipts.filter(p=>['93601','93602'].includes(p.receiptReference))
   .map(p=>[p.receiptReference,p.saleId,p.amount]).sort(),[['93601',ana.id,amount],['93602',marta.id,12000]]);
  assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});
