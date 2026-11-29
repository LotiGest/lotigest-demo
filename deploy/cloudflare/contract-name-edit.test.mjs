import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setup,boot,login,saved,until} from './test-ui.mjs';
import {mixedOwnerFixture} from '../../tests/mixed-owner-fixture.mjs';
const source=readFileSync(new URL('./contract-intake-ui.js',import.meta.url),'utf8');
const correct=new Function(source.slice(source.indexOf('function contractCorrectClientName('),source.indexOf('function contractManageEditOpen('))+';return contractCorrectClientName;')();
test('corregir nombre conserva el mismo cliente, solares, primas, abonos y documentos originales',()=>{
 const s=mixedOwnerFixture(),original=structuredClone(s);s.clients.push({id:'OTHER',name:'OTRA PERSONA'});
 s.payments.push({id:'P',saleId:s.sales[0].id,amount:100,date:'2026-09-01',receiptInfo:{clientName:'ANTERIOR'}});
 s.historicalPayments.push({id:'HP',clientId:'C-QA',clientName:'ANTERIOR',sourceRaw:{name:'ANTERIOR'}});
 correct(s,'C-QA','  NOMBRE   CORREGIDO  ','ADMIN');
 assert.equal(s.clients[0].name,'NOMBRE CORREGIDO');assert.equal(s.clients[1].name,'OTRA PERSONA');
 assert.ok(s.contractTexts.every(d=>d.structured.name==='NOMBRE CORREGIDO'));
 assert.equal(s.ownerPayments[0].clientName,'NOMBRE CORREGIDO');
 assert.equal(s.payments[0].receiptInfo.clientName,'NOMBRE CORREGIDO');
 assert.equal(s.historicalPayments[0].sourceRaw.name,'ANTERIOR');
 assert.deepEqual(s.sales,original.sales);assert.deepEqual(s.lots,original.lots);
 for(const [i,p] of s.ownerPayments.entries())for(const key of ['id','amountCents','date','receiptReference','allocations'])assert.deepEqual(p[key],original.ownerPayments[i][key]);
 const before=JSON.stringify(s);assert.throws(()=>correct(s,'C-QA',' ','ADMIN'));assert.equal(JSON.stringify(s),before);
});
test('el lápiz permite corregir el nombre, guardarlo y verlo al reabrir Editar contrato',async()=>{
 const server=await setup();let app=boot(server);
 try{
  await login(app,server);const initial=await server.read(),rid=initial.state.currentResidence;
  const state={...initial.state,...mixedOwnerFixture(rid),company:initial.state.company,residences:initial.state.residences};
  const response=await server.write({state,revision:initial.revision,mutation:crypto.randomUUID()});assert.equal(response.status,200,await response.text());
  app.close();app=boot(server);await saved(app);app.click('[data-page="contracts"]');app.click('[data-contract-edit="CM-QA-0"]');
  const input=app.d.getElementById('contract-client-name');assert.equal(input.disabled,true);
  app.click('[data-contract-name-edit]');assert.equal(input.disabled,false);assert.equal(app.d.getElementById('contract-name-field').hidden,false);
  app.submit('#contract-manage-edit',{clientName:'NOMBRE CORREGIDO',clientNameScope:'client'});
  await until(()=>!app.d.getElementById('contract-manage-edit'),'nombre guardado');await saved(app);
  const after=(await server.read()).state;assert.equal(after.clients[0].name,'NOMBRE CORREGIDO');assert.equal(after.ownerPayments.length,5);assert.equal(after.clients[0].nameEditHistory.length,1);
  app.close();app=boot(server);await saved(app);app.click('[data-page="contracts"]');app.click('[data-contract-edit="CM-QA-0"]');
  assert.equal(app.d.getElementById('contract-client-name').value,'NOMBRE CORREGIDO');assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});

test('corregir solo un contrato separa a su titular y conserva al otro cliente con sus pagos',()=>{
 const separate=new Function('crypto',source.slice(source.indexOf('function contractCorrectClientName('),source.indexOf('function contractManageEditOpen('))+';return contractCorrectContractName;')(crypto);
 const s=mixedOwnerFixture();s.ownerPayments=[];s.ownershipStatements=[];
 s.payments=[{id:'P1',saleId:s.sales[0].id,amount:100,date:'2026-09-01',receiptInfo:{clientName:s.clients[0].name}},{id:'P2',saleId:s.sales[1].id,amount:200,date:'2026-09-02',receiptInfo:{clientName:s.clients[0].name}}];
 const other=structuredClone({doc:s.contractTexts[1],sale:s.sales[1],lot:s.lots[1],payment:s.payments[1],client:s.clients[0]});
 separate(s,s.contractTexts[0].id,'OTRA PERSONA','ADMIN');
 assert.equal(s.clients.length,2);assert.equal(s.clients[1].name,'OTRA PERSONA');assert.equal(s.contractTexts[0].clientId,s.clients[1].id);assert.equal(s.sales[0].clientId,s.clients[1].id);assert.equal(s.lots[0].ownerClientId,s.clients[1].id);
 assert.equal(s.payments[0].receiptInfo.clientName,'OTRA PERSONA');assert.equal(s.payments[0].amount,100);
 assert.deepEqual({doc:s.contractTexts[1],sale:s.sales[1],lot:s.lots[1],payment:s.payments[1],client:s.clients[0]},other);
 const shared=mixedOwnerFixture(),before=JSON.stringify(shared);assert.throws(()=>separate(shared,shared.contractTexts[0].id,'OTRA PERSONA','ADMIN'),/comparte/);assert.equal(JSON.stringify(shared),before);
});

test('el formulario separa solo el contrato seleccionado por defecto y lo guarda en el servidor',async()=>{
 const server=await setup();let app=boot(server);
 try{
  await login(app,server);const initial=await server.read(),rid=initial.state.currentResidence,mixed=mixedOwnerFixture(rid);mixed.ownerPayments=[];mixed.ownershipStatements=[];
  const state={...initial.state,...mixed,company:initial.state.company,residences:initial.state.residences};
  const r=await server.write({state,revision:initial.revision,mutation:crypto.randomUUID()});assert.equal(r.status,200,await r.text());
  app.close();app=boot(server);await saved(app);app.click('[data-page="contracts"]');app.click('[data-contract-edit="CM-QA-0"]');app.click('[data-contract-name-edit]');
  assert.equal(app.d.getElementById('contract-name-scope').value,'contract');
  app.submit('#contract-manage-edit',{clientName:'JOSEFA PRUEBA'});await until(()=>!app.d.getElementById('contract-manage-edit'),'titular separado');await saved(app);
  const after=(await server.read()).state,first=after.contractTexts[0],second=after.contractTexts[1];
  assert.notEqual(first.clientId,second.clientId);assert.equal(second.clientId,state.clients[0].id);
  assert.equal(after.clients.find(c=>c.id===first.clientId).name,'JOSEFA PRUEBA');assert.equal(after.clients.find(c=>c.id===second.clientId).name,'CLIENTE FICTICIO');
  assert.equal(after.sales[0].clientId,first.clientId);assert.equal(after.sales[1].clientId,second.clientId);assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});
