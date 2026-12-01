import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {decode,encode,readCollections} from '../../functions/api/app/state-records.js';
import {snapshot} from '../../functions/api/app/state-cache.js';
import {onRequest as state} from '../../functions/api/app/state.js';
import {listRequests} from '../../functions/api/client-sales/_core.js';
import {onRequest as pin} from '../../functions/api/app/admin-pin.js';
import {onRequest as verify} from '../../functions/api/verificar-recibo.js';
import {fixture,empty} from './test-d1.mjs';

const payment=i=>({id:'P'+i,saleId:'S',amount:1,date:'2026-11-01'});
function portfolio(){
 const s=empty();
 s.clients=[{id:'C',name:'CLIENTE FICTICIO'}];s.lots=[{id:'L'}];
 s.sales=[{id:'S',lotId:'L',clientId:'C',type:'credit',date:'2026-01-01',price:200000,downPayment:0,months:200}];
 s.payments=Array.from({length:1600},(_,i)=>payment(i));
 return s;
}
function seed(f,s){
 const stmt=f.db.db.prepare('INSERT INTO app_records(key,payload) VALUES(?,?)');
 for(const row of encode(s))stmt.run(row.key,row.payload);
}
const put=(f,s,revision,mutation=crypto.randomUUID())=>state({env:f.env,request:new Request('https://test/api/app/state',{
 method:'PUT',headers:{Cookie:f.cookie,'Content-Type':'application/json'},body:JSON.stringify({state:s,revision,mutation})})});
const rowsOf=f=>f.db.db.prepare('SELECT key,payload FROM app_records').all();
const inbox=(f,tag,cookie=f.cookie)=>listRequests({env:f.env,request:new Request('https://test/api/client-sales/requests',{
 headers:{Cookie:cookie,...(tag?{'If-None-Match':tag}:{})}})});

test('anteponer un abono entre 1600 conserva el orden, la auditoría y los recibos sin reescribir los anteriores',async()=>{
 const f=await fixture(),s=portfolio();seed(f,s);
 const old=new Map(rowsOf(f).map(r=>[r.key,r.payload]));
 s.payments.unshift({...payment('nuevo'),amount:1000});
 const mutation=crypto.randomUUID(),r=await put(f,s,0,mutation);
 assert.equal(r.status,200,await r.text());
 const after=rowsOf(f);
 assert.equal(after.filter(r=>old.get(r.key)!==r.payload).length,3);
 assert.equal(f.db.db.prepare('SELECT COUNT(*) n FROM app_history').get().n,1);
 const compact=await snapshot(f.db);
 assert.equal(compact.rebuild,undefined);assert.ok(compact.chunks.size<=32);
 assert.deepEqual(decode(compact.rows),s);assert.deepEqual(decode(after),s);
 assert.deepEqual((await readCollections(f.db,['payments'])).state,{payments:s.payments});
 assert.equal((await put(f,s,0,mutation)).status,200);assert.equal((await put(f,s,0)).status,409);
 const moved=structuredClone(s);moved.payments.reverse();moved.payments.splice(8,3);
 assert.deepEqual(decode(encode(moved,after,true)),moved);
});

test('una corrección externa invalida la copia compacta y un servidor antiguo no puede sobrescribir el orden',async()=>{
 const f=await fixture(),s=portfolio();seed(f,s);
 s.payments.unshift({...payment('nuevo'),amount:1000});assert.equal((await put(f,s,0)).status,200);
 f.db.db.prepare('UPDATE app_records SET payload=? WHERE key=?').run(JSON.stringify({id:'C',name:'CORRECCIÓN'}),'["clients",0,0]');
 const external=await snapshot(f.db);assert.equal(external.rebuild,true);
 const updated=decode(external.rows);assert.equal(updated.clients[0].name,'CORRECCIÓN');
 updated.company.name='CAMBIO';assert.equal((await put(f,updated,1)).status,200);
 assert.deepEqual(decode((await snapshot(f.db)).rows),updated);
 f.db.db.exec('BEGIN');
 f.db.db.prepare('UPDATE app_meta SET revision=3,mutation=? WHERE id=1').run('legacy');
 f.db.db.exec('DELETE FROM app_records');
 assert.throws(()=>f.db.db.exec("INSERT INTO app_mutations VALUES('legacy',3,'previous','admin','date')"),/current Lotigest API/);
 f.db.db.exec('ROLLBACK');assert.deepEqual(decode(rowsOf(f)),updated);
});

test('la campana autentica, omite carteras sin cambios y detecta ediciones aun con la misma fecha',async()=>{
 const f=await fixture();assert.equal((await inbox(f)).headers.get('ETag'),null);
 assert.equal((await put(f,empty(),0)).status,200);
 const tag=(await inbox(f)).headers.get('ETag');assert.ok(tag);
 const sql=[],prepare=f.db.prepare.bind(f.db);f.db.prepare=q=>{sql.push(q);return prepare(q);};
 const same=await inbox(f,tag);assert.equal(same.status,304);assert.equal(await same.text(),'');
 assert.ok(sql.every(q=>!q.includes('app_records')&&!q.includes('public_lot_requests')));
 assert.equal((await inbox(f,tag,'')).status,401);
 f.db.db.exec("INSERT INTO public_lot_maps VALUES('R','slug','T','{}','admin','date');");
 const next=await inbox(f,tag);assert.equal(next.status,200);assert.notEqual(next.headers.get('ETag'),tag);
 f.db.db.exec("UPDATE public_lot_maps SET title='T2' WHERE slug='slug'");
 const changed=await inbox(f,next.headers.get('ETag'));assert.equal(changed.status,200);
 f.db.db.prepare('UPDATE app_records SET payload=? WHERE key=?').run(JSON.stringify({name:'CORRECCIÓN'}),'["company",-1,0]');
 const corrected=await inbox(f,changed.headers.get('ETag'));assert.equal(corrected.status,200);assert.equal(corrected.headers.get('ETag'),null);
});

test('consultar el PIN vigente no genera escrituras',async()=>{
 const f=await fixture(),request=()=>pin({env:f.env,request:new Request('https://test/api/app/admin-pin',{headers:{Cookie:f.cookie}})});
 const first=await (await request()).json(),start=f.db.db.prepare('SELECT total_changes() n').get().n;
 for(let i=0;i<5;i++)assert.deepEqual(await (await request()).json(),first);
 assert.equal(f.db.db.prepare('SELECT total_changes() n').get().n,start);
});

test('la API funciona antes de 0007 y aplicar la migración conserva los datos anteriores',async()=>{
 const f=await fixture(),s=empty();
 for(const row of f.db.db.prepare("SELECT name FROM sqlite_schema WHERE type='trigger'").all())f.db.db.exec('DROP TRIGGER '+row.name);
 f.db.db.exec('DROP TABLE app_read_cache');
 s.clients=[{id:'C1',name:'UNO'}];assert.equal((await put(f,s,0)).status,200);
 const raw=rowsOf(f);f.db.db.exec(readFileSync(new URL('./migrations/0007_state_read_cache.sql',import.meta.url),'utf8'));
 assert.deepEqual(rowsOf(f),raw);assert.deepEqual(decode((await snapshot(f.db)).rows),s);
 s.clients.unshift({id:'C2',name:'DOS'});assert.equal((await put(f,s,1)).status,200);
 assert.deepEqual(decode((await snapshot(f.db)).rows),s);
});

test('los fragmentos largos, las listas sin ID y los cambios de tipo se recuperan exactamente',()=>{
 const a={notes:['uno','dos'],misc:{old:true},clients:[{id:'a',text:'á'.repeat(76000)},{id:'b'}]};
 const next={notes:['tres','uno','dos'],misc:[{id:'x'}],clients:[{id:'b'},a.clients[0]]};
 assert.deepEqual(decode(encode(next,encode(a),true)),next);
});

test('un QR agrupa todos sus solares aunque su clave quede partida entre fragmentos',async()=>{
 const f=await fixture(),token='0123456789abcdef9876543210abcdef';
 const line=i=>({id:'P'+i,groupId:'G',date:'2026-11-01',amount:1,note:'',verifyToken:token});
 const first=line(0);first.note='x'.repeat(32768-7-JSON.stringify(first).indexOf(token));
 seed(f,{payments:[first,...Array.from({length:31},(_,i)=>line(i+1))]});
 const response=await verify({env:f.env,request:new Request('https://test/api/verificar-recibo?token='+token)});
 assert.equal(response.status,200);const receipt=await response.json();
 assert.equal(receipt.cantidadRegistros,32);assert.equal(receipt.montoCentavos,3200);
});
