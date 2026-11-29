import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,boot,login,saved,until} from './test-ui.mjs';
import {mixedOwnerFixture} from '../../tests/mixed-owner-fixture.mjs';
import {contractOwnerPaymentRows} from '../../contract-owner-payments.mjs';

test('Editar contrato guarda y recupera el nuevo solar con todas las primas y abonos históricos',async()=>{
 const server=await setup();let app=boot(server);
 try{
  await login(app,server);
  const initial=await server.read(),rid=initial.state.currentResidence;
  const mixed=mixedOwnerFixture(rid);mixed.lots.push({id:'NEW-SOLAR',residenceId:rid,stage:1,block:'B',sourceNumber:'7',area:150,price:600000,status:'available'});
  const state={...initial.state,...mixed,company:initial.state.company,residences:initial.state.residences};
  const response=await server.write({state,revision:initial.revision,mutation:crypto.randomUUID()});assert.equal(response.status,200,await response.text());
  app.close();app=boot(server);await saved(app);
  app.click('[data-page="contracts"]');app.click('[data-contract-edit="CM-QA-0"]');
  let confirmations=0;app.w.lotigestConfirmAdminPin=async()=>{confirmations++;};
  const form=app.d.getElementById('contract-manage-edit');assert.ok(form);
  app.change('#contract-manage-edit [name=relocationStage]','1');
  app.change('#contract-manage-edit [name=relocationBlock]','B');
  app.submit('#contract-manage-edit',{relocationLotId:'NEW-SOLAR',termsReason:'Solar equivocado',termsPin:'1234'});
  await until(()=>!app.d.getElementById('contract-manage-edit'),'contrato guardado');await saved(app);
  const after=(await server.read()).state;
  assert.equal(confirmations,1);assert.equal(after.sales[0].lotId,'NEW-SOLAR');
  assert.equal(after.ownerPayments.length,5);assert.equal(after.payments.length,0);
  assert.deepEqual(contractOwnerPaymentRows(after),contractOwnerPaymentRows(state));
  assert.equal(after.ownerPayments[0].allocations[0].references[1].lotId,mixed.lots[1].id);
  app.close();app=boot(server);await saved(app);
  app.click('[data-page="contracts"]');app.click('[data-contract-edit="CM-QA-0"]');
  assert.equal(app.d.querySelector('#contract-manage-edit [name=relocationLotId]').value,'NEW-SOLAR');
  assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});
