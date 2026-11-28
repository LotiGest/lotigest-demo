import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('./receipt-one-page-ui.js',import.meta.url),'utf8');
const renderer=new Function('lgDocLogoCommand','lgDocLogoObject','receiptQrModel',src.slice(src.indexOf('function lgSingleReceiptPdf('),src.indexOf('function lgSingleReceiptDownload('))+';return lgSingleReceiptPdf;')(()=>'',()=>'',()=>({getModuleCount:()=>21,isDark:()=>false}));
test('recibo carta individual, correlativo original y resumen incluso con muchas aplicaciones',async()=>{
 const blob=renderer({reference:'005526',client:'CLIENTE FICTICIO',contracts:['CM-0007'],lots:[{stage:1,block:'A',solar:'12',area:200}],applications:Array.from({length:84},(_,i)=>({label:'Cuota '+(i+1),amount:3500})),amount:7500,total:450000,paid:112500,after:337500,before:345000,date:'2026-11-28',next:'2026-12-28',concept:'Abono',method:'Efectivo',branding:{},qr:null});
 const s=new TextDecoder('latin1').decode(await blob.arrayBuffer());
 assert.match(s,/\/Count 1\b/);assert.match(s,/\/MediaBox \[0 0 612 792\]/);assert.match(s,/005526/);assert.match(s,/337,500\.00/);assert.match(s,/81 aplicaciones/);assert.equal(blob.type,'application/pdf');
});
