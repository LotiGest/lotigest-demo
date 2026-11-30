import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('./payment-history-ui.js',import.meta.url),'utf8');
const code=src.slice(src.indexOf('function pmHistoryReference('),src.indexOf('// Anular un recibo de crédito completo.'));
test('historial explícito incluye pagos del crédito liquidado y excluye otros clientes/residenciales/anulados',()=>{
 const db={sales:[{id:'s',clientId:'c',lotId:'l'},{id:'x',clientId:'other',lotId:'l'},{id:'z',clientId:'c',lotId:'remote'}],payments:[{id:'p',saleId:'s',amount:100,receiptReference:'00012',date:'2024-01-01'},{id:'q',saleId:'x',amount:400},{id:'r',saleId:'z',amount:500},{id:'v',saleId:'s',amount:600,voidedAt:'2025-01-01'}]};
 const rows=new Function('db','getLot','document','pmActive','money',code+';return pmHistoryRows;')(db,id=>({id,residenceId:id==='remote'?'other':'r'}),{getElementById:()=>null},null,String);
 const result=rows({clientId:'c',rid:'r'});assert.equal(result.length,1);assert.equal(result[0].reference,'00012');assert.equal(result[0].amountCents,10000);
});
