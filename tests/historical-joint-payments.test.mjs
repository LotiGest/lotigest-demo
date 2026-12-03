import test from 'node:test';import assert from 'node:assert/strict';
import {planHistoricalJointRepair,uniqueHistoricalAllocation} from '../historical-joint-payments.mjs';
const fixture=()=>({lots:[{id:'B10',residenceId:'R'},{id:'F9',residenceId:'R'}],sales:[{id:'S1',clientId:'C',lotId:'B10',date:'2023-11-13',type:'credit'},{id:'S2',clientId:'C',lotId:'F9',date:'2023-11-13',type:'credit'}],payments:[{id:'P0',saleId:'S1',amount:44200,concept:'Prima',date:'2023-11-14'},{id:'P1',saleId:'S2',amount:49600,concept:'Prima',date:'2023-11-14'},{id:'P2',saleId:'S1',groupId:'RC-2',amount:14070,date:'2024-01-25',receiptReference:'1002',verifyToken:'a'.repeat(32)},{id:'P3',saleId:'S1',amount:7440,date:'2024-02-25',receiptReference:'1003'},{id:'P4',saleId:'S1',amount:27330,date:'2024-03-25',receiptReference:'1004'},{id:'OTHER',saleId:'S3',amount:14070,date:'2024-01-25'}]});
const opts={clientId:'C',residenceId:'R',contractDate:'2023-11-13',monthlyByLot:{B10:663000,F9:744000},repairId:'REPAIR-QA',at:'2026-12-03T04:00:00Z',actor:'admin'};
test('repara asignación conjunta y recibos individuales confirmados sin alterar primas, caja, fechas, folios o QR',()=>{
 const before=fixture(),original=structuredClone(before),r=planHistoricalJointRepair(before,opts);assert.equal(r.changes.length,3);assert.deepEqual(before,original);
 assert.deepEqual(r.state.payments.filter(p=>p.groupId==='RC-2').map(p=>p.amount).sort((a,b)=>a-b),[6630,7440]);
 assert.ok(r.state.payments.filter(p=>p.groupId==='RC-2').every(p=>p.verifyToken==='a'.repeat(32)&&p.receiptReference==='1002'&&p.date==='2024-01-25'));
 assert.equal(r.state.payments.find(p=>p.id==='P3').saleId,'S2');assert.equal(r.state.payments.find(p=>p.id==='P3').amount,7440);
 assert.deepEqual(r.state.payments.filter(p=>p.receiptReference==='1004').map(p=>p.amount).sort((a,b)=>a-b),[7440,19890]);
 assert.deepEqual(r.state.payments.slice(0,2),before.payments.slice(0,2));assert.deepEqual(r.state.payments.at(-1),before.payments.at(-1));
 assert.equal(planHistoricalJointRepair(r.state,opts).changes.length,0);
});
test('no adivina entre cuotas iguales, importes desconocidos ni compras de fecha o cliente distintos',()=>{
 assert.equal(uniqueHistoricalAllocation(100000,[50000,50000]),null);assert.equal(uniqueHistoricalAllocation(999,[663000,744000]),null);
 const s=fixture();s.sales[1].date='2023-12-13';assert.throws(()=>planHistoricalJointRepair(s,opts),/misma|mismo/);
 s.sales[1].date='2023-11-13';s.sales[1].clientId='OTHER';assert.throws(()=>planHistoricalJointRepair(s,opts),/cliente/);
});
test('auditoría identifica concentración del dinero en un solar y deja separados los contratos de otra fecha',async()=>{
 const {auditJointAllocationSkew}=await import('../historical-joint-payments.mjs');
 const s=fixture();s.clients=[{id:'C'}];s.sales=s.sales.map(x=>({...x,price:20000,downPayment:0,months:10}));s.contractTexts=s.sales.map(x=>({id:'D'+x.id,saleId:x.id,lotId:x.lotId,clientId:'C',status:'active'}));s.payments=[{id:'P',saleId:'S1',amount:4000,date:'2024-01-01',concept:'Abono'}];
 assert.equal(auditJointAllocationSkew(s).alerts.length,1);assert.equal(auditJointAllocationSkew(s).multipleGroups,1);
 s.payments=[{...s.payments[0],amount:2000},{...s.payments[0],id:'P2',saleId:'S2',amount:2000}];assert.equal(auditJointAllocationSkew(s).alerts.length,0);
 s.sales[1].date='2023-12-13';assert.equal(auditJointAllocationSkew(s).multipleGroups,0);
});
