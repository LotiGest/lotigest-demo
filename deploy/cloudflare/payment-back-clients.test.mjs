import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const src=readFileSync(new URL('./payment-desktop-ui.js',import.meta.url),'utf8');
const code=src.slice(src.indexOf('function pdBackToPaymentClients(){'),src.indexOf('(()=>{',src.indexOf('function pdPaintPaymentBack(){')));
test('flecha vuelve al selector y respeta borradores, guardado y otros módulos',()=>{
 const dom=new JSDOM('<header class="lg-topbar"><div class="lg-top-title"><strong>Cuotas y pagos</strong></div></header><div id="modal-root"><div class="lg-payment-modern"><form id="multi-payment-form"></form></div></div>',{runScripts:'outside-only'});
 const w=dom.window,d=w.document;
 w.eval("var page='payments',cloudBusy=false,allow=true,calls=0;window.matchMedia=()=>({matches:true});function pmCanLeave(){return allow}function toast(){}function newPayment(id,ocr){if(id!==null||ocr!==false)throw Error('Selector incorrecto');calls++;document.querySelector('#modal-root').innerHTML='<input id=\"owner-payment-search\">';}"+code);
 w.pdPaintPaymentBack();w.pdPaintPaymentBack();assert.equal(d.querySelectorAll('[data-pd-back-clients]').length,1);
 const b=d.querySelector('[data-pd-back-clients]');w.allow=false;b.click();assert.equal(w.calls,0);w.allow=true;w.cloudBusy=true;b.click();assert.equal(w.calls,0);w.cloudBusy=false;b.click();assert.equal(w.calls,1);assert.equal(d.activeElement.id,'owner-payment-search');
 w.pdPaintPaymentBack();assert.equal(d.querySelector('[data-pd-back-clients]'),null);
 w.page='contracts';d.querySelector('#modal-root').innerHTML='<div class="lg-payment-modern"><form id="multi-payment-form"></form></div>';w.pdPaintPaymentBack();assert.equal(d.querySelector('[data-pd-back-clients]'),null);dom.window.close();
});
