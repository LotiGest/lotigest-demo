import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,boot,login,saved,until} from './test-ui.mjs';
test('edita cuota mayor, conserva precio y pagos, vuelve a automática y valida en servidor',async()=>{
 const server=await setup();let app=boot(server);
 try{
  await login(app,server);const snapshot=await server.read(),s=snapshot.state,rid=s.currentResidence||s.residences[0].id;
  s.clients.push({id:'AG-C',name:'CLIENTE ACUERDO FICTICIO',identity:'0801199900031'});
  s.lots.push({id:'AG-L',residenceId:rid,stage:1,block:'A',sourceNumber:'1',area:200,status:'sold',ownerClientId:'AG-C'});
  s.sales.push({id:'AG-S',clientId:'AG-C',lotId:'AG-L',type:'credit',price:250000,downPayment:30000,months:60,date:'2026-01-01',firstDueDate:'2026-02-01'});
  s.payments.push({id:'AG-P',saleId:'AG-S',amount:30000,date:'2026-01-01',concept:'Prima',method:'Efectivo'});
  s.contractTexts??=[];s.contractTexts.push({id:'AG-D',clientId:'AG-C',lotId:'AG-L',saleId:'AG-S',residenceId:rid,format:'manual',status:'active',structured:{price:250000,down:30000,months:60,date:'2026-01-01',firstDueDate:'2026-02-01'},pages:[]});
  const r=await server.write({state:s,revision:snapshot.revision,mutation:crypto.randomUUID()});assert.equal(r.status,200,await r.text());
  app.close();app=boot(server,undefined,{},html=>html.replace('function contractManageEditOpen(id){','window.__qaAgreementEdit=contractManageEditOpen;function contractManageEditOpen(id){'));
  await until(()=>app.d.querySelector('[data-page=contracts]'));await saved(app);app.click('[data-page=contracts]');
  app.w.__qaAgreementEdit('AG-D');
  assert.equal(app.d.querySelectorAll('[name=monthlyAgreed]').length,1);
  assert.equal(app.d.querySelector('[name=monthlyAgreed]').readOnly,true);
  assert.match(app.d.querySelector('[data-contract-edit-auto]').textContent,/3,666.67/);
  app.click('[data-contract-monthly-edit]');assert.equal(app.d.querySelector('[name=monthlyAgreed]').readOnly,false);
  app.input('[name=monthlyAgreed]','4000');
  app.submit('#contract-manage-edit',{termsReason:'Cuota mayor acordada por el cliente'});
  await saved(app);let stored=(await server.read()).state;
  assert.equal(stored.sales.find(x=>x.id==='AG-S').monthlyAgreed,4000);
  assert.equal(stored.contractTexts.find(x=>x.id==='AG-D').structured.monthlyAgreed,4000);
  assert.equal(stored.sales.find(x=>x.id==='AG-S').price,250000);
  assert.deepEqual(stored.payments,s.payments);
  app.w.__qaAgreementEdit('AG-D');app.click('[data-contract-monthly-auto]');
  assert.equal(app.d.querySelector('[name=monthlyAgreed]').value,'');
  app.submit('#contract-manage-edit',{termsReason:'Volver a cuota automática'});await saved(app);
  const current=await server.read();stored=current.state;
  assert.equal(stored.sales.find(x=>x.id==='AG-S').monthlyAgreed,null);
  assert.equal(stored.contractTexts.find(x=>x.id==='AG-D').structured.monthlyCalculated,3666.67);
  stored.sales.find(x=>x.id==='AG-S').monthlyAgreed=3000;
  const invalid=await server.write({state:stored,revision:current.revision,mutation:crypto.randomUUID()});assert.equal(invalid.status,400);
  assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});
