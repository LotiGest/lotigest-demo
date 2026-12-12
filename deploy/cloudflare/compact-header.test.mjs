import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,boot,login} from './test-ui.mjs';

test('barra compacta: conserva buscador, perfil, tema, D1, sincronización y acceso a Contratos',async()=>{
 const server=await setup(),app=boot(server);
 try{
  await login(app,server);
  const q=s=>app.d.querySelector(s),bar=q('.lg-topbar');
  const panel=q('#lgSearchPanel'),profile=q('#lgUserPopup'),trigger=q('[data-lg-search-trigger]');
  assert.ok(bar.hasAttribute('data-lg-compact-header'));
  assert.equal(q('.lg-top-title > span'),null);
  assert.ok(profile.querySelector('.lg-account-version'));
  assert.ok(profile.querySelector('.ct-activation-pin'));
  assert.ok(profile.querySelector('.ct-d1-usage'));
  assert.ok(q('.lg-top-tools > #lotigest-sync-indicator'));
  assert.ok(q('[data-ct-new-contract]'));
  assert.equal(profile.hidden,true);
  assert.equal(panel.hidden,true);
  trigger.click();
  assert.equal(panel.hidden,false);
  assert.equal(trigger.getAttribute('aria-expanded'),'true');
  assert.equal(app.d.activeElement,q('#lgModuleSearch'));
  app.input('#lgModuleSearch','contratos');
  assert.match(q('#lgSearchResults').textContent,/Contratos/);
  app.click('#lgSearchResults button');
  assert.equal(q('.lg-nav [aria-label=Contratos]').classList.contains('active'),true);
  assert.ok(q('#lgSearchPanel').hidden,'queda cerrado al navegar');
  app.click('[data-lg-action=user]');
  assert.equal(q('#lgUserPopup').hidden,false);
  app.click('#lgUserPopup [data-lg-action=theme]');
  assert.ok(app.d.body.classList.contains('lotigest-dark'));
  app.click('[data-lg-search-trigger]');
  assert.equal(q('#lgUserPopup').hidden,true);
  app.d.activeElement.dispatchEvent(new app.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
  assert.equal(q('#lgSearchPanel').hidden,true);
  assert.equal(app.d.activeElement,q('[data-lg-search-trigger]'));
  app.click('[data-lg-action=notifications]');
  assert.equal(q('#lgNotifications').hidden,false);
  assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});


test('menú premium: orden principal, módulos secundarios accesibles y navegación sin escrituras',async()=>{
 const server=await setup(),app=boot(server);
 try{
  await login(app,server);
  const q=s=>app.d.querySelector(s);
  const nav=q('.lg-nav');
  assert.ok(nav.hasAttribute('data-lg-premium-nav'));
  const primary=[...nav.children].filter(n=>n.matches('button[data-page]')).map(n=>n.dataset.page);
  const expected=['dashboard','lots','arrayan','clients','contracts','collections','payments','reports','accounting','users','settings'];
  assert.deepEqual(primary,expected.filter(id=>primary.includes(id)));
  for(const id of ['dashboard','lots','clients','contracts','payments','reports','accounting'])assert.ok(primary.includes(id),id);
  const secondary=q('.lg-premium-more');
  assert.ok(secondary);
  assert.equal(secondary.open,false);
  assert.ok(secondary.querySelector('[data-page="receipts"]'));
  assert.ok(secondary.querySelector('[data-page="backup"]'));
  const writes=server.writes;
  app.click('.lg-nav [data-page="clients"]');
  assert.ok(q('.lg-nav [data-page="clients"].active'));
  app.click('.lg-nav [data-page="contracts"]');
  assert.ok(q('.lg-nav [data-page="contracts"].active'));
  app.click('.lg-nav [data-page="dashboard"]');
  assert.equal(server.writes,writes,'navegar no debe guardar ni eliminar registros');
  assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});
