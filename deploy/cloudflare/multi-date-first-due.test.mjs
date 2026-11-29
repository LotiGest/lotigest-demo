import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./multi-date-abonos-ui.js',import.meta.url),'utf8');
const {changes,apply}=new Function(source.slice(source.indexOf('function mdFirstInstallmentChanges('),source.indexOf('(function installLotigestMultiDateAbonos'))+';return {changes:mdFirstInstallmentChanges,apply:mdApplyFirstInstallmentChanges};')();
const initial=()=>({sales:[{id:'S',type:'credit',lotId:'L',date:'2024-01-01',firstDueDate:'2024-04-01',months:84}],contractTexts:[{id:'D',saleId:'S',status:'active',structured:{date:'2024-01-01',firstDueDate:'2024-04-01'}}],payments:[]});
const abono=(date,id='AB')=>({id,saleId:'S',date,amount:1000,receiptReference:'123',concept:'Abono mensual'});
test('primer abono histórico alinea contrato y calendario, excluye prima y no modifica recibos ni contrato firmado',()=>{
 const before=initial(),after=structuredClone(before);after.payments=[abono('2024-03-01','later'),{...abono('2024-01-05','prima'),concept:'Prima',paymentApplication:'prima'},abono('2024-02-15')];
 const receipts=JSON.stringify(after.payments),plan=changes(before,after,['S']);assert.equal(plan.length,1);assert.equal(plan[0].to,'2024-02-15');
 apply(after,plan,'ADMIN','2026-11-29T20:00:00Z');assert.equal(after.sales[0].firstDueDate,'2024-02-15');assert.equal(after.contractTexts[0].structured.firstDueDate,'2024-02-15');
 assert.equal(after.sales[0].date,'2024-01-01');assert.equal(after.contractTexts[0].structured.date,'2024-01-01');assert.equal(JSON.stringify(after.payments),receipts);assert.equal(after.sales[0].firstDueEditHistory.length,1);
});
test('un recibo antiguo amplía el calendario hacia atrás; depósitos posteriores no borran meses pendientes',()=>{
 const before=initial();before.payments=[abono('2024-05-01','old')];
 const later=structuredClone(before);later.payments.push(abono('2024-07-01'));assert.deepEqual(changes(before,later,['S']),[]);
 const earlier=structuredClone(before);earlier.payments.push(abono('2024-02-01'));assert.equal(changes(before,earlier,['S'])[0].to,'2024-02-01');
 const prima=structuredClone(before);prima.payments.push({...abono('2024-01-01'),paymentApplication:'prima',concept:'Prima'});assert.deepEqual(changes(before,prima,['S']),[]);
});
test('rechaza recibos anteriores al contrato y aplica fechas por solar sin tocar otras ventas',()=>{
 const before=initial(),after=structuredClone(before);after.payments=[abono('2023-12-31')];assert.throws(()=>changes(before,after,['S']),/anterior/);
 after.payments=[abono('2024-02-01')];after.sales.push({id:'OTHER',lotId:'OTHER',type:'credit',date:'2024-01-01',firstDueDate:'2024-06-01'});const other=structuredClone(after.sales[1]);apply(after,changes(before,after,['S']),'ADMIN');assert.deepEqual(after.sales[1],other);
});
