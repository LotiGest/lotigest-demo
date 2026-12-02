import test from 'node:test';
import assert from 'node:assert/strict';
import {contractMonthlyAgreement,contractMonthlyAgreementShares,intakePlanLots} from '../contract-intake-core.mjs';
test('cuota automática por defecto, cuota mayor en centavos y límites coherentes',()=>{
 for(const v of [null,undefined,'',3666.67])assert.equal(contractMonthlyAgreement(250000,30000,60,v),null);
 assert.equal(contractMonthlyAgreement(250000,30000,60,4000),4000);
 for(const v of [3600,-1,0,NaN,4000.001,220001])assert.throws(()=>contractMonthlyAgreement(250000,30000,60,v),/cuota acordada/);
});
test('cuota mayor conjunta se distribuye sin duplicar el importe por solar',()=>{
 const planned=[{fields:{price:250000,down:30000,months:60}},{fields:{price:200000,down:30000,months:60}}];
 const shares=contractMonthlyAgreementShares(planned,8000);
 assert.equal(Math.round(shares.reduce((a,b)=>a+b,0)*100),800000);
 assert.ok(shares[0]>=3666.67);assert.ok(shares[1]>=2833.33);
});
test('plan de contratos conserva precio y cuota automática al acordar un pago mayor',()=>{
 const lot={id:'L',residenceId:'R',stage:1,block:'A',sourceNumber:'1'};
 const data={name:'CLIENTE FICTICIO',identity:'0801199000001',lotId:'L',stage:1,block:'A',number:'1',price:250000,down:30000,months:60,financed:220000,monthly:3666.67,monthlyAgreed:4000};
 const planned=intakePlanLots(data,[lot],'R');
 assert.equal(planned[0].fields.monthly,3666.67);assert.equal(planned[0].fields.monthlyAgreed,4000);
 assert.equal(planned[0].fields.price,250000);
});
