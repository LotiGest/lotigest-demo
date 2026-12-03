import test from 'node:test';
import assert from 'node:assert/strict';
import {splitClientPayment} from '../monthly-payment-rules.mjs';
const state=()=>({clients:[{id:'C'}],lots:[{id:'L1',residenceId:'R'},{id:'L2',residenceId:'R'}],sales:[{id:'S1',lotId:'L1',clientId:'C',type:'credit',date:'2026-01-01',price:20000,downPayment:0,months:10},{id:'S2',lotId:'L2',clientId:'C',type:'credit',date:'2026-01-01',price:30000,downPayment:0,months:10}],payments:[]});
test('cuotas 2000 y 3000 reciben 2500 y 3500 al pagar 6000, incluso iniciando desde un solar',()=>{
 const db=state();assert.deepEqual(splitClientPayment(db,['S1'],600000).map(x=>x.amount),[2500,3500]);
 assert.deepEqual(splitClientPayment(db,['S2'],500000).map(x=>x.amount),[3000,2000]);
});
test('parcial conserva proporción, sobrante impar conserva todos los centavos y liquidado cede excedente',()=>{
 const db=state();assert.deepEqual(splitClientPayment(db,['S1'],400000).map(x=>x.amount),[1600,2400]);
 const odd=splitClientPayment(db,['S1'],600001);assert.deepEqual(odd.map(x=>x.cents),[250001,350000]);
 db.sales[0].openingPaid=19900;assert.deepEqual(splitClientPayment(db,['S1'],600000).map(x=>x.amount),[100,5900]);
 assert.throws(()=>splitClientPayment(db,['S1'],4000000),/supera/);
});
test('primas parciales siguen los importes pendientes y no aplican excedentes de mensualidad',()=>{
 const db=state();db.sales[0].downPayment=2000;db.sales[1].downPayment=6000;
 assert.deepEqual(splitClientPayment(db,['S1'],400000,null,'prima').map(x=>x.amount),[1000,3000]);
 assert.throws(()=>splitClientPayment(db,['S1'],900000,null,'prima'),/prima pendiente/);
});
test('compras con fechas distintas se separan hasta unir explícitamente ambos créditos',()=>{
 const db=state();db.sales[1].date='2026-03-01';
 assert.equal(splitClientPayment(db,['S1'],600000).length,1);
 assert.throws(()=>splitClientPayment(db,['S1','S2'],600000),/compras/);
 db.sales.forEach(s=>s.paymentPurchaseGroup='PG-PRUEBA');
 assert.deepEqual(splitClientPayment(db,['S1'],600000,'2026-03-01').map(x=>x.amount),[2500,3500]);
 assert.throws(()=>splitClientPayment(db,['S1'],600000,'2026-02-01'),/anterior/);
 db.sales[1].clientId='OTHER';assert.throws(()=>splitClientPayment(db,['S1','S2'],600000),/compras|cliente/);
});
