import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./payment-history-ui.js',import.meta.url),'utf8');
const api=new Function('function pmHistoryReference(p){return String(p.receiptReference||"");}\n'+source.slice(source.indexOf('function pmCreditTotalModel('),source.indexOf('function pmDownloadCreditTotal('))+';return {pmCreditTotalModel,pmCreditTotalPdf};')();
test('estado total agrupa recibo de dos solares, conserva apertura y excluye anulado',async()=>{
 const state={residences:[{id:'r',name:'Prueba'}]},scope={clients:[{id:'c',name:'Ana'}],sales:[{id:'a',clientId:'c',price:10000,openingPaid:500,lotId:'l1',date:'2024-01-01'},{id:'b',clientId:'c',price:5000,lotId:'l2',date:'2024-01-01'}],lots:[{id:'l1'},{id:'l2'}],payments:[{id:'p1',saleId:'a',date:'2024-01-02',receiptReference:'0001',amount:1000,paymentApplication:'prima'},{id:'p2',saleId:'a',groupId:'g',date:'2024-02-01',receiptReference:'0007',amount:200},{id:'p3',saleId:'b',groupId:'g',date:'2024-02-01',receiptReference:'0007',amount:300},{id:'x',saleId:'a',date:'2024-02-02',amount:99,status:'voided'}]};
 const m=api.pmCreditTotalModel(state,'c','r','2026-11-29',scope);
 assert.equal(m.count,2);assert.deepEqual(m.rows.map(r=>r.reference),['Sin folio','0001','0007']);assert.deepEqual(m.rows.map(r=>[r.before,r.amount,r.after]),[[1500000,50000,1450000],[1450000,100000,1350000],[1350000,50000,1300000]]);assert.equal(m.balance,1300000);assert.equal(m.paid,200000);
 const pdf=await api.pmCreditTotalPdf(m).text();assert.match(pdf,/%PDF-1\.4/);assert.match(pdf,/0007/);assert.match(pdf,/13,000\.00/);assert.match(pdf,/13\.33 %/);
});
