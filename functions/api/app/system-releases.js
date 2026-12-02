import {json,sameOrigin,actor,body,failure} from './shared.js';
const PROJECT='lotigestpro';
const HOST='lotigestpro.pages.dev';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SHA=/^[0-9a-f]{40}$/i;
const VERSION=/\b(\d+\.\d+\.\d+)\b/;
const release=d=>d?.deployment_trigger?.metadata?.commit_message?.match(VERSION)?.[1]||null;
const commit=d=>d?.deployment_trigger?.metadata?.commit_hash;
function protect(d,active,currentVersion){
 return !active?.id||!d?.id||d.id===active.id||!commit(d)||commit(d)===commit(active)||!release(d)||release(d)===release(active)||release(d)===currentVersion||d.environment!=='production'||d.latest_stage?.status!=='success';
}
async function cf(env,suffix='',method='GET'){
 const account=env.LOTIGEST_CF_ACCOUNT_ID;
 if(!/^[0-9a-f]{32}$/i.test(account||'')||!env.LOTIGEST_CF_PAGES_TOKEN)throw Object.assign(Error('Falta configurar la autorización privada de Cloudflare Pages.'),{status:503});
 const r=await fetch('https://api.cloudflare.com/client/v4/accounts/'+account+'/pages/projects/'+PROJECT+suffix,{method,headers:{Authorization:'Bearer '+env.LOTIGEST_CF_PAGES_TOKEN,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(15000)});
 const data=await r.json();
 if(!r.ok||!data.success)throw Object.assign(Error('Cloudflare no confirmó la operación (HTTP '+r.status+').'),{status:r.status===429?429:502});
 return data;
}
export async function onRequest({request,env}){
 const db=env.LOTIGEST_DB;
 if(!db)return json({error:'Base de datos no disponible.'},503);
 const url=new URL(request.url);
 if(!sameOrigin(request)||url.hostname!==HOST)return json({error:'Disponible únicamente en LOTIGEST PRO.'},403);
 try{
  const user=await actor(request,db);
  if(!user)return json({error:'Inicia sesión.'},401);
  if(user.role!=='admin')return json({error:'Se requiere administrador.'},403);
  if(request.method==='GET'){
   const result=await db.prepare('SELECT 1').all();
   const used=Number(result.meta?.size_after);
   const plan=env.LOTIGEST_D1_PLAN;
   const max=plan==='free'?500000000:plan==='paid'?10000000000:null;
   const storage={used:Number.isFinite(used)&&used>=0?used:null,max,plan:plan||null};
   if(!env.LOTIGEST_CF_PAGES_TOKEN||!env.LOTIGEST_CF_ACCOUNT_ID)return json({storage,versions:[],configured:false});
   const page=Math.max(1,Math.min(1000,Number(url.searchParams.get('page'))||1));
   const currentVersion=url.searchParams.get('currentVersion');
   const active=(await cf(env)).result?.canonical_deployment;
   if(!active?.id)return json({error:'No se pudo identificar la versión activa. No se permite eliminar.'},503);
   const list=await cf(env,'/deployments?env=production&per_page=25&page='+page);
   const versions=(list.result||[]).filter(d=>d.environment==='production').map(d=>({id:d.id,version:release(d),date:d.created_on,status:d.latest_stage?.status||'unknown',active:d.id===active.id,protected:protect(d,active,currentVersion),download:SHA.test(commit(d)||'')?'https://github.com/LotiGest/lotigest-demo/archive/'+commit(d)+'.zip':null}));
   return json({storage,versions,configured:true,page,hasNext:(list.result_info?.total_pages||page)>page});
  }
  if(request.method!=='DELETE')return json({error:'Método no permitido.'},405);
  if(request.headers.get('Origin')!==url.origin)return json({error:'Origen no permitido.'},403);
  const {id,currentVersion}=await body(request,1024);
  if(!UUID.test(id||'')||!/^\d+\.\d+\.\d+$/.test(currentVersion||''))return json({error:'Identificación inválida.'},400);
  const target=(await cf(env,'/deployments/'+id)).result;
  // Consult production again immediately before deleting; no force flag.
  const active=(await cf(env)).result?.canonical_deployment;
  if(target?.id!==id||protect(target,active,currentVersion))return json({error:'La versión está activa, protegida o no es una versión anterior válida.'},409);
  await cf(env,'/deployments/'+id,'DELETE');
  return json({ok:true,id});
 }catch(error){return failure(error);}
}
