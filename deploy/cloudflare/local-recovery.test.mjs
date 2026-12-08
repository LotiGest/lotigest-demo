import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('./app-bridge.js',import.meta.url),'utf8');
const mergeSource=source.slice(source.indexOf('function cloudMergeIndependent('),source.indexOf('function cloudCompressCache('));
const pendingSource=source.slice(source.indexOf('function cloudPendingEnvelope('),source.indexOf('(()=>{\n const oldBackup=typeof backupPage'));
const context={location:{origin:'https://lotigestpro.pages.dev'},validateLotigestBackup:s=>assert.equal(s.version,3)};
vm.createContext(context);vm.runInContext(mergeSource+'\n'+pendingSource,context);
const base={version:3,company:{name:'QA'},clients:[],lots:[],sales:[],payments:[]};
const add=(state,n,ref=String(1000+n))=>({...state,clients:[...state.clients,{id:'C'+n}],lots:[...state.lots,{id:'L'+n}],sales:[...state.sales,{id:'S'+n,clientId:'C'+n,lotId:'L'+n}],payments:[...state.payments,{id:'P'+n,saleId:'S'+n,receiptReference:ref}]});
const queue=(state,rev=1)=>({owner:'admin',revision:rev,confirmed:JSON.stringify(state),latest:JSON.stringify(state),pending:null});
test('pending export contains baseline and local changes without credentials; merge preserves other receipts',()=>{
 const q=queue(base),local=add(base,1);q.latest=JSON.stringify(local);q.credential='never export';
 const file=context.cloudPendingEnvelope(q);
 assert.equal(JSON.stringify(file).includes('never export'),false);
 const remote=add(base,2),out=context.cloudPendingMerge(file,queue(remote,2),context.location.origin);
 assert.equal(out.payments.length,2);
 assert.equal(out.payments.map(x=>x.receiptReference).sort().join(','),'1001,1002');
 assert.equal(context.cloudPendingMerge(file,queue(local,2),context.location.origin).payments.length,1);
});
test('reject duplicate correlativos, foreign sites/accounts, dirty state and wrong baseline',()=>{
 const q=queue(base);q.latest=JSON.stringify(add(base,1));const file=context.cloudPendingEnvelope(q);
 assert.throws(()=>context.cloudPendingMerge(file,queue(add(base,2,'0001001'),2),context.location.origin),/Coinciden/);
 assert.throws(()=>context.cloudPendingMerge(file,{...queue(base),owner:'other'},context.location.origin),/no corresponde/);
 assert.throws(()=>context.cloudPendingMerge(file,queue(base),'https://other.test'),/no corresponde/);
 assert.throws(()=>context.cloudPendingMerge(file,q,context.location.origin),/sincroniza/);
 assert.throws(()=>context.cloudPendingMerge(file,queue(add(base,2)),context.location.origin),/no coincide/);
});
test('local work requires same authenticated admin, confirmed baseline, outage and no conflict',()=>{
 const code=source.slice(source.indexOf('function cloudLocalWorkAllowed('),source.indexOf('function cloudRememberQuota('));
 const ctx={cloudReady:true,cloudUser:{name:'admin',role:'admin'},cloudQueue:{...queue(base),latest:JSON.stringify(add(base,1))},cloudBlocked:false,cloudBusy:false,cloudD1Paused:()=>true,cloudOffline:false,navigator:{onLine:true}};
 vm.createContext(ctx);vm.runInContext(code,ctx);assert.equal(ctx.cloudLocalWorkAllowed(),true);
 ctx.cloudBlocked=true;assert.equal(ctx.cloudLocalWorkAllowed(),false);ctx.cloudBlocked=false;
 ctx.cloudUser.role='sales';assert.equal(ctx.cloudLocalWorkAllowed(),false);ctx.cloudUser.role='admin';
 ctx.cloudQueue.confirmed=null;assert.equal(ctx.cloudLocalWorkAllowed(),false);
 ctx.cloudQueue.confirmed=JSON.stringify(base);ctx.cloudD1Paused=()=>false;assert.equal(ctx.cloudLocalWorkAllowed(),false);
});
