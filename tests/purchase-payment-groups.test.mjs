import test from 'node:test';
import assert from 'node:assert/strict';
import {purchasePaymentKey,purchasePaymentSales,assertPurchasePaymentGroup} from '../monthly-payment-rules.mjs';
test('same customer same contract date grouped; later purchase independent',()=>{
 const sales=[{id:'n1',clientId:'c',lotId:'a',date:'2024-01-01'},{id:'n2',clientId:'c',lotId:'b',date:'2024-01-01'},{id:'i5',clientId:'c',lotId:'d',date:'2024-01-01'},{id:'later',clientId:'c',lotId:'e',date:'2025-02-01'},{id:'other',clientId:'z',lotId:'f',date:'2024-01-01'},{id:'remote',clientId:'c',lotId:'g',date:'2024-01-01'}];
 const state={sales,lots:sales.map(s=>({id:s.lotId,residenceId:s.id==='remote'?'r2':'r1'}))};
 assert.deepEqual(purchasePaymentSales(state,sales[0]).map(s=>s.id),['n1','n2','i5']);
 assert.deepEqual(purchasePaymentSales(state,sales[3]).map(s=>s.id),['later']);
 assert.doesNotThrow(()=>assertPurchasePaymentGroup(state,['n1','n2','i5']));
 for(const id of ['later','other','remote'])assert.throws(()=>assertPurchasePaymentGroup(state,['n1',id]),/compras de fechas distintas/);
});
