import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const finance=readFileSync(new URL('../deploy/cloudflare/finance-dashboard-ui.js',import.meta.url),'utf8');
const cc=readFileSync(new URL('../deploy/cloudflare/contract-collections-only-ui.js',import.meta.url),'utf8');
test('índice financiero conserva el primer recibo incluso si hay IDs repetidos',()=>{
 const start=finance.indexOf('function fnFirstIndex'),end=finance.indexOf(' financeMovements=function',start);
 const index=new Function(finance.slice(start,end)+';return fnFirstIndex')();
 const rows=Array.from({length:20000},(_,i)=>({id:String(i),amount:i}));rows.push({id:'42',amount:999});
 const map=index(rows,p=>p.id);
 for(const id of ['0','42','19999','missing'])assert.equal(map.get(id),rows.find(p=>p.id===id));
});
test('índice de prima conserva todos los solares por cliente y residencial',()=>{
 const start=cc.indexOf('function ccPrimaLotIndex'),end=cc.indexOf('  lotigestPrimaStatus=function',start);
 const index=new Function(cc.slice(start,end)+';return ccPrimaLotIndex')();
 const state={lots:[{id:'A',residenceId:'R',ownerClientId:'C'},{id:'B',residenceId:'R'},{id:'D',residenceId:'S',ownerClientId:'C'}],sales:[{lotId:'A',clientId:'X'},{lotId:'B',clientId:'C'},{lotId:'D',clientId:'C'}]};
 const before=JSON.stringify(state),actual=index(state,'R');
 for(const client of ['C','X','Y']){
  const expected=state.lots.filter(l=>l.residenceId==='R'&&(l.ownerClientId===client||state.sales.some(s=>s.lotId===l.id&&s.clientId===client))).map(l=>l.id);
  assert.deepEqual([...(actual.get(client)||[])].sort(),expected.sort());
 }
 assert.equal(JSON.stringify(state),before);
});
