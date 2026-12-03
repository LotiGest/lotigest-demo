// Guarded maintenance statements. Execute the entire returned batch atomically.
// The original records are archived before replacing allocations; cash is unchanged.
import {createHash,randomUUID} from 'node:crypto';
function packs(rows){const result=[];let pack=[],size=2;for(const row of rows){const n=JSON.stringify(row).length+1;if(pack.length&&size+n>200000){result.push(JSON.stringify(pack));pack=[];size=2;}pack.push(row);size+=n;}if(pack.length)result.push(JSON.stringify(pack));return result;}
export function historicalRepairStatements(plan,{attempt=randomUUID()}={}){
 if(!plan.changes?.length||!plan.repairId||!plan.actor||plan.totalBefore!==plan.totalAfter||!Number.isInteger(plan.meta?.revision))throw Error('Plan de reparación incompleto o total de caja diferente.');
 const revision=plan.meta.revision+1,guard='EXISTS(SELECT 1 FROM app_meta WHERE id=1 AND revision=? AND mutation=?) AND NOT EXISTS(SELECT 1 FROM app_mutations WHERE id=?)';
 const backup=JSON.stringify(plan.backup),fresh=plan.changes.filter(r=>!plan.backup.some(b=>b.key===r.key)).map(r=>r.key);
 const statements=[{sql:'UPDATE app_meta SET revision=revision+1,mutation=?,updated_at=? WHERE id=1 AND revision=? AND mutation=? AND (SELECT count(*) FROM app_records r JOIN json_each(?) b ON r.key=json_extract(b.value,\'$.key\') AND r.payload=json_extract(b.value,\'$.payload\'))=? AND NOT EXISTS(SELECT 1 FROM app_records WHERE key IN (SELECT value FROM json_each(?))) AND NOT EXISTS(SELECT 1 FROM app_mutations WHERE id=?)',params:[attempt,plan.at,plan.meta.revision,plan.meta.mutation,backup,plan.backup.length,JSON.stringify(fresh),plan.repairId]}];
 for(const pack of packs(plan.backup))statements.push({sql:`INSERT INTO app_history(revision,key,payload,actor,saved_at) SELECT ?,json_extract(value,'$.key'),json_extract(value,'$.payload'),?,? FROM json_each(?) WHERE ${guard}`,params:[revision,plan.actor,plan.at,pack,revision,attempt,plan.repairId]});
 for(const pack of packs(plan.removed||[]))statements.push({sql:`DELETE FROM app_records WHERE key IN (SELECT json_extract(value,'$.key') FROM json_each(?)) AND ${guard}`,params:[pack,revision,attempt,plan.repairId]});
 for(const pack of packs(plan.changes))statements.push({sql:`INSERT INTO app_records(key,payload) SELECT json_extract(value,'$.key'),json_extract(value,'$.payload') FROM json_each(?) WHERE ${guard} ON CONFLICT(key) DO UPDATE SET payload=excluded.payload`,params:[pack,revision,attempt,plan.repairId]});
 statements.push({sql:`INSERT INTO app_mutations(id,revision,digest,actor,created_at) SELECT ?,?,?,?,? WHERE ${guard}`,params:[plan.repairId,revision,createHash('sha256').update(JSON.stringify(plan.changes)).digest('hex'),plan.actor,plan.at,revision,attempt,plan.repairId]});
 return {revision,attempt,statements};
}
