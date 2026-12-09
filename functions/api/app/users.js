import {json,sameOrigin,actor,body,failure} from './shared.js';
import {accountCatalogModules,validAccountModules} from '../../../account-modules.mjs';

const validName=name=>typeof name==='string'&&/^[a-z0-9][a-z0-9_-]{2,39}$/.test(name);
const hex=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);

export async function onRequest({request,env}){
 const db=env.LOTIGEST_DB;
 if(!db)return json({error:'Base no disponible.'},503);
 if(!sameOrigin(request))return json({error:'Origen no permitido.'},403);
 try{
  const user=await actor(request,db);
  if(!user)return json({error:'Inicia sesión.'},401);
  if(user.role!=='admin')return json({error:'Solo un administrador puede gestionar cuentas.'},403);
  if(request.method==='GET'){
   const after=new URL(request.url).searchParams.get('after')||'';
   if(after&&!validName(after))return json({error:'Usuario inválido.'},400);
   const {results}=await db.prepare('SELECT u.name,u.role,m.modules FROM users u LEFT JOIN app_user_modules m ON m.username=u.name WHERE u.name>? AND u.role IN (\'admin\',\'sales\') ORDER BY u.name LIMIT 101').bind(after).all();
   const users=results.slice(0,100).map(({name,role,modules})=>({name,role,modules:role==='sales'?(modules?JSON.parse(modules):accountCatalogModules):null}));
   return json({users,next:results.length>100?users.at(-1).name:null});
  }
  if(!['POST','PATCH','DELETE'].includes(request.method))return json({error:'Método no permitido.'},405);
  const {name,role,salt,token_hash,modules,operation}=await body(request,4096);
  if(!validName(name)||(modules!==undefined&&!validAccountModules(modules)))return json({error:'Revisa el usuario y los módulos seleccionados.'},400);
  if(request.method==='DELETE'||(request.method==='PATCH'&&operation==='reset-password')||(request.method==='PATCH'&&operation==='edit')){
   if(name===user.name)return json({error:'No puedes eliminar ni modificar tu propia cuenta desde aquí. Usa Cambiar contraseña.'},409);
   const target=await db.prepare("SELECT name,role FROM users WHERE name=? AND role IN ('admin','sales')").bind(name).first();
   if(!target)return json({error:'La cuenta no está activa.'},404);
   if(request.method==='DELETE'){
    // Retain the username for historic references; revoke all online credentials.
    const invalid=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
    const [updated]=await db.batch([
     db.prepare("UPDATE users SET role='reader',token_hash=? WHERE name=? AND role IN ('admin','sales') AND EXISTS(SELECT 1 FROM users WHERE name=? AND role='admin')").bind(invalid,name,user.name),
     db.prepare('DELETE FROM app_sessions WHERE username=? AND EXISTS(SELECT 1 FROM users WHERE name=? AND token_hash=?)').bind(name,name,invalid),
     db.prepare('DELETE FROM app_user_modules WHERE username=? AND EXISTS(SELECT 1 FROM users WHERE name=? AND token_hash=?)').bind(name,name,invalid)
    ]);
    return updated.meta.changes?json({name,disabled:true}):json({error:'La cuenta o el administrador cambió. Actualiza la lista.'},409);
   }
   if(operation==='reset-password'){
    if(![salt,token_hash].every(hex))return json({error:'Datos de contraseña inválidos.'},400);
    const [updated]=await db.batch([
     db.prepare("UPDATE users SET token_hash=? WHERE name=? AND role IN ('admin','sales') AND EXISTS(SELECT 1 FROM users WHERE name=? AND role='admin')").bind(token_hash,name,user.name),
     db.prepare('INSERT INTO d1_user_passwords(name,salt) SELECT ?,? WHERE changes()=1 ON CONFLICT(name) DO UPDATE SET salt=excluded.salt').bind(name,salt),
     db.prepare('DELETE FROM app_sessions WHERE username=? AND EXISTS(SELECT 1 FROM users WHERE name=? AND token_hash=?)').bind(name,name,token_hash)
    ]);
    return updated.meta.changes?json({name,reset:true}):json({error:'La cuenta o el administrador cambió. Actualiza la lista.'},409);
   }
   if(!['admin','sales'].includes(role)||(role==='sales'&&!validAccountModules(modules)))return json({error:'Selecciona el perfil y sus módulos.'},400);
   const queries=[db.prepare("UPDATE users SET role=? WHERE name=? AND role IN ('admin','sales') AND EXISTS(SELECT 1 FROM users WHERE name=? AND role='admin')").bind(role,name,user.name)];
   if(role==='sales')queries.push(db.prepare('INSERT INTO app_user_modules(username,modules) SELECT ?,? WHERE changes()=1 ON CONFLICT(username) DO UPDATE SET modules=excluded.modules').bind(name,JSON.stringify(modules)));
   else queries.push(db.prepare('DELETE FROM app_user_modules WHERE username=? AND changes()=1').bind(name));
   queries.push(db.prepare("DELETE FROM app_sessions WHERE username=? AND EXISTS(SELECT 1 FROM users WHERE name=? AND role='admin')").bind(name,user.name));
   const [updated]=await db.batch(queries);
   return updated.meta.changes?json({name,role,modules:role==='sales'?modules:null}):json({error:'La cuenta o el administrador cambió. Actualiza la lista.'},409);
  }
  if(request.method==='PATCH'){
   if(!validAccountModules(modules))return json({error:'Selecciona los módulos de la cuenta.'},400);
   const updated=await db.prepare("INSERT INTO app_user_modules(username,modules) SELECT name,? FROM users WHERE name=? AND role='sales' ON CONFLICT(username) DO UPDATE SET modules=excluded.modules").bind(JSON.stringify(modules),name).run();
   return updated.meta.changes?json({name,modules}):json({error:'Selecciona una cuenta con permisos por módulo.'},404);
  }
  if(!['admin','sales'].includes(role)||![salt,token_hash].every(hex))return json({error:'Revisa el usuario, la contraseña y el perfil.'},400);
  // The previous delete flow downgraded password-based app accounts to reader and kept their salt.
  const disabledAccount = "role='reader' AND EXISTS(SELECT 1 FROM d1_user_passwords WHERE name=users.name)";
  const admin = "EXISTS(SELECT 1 FROM users WHERE name=? AND role='admin')";
  const queries=[
   db.prepare(`DELETE FROM app_sessions WHERE username=? AND EXISTS(SELECT 1 FROM users WHERE name=? AND ${disabledAccount}) AND ${admin}`).bind(name,name,user.name),
   db.prepare(`INSERT INTO users(name,role,token_hash) SELECT ?,?,? WHERE ${admin}
    ON CONFLICT(name) DO UPDATE SET role=excluded.role,token_hash=excluded.token_hash
     WHERE ${disabledAccount} AND NOT EXISTS(SELECT 1 FROM users WHERE token_hash=excluded.token_hash)
    ON CONFLICT(token_hash) DO NOTHING`).bind(name,role,token_hash,user.name),
   db.prepare('INSERT INTO d1_user_passwords(name,salt) SELECT ?,? WHERE changes()=1 ON CONFLICT(name) DO UPDATE SET salt=excluded.salt').bind(name,salt)
  ];
  if(role==='sales')queries.push(db.prepare('INSERT INTO app_user_modules(username,modules) SELECT ?,? WHERE changes()=1 ON CONFLICT(username) DO UPDATE SET modules=excluded.modules').bind(name,JSON.stringify(modules??accountCatalogModules)));
  else queries.push(db.prepare('DELETE FROM app_user_modules WHERE username=? AND changes()=1').bind(name));
  const [,created]=await db.batch(queries);
  return created.meta.changes?json({name,role},201):json({error:'El usuario ya existe.'},409);
 }catch(e){return failure(e);}
}
