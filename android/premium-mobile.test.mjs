import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const js=readFileSync(new URL('./premium-mobile.js',import.meta.url),'utf8');
test('Android: acceso único a abonos varios, usa flujo existente y no cambia registros',()=>{
 const dom=new JSDOM('<main class="workspace-inner"><div class="page-head"><div class="head-actions"></div></div></main>',{runScripts:'outside-only'});
 try{
 const w=dom.window;
 w.eval('var page="dashboard",cloudReady=true,cloudUser={role:"admin"},db={payments:[{amount:100}]},calls=0;function render(){};window.lotigestMultiDate={openMulti(force){if(force)calls++}};');
 w.eval(js);
 w.render();w.render();
 assert.equal(w.document.querySelectorAll('[data-lg-android-many]').length,1);
 w.document.querySelector('[data-lg-android-many]').click();
 assert.equal(w.calls,1);assert.equal(w.db.payments[0].amount,100);
 assert.ok(w.document.documentElement.classList.contains('lg-fluid-mode'));
 }finally{dom.window.close()}
});
test('Android: vendedor no recibe nuevo acceso de abonos',()=>{
 const dom=new JSDOM('<main class="workspace-inner"><div class="page-head"><div class="head-actions"></div></div></main>',{runScripts:'outside-only'});
 try{dom.window.eval('var page="dashboard",cloudReady=true,cloudUser={role:"sales"};function render(){};window.lotigestMultiDate={openMulti(){throw Error("No autorizado")}};');dom.window.eval(js);assert.equal(dom.window.document.querySelector('[data-lg-android-many]'),null)}finally{dom.window.close()}
});
