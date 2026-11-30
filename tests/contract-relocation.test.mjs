import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mixedOwnerFixture} from './mixed-owner-fixture.mjs';
import {contractOwnerPaymentRows} from '../contract-owner-payments.mjs';
import {monthlyPaymentInfo} from '../monthly-payment-rules.mjs';
import {validate} from '../functions/api/app/state.js';
import {validateNewReceiptCorrelativos} from '../owner-payments.mjs';
const ui=readFileSync(new URL('../deploy/cloudflare/contract-intake-ui.js',import.meta.url),'utf8');
const code=ui.slice(ui.indexOf('function contractRelocationCandidates('),ui.indexOf('function contractRelocationOptions('));
const move=new Function(code+';return contractRelocateSolar;')();
const fixture=()=>({version:3,company:{},residences:[{id:"R",records:{a:{lotId:"A",status:"sold"},b:{lotId:"B",status:"available"}}}],lots:[{id:"A",residenceId:"R",stage:1,block:"A",sourceNumber:"1",status:"sold",ownerClientId:"C",sourceFeatureKey:"a",area:100},{id:"B",residenceId:"R",stage:2,block:"B",sourceNumber:"2",status:"available",sourceFeatureKey:"b",area:200,price:300000}],clients:[{id:"C",name:"FICTICIO"}],sales:[{id:"S",lotId:"A",clientId:"C",price:200000,downPayment:30000,months:50,type:"credit",date:"2026-01-01"}],payments:[{id:"P",saleId:"S",date:"2026-01-02",amount:30000,receiptReference:"7155"}],contractTexts:[{id:"D",clientId:"C",saleId:"S",residenceId:"R",lotId:"A",status:"active",structured:{price:200000,areaM2:100}}],reservations:[]});
test('cambiar solar activo conserva contrato, venta, recibo y actualiza mapa',()=>{const s=fixture(),payments=JSON.stringify(s.payments);move(s,'D','B','ADMIN','Error digitación','2026-11-26');assert.equal(s.sales[0].lotId,'B');assert.equal(s.contractTexts[0].structured.stage,2);assert.equal(s.contractTexts[0].structured.areaM2,200);assert.equal(s.lots[0].status,'available');assert.equal(s.lots[1].status,'sold');assert.equal(JSON.stringify(s.payments),payments);assert.equal(s.residences[0].records.b.status,'sold');});
test('contrato pendiente se traslada sin crear venta ni recibo',()=>{const s=fixture();s.sales=[];s.payments=[];delete s.contractTexts[0].saleId;s.contractTexts[0].status='pending-sale';s.lots[0].pendingContractId='D';move(s,'D','B','ADMIN','Error digitación','2026-11-26');assert.equal(s.lots[1].pendingContractId,'D');assert.equal(s.sales.length,0);assert.equal(s.lots[0].pendingContractId,undefined);});
test('bloquea solar ocupado, otra residencial, reserva y movimiento histórico sin modificar datos',()=>{for(const mutate of [s=>{s.lots[1].status='sold';s.contractTexts.push({id:'D2',lotId:'B',status:'active'});},s=>s.lots[1].residenceId='R2',s=>s.reservations.push({lotId:'B',status:'active'}),s=>s.historicalPayments=[{saleId:'S',clientId:'OTHER'}]]){const s=fixture();mutate(s);const before=JSON.stringify(s);assert.throws(()=>move(s,'D','B','ADMIN','Error digitación','2026-11-26'));assert.equal(JSON.stringify(s),before);}});

test('solar negro sin contrato: los indicadores del plano no bloquean la corrección',()=>{const s=fixture();s.lots[1].status='sold';s.lots[1].purchaseFromPlan=true;s.lots[1].mapDebtFlag=true;s.residences[0].records.b.status='sold';const before=JSON.stringify(s.payments);move(s,'D','B','ADMIN','Corrección de solar','2026-11-26');assert.equal(s.sales[0].lotId,'B');assert.equal(s.lots[1].purchaseFromPlan,false);assert.equal(s.lots[1].ownerUnlinkHistory[0].previousStatus,'sold');assert.equal(JSON.stringify(s.payments),before);});
test('solar negro con propietario provisional sin cobros conserva auditoría y permite asignación',()=>{const s=fixture();s.lots[1].status='reserved';s.lots[1].ownerClientId='OLD';s.residences[0].records.b.status='reserved';move(s,'D','B','ADMIN','Corrección de solar','2026-11-26');assert.equal(s.lots[1].ownerClientId,'C');assert.equal(s.lots[1].ownerUnlinkHistory[0].previousOwnerClientId,'OLD');});
test('solar negro con pago histórico, apartado real o contrato vigente permanece protegido',()=>{for(const change of [s=>s.historicalPayments=[{lotId:'B'}],s=>s.reservations=[{lotId:'B',status:'active'}],s=>s.contractTexts.push({id:'D2',lotId:'B',status:'pending-sale'})]){const s=fixture();s.lots[1].status='sold';change(s);const before=JSON.stringify(s);assert.throws(()=>move(s,'D','B','ADMIN','Corrección de solar','2026-11-26'));assert.equal(JSON.stringify(s),before);}});

test('traslada primas y abonos compartidos al nuevo solar sin tocar el otro solar ni duplicar saldos',()=>{
 const s=mixedOwnerFixture(),prior=structuredClone(s),doc=s.contractTexts[0],old=s.lots[0];
 s.lots.push({id:'NEW',residenceId:'R',stage:1,block:'B',sourceNumber:'7',area:150,price:600000,status:'available'});
 const rows=contractOwnerPaymentRows(s),before=monthlyPaymentInfo(s,[old.id]),other=monthlyPaymentInfo(s,[s.lots[1].id]);
 move(s,doc.id,'NEW','ADMIN','Solar equivocado','2026-11-29');
 assert.doesNotThrow(()=>validate(s));assert.doesNotThrow(()=>validateNewReceiptCorrelativos(prior,s));
 assert.deepEqual(contractOwnerPaymentRows(s),rows);
 assert.equal(monthlyPaymentInfo(s,['NEW']).remainingCents,before.remainingCents);
 assert.equal(monthlyPaymentInfo(s,['NEW']).primaRemainingCents,before.primaRemainingCents);
 assert.deepEqual(monthlyPaymentInfo(s,[s.lots[1].id]),other);
 assert.equal(s.ownerPayments.length,prior.ownerPayments.length);assert.equal(s.payments.length,0);
 for(const [i,p] of s.ownerPayments.entries()){
  const original=prior.ownerPayments[i];
  for(const key of ['id','amountCents','date','concept','receiptReference','recordedAt'])assert.equal(p[key],original[key]);
  assert.deepEqual(p.allocations[0].references[1],original.allocations[0].references[1]);
  assert.equal(p.allocations[0].references[0].lotId,'NEW');assert.equal(p.allocations[0].references[0].solar,'7');
 }
 assert.equal(s.ownershipStatements[0].references[0].lot,'7');
 assert.equal(s.lots[0].status,'available');assert.equal(s.lots[2].ownerClientId,doc.clientId);
 assert.equal(s.contractTexts[0].lotEditHistory[0].transferredRecords.ownerPayments.length,5);
});
test('traslada historial importado, caja y referencias del recibo manteniendo los originales del Excel',()=>{
 const s=fixture();
 s.historicalContracts=[{id:'HC',clientId:'C',saleId:'S',references:[{lotId:'A',stage:1,block:'A',lot:'1'}],block:'A',lot:'1',paymentIds:['HP']}];
 s.historicalPayments=[{id:'HP',contractId:'HC',clientId:'C',lotId:'A',amountCents:10000,date:'2026-02-01',receiptReference:'8800',sourceRaw:{block:'A',lot:'1'}}];
 s.cashEntries=[{id:'CASH',saleId:'S',lotId:'A',kind:'income',amount:100,date:'2026-02-01'}];
 s.receipts=[{id:'REC',saleId:'S',receiptInfo:{lotId:'A',block:'A',solar:'1'},verifyToken:'abc'}];
 s.reservations=[{id:'RS',lotId:'A',clientId:'C',saleId:'S',status:'converted'}];
 move(s,'D','B','ADMIN','Corrección','2026-11-29');
 assert.equal(s.historicalContracts[0].references[0].lotId,'B');assert.equal(s.historicalContracts[0].lot,'2');
 assert.equal(s.historicalPayments[0].lotId,'B');assert.deepEqual(s.historicalPayments[0].sourceRaw,{block:'A',lot:'1'});
 assert.equal(s.cashEntries[0].lotId,'B');assert.equal(s.cashEntries[0].amount,100);
 assert.equal(s.receipts[0].receiptInfo.lotId,'B');assert.equal(s.receipts[0].verifyToken,'abc');
 assert.equal(s.reservations[0].lotId,'B');
});
test('un pago ajeno o una ficha desalineada bloquea todo el traslado antes de modificar datos',()=>{
 for(const alter of [s=>s.ownerPayments[0].clientId='OTHER',s=>s.ownershipStatements[0].references[0].lot='999']){
  const s=mixedOwnerFixture();s.lots.push({id:'NEW',residenceId:'R',stage:1,block:'B',sourceNumber:'7',status:'available'});alter(s);
  const before=JSON.stringify(s);assert.throws(()=>move(s,s.contractTexts[0].id,'NEW','ADMIN','Corrección','2026-11-29'));assert.equal(JSON.stringify(s),before);
 }
});

test('ficha preliminar del mismo cliente sin cobros permite corregir solar disponible, sin eliminar la ficha',()=>{
 const s=fixture();s.lots[1].historicalContractIds=['HC'];s.historicalContracts=[{id:'HC',clientId:'C',residenceId:'R',status:'needs-terms',paymentIds:[],references:[{lotId:'B'}]}];
 const old=JSON.stringify(s.historicalContracts),payments=JSON.stringify(s.payments);
 move(s,'D','B','ADMIN','Corrección de solar','2026-11-29');
 assert.equal(s.sales[0].lotId,'B');assert.equal(JSON.stringify(s.historicalContracts),old);assert.equal(JSON.stringify(s.payments),payments);
 assert.deepEqual(s.lots[1].historicalContractIds,['HC']);
});
test('ficha histórica ajena o con cobros continúa protegida',()=>{
 for(const alter of [s=>s.historicalContracts[0].clientId='OTHER',s=>s.historicalContracts[0].paymentIds=['HP'],s=>s.historicalPayments=[{id:'HP',contractId:'HC'}],s=>s.historicalContracts[0].saleId='OTHER',s=>s.lots[1].status='sold']){
  const s=fixture();s.historicalContracts=[{id:'HC',clientId:'C',residenceId:'R',status:'needs-terms',paymentIds:[],references:[{lotId:'B'}]}];alter(s);
  const before=JSON.stringify(s);assert.throws(()=>move(s,'D','B','ADMIN','Corrección','2026-11-29'));assert.equal(JSON.stringify(s),before);
 }
});
