import test from 'node:test';import assert from 'node:assert/strict';import {setup,boot,login,until} from './test-ui.mjs';
test('Contabilidad está debajo de Reportes, consulta períodos y descarga el mismo conjunto sin escrituras',async()=>{
 const server=await setup(),app=boot(server);try{await login(app,server);const writes=server.writes;app.click('[data-page=accounting]');await until(()=>app.d.querySelector('#acc-filters'));const nav=[...app.d.querySelectorAll('.nav-links [data-page]')].map(n=>n.dataset.page);assert.equal(nav[nav.indexOf('reports')+1],'accounting');assert.equal(app.d.querySelectorAll('.acc-kpis article').length,4);
 app.change('#acc-filters [name=period]','week');assert.ok(app.d.querySelector('#acc-filters [name=date]'));app.submit('#acc-filters');assert.match(app.d.querySelector('.acc-dashboard').textContent,/Total recibido/);
 app.change('#acc-filters [name=period]','year');assert.ok(app.d.querySelector('#acc-filters [name=year]'));app.submit('#acc-filters');app.click('[data-acc-tab=summary]');assert.match(app.d.querySelector('.acc-dashboard section').textContent,/Resumen por lotificadora/);app.click('[data-acc-tab=income]');assert.match(app.d.querySelector('.acc-dashboard section').textContent,/Ingresos por pagos recibidos/);
 let pdf;app.w.URL.createObjectURL=blob=>{pdf=blob;return 'blob:accounting';};app.w.HTMLAnchorElement.prototype.click=function(){};app.click('[data-acc-pdf]');assert.equal(pdf.type,'application/pdf');assert.equal(server.writes,writes);assert.deepEqual(server.errors,[]);
 app.change('#acc-filters [name=period]','custom');app.input('#acc-filters [name=from]','2026-12-31');app.input('#acc-filters [name=to]','2026-01-01');app.submit('#acc-filters');assert.match(app.d.querySelector('#toast-root').textContent,/Revisa las fechas/);assert.equal(server.writes,writes);
 }finally{app.close();}
});

test('lista paginada conserva todos los pagos en PDF y muestra ingresos diarios',async()=>{
 const {JSDOM}=await import('jsdom'),{readFileSync}=await import('node:fs'),model=await import('../../accounting-report.mjs');
 const dom=new JSDOM('<main id="main"></main>',{runScripts:'outside-only'}),w=dom.window;try{
  const s={company:{name:'Grupo H'},residences:[{id:'r',name:'Arrayán'}],clients:[{id:'c',name:'Cliente ficticio'}],lots:[{id:'l',residenceId:'r',stage:1,block:'B',number:'1'}],sales:[{id:'s',lotId:'l',clientId:'c'}],payments:Array.from({length:105},(_,i)=>({id:'p'+i,saleId:'s',date:'2026-11-20',receiptReference:'REF'+i,amount:10})),ownerPayments:[]};
  let pdf;Object.assign(w,model,{db:s,pages:{reports:['Reportes','chart'],settings:['Configuración','settings']},page:'accounting',cloudUser:{role:'admin'},pageContent:()=>'',businessToday:()=> '2026-11-20',esc:v=>String(v??''),money:v=>'L '+Number(v).toFixed(2),fmtDate:v=>v,header:t=>'<h1>'+t+'</h1>',financeMonthNames:Array.from({length:12},(_,i)=>String(i+1)),download:(name,blob)=>{pdf=blob;},toast:m=>{throw Error(m);}});w.render=()=>{w.document.querySelector('#main').innerHTML=w.pageContent();};w.eval(readFileSync(new URL('./accounting-ui.js',import.meta.url),'utf8'));await new Promise(r=>setTimeout(r,20));w.render();
  assert.equal(w.document.querySelectorAll('section:first-of-type tbody tr').length,100);w.document.querySelector('[data-acc-next]').click();assert.equal(w.document.querySelectorAll('section:first-of-type tbody tr').length,5);assert.match(w.document.querySelector('section').textContent,/REF104/);
  w.document.querySelector('[data-acc-pdf]').click();const raw=Buffer.from(await pdf.arrayBuffer()).toString('latin1');assert.match(raw,/REF0/);assert.match(raw,/REF104/);assert.match(raw,/1,050.00/);
  w.document.querySelector('[data-acc-tab=income]').click();assert.equal(w.document.querySelectorAll('section:first-of-type tbody tr').length,1);assert.match(w.document.querySelector('section').textContent,/105.*1050.00/);
 }finally{w.close();}
});
