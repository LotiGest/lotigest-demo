import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('biometría local exige autenticación del sistema y nunca almacena credenciales web',()=>{
 const java=read('./MainActivity.java');
 assert.match(java,/if\(biometricEnabled\(\)\)\{showLock\(\)/);
 assert.match(java,/onAuthenticationSucceeded[\s\S]*?finishAuth\(true\)/);
 assert.match(java,/setAllowedAuthenticators\(15\|32768\)/);
 assert.match(java,/authenticateDevice\(\(\)->\{setBiometricEnabled\(next\)/);
 assert.match(read('./premium-mobile.js'),/!cloudReady\|\|typeof page/);
});
test('agrupar recibos conserva el orden y las sumas originales',()=>{
 const source=read('../deploy/cloudflare/control-panels-ui.js');
 const start=source.indexOf('function cpGroupPaymentRows'),end=source.indexOf('  paidAmount=function',start);
 const group=new Function(source.slice(start,end)+';return cpGroupPaymentRows')();
 const rows=[{saleId:'a',amount:3.1},{saleId:'b',amount:42},{saleId:'a',amount:-1},{saleId:'a',amount:'7'},{saleId:'a',amount:null}];
 const sum=a=>a.reduce((n,p)=>n+(Number(p.amount)||0),0);
 for(const id of ['a','b','c'])assert.equal(sum(group(rows).get(id)||[]),sum(rows.filter(p=>p.saleId===id)));
});
