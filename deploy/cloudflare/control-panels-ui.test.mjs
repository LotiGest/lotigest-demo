import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
const source=await readFile(new URL('./control-panels-ui.js',import.meta.url),'utf8');
function setup(){
 const dom=new JSDOM('<body><div id="app"></div><div id="modal-root"></div></body>',{runScripts:'outside-only',url:'https://example.test'});
 dom.window.eval(`var db={clients:[{id:'c1',name:'Ana <Lopez>',phone:'+50412345678'}]},pages={},page='messages',saved=0;function esc(s){return String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')}function ic(){return '<svg></svg>'}function getSale(id){return (db.sales||[]).find(s=>s.id===id)}function getLot(id){return (db.lots||[]).find(l=>l.id===id)}function getClient(id){return db.clients.find(c=>c.id===id)}function pageContent(){return ''}function render(){document.getElementById('app').innerHTML='<div class="lotigest-shell"><div class="workspace">'+pageContent()+'</div></div>'}function showModal(t,b,f){document.getElementById('modal-root').innerHTML=b+f}function closeModal(){document.getElementById('modal-root').innerHTML=''}function save(){saved++}`);
 dom.window.eval(source);dom.window.document.dispatchEvent(new dom.window.Event('DOMContentLoaded'));return dom;
}
test('message drafts use real clients, remain unsent, and escape preview',()=>{
 const dom=setup(),w=dom.window,d=w.document;
 assert.match(d.body.textContent,/Pendiente de conexión/);assert.equal(d.querySelectorAll('.cp-dock [data-page]').length,4);
 d.querySelector('[data-cp-template]').click();const form=d.getElementById('cp-compose');form.elements.clientId.value='c1';form.elements.contract.value='CT-1';
 form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
 assert.equal(w.db.messageDrafts.length,1);assert.equal(w.db.messageDrafts[0].status,'draft');assert.match(w.db.messageDrafts[0].body,/Ana <Lopez>/);assert.equal(w.saved,1);assert.equal(d.querySelector('.cp-preview lopez'),null);assert.match(d.querySelector('.cp-preview').textContent,/CT-1/);
 dom.window.close();
});
test('message filters and rules do not activate sending',()=>{
 const dom=setup(),d=dom.window.document;d.querySelector('[data-cp-tab="rules"]').click();assert.equal(d.querySelectorAll('.cp-rule').length,4);assert.equal(dom.window.saved,0);assert.equal(d.querySelector('aside button').disabled,true);dom.window.close();
});
test('phone payment root stays at the start of body outside the workspace layout',()=>{
 const dom=setup(),w=dom.window,d=w.document;
 w.matchMedia=()=>({matches:true});w.newPayment=()=>{d.getElementById('modal-root').innerHTML='<div class="modal-cover"><div class="lg-payment-modern pm-reference-payment"></div></div>';};
 w.page='payments';w.render();
 assert.equal(d.body.firstElementChild.id,'modal-root');assert.equal(d.getElementById('modal-root').closest('.workspace'),null);assert.ok(d.body.classList.contains('cp-inline-payment'));
 w.page='clients';w.render();assert.equal(d.querySelector('#modal-root .modal-cover'),null);assert.equal(d.querySelectorAll('#modal-root').length,1);dom.window.close();
});

test('el buscador de clientes de Abonos queda dentro del workspace y se cierra al salir',()=>{
 const dom=setup(),w=dom.window,d=w.document;
 w.matchMedia=()=>({matches:false});w.newPayment=()=>{d.getElementById('modal-root').innerHTML='<div class="modal-cover"><div class="lg-payment-modern"><input id="owner-payment-search"><div class="pm-picker-results">Cliente de prueba</div></div></div>';};
 w.page='payments';w.render();
 assert.ok(d.querySelector('.workspace>#modal-root #owner-payment-search'));
 assert.equal(d.querySelectorAll('#modal-root').length,1);
 assert.ok(d.body.classList.contains('cp-inline-payment'));
 w.page='contracts';w.render();assert.equal(d.querySelector('#modal-root .lg-payment-modern'),null);
 dom.window.close();
});

test('cobro manual desde Mora conserva mensaje y exige confirmación explícita',()=>{
 const dom=setup(),w=dom.window,d=w.document;
 w.money=v=>'L '+v.toFixed(2);w.toast=()=>{};let opened='';w.HTMLAnchorElement.prototype.click=function(){opened=this.href;};
 w.lotigestMoraMessages.open({id:'c1',name:'Ana',phone:'99998888',contract:'CM-1',residenceId:'R',asOf:'2026-11-26',total:200000,body:'Cobro octubre: L 2,000'});
 d.querySelector('#cp-mora-compose').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
 assert.match(opened,/wa\.me\/50499998888/);
 assert.equal(w.db.messageDrafts.length,1);assert.equal(w.db.messageDrafts[0].status,'whatsapp-opened');
 d.querySelector('[data-cp-confirm-sent]').click();
 assert.equal(w.db.messageDrafts.length,1);assert.equal(w.db.messageDrafts[0].status,'sent-manual');assert.match(d.body.textContent,/confirmado por usuario/);
 dom.window.close();
});

test('floating shortcuts start closed and close on selection, outside click, Escape and page changes',()=>{
 const dom=setup(),w=dom.window,d=w.document;
 try{
  const menu=()=>d.getElementById('cp-shortcuts'),launcher=()=>d.querySelector('.cp-launcher');
  assert.equal(menu().hidden,true);
  launcher().click();assert.equal(menu().hidden,false);assert.equal(launcher().getAttribute('aria-expanded'),'true');
  d.querySelector('.cp-dock [data-page="contracts"]').click();assert.equal(menu().hidden,true);
  launcher().click();d.getElementById('app').click();assert.equal(menu().hidden,true);
  launcher().click();menu().querySelector('button').focus();
  d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
  assert.equal(menu().hidden,true);assert.equal(d.activeElement,launcher());
  launcher().click();w.page='contracts';w.render();assert.equal(menu().hidden,true);
  assert.equal(d.querySelectorAll('.cp-floating').length,1);assert.equal(w.saved,0);
 }finally{dom.window.close();}
});


test('Abonos desde barra lateral y flotante usa el mismo formulario sin calcular la cartera oculta',()=>{
 const dom=setup(),w=dom.window,d=w.document;
 try{
  w.matchMedia=()=>({matches:false});let opened=0;
  w.newPayment=()=>{opened++;d.getElementById('modal-root').innerHTML='<div class="modal-cover"><div class="lg-payment-modern pm-reference-payment"><input id="multi-payment-search"></div></div>';};
  // Simulate the original common data-page navigation handler.
  d.addEventListener('click',e=>{const target=e.target.closest('[data-page]');if(target){w.page=target.dataset.page;w.render();}});
  const side=d.createElement('button');side.dataset.page='payments';d.body.append(side);side.click();
  assert.equal(opened,1);assert.ok(d.querySelector('.workspace>#modal-root #multi-payment-search'));
  assert.ok(d.querySelector('[data-cp-payment-summary]'));
  w.page='contracts';w.render();d.querySelector('.cp-dock [data-page="payments"]').click();
  assert.equal(opened,2);assert.ok(d.querySelector('.workspace>#modal-root #multi-payment-search'));
  w.closeModal();d.querySelector('[data-cp-payment-summary]').click();
  assert.equal(opened,2);assert.equal(d.querySelector('#modal-root .lg-payment-modern'),null);
  d.querySelector('.cp-dock [data-page="payments"]').click();
  assert.equal(opened,3);assert.ok(d.querySelector('#multi-payment-search'));
 }finally{dom.window.close();}
});


test('Registrar pago en el panel principal dirige al mismo módulo y no a otro formato',()=>{
 const dom=setup(),w=dom.window,d=w.document;
 try{
  w.page='dashboard';w.render();
  const workspace=d.querySelector('.workspace'),inner=d.createElement('main');inner.className='workspace-inner';
  inner.innerHTML='<button data-action="new-payment">Registrar pago</button><button data-action="new-payment" data-id="S1">Pago de venta</button>';
  workspace.append(inner);
  w.dispatchEvent(new w.Event('resize'));
  const buttons=inner.querySelectorAll('button');
  assert.equal(buttons[0].dataset.page,'payments');assert.equal(buttons[0].hasAttribute('data-action'),false);
  assert.equal(buttons[1].dataset.action,'new-payment');assert.equal(buttons[1].dataset.id,'S1');
 }finally{dom.window.close();}
});


test('premium: los indicadores y formularios quedan visibles y la presentación no muta datos',async()=>{
 const dom=new JSDOM('<main class="workspace-inner"><div class="page-head"><div><h1>Contratos</h1></div><div class="head-actions"><button>Nuevo</button><button>Exportar</button></div></div><div class="cards-four"><div>Indicador</div></div><div class="card"><h3>Formulario</h3><form><input name="amount" value="100"></form></div><div class="card"><h3>Ayuda</h3><p>Texto</p></div></main>',{runScripts:'outside-only'});
 try{
  const w=dom.window,d=w.document;
  w.eval('var page="contracts",db={payments:[{id:"P1",amount:100}]};function render(){}');
  const before=JSON.stringify(w.db);
  w.eval(await readFile(new URL('./compact-panels-ui.js',import.meta.url),'utf8'));
  assert.equal(d.querySelector('.cards-four').closest('details').open,true);
  assert.equal(d.querySelector('.head-actions').closest('details'),null);
  assert.equal(d.querySelector('form').closest('details'),null);
  assert.equal(d.querySelector('input').value,'100');
  assert.equal(JSON.stringify(w.db),before);
 }finally{dom.window.close();}
});
test('premium: el repintado de saldo se agrupa sin alterar el importe del borrador',async()=>{
 const modal=await readFile(new URL('./payment-modal-ui.js',import.meta.url),'utf8');
 const start=modal.indexOf('let pmBalancePreviewQueued=false;'),end=modal.indexOf('function pmApplyClientTotal',start);
 assert.ok(start>=0&&end>start);
 const dom=new JSDOM('<div id="pm-summary"></div><input data-payment-amount value="100">',{runScripts:'outside-only'});
 try{
  const w=dom.window;
  w.eval('var paymentDraft={amounts:{S1:100}},paints=0;function pmLotBalancePreview(){paints++}'+modal.slice(start,end));
  const input=w.document.querySelector('input');
  for(let i=0;i<8;i++)input.dispatchEvent(new w.Event('input',{bubbles:true}));
  await Promise.resolve();
  assert.equal(w.paints,1);
  assert.equal(w.paymentDraft.amounts.S1,100);
 }finally{dom.window.close();}
});


test('abonos varios: el índice visual encuentra la tarjeta nueva después de reconstruir filas',async()=>{
 const source=await readFile(new URL('./multi-date-abonos-ui.js',import.meta.url),'utf8');
 const start=source.indexOf('const mdCardCache=new WeakMap();'),end=source.indexOf('const mdText=',start);
 assert.ok(start>=0&&end>start);
 const dom=new JSDOM('<div id="md-abonos-list"><div data-md-row="r1">Original</div></div>',{runScripts:'outside-only'});
 try{
  const w=dom.window,d=w.document;
  const api=w.eval(source.slice(start,end)+';({mdCard,mdCardCache})');
  const row={id:'r1'},list=d.getElementById('md-abonos-list');
  const first=api.mdCard(row,list);
  assert.equal(api.mdCard(row,list),first);
  list.innerHTML='<div data-md-row="r1">Nuevo</div>';
  assert.notEqual(api.mdCard(row,list),first);
  assert.equal(api.mdCard(row,list).textContent,'Nuevo');
  list.replaceChildren();
  assert.equal(api.mdCard(row,list),null);
 }finally{dom.window.close();}
});

test('Registrar abono del resumen vuelve al mismo selector que el flotante',()=>{
 const dom=setup(),w=dom.window,d=w.document;
 try{
  w.matchMedia=()=>({matches:false});let opened=0;
  w.newPayment=()=>{opened++;d.getElementById('modal-root').innerHTML='<div class="modal-cover"><div class="lg-payment-modern"><input id="multi-payment-search"></div></div>';};
  d.addEventListener('click',e=>{const target=e.target.closest('[data-page]');if(target){w.page=target.dataset.page;w.render();}});
  d.querySelector('.cp-dock [data-page="payments"]').click();assert.equal(opened,1);
  w.closeModal();d.querySelector('[data-cp-payment-summary]').click();
  const inner=d.createElement('main');inner.className='workspace-inner';inner.innerHTML='<button data-action="payment-options">Registrar abono</button>';d.querySelector('.workspace').append(inner);
  w.dispatchEvent(new w.Event('resize'));
  const button=inner.querySelector('button');assert.equal(button.dataset.page,'payments');assert.equal(button.hasAttribute('data-action'),false);
  button.click();assert.equal(opened,2);assert.ok(d.querySelector('#multi-payment-search'));assert.equal(w.saved,0);
 }finally{dom.window.close();}
});
