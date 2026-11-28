import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./receipt-ocr-ui.js',import.meta.url),'utf8');
const helpers=source.slice(source.indexOf('function receiptSavedOptions('),source.indexOf("document.addEventListener('click',async event=>{",source.indexOf('function receiptSavedOptions(')));
function setup(native=true){
 const calls=[],pdf={blob:new Blob(['%PDF-1.4']),name:'Recibo-5526.pdf'},db={ownerPayments:[]};
 const link={click(){calls.push(['download',this.download])},remove(){}};
 const document={createElement:()=>link,body:{append(){}}};
 const api=new Function('db','paymentReceiptRows','getSale','getClient','esc','fmtDate','money','showModal','ownerPaymentPdf','paymentReceiptPdf','navigator','File','URL','document','setTimeout','closeModal','newPayment',helpers+';return {receiptSavedOptions,lgShareSavedReceipt,lgContinueSavedReceipt};')(db,()=>[{id:'P',saleId:'S',receiptReference:'5526',amount:3500,date:'2026-11-28'}],()=>({clientId:'C'}),()=>({name:'Cliente ficticio'}),String,String,String,(...args)=>calls.push(['modal',...args]),()=>pdf,()=>{calls.push(['single']);return pdf;},{canShare:()=>native,share:async({files})=>calls.push(['share',files.length,files[0].name])},class File{constructor(parts,name){this.name=name;}},{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},document,()=>{},()=>calls.push(['close']),(...args)=>calls.push(['new',...args]));
 return {api,calls};
}
test('confirmación tiene imprimir, compartir y ninguno',()=>{const {api,calls}=setup();api.receiptSavedOptions('sale','P');const footer=calls[0][3];assert.match(footer,/data-lg-print-receipt="P"/);assert.match(footer,/data-lg-saved-share/);assert.match(footer,/data-lg-saved-next/);});
test('compartir usa un único recibo y no imprime',async()=>{const {api,calls}=setup();assert.equal(await api.lgShareSavedReceipt('sale','P'), 'shared');assert.deepEqual(calls,[['single'],['share',1,'Recibo-5526.pdf']]);});
test('alternativa sin compartir descarga un solo PDF',async()=>{const {api,calls}=setup(false);assert.equal(await api.lgShareSavedReceipt('sale','P'),'downloaded');assert.deepEqual(calls,[['single'],['download','Recibo-5526.pdf']]);});
test('ninguno cierra confirmación y abre un nuevo registro sin guardar de nuevo',()=>{const {api,calls}=setup();api.lgContinueSavedReceipt();assert.deepEqual(calls,[['close'],['new',null,false]]);});
