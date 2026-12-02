import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('./app-bridge.js',import.meta.url),'utf8');
const code=source.slice(source.indexOf('async function cloudManualUpdate(){'),source.indexOf("document.addEventListener('click',event=>{",source.indexOf('async function cloudManualUpdate(){')));
function setup(){
 const calls=[],ctx={navigator:{onLine:true},cloudBlocked:false,cloudBusy:false,cloudQueue:{latest:'new',confirmed:'old',pending:null},cloudUserRequestedUpdate:false,CLOUD_BUILD_VERSION:'1.0.96',toast:m=>calls.push(['toast',m]),cloudStatus:m=>calls.push(['status',m]),confirm:()=>{calls.push(['confirm']);return false;},fetch:async()=>{calls.push(['version']);return {ok:true,json:async()=>({version:'1.0.97'})};}};
 ctx.cloudRetryPending=async()=>{calls.push(['sync']);ctx.cloudQueue.confirmed=ctx.cloudQueue.latest;return true;};
 vm.createContext(ctx);vm.runInContext(code,ctx);return {ctx,calls};
}
test('actualizar sincroniza antes de consultar e instalar una versión',async()=>{
 const {ctx,calls}=setup();await ctx.cloudManualUpdate();assert.deepEqual(calls.map(x=>x[0]),['sync','version','confirm']);
});
test('conflicto conservado bloquea actualización sin descartar ni descargar automáticamente',async()=>{
 const {ctx,calls}=setup();ctx.cloudBlocked=true;ctx.cloudQueue.pending={raw:'new'};const before=JSON.stringify(ctx.cloudQueue);
 ctx.cloudRetryPending=async()=>{calls.push(['sync']);return false;};await ctx.cloudManualUpdate();
 assert.equal(JSON.stringify(ctx.cloudQueue),before);assert.deepEqual(calls.map(x=>x[0]),['sync','status']);assert.equal(ctx.cloudUserRequestedUpdate,false);
});
test('espera el guardado en curso; un reintento fallido nunca instala',async()=>{
 const {ctx,calls}=setup();ctx.cloudBusy=true;let release;ctx.cloudRetryPending=()=>new Promise(r=>{release=r;});const update=ctx.cloudManualUpdate();
 assert.equal(calls.length,0);ctx.cloudBusy=false;ctx.cloudQueue.confirmed='new';release(true);await update;assert.deepEqual(calls.map(x=>x[0]),['version','confirm']);
 const failed=setup();failed.ctx.cloudRetryPending=async()=>{throw Error('SIN RED');};await failed.ctx.cloudManualUpdate();assert.deepEqual(failed.calls.map(x=>x[0]),['status']);
});
test('estado confirmado no requiere sincronización; sin red conserva cambios',async()=>{
 const {ctx,calls}=setup();ctx.cloudQueue.confirmed='new';await ctx.cloudManualUpdate();assert.deepEqual(calls.map(x=>x[0]),['version','confirm']);
 const offline=setup();offline.ctx.navigator.onLine=false;await offline.ctx.cloudManualUpdate();assert.deepEqual(offline.calls.map(x=>x[0]),['toast']);assert.equal(offline.ctx.cloudQueue.latest,'new');
});

test('misma versión o anterior no confirma ni instala y conserva los registros',async()=>{
 for(const version of ['1.0.96','1.0.95']){
  const {ctx,calls}=setup();ctx.cloudQueue.confirmed='new';ctx.fetch=async()=>({ok:true,json:async()=>({version})});
  await ctx.cloudManualUpdate();assert.deepEqual(calls.map(x=>x[0]),['toast']);
  assert.equal(ctx.cloudUserRequestedUpdate,false);assert.equal(ctx.cloudQueue.latest,'new');
 }
});
test('cambios surgidos al confirmar impiden activar la versión',async()=>{
 const {ctx,calls}=setup();ctx.cloudQueue.confirmed='new';
 ctx.confirm=()=>{ctx.cloudQueue.latest='otro pago';return true;};
 await ctx.cloudManualUpdate();assert.deepEqual(calls.map(x=>x[0]),['version','status']);
 assert.equal(ctx.cloudUserRequestedUpdate,false);assert.equal(ctx.cloudQueue.latest,'otro pago');
});
test('instalación aceptada navega una vez y conserva datos; un pago durante la descarga pausa la navegación',async()=>{
 for(const newPayment of [false,true]){
  const {ctx,calls}=setup();ctx.cloudQueue.confirmed='new';ctx.confirm=()=>true;
  let updates=0;ctx.navigator.serviceWorker={getRegistration:async()=>({update:async()=>{
   updates++;if(newPayment)ctx.cloudQueue.latest='pago durante instalación';
  }})};ctx.cloudRegistration=null;
  ctx.location={replace:url=>calls.push(['navigate',url])};
  await ctx.cloudManualUpdate();assert.equal(updates,1);
  assert.equal(calls.filter(x=>x[0]==='navigate').length,newPayment?0:1);
  assert.equal(ctx.cloudQueue.latest,newPayment?'pago durante instalación':'new');
  if(!newPayment)assert.match(calls.find(x=>x[0]==='navigate')[1],/lotigestVersion=1.0.97&manual=/);
 }
});
