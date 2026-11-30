import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {failure} from '../../functions/api/app/shared.js';
test('límite diario D1 informa recuperación y Retry-After sin ocultar el motivo',async()=>{
 const before=Date.now();const r=failure(Error("Your account has exceeded D1's free tier daily row read limit."));const info=await r.json();
 assert.equal(r.status,503);assert.equal(info.code,'D1_DAILY_LIMIT');assert.equal(info.retryAt%86400000,0);assert.ok(info.retryAt>before&&info.retryAt<=before+86400000);assert.ok(Number(r.headers.get('Retry-After'))>0);
 const wrapped=failure(Object.assign(Error('D1_ERROR'),{cause:Error('daily row write limit exceeded')}));assert.equal((await wrapped.json()).code,'D1_DAILY_LIMIT');
});
test('validación y errores genéricos no se confunden con límite diario',async()=>{
 const r=failure(Object.assign(Error('Importe inválido'),{status:400}));assert.deepEqual(await r.json(),{error:'Importe inválido'});assert.equal(r.status,400);
});
test('una respuesta de cuota pausa consultas hasta reset incluso tras recargar',async()=>{
 const source=readFileSync(new URL('./app-bridge.js',import.meta.url),'utf8'),code=source.slice(source.indexOf('const CLOUD_D1_PAUSE='),source.indexOf('// Conciliación'));
 const saved=new Map(),until=Date.now()+60000;let calls=0;
 const context=()=>({cloudOffline:false,AbortController,setTimeout,clearTimeout,localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)},fetch:async()=>{calls++;return {ok:false,status:503,json:async()=>({error:'Cuota diaria agotada',code:'D1_DAILY_LIMIT',retryAt:until})};}});
 let ctx=context();vm.createContext(ctx);vm.runInContext(code,ctx);
 await assert.rejects(ctx.cloudApi('state'),e=>e.code==='D1_DAILY_LIMIT');await assert.rejects(ctx.cloudApi('state'),e=>e.code==='D1_DAILY_LIMIT');assert.equal(calls,1);
 ctx=context();vm.createContext(ctx);vm.runInContext(code,ctx);await assert.rejects(ctx.cloudApi('session'),e=>e.code==='D1_DAILY_LIMIT');assert.equal(calls,1);
 vm.runInContext('cloudD1Pause.until=Date.now()-1',ctx);await assert.rejects(ctx.cloudApi('state'));assert.equal(calls,2);
});
