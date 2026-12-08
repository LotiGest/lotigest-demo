import test from 'node:test';
import assert from 'node:assert/strict';
import {D1} from './test-d1.mjs';
import {encode} from '../../functions/api/app/state-records.js';
import {marker} from '../../functions/api/app/state-cache.js';
import {getPublicMap} from '../../functions/api/client-sales/_core.js';

const slug='ab'.repeat(12), points=[[0,0],[2,0],[0,2]];
function testMap(){
 const db=new D1(), sql=[];
 const state={lots:[{id:'lot-a',residenceId:'res-a',type:'solar',status:'available'},{id:'lot-private',residenceId:'res-a',type:'private',status:'available'}],
  residences:[{id:'res-a',name:'RESIDENCIAL FICTICIA'}],reservations:[],sales:[],ownershipStatements:[]};
 const insert=db.db.prepare('INSERT INTO app_records(key,payload) VALUES(?,?)');
 for(const row of encode(state))insert.run(row.key,row.payload);
 db.db.prepare('UPDATE app_meta SET revision=?,mutation=? WHERE id=1').run(5,'v5');
 const setStamp=(rev,mutation)=>db.db.prepare('INSERT OR REPLACE INTO app_read_cache(id,payload) VALUES(0,?)').run(marker(rev,mutation));
 setStamp(5,'v5');
 const geometry={viewBox:[0,0,10,10],roads:[],lots:[{id:'lot-a',points},{id:'lot-private',points}]};
 db.db.prepare('INSERT INTO public_lot_maps VALUES(?,?,?,?,?,?)').run('res-a',slug,'MAPA QA',JSON.stringify(geometry),'ficticio','2026-12-08T00:00:00Z');
 const prepare=db.prepare.bind(db);
 db.prepare=q=>{sql.push(q);return prepare(q)};
 const get=tag=>getPublicMap({params:{slug},env:{LOTIGEST_DB:db},request:new Request('https://test/api/client-sales/maps/'+slug,{headers:tag?{'If-None-Match':tag}:{}})});
 return {db,get,sql,setStamp,geometry};
}

test('mapa repetido usa una consulta indexada y no relee el inventario',async()=>{
 const f=testMap();try{
  const a=await f.get(),tag=a.headers.get('ETag'),body=await a.json();
  assert.equal(a.status,200);
  assert.ok(tag);
  assert.deepEqual(body.map.lots.map(({id,status})=>({id,status})),[{id:'lot-a',status:'available'}]);
  assert(f.sql.some(s=>s.includes('FROM app_records')));
  f.sql.length=0;
  const b=await f.get('W/'+tag);assert.equal(b.status,304);
  assert.equal(await b.text(),'');
  assert.equal(f.sql.length,1);
  assert(!f.sql[0].includes('app_records'));
  const plan=f.db.db.prepare('EXPLAIN QUERY PLAN '+f.sql[0]).all(slug).map(x=>x.detail).join('\n');
  assert.match(plan,/SEARCH p USING INDEX.*slug=\?/);
 }finally{f.db.db.close()}
});

test('un cambio de inventario, una edición directa o un mapa republicado nunca devuelven una copia obsoleta',async()=>{
 const f=testMap();try{
  const first=await f.get(),tag=first.headers.get('ETag');
  f.db.db.prepare('UPDATE app_records SET payload=? WHERE key=?').run(JSON.stringify({id:'lot-a',residenceId:'res-a',type:'solar',status:'sold'}),'["lots",0,0]');
  const edited=await f.get(tag);
  assert.equal(edited.status,200);
  assert.equal(edited.headers.get('ETag'),null);
  assert.equal((await edited.json()).map.lots[0].status,'sold');
  f.db.db.prepare('UPDATE app_meta SET revision=?,mutation=? WHERE id=1').run(6,'v6');f.setStamp(6,'v6');
  const written=await f.get(tag);assert.equal(written.status,200);
  const writtenTag=written.headers.get('ETag');assert.ok(writtenTag&&writtenTag!==tag);
  f.db.db.prepare('UPDATE public_lot_maps SET geometry_json=? WHERE slug=?').run(JSON.stringify({...f.geometry,viewBox:[0,0,20,20]}),slug);
  const republished=await f.get(writtenTag);assert.equal(republished.status,200);
  assert.deepEqual((await republished.json()).map.viewBox,[0,0,20,20]);
 }finally{f.db.db.close()}
});

test('sigue mostrando el mapa si la migración de caché no está aplicada',async()=>{
 const f=testMap();try{
  const tag=(await f.get()).headers.get('ETag');
  for(const {name} of f.db.db.prepare("SELECT name FROM sqlite_schema WHERE type='trigger'").all())
   f.db.db.exec('DROP TRIGGER '+name);
  f.db.db.exec('DROP TABLE app_read_cache');
  const r=await f.get(tag);assert.equal(r.status,200);
  assert.equal(r.headers.get('ETag'),null);
  assert.equal((await r.json()).map.lots[0].id,'lot-a');
 }finally{f.db.db.close()}
});
