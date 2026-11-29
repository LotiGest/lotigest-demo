import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {setup,boot,until} from './test-ui.mjs';

test('password form is usable offline without waiting for session or map resources',async()=>{
 const server=await setup();server.offline=true;const app=boot(server);
 try{
  await until(()=>app.d.querySelector('#login-pass'),'password form');
  app.input('#login-pass','contraseña-local');
  await until(()=>!app.d.getElementById('lg-startup'),'startup dismissed');
  assert.equal(app.d.getElementById('login-pass').value,'contraseña-local');
  assert.equal(app.d.querySelector('script[src*="leaflet"]'),null);
  assert.equal(app.d.querySelector('link[href*="leaflet"]'),null);
  assert.equal(server.writes,0);assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});

test('map dependencies load once on demand and preserve dependency order',async()=>{
 const dom=new JSDOM('<head></head><body></body>',{runScripts:'outside-only'}),w=dom.window;
 try{
  w.eval(await readFile(new URL('./lazy-map-ui.js',import.meta.url),'utf8'));
  assert.equal(w.document.querySelectorAll('script,link').length,0);
  const first=w.lotigestLoadMap();assert.equal(w.lotigestLoadMap(),first);
  let scripts=w.document.querySelectorAll('script');assert.equal(scripts.length,1);assert.match(scripts[0].src,/leaflet@/);
  w.L={};scripts[0].dispatchEvent(new w.Event('load'));await Promise.resolve();await Promise.resolve();
  scripts=w.document.querySelectorAll('script');assert.equal(scripts.length,2);assert.match(scripts[1].src,/leaflet-draw/);
  w.L.Draw={};scripts[1].dispatchEvent(new w.Event('load'));await first;
  await w.lotigestLoadMap();assert.equal(w.document.querySelectorAll('script').length,2);
 }finally{w.close();}
});
