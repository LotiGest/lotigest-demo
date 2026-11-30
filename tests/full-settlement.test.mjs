import test from 'node:test';
import assert from 'node:assert/strict';
import {fullSettlementRows,assertFullSettlement,classifyAutomaticPayment,validateNewMonthlyPayments} from '../monthly-payment-rules.mjs';
const sales=[{id:'a',lotId:'l1',clientId:'c',date:'2024-01-01',type:'credit',price:10000,downPayment:2000,months:8},{id:'b',lotId:'l2',clientId:'c',date:'2024-01-01',type:'credit',price:5000,downPayment:1000,months:4},{id:'later',lotId:'l3',clientId:'c',date:'2025-01-01',type:'credit',price:5000,downPayment:1000,months:4}];
const state={sales,lots:sales.map(s=>({id:s.lotId,residenceId:'r'})),payments:[{id:'p',saleId:'a',amount:1000,date:'2024-01-01'}]};
test('liquidación única incluye prima pendiente y cuotas, sin mezclar otra compra',()=>{
 const rows=fullSettlementRows(state,['a','b']);
 assert.deepEqual(rows.map(r=>r.cents),[900000,500000]);
 assert.equal(classifyAutomaticPayment(state,'l1',900000,'settlement').paymentApplication,'settlement');
 assert.throws(()=>assertFullSettlement(state,'l1',899999),/exactamente/);
 assert.throws(()=>assertFullSettlement(state,'l1',900001),/exactamente/);
 assert.throws(()=>fullSettlementRows(state,['a','later']),/fechas distintas/);
 const payments=rows.map((r,i)=>({...r,id:'new'+i,groupId:'RC-LIQ',date:'2026-11-29',receiptReference:'K3501'}));
 assert.doesNotThrow(()=>validateNewMonthlyPayments(state,{...state,payments:[...state.payments,...payments]}));
 assert.throws(()=>fullSettlementRows({...state,payments:[...state.payments,...payments]},['a','b']),/liquidado/);
});
