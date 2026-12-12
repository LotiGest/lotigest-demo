import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pbkdf2Sync} from 'node:crypto';
import vm from 'node:vm';

const accessSource=readFileSync(new URL('./acceso-nube.js',import.meta.url),'utf8');
const bridge=readFileSync(new URL('./app-bridge.js',import.meta.url),'utf8');
const scope=(start,end)=>bridge.slice(bridge.indexOf(start),bridge.indexOf(end,bridge.indexOf(start)+start.length));
const salt='5b'.repeat(32),password=' clave ficticia ñ ';
function accessFixture(status=200){
 const calls=[],window={};
 const fetch=async(url,options)=>{calls.push([url,options.method,options.cache]);return {ok:status===200,json:async()=>status===200?{salt}:{error:'Credenciales incorrectas.'}}};
 vm.runInNewContext(accessSource,{window,fetch,crypto,TextEncoder,URLSearchParams});
 return {calls,access:window.lotigestAccess};
}
test('login calcula la misma credencial y recupera la sal en un solo GET',async()=>{
 const {calls,access}=accessFixture();
 const result=await access.credentialWithSalt(' Ficticia ',password);
 assert.equal(result.salt,salt);
 assert.equal(result.credential,pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex'));
 assert.deepEqual(calls,[['/api/d1/users?username=ficticia','GET','no-store']]);
});
test('sal fallida no se vuelve a pedir; se mantiene la API anterior',async()=>{
 const {calls,access}=accessFixture(401);
 await assert.rejects(access.credentialWithSalt('ficticia',password),/incorrectas/);
 assert.equal(await access.credential(' ',' legado '),'legado');
 assert.equal(calls.length,1);
});
function sessionStorage(initial={}){
 const data=new Map(Object.entries(initial));
 return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
}
test('arranque carga estado una sola vez, conserva validación y descarta respuesta antigua',async()=>{
 const calls=[],status=[],context={cloudAuthBusy:false,cloudBootEpoch:0,sessionStorage:sessionStorage(),navigator:{onLine:true},
  cloudStatus:m=>status.push(m),cloudApi:async(p,o)=>{calls.push([p,o?.method??'GET']);return {user:{name:'qa'},revision:7}},
  cloudLoad:async({initialRemote})=>{assert.equal(initialRemote.revision,7);calls.push(['adopted'])}};
 vm.createContext(context);vm.runInContext(scope('async function cloudBoot(){',"window.addEventListener('online'"),context);
 await context.cloudBoot();assert.deepEqual(calls,[['state','GET'],['adopted']]);
 context.cloudApi=async()=>{context.cloudBootEpoch++;return {}};
 await context.cloudBoot();assert.equal(calls.length,2);
 context.cloudApi=async()=>{throw Object.assign(Error('Sin acceso'),{status:401})};
 await context.cloudBoot();assert.equal(status.at(-1),'Inicia sesión.');
 context.cloudApi=async()=>{throw Object.assign(Error('Cuota diaria'),{status:503,code:'D1_DAILY_LIMIT'})};
 await context.cloudBoot();assert.equal(status.at(-1),'Cuota diaria');
 context.cloudApi=async(p,o)=>calls.push([p,o.method]);
 context.sessionStorage.setItem('lotigest_signed_out','yes');
 await context.cloudBoot();assert.deepEqual(calls.at(-1),['session','DELETE']);
});
test('el nuevo login no solicita una segunda sal y conserva verificador local',async()=>{
 const {access,calls}=accessFixture(),actions=[];
 const form={querySelector:()=>null,reset:()=>actions.push('reset')};
 const context={lotigestAccess:access,cloudBootEpoch:0,cloudAuthBusy:false,cloudBlocked:false,cloudUser:null,cloudCredential:null,sessionStorage:sessionStorage(),URLSearchParams,
  FormData:class{get(k){return k==='user'?' Ficticia ':password}},resetCloudSession:()=>{},cloudStatus:()=>{},toast:()=>{},
  cloudApi:async(path,{method})=>{actions.push([path,method]);return {user:{name:'ficticia'}}},
  cloudRememberLogin:async(name,s,c)=>{assert.equal(s,salt);assert.equal(c.length,64);actions.push(['remember',name])},cloudLoad:async()=>actions.push('load'),
  fetch:()=>assert.fail('Segunda consulta de sal')};
 vm.createContext(context);vm.runInContext(scope('async function cloudLogin(form){','async function cloudLogout'),context);
 await context.cloudLogin(form);
 assert.equal(calls.length,1);
 assert.deepEqual(actions,[['session','POST'],['remember','ficticia'],'reset','load']);
});
function refreshHarness(method){
 const operations=[],verified=JSON.stringify({payments:[]}),proposed=JSON.stringify({payments:[{id:'qa',amount:7}]});
 const context={document:{visibilityState:'visible'},navigator:{onLine:true},Date,crypto,activeModal:null,cloudUser:{role:'admin'},
  cloudD1Paused:()=>false,cloudNextWrite:0,cloudRetryDelay:0,cloudLastRefresh:0,cloudReady:true,cloudAuthBusy:false,cloudBlocked:false,
  cloudBusy:false,cloudRefreshBusy:false,cloudOffline:false,cloudCredential:'ficticia',SESSION:'session',sessionStorage:sessionStorage(),
  cloudQueue:{owner:'qa',pending:null,revision:7,confirmed:verified,latest:method==='clean'?verified:proposed},
  cloudStatus:()=>{},cloudPaintSync:()=>{},cloudHasPending:()=>Boolean(context.cloudQueue.pending||context.cloudQueue.latest!==context.cloudQueue.confirmed),cloudFlushFiles:async()=>{},cloudPersist:()=>{},render:()=>{},cloudLoad:async()=>assert.fail('Recarga sin cambio de revisión'),
  db:{},readStoredLotigest:JSON.parse,cloudMergeIndependent:(base,local,remote)=>({...remote,payments:local.payments}),
  cloudApi:async(p,o)=>{
   operations.push([p,o?.method??'GET']);
   if(method==='conflict'&&operations.length===1)throw Object.assign(Error('Conflicto'),{status:409});
   if(method==='conflict'&&operations.length===2)return {revision:8,state:{company:{name:'Remoto'},payments:[]}};
   if(method==='conflict'&&o?.method==='PUT'){const payload=JSON.parse(o.body);assert.equal(payload.revision,8);assert.equal(payload.state.company.name,'Remoto');assert.equal(payload.state.payments[0].id,'qa');return {revision:9}}
   if(o?.method==='PUT'&&method==='unavailable')throw Object.assign(Error('Cuota'),{status:503});
   if(o?.method==='PUT')return {revision:8};
   return {revision:context.cloudQueue.revision};
  }};
 vm.createContext(context);
 vm.runInContext(scope('let cloudFlushFlight','// Retry only')+scope('async function cloudRefresh(){','function cloudActivateUpdate'),context);
 return {context,operations};
}
test('abono confirmado evita una consulta redundante; nueva actualización limpia sí comprueba la revisión',async()=>{
 const {context,operations}=refreshHarness('dirty');await context.cloudRefresh();
 assert.deepEqual(operations,[['state','PUT']]);assert.equal(context.cloudQueue.revision,8);
 assert.equal(context.cloudQueue.latest,context.cloudQueue.confirmed);assert.equal(context.cloudRefreshBusy,false);
 await context.cloudRefresh();
 assert.deepEqual(operations,[['state','PUT'],['state?revision=1','GET']]);
});
test('un PUT 503 no se presenta como confirmado ni borra el abono pendiente',async()=>{
 const {context,operations}=refreshHarness('unavailable');await context.cloudRefresh();
 assert.deepEqual(operations,[['state','PUT']]);assert.equal(context.cloudQueue.revision,7);
 assert.equal(context.cloudQueue.pending.raw,context.cloudQueue.latest);
 assert(vm.runInContext('cloudNextWrite',context)>Date.now());assert.equal(context.cloudRefreshBusy,false);
});

test('un conflicto 409 conserva la lectura que hace falta para conciliar antes de confirmar',async()=>{
 const {context,operations}=refreshHarness('conflict');await context.cloudRefresh();
 assert.deepEqual(operations,[['state','PUT'],['state','GET'],['state','PUT']]);
 assert.equal(context.cloudQueue.revision,9);assert.equal(context.cloudQueue.pending,null);
 assert.equal(JSON.parse(context.cloudQueue.confirmed).company.name,'Remoto');
});

test('el indicador permanece en la barra y sigue mostrando pendientes aunque D1 pase al menú de cuenta',()=>{
 const label={textContent:''},panel={hidden:true,style:{}};
 const button={dataset:{},attributes:{},setAttribute(key,value){this.attributes[key]=value;},querySelector:()=>label,
  getBoundingClientRect:()=>({bottom:40})};
 let painted;
 const tools={prepend(el){painted=el;el.parentElement=this;}};
 const accountDetails={};
 const d1={parentElement:tools,after(el){painted=el;this.nextElementSibling=el;el.parentElement=tools;}};
 const context={cloudReady:true,cloudUser:{name:'qa',role:'admin'},cloudQueue:{latest:'nuevo',confirmed:'anterior'},
  navigator:{onLine:true},cloudBusy:false,cloudBlocked:false,cloudOffline:false,cloudD1Paused:()=>false,
  document:{querySelector:selector=>selector==='.ct-d1-usage'?d1:tools,getElementById:id=>id==='lotigest-cloud-status'?panel:painted,createElement:()=>button,addEventListener(){}},
  window:{addEventListener(){}},Math};
 vm.createContext(context);vm.runInContext(scope("let cloudSyncMessage=", "function cloudStatus(")+"\ncloudAttachmentOwner='qa';cloudAttachmentCount=0;cloudPaintSync();",context);
 assert.equal(d1.nextElementSibling,button);assert.equal(button.dataset.state,'pending');assert.equal(label.textContent,'Pendiente');
 d1.parentElement=accountDetails;delete d1.nextElementSibling;
 vm.runInContext("cloudPaintSync();",context);
 assert.equal(button.parentElement,tools);assert.equal(button.dataset.state,'pending');
 assert.equal(panel.hidden,true);
 button.onclick();assert.equal(panel.hidden,false);assert.equal(panel.style.top,'48px');
 button.onclick();assert.equal(panel.hidden,true);
 vm.runInContext("cloudQueue.confirmed=cloudQueue.latest;cloudAttachmentCount=1;cloudPaintSync();",context);
 assert.equal(button.dataset.state,'pending');
 vm.runInContext("cloudAttachmentCount=0;cloudPaintSync();",context);
 assert.equal(button.dataset.state,'synced');assert.equal(label.textContent,'Al día');
 vm.runInContext("navigator.onLine=false;cloudPaintSync();",context);
 assert.equal(button.dataset.state,'waiting');assert.equal(label.textContent,'Sin conexión');assert.equal(panel.hidden,true);
});
