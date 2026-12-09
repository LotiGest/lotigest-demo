import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {D1} from './test-d1.mjs';
import {encode} from '../../functions/api/app/state-records.js';
import {hash} from '../../functions/api/app/shared.js';
import {onRequest as users} from '../../functions/api/app/users.js';
import {onRequest as moduleView} from '../../functions/api/app/module-view.js';
import {onRequest as session} from '../../functions/api/app/session.js';
import {onRequest as state} from '../../functions/api/app/state.js';
import {onRequest as file} from '../../functions/api/app/file.js';
import {accountPasswordMinimum} from '../../account-modules.mjs';

async function fixture() {
 const db=new D1(),env={LOTIGEST_DB:db};
 const insert=db.db.prepare('INSERT INTO users VALUES(?,?,?)');
 insert.run('admin','admin','a'.repeat(64));insert.run('legacy','sales','b'.repeat(64));
 async function actor(name,token){
  db.db.prepare('INSERT INTO app_sessions(hash,username,expires) VALUES(?,?,?)').run(await hash(token),name,Date.now()+60_000);
 }
 const admin='1'.repeat(64),staff='2'.repeat(64),legacy='3'.repeat(64);
 await actor('admin',admin);await actor('legacy',legacy);
 const initial={version:3,company:{name:'QA'},residences:[],lots:[],clients:[{id:'C-1',name:'Cliente ficticio',identity:'ID-QA',phone:'123',notes:'Privado'}],
  sales:[],payments:[{id:'P-1',saleId:'S-1',amount:8,date:'2026-12-01',receiptReference:'F1'}],ownerPayments:[],cashEntries:[{id:'G-1',kind:'expense',description:'Gasto ficticio',amount:3,date:'2026-12-02'}]};
 const row=db.db.prepare('INSERT INTO app_records VALUES(?,?)');
 for(const entry of encode(initial))row.run(entry.key,entry.payload);
 const request=(route,fn,token=admin,method='GET',payload)=>{
  const headers={Origin:'https://test',Cookie:'lotigest_session='+token};
  if(payload)headers['Content-Type']='application/json';
  return fn({env,request:new Request('https://test/api/app/'+route,{method,headers,body:payload?JSON.stringify(payload):undefined})});
 };
 return {db,request,actor,staff,legacy,admin};
}

test('administrador crea cuenta, asigna módulos y los cambios rigen en la sesión activa',async()=>{
 const f=await fixture();try{
  const credentials={name:'personal',role:'sales',salt:'d'.repeat(64),token_hash:'c'.repeat(64),modules:['clients']};
  assert.equal((await f.request('users',users,f.admin,'POST',credentials)).status,201);
  assert.equal((await f.request('users',users,f.admin,'POST',{...credentials,modules:['payments']})).status,409);
  await f.actor('personal',f.staff);
  const self=await (await f.request('state',state,f.staff)).json();
  assert.deepEqual(self.user.modules,['clients']);assert.equal(self.state,null);
  const clients=await (await f.request('module-view?module=clients',moduleView,f.staff)).json();
  assert.deepEqual(clients.rows,[['C-1','Cliente ficticio','ID-QA','123']]);
  assert.equal((await f.request('module-view?module=payments',moduleView,f.staff)).status,403);
  assert.equal((await f.request('file?key=plan',file,f.staff)).status,403);
  assert.equal((await f.request('users',users,f.staff,'PATCH',{name:'personal',modules:['payments']})).status,403);
  assert.equal((await f.request('users',users,f.admin,'PATCH',{name:'personal',modules:['backup']})).status,400);
  assert.equal((await f.request('users',users,f.admin,'PATCH',{name:'admin',modules:[]})).status,404);
  assert.equal((await f.request('users',users,f.admin,'PATCH',{name:'personal',modules:['payments','accounting']})).status,200);
  assert.equal((await f.request('module-view?module=clients',moduleView,f.staff)).status,403);
  const payments=await (await f.request('module-view?module=payments',moduleView,f.staff)).json();
  assert.deepEqual(payments.rows,[['F1','2026-12-01',8,'S-1']]);
  const list=await (await f.request('users',users)).json();
  assert.deepEqual(list.users.find(row=>row.name==='personal').modules,['payments','accounting']);
  const accounting=await (await f.request('module-view?module=accounting',moduleView,f.staff)).json();
  assert.deepEqual(accounting.rows[0],['2026-12-02','Egreso','Gasto ficticio','',3]);
 }finally{f.db.db.close();}
});

test('perfil vendedor anterior conserva su catálogo sin acceso a datos privados',async()=>{
 const f=await fixture();try{
  const snapshot=await (await f.request('state',state,f.legacy)).json();
  assert.ok(snapshot.user.modules.includes('arrayan'));
  assert.deepEqual(snapshot.state.clients,[]);
  assert.equal((await f.request('module-view?module=clients',moduleView,f.legacy)).status,403);
  assert.equal((await f.request('state',state,f.legacy,'PUT',{})).status,403);
  assert.equal(accountPasswordMinimum('admin'),6);assert.equal(accountPasswordMinimum('sales'),6);
 }finally{f.db.db.close();}
});

test('el pato usa el estado de conexión y se coloca al lado del PIN',()=>{
 const source=readFileSync(new URL('./contracts-dashboard-ui.js',import.meta.url),'utf8');
 const start=source.indexOf('function paintConnectionDuck('),end=source.indexOf('function paintActivationPin()',start);
 const duck={dataset:{},setAttribute(name,value){this[name]=value;}};
 let mounted=null;
 const pin={parentElement:{querySelector:()=>mounted},before(el){mounted=el;}};
 const paint=new Function('document',source.slice(start,end)+';return paintConnectionDuck;')({createElement:()=>duck});
 paint(pin,false);assert.equal(mounted,duck);assert.equal(duck.dataset.state,'online');
 paint(pin,true);assert.equal(duck.dataset.state,'offline');assert.equal(duck['aria-label'],'Sin conexión a internet');
 const css=readFileSync(new URL('./contracts-dashboard.css',import.meta.url),'utf8');
 assert.match(css,/\[data-state=offline\] \.ct-duck-head\{transform:translateY\(4px\) rotate\(48deg\)\}/);
});

test('gestión de usuarios: edición, restablecimiento, eliminación y protección de administrador propio',async()=>{
 const f=await fixture();try{
  const name='qa_personal',salt='d'.repeat(64),token_hash='c'.repeat(64);
  assert.equal((await f.request('users',users,f.admin,'POST',{name,role:'sales',salt,token_hash,modules:['clients']})).status,201);
  await f.actor(name,f.staff);
  assert.equal((await f.request('users',users,f.staff,'DELETE',{name:'admin'})).status,403);
  assert.equal((await f.request('users',users,f.admin,'DELETE',{name:'admin'})).status,409);
  assert.equal((await f.request('users',users,f.admin,'PATCH',{name,operation:'edit',role:'sales',modules:['payments']})).status,200);
  assert.equal((await f.request('state',state,f.staff)).status,401);
  await f.actor(name,f.staff);
  assert.equal((await f.request('module-view?module=payments',moduleView,f.staff)).status,200);
  const nextSalt='e'.repeat(64),nextHash='f'.repeat(64);
  assert.equal((await f.request('users',users,f.admin,'PATCH',{name,operation:'reset-password',salt:nextSalt,token_hash:nextHash})).status,200);
  assert.equal((await f.request('state',state,f.staff)).status,401);
  assert.equal(f.db.db.prepare('SELECT token_hash FROM users WHERE name=?').get(name).token_hash,nextHash);
  assert.equal(f.db.db.prepare('SELECT salt FROM d1_user_passwords WHERE name=?').get(name).salt,nextSalt);
  await f.actor(name,f.staff);
  assert.equal((await f.request('users',users,f.admin,'DELETE',{name})).status,200);
  assert.equal((await f.request('state',state,f.staff)).status,401);
  assert.equal(f.db.db.prepare('SELECT role FROM users WHERE name=?').get(name).role,'reader');
  const list=await (await f.request('users',users)).json();assert.ok(!list.users.some(u=>u.name===name));
  assert.ok(list.users.every(u=>!('token_hash' in u)&&!('salt' in u)));
  const credential='9'.repeat(64),replacementHash=await hash(credential);
  const replacement={name,role:'sales',salt,token_hash:replacementHash,modules:['clients']};
  f.db.db.prepare('INSERT INTO users VALUES(?,?,?)').run('lector','reader','7'.repeat(64));
  assert.equal((await f.request('users',users,f.admin,'POST',{...replacement,name:'lector'})).status,409);
  assert.equal((await f.request('users',users,f.admin,'POST',{...replacement,token_hash:'7'.repeat(64)})).status,409);
  // A stale session left over by the prior implementation must stay invalid.
  await f.actor(name,f.staff);
  assert.equal((await f.request('users',users,f.admin,'POST',replacement)).status,201);
  assert.equal((await f.request('state',state,f.staff)).status,401);
  assert.equal(f.db.db.prepare('SELECT salt FROM d1_user_passwords WHERE name=?').get(name).salt,salt);
  assert.equal((await f.request('session',session,f.staff,'POST',{credential})).status,200);
  const updated=await (await f.request('users',users)).json();
  assert.deepEqual(updated.users.find(u=>u.name===name),{name,role:'sales',modules:['clients']});
 }finally{f.db.db.close();}
});

test('un inicio de sesión concurrente no conserva la credencial de una cuenta eliminada',async()=>{
 const f=await fixture();try{
  const credential='8'.repeat(64),name='qa_concurrente',salt='d'.repeat(64),token_hash=await hash(credential);
  assert.equal((await f.request('users',users,f.admin,'POST',{name,role:'admin',salt,token_hash})).status,201);
  const batch=f.db.batch.bind(f.db);
  f.db.batch=async queries=>{
   f.db.batch=batch;
   assert.equal((await f.request('users',users,f.admin,'DELETE',{name})).status,200);
   return batch(queries);
  };
  const login=await f.request('session',session,f.staff,'POST',{credential});
  assert.equal(login.status,401);
  assert.equal(login.headers.has('Set-Cookie'),false);
  assert.equal(f.db.db.prepare('SELECT count(*) AS n FROM app_sessions WHERE username=?').get(name).n,0);
 }finally{f.db.db.close();}
});
