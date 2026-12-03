import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,boot,login,saved,until} from './test-ui.mjs';
import {mixedOwnerFixture} from '../../tests/mixed-owner-fixture.mjs';
test('importar fechas históricas guarda primera cuota por contrato y conserva fechas de recibos en el servidor',async()=>{
 const server=await setup();let app=boot(server);
 try{
  await login(app,server);const initial=await server.read(),rid=initial.state.currentResidence,mixed=mixedOwnerFixture(rid);
  mixed.ownerPayments=[];mixed.ownershipStatements=[];
  for(const sale of mixed.sales){sale.price=84000;sale.downPayment=0;}
  for(const doc of mixed.contractTexts){doc.structured.price=84000;doc.structured.down=0;}
  const state={...initial.state,...mixed,company:initial.state.company,residences:initial.state.residences};
  const r=await server.write({state,revision:initial.revision,mutation:crypto.randomUUID()});assert.equal(r.status,200,await r.text());app.close();
  app=boot(server,null,{},html=>html.replace('async function mdStartSale(saleId){','window.__openDailyTest=mdStartSale;async function mdStartSale(saleId){'));await saved(app);
  await app.w.__openDailyTest(mixed.sales[0].id);
  app.w.readExcelRows=async()=>[{sheet:'Pagos',rows:[['Fecha','Monto','Correlativo','TIPO DE PAGO'],['2026-03-01',2000,'9902','ABONO'],['2026-02-01',2000,'9901','ABONO']]}];
  const input=app.d.getElementById('md-import-file');Object.defineProperty(input,'files',{value:[{name:'diarios.xlsx',size:100}]});input.dispatchEvent(new app.w.Event('change',{bubbles:true}));
  await until(()=>app.d.querySelector('[data-md-import-status]').textContent.includes('2 abonos importados'),'Excel leído');
  app.click('[data-md-review]');assert.match(app.d.getElementById('md-review').textContent,/2026-02-01/);app.d.getElementById('md-review-confirm').checked=true;app.click('[data-md-save]');
  await until(()=>app.d.querySelector('.md-result-banner'),'guardado confirmado');await saved(app);
  const after=(await server.read()).state;assert.equal(after.payments.length,4);
  for(const sale of after.sales){assert.equal(sale.firstDueDate,'2026-02-01');assert.equal(sale.date,'2025-11-06');}
  for(const doc of after.contractTexts)assert.equal(doc.structured.firstDueDate,'2026-02-01');
  assert.deepEqual(new Set(after.payments.map(p=>p.date)),new Set(['2026-02-01','2026-03-01']));
  assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});
