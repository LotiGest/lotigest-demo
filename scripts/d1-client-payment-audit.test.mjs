import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {encode,recordRange} from '../functions/api/app/state-records.js';
import {query,sumClientPayments,MAX_FRAGMENTS_PER_COLLECTION} from './d1-client-payment-audit.mjs';

function fixture(state, prior){
 const db=new DatabaseSync(':memory:');
 db.exec('CREATE TABLE app_records (key TEXT PRIMARY KEY,payload TEXT NOT NULL)');
 const rows=encode(state,prior?encode(prior):[],!!prior);
 const insert=db.prepare('INSERT INTO app_records VALUES(?,?)');
 for(const {key,payload} of rows)insert.run(key,payload);
 return {db,rows};
}

test('uses primary-key ranges, consumes only the needed collections, and matches the legacy grouped total',()=>{
 const sales=Array.from({length:2600},(_,i)=>({id:'s'+i,clientId:'c'+(i%100)}));
 const payments=Array.from({length:3000},(_,i)=>({saleId:'s'+(i%2600),amount:((i%100)+11)/100}));
 const {db}=fixture({sales,payments,clients:Array.from({length:200},(_,i)=>({id:'c'+i})), historicalPayments:[{amount:100000}]});
 try{
  // A reference preserving the legacy semantics for complete single-fragment records.
  const reference=db.prepare(`SELECT json_extract(s.payload,'$.clientId') AS clientId, COUNT(*) AS rows,
     ROUND(SUM(json_extract(p.payload,'$.amount'))*100) AS totalCents
    FROM app_records AS p JOIN app_records AS s ON json_extract(s.payload,'$.id')=json_extract(p.payload,'$.saleId')
    WHERE p.key LIKE '["payments",%' AND s.key LIKE '["sales",%'
      AND json_extract(s.payload,'$.clientId') IN (?,?) GROUP BY clientId`).all('c2','c9');
  const result=sumClientPayments(db,['c2','c9','c200']);
  assert.deepEqual(result,reference.map(x=>({...x})));
  const parameters=['sales','$order:sales','payments','$order:payments'].flatMap(n=>[...recordRange(n),MAX_FRAGMENTS_PER_COLLECTION+1]);
  const plan=db.prepare('EXPLAIN QUERY PLAN '+query).all(...parameters).map(x=>x.detail);
  assert.equal(plan.filter(s=>/SEARCH app_records.*INDEX/.test(s)).length,5,plan.join('\n'));
  assert(!plan.some(s=>/SCAN app_records/.test(s)),plan.join('\n'));
  assert.equal(db.prepare(query).all(...parameters).length,5601);
 }finally{db.close()}
});

test('uses complete fragments, even for reordered sales and payments',()=>{
 const one={id:'1',clientId:'a',note:'x'.repeat(40000)},two={id:'2',clientId:'b'};
 const p={id:'pay',saleId:'1',amount:2.55,note:'x'.repeat(40000)},q={id:'pay2',saleId:'2',amount:3};
 const {db}=fixture({sales:[two,one],payments:[q,p]},{sales:[one,two],payments:[p,q]});
 try{assert.deepEqual(sumClientPayments(db,['a','b']),[{clientId:'a',rows:1,totalCents:255},{clientId:'b',rows:1,totalCents:300}])}
 finally{db.close()}
});

test('over-limit or missing data never returns a partial total',()=>{
 const {db}=fixture({sales:[{id:'s',clientId:'c'}],payments:[{saleId:'s',amount:1},{saleId:'s',amount:2}]});
 try{
  assert.throws(()=>sumClientPayments(db,['c'],{fragmentLimit:1}),/parcial/);
  db.prepare('DELETE FROM app_records WHERE key=?').run('["payments",1,0]');
  assert.throws(()=>sumClientPayments(db,['c']),/parcial/);
  assert.throws(()=>sumClientPayments(db,['c','c']),/distintos/);
 }finally{db.close()}
});
