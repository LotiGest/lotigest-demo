import test from 'node:test';import assert from 'node:assert/strict';
import {fixture} from '../deploy/cloudflare/test-d1.mjs';
import {historicalRepairStatements} from '../historical-joint-transaction.mjs';
const old={key:'["payments",0,0]',payload:'{"id":"P1","amount":100}'};
const plan=()=>({meta:{revision:7,mutation:'old'},repairId:'REPAIR-QA',actor:'admin',at:'2026-12-03T04:00:00Z',totalBefore:10000,totalAfter:10000,backup:[old],removed:[],changes:[{key:old.key,payload:'{"id":"P1","amount":50}'},{key:'["payments",1,0]',payload:'{"id":"P2","amount":50}'}]});
async function seeded(){const f=await fixture();f.db.db.prepare('UPDATE app_meta SET revision=7,mutation=? WHERE id=1').run('old');f.db.db.prepare('INSERT INTO app_records(key,payload) VALUES(?,?)').run(old.key,old.payload);return f;}
const run=(db,batch)=>db.batch(batch.statements.map(q=>db.prepare(q.sql).bind(...q.params)));
test('reparación guarda respaldo y revisión juntos, invalida caché y rechaza repetición',async()=>{
 const {db}=await seeded(),batch=historicalRepairStatements(plan(),{attempt:'attempt'}),result=await run(db,batch);assert.equal(result[0].meta.changes,1);
 assert.equal(db.db.prepare('SELECT payload FROM app_history WHERE revision=8 AND key=?').get(old.key).payload,old.payload);
 assert.equal(db.db.prepare('SELECT revision FROM app_meta WHERE id=1').get().revision,8);assert.equal(db.db.prepare('SELECT count(*) n FROM app_records').get().n,2);assert.equal(db.db.prepare('SELECT payload FROM app_read_cache WHERE id=0').get(),undefined);
 assert.equal((await run(db,batch))[0].meta.changes,0);assert.equal(db.db.prepare('SELECT count(*) n FROM app_mutations').get().n,1);
});
test('revisión o contenido cambiado impide toda escritura y un fallo revierte también la revisión',async()=>{
 for(const stale of ['revision','payload']){const {db}=await seeded();if(stale==='revision')db.db.exec('UPDATE app_meta SET revision=8');else db.db.prepare('UPDATE app_records SET payload=?').run('CAMBIO EXTERNO');const result=await run(db,historicalRepairStatements(plan()));assert.equal(result[0].meta.changes,0);assert.equal(db.db.prepare('SELECT count(*) n FROM app_history').get().n,0);assert.equal(db.db.prepare('SELECT count(*) n FROM app_records').get().n,1);}
 const {db}=await seeded(),batch=historicalRepairStatements(plan());batch.statements.push({sql:'INSERT INTO no_such_table VALUES(1)',params:[]});await assert.rejects(run(db,batch));assert.equal(db.db.prepare('SELECT revision FROM app_meta WHERE id=1').get().revision,7);assert.equal(db.db.prepare('SELECT payload FROM app_records').get().payload,old.payload);assert.equal(db.db.prepare('SELECT count(*) n FROM app_history').get().n,0);
});
