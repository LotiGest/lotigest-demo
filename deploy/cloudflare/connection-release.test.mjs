import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('./app-bridge.js',import.meta.url),'utf8');
test('HTTP errors prove connectivity; transport failure remains reconnecting',async()=>{
 const code=source.slice(source.indexOf('const CLOUD_D1_PAUSE='),source.indexOf('// Conciliación'));
 for(const status of [401,403,409,500]){
  const ctx={localStorage:{getItem:()=>null},cloudOffline:true,AbortController,setTimeout,clearTimeout,fetch:async()=>({status,ok:false,json:async()=>({error:'prueba'})})};vm.createContext(ctx);vm.runInContext(code,ctx);
  await assert.rejects(ctx.cloudApi('state'),e=>e.status===status);assert.equal(ctx.cloudOffline,false);
 }
});
test('release notice ignores data revisions and dismissal survives a new session',async()=>{
 const storage=new Map();let version='1.0.95',revision=1;
 function boot(){
  const nodes={lgUpdateNotice:{hidden:true,style:{}},lgUpdateVersion:{},lgUpdateNow:{dataset:{}},lgUpdateLater:{dataset:{},addEventListener(_,fn){this.click=fn;}}};
  const ctx={CLOUD_BUILD_VERSION:'1.0.95',AbortController,setTimeout,clearTimeout,setInterval(){},navigator:{onLine:true},window:{addEventListener(){}},document:{visibilityState:'visible',addEventListener(){},getElementById:k=>nodes[k]},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},fetch:async()=>({ok:true,json:async()=>({version,revision})})};vm.createContext(ctx);vm.runInContext(source.slice(source.indexOf('let cloudVersionChecking=')),ctx);return {ctx,nodes};
 }
 let {ctx,nodes}=boot();await ctx.cloudCheckAvailableVersion();assert.equal(nodes.lgUpdateNotice.hidden,true);
 revision++;vm.runInContext('cloudVersionCheckedAt=0',ctx);await ctx.cloudCheckAvailableVersion();assert.equal(nodes.lgUpdateNotice.hidden,true);
 version='1.0.96';vm.runInContext('cloudVersionCheckedAt=0',ctx);await ctx.cloudCheckAvailableVersion();assert.equal(nodes.lgUpdateNotice.hidden,false);nodes.lgUpdateLater.click();
 ({ctx,nodes}=boot());await ctx.cloudCheckAvailableVersion();assert.equal(nodes.lgUpdateNotice.hidden,true);
 version='1.0.97';vm.runInContext('cloudVersionCheckedAt=0',ctx);await ctx.cloudCheckAvailableVersion();assert.equal(nodes.lgUpdateNotice.hidden,false);
});

test('aviso una sola vez aunque se reinicie la aplicación sin pulsar Más tarde',async()=>{
 const storage=new Map();let version='1.0.96';
 function boot(){
  const nodes={lgUpdateNotice:{hidden:true,style:{}},lgUpdateVersion:{},lgUpdateNow:{dataset:{}},lgUpdateLater:{dataset:{},addEventListener(){}}};
  const ctx={CLOUD_BUILD_VERSION:'1.0.95',AbortController,setTimeout,clearTimeout,setInterval(){},navigator:{onLine:true},window:{addEventListener(){}},document:{visibilityState:'visible',addEventListener(){},getElementById:k=>nodes[k]},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},fetch:async()=>({ok:true,json:async()=>({version,revision:Math.random()})})};
  vm.createContext(ctx);vm.runInContext(source.slice(source.indexOf('let cloudVersionChecking=')),ctx);return {ctx,nodes};
 }
 let a=boot();await a.ctx.cloudCheckAvailableVersion();assert.equal(a.nodes.lgUpdateNotice.hidden,false);
 a=boot();await a.ctx.cloudCheckAvailableVersion();assert.equal(a.nodes.lgUpdateNotice.hidden,true);
 version='1.0.97';vm.runInContext('cloudVersionCheckedAt=0',a.ctx);await a.ctx.cloudCheckAvailableVersion();assert.equal(a.nodes.lgUpdateNotice.hidden,false);
 version='1.0.95';vm.runInContext('cloudVersionCheckedAt=0',a.ctx);await a.ctx.cloudCheckAvailableVersion();assert.equal(a.nodes.lgUpdateNotice.hidden,true);
});
