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
   const {results}=await db.prepare('SELECT u.name,u.role,m.modules FROM users u LEFT JOIN app_user_modules m ON m.username=u.name WHERE u.name>? ORDER BY u.name LIMIT 101').bind(after).all();
   const users=results.slice(0,100).map(({name,role,modules})=>({name,role,modules:role==='sales'?(modules?JSON.parse(modules):accountCatalogModules):null}));
   return json({users,next:results.length>100?users.at(-1).name:null});
  }
  if(!['POST','PATCH'].includes(request.method))return json({error:'Método no permitido.'},405);
  const {name,role,salt,token_hash,modules}=await body(request,4096);
  if(!validName(name)||(modules!==undefined&&!validAccountModules(modules)))return json({error:'Revisa el usuario y los módulos seleccionados.'},400);
  if(request.method==='PATCH'){
   if(!validAccountModules(modules))return json({error:'Selecciona los módulos de la cuenta.'},400);
   const updated=await db.prepare("INSERT INTO app_user_modules(username,modules) SELECT name,? FROM users WHERE name=? AND role='sales' ON CONFLICT(username) DO UPDATE SET modules=excluded.modules").bind(JSON.stringify(modules),name).run();
   return updated.meta.changes?json({name,modules}):json({error:'Selecciona una cuenta con permisos por módulo.'},404);
  }
  if(!['admin','sales'].includes(role)||![salt,token_hash].every(hex))return json({error:'Revisa el usuario, la contraseña y el perfil.'},400);
  const queries=[
   db.prepare('INSERT INTO users(name,role,token_hash) VALUES(?,?,?) ON CONFLICT DO NOTHING').bind(name,role,token_hash),
   db.prepare('INSERT INTO d1_user_passwords(name,salt) SELECT ?,? WHERE changes()=1').bind(name,salt)
  ];
  if(role==='sales')queries.push(db.prepare('INSERT INTO app_user_modules(username,modules) SELECT ?,? WHERE changes()=1').bind(name,JSON.stringify(modules??accountCatalogModules)));
  const [created]=await db.batch(queries);
  return created.meta.changes?json({name,role},201):json({error:'El usuario ya existe.'},409);
 }catch(e){return failure(e);}
}
