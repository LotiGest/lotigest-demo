import {DatabaseSync} from 'node:sqlite';
import {sumClientPayments} from './d1-client-payment-audit.mjs';

const [path,...clientIds]=process.argv.slice(2);
if(!path || !clientIds.length || path===':memory:' || path.startsWith('file:')){
 console.error('Uso: node scripts/d1-client-payment-audit-cli.mjs <copia-local.sqlite> <id-cliente> [más IDs]');
 process.exitCode=1;
}else{
 let db;
 try{
  db=new DatabaseSync(path,{readOnly:true});
  console.log(JSON.stringify(sumClientPayments(db,clientIds),null,2));
 }catch(error){
  console.error('No se pudo generar un total completo. '+error.message);
  process.exitCode=1;
 }finally{db?.close()}
}
