import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {setup,boot,login,until,saved} from './test-ui.mjs';
import {mixedOwnerFixture} from '../../tests/mixed-owner-fixture.mjs';
test('unir compras de fechas distintas conserva contratos y recibos, divide 6000 como 2500/3500 y separa mora por solar',async()=>{
 const server=await setup();let app=boot(server);
 try{
  await login(app,server);const initial=await server.read(),mixed=mixedOwnerFixture(initial.state.currentResidence);
  mixed.ownerPayments=[];mixed.ownershipStatements=[];
  mixed.sales.forEach((s,i)=>{Object.assign(s,{price:i?30000:20000,downPayment:0,months:10,date:i?'2026-03-01':'2026-01-01',firstDueDate:i?'2026-04-01':'2026-02-01'});const d=mixed.contractTexts[i];delete d.voidedAt;delete d.reactivationHistory;Object.assign(d.structured,{price:s.price,down:0,months:10,date:s.date,firstDueDate:s.firstDueDate});});
  const next={...initial.state};for(const key of ['clients','lots','sales','contractTexts'])next[key]=[...(next[key]||[]),...mixed[key]];
  const seed=await server.write({state:next,revision:initial.revision,mutation:randomUUID()});assert.equal(seed.status,200,await seed.text());app.close();app=boot(server);await login(app,server);
  const open=async()=>{app.click('[data-page=payments]');await until(()=>app.d.querySelector('#multi-payment-form,#owner-payment-search'));if(app.d.querySelector('#owner-payment-search')){app.input('#owner-payment-search','CLIENTE FICTICIO');app.click('[data-action=owner-payment-person][data-id="C-QA"]');}app.d.querySelector('[data-pm-purchase="V-QA-0"]')?.click();assert.deepEqual(server.errors,[],app.d.querySelector('#modal-root')?.textContent);assert.ok(app.d.querySelector('#multi-payment-form'),app.d.querySelector('#modal-root')?.textContent+' '+app.d.querySelector('#toast-root')?.textContent);await until(()=>app.d.querySelector('#multi-payment-form'),'payment form after selecting owner');app.input('#multi-payment-search','CLIENTE FICTICIO');app.click('[data-action=multi-payment-add][data-id="V-QA-0"]');await until(()=>app.d.querySelector('[data-purchase-group-open]'));};
  await open();assert.equal(app.d.querySelectorAll('[data-pm-assigned-lot]').length,1);
  const before=await server.read(),writes=server.writes;
  app.click('[data-purchase-group-open]');assert.equal(server.writes,writes);
  assert.equal(app.d.querySelectorAll('#purchase-group-form input:checked').length,1);
  app.d.querySelector('#purchase-group-form [value="V-QA-1"]').checked=true;app.submit('#purchase-group-form');
  await until(()=>app.d.querySelectorAll('[data-pm-assigned-lot]').length===2,'both lots selected');await saved(app);
  const joined=await server.read();assert.deepEqual(joined.state.payments,before.state.payments);assert.deepEqual(joined.state.contractTexts,before.state.contractTexts);
  const credits=joined.state.sales.filter(s=>s.clientId==='C-QA');assert.equal(new Set(credits.map(s=>s.paymentPurchaseGroup)).size,1);assert.ok(credits[0].paymentPurchaseGroup);
  assert.equal(app.d.querySelectorAll('.pm-solar-arrears [data-arrears-sale]').length,2);
  app.input('#pm-client-total','6000');assert.deepEqual([...app.d.querySelectorAll('[data-payment-amount]')].map(n=>Number(n.value)),[2500,3500]);
  assert.equal(app.d.querySelectorAll('[data-balance-sale]').length,2);
  assert.match(app.d.querySelector('[data-balance-sale="V-QA-0"]').textContent,/20,000.00.*2,500.00.*17,500.00/);
  assert.match(app.d.querySelector('[data-balance-sale="V-QA-1"]').textContent,/30,000.00.*3,500.00.*26,500.00/);
  assert.match(app.d.querySelector('#pm-lot-balances').textContent,/Saldo restante total.*44,000.00/);
  app.input('#pm-client-total','5000');assert.match(app.d.querySelector('[data-balance-sale="V-QA-0"]').textContent,/18,000.00/);
  app.input('#pm-client-total','6000');
  app.input('[name=receiptRef]','999113');app.submit('#multi-payment-form');
  await until(async()=>((await server.read()).state.payments||[]).some(p=>p.receiptReference==='999113'),'joint receipt');await saved(app);
  const paid=await server.read(),rows=paid.state.payments.filter(p=>p.receiptReference==='999113');assert.equal(rows.length,2);assert.equal(new Set(rows.map(p=>p.groupId)).size,1);assert.deepEqual(rows.map(p=>p.amount).sort((a,b)=>a-b),[2500,3500]);
  app.click('[data-action=close-modal]');app.click('[data-page=mora]');assert.equal(app.d.querySelectorAll('[data-mora-solar]').length,2);for(const id of ['L-QA-12','L-QA-13'])assert.match(app.d.querySelector('[data-mora-solar="'+id+'"]').textContent,/cuota\(s\) vencida/);
  await open();app.click('[data-purchase-group-open]');app.click('[data-purchase-group-separate]');await until(()=>app.d.querySelectorAll('[data-pm-assigned-lot]').length===1,'separate original dates');await saved(app);
  const separated=await server.read();assert.deepEqual(separated.state.payments,paid.state.payments);assert.deepEqual(separated.state.sales.filter(s=>s.clientId==='C-QA').map(s=>s.date),['2026-01-01','2026-03-01']);assert.ok(separated.state.sales.filter(s=>s.clientId==='C-QA').every(s=>!s.paymentPurchaseGroup));assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});
