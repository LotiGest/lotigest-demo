import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,boot,login,until,saved} from './test-ui.mjs';

test('Configuración guarda los nombres de la residencial y del recibo',async()=>{
 const server=await setup(),app=boot(server);
 try{
  await login(app,server);
  app.click('[data-page=settings]');
  await until(()=>app.d.querySelector('#lg-brand-save-names'));
  const rid=app.d.querySelector('#lg-brand-residence').value;
  app.input('#lg-brand-company-name','Lotificadora Prueba');
  app.input('#lg-brand-residence-name','Residencial Prueba');
  app.input('#lg-brand-receipt-title','Comprobante de abono');
  app.click('#lg-brand-save-names');
  await saved(app);
  const {state}=await server.read();
  assert.equal(state.company.receiptTitles[rid],'COMPROBANTE DE ABONO');
  assert.equal(state.residences.find(r=>r.id===rid).companyName,'LOTIFICADORA PRUEBA');
  assert.equal(state.residences.find(r=>r.id===rid).name,'RESIDENCIAL PRUEBA');
 }finally{app.close();}
});
