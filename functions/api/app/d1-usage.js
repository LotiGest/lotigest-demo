import {json,sameOrigin,actor,failure} from './shared.js';
// Account-wide D1 statistics, outside the D1 query quota itself.
// Never expose the account analytics credential to the browser.
const query = `query DailyD1($account: String!, $day: Date!) {
 viewer { accounts(filter: {accountTag: $account}) {
  d1AnalyticsAdaptiveGroups(limit: 1, filter: {date_geq: $day, date_leq: $day}) {
   sum { rowsRead rowsWritten }
  }
 } }
}`;
const readsLimit=5000000,writesLimit=100000,ttl=600000;
let cache=null,inflight=null;
export async function readDailyUsage(env,now=Date.now(),fetcher=fetch){
 const account=env.CF_D1_ACCOUNT_ID,token=env.CF_D1_ANALYTICS_TOKEN;
 const plan=String(env.LOTIGEST_D1_PLAN||'free').toLowerCase();
 const day=new Date(now).toISOString().slice(0,10);
 const resetAt=(Math.floor(now/86400000)+1)*86400000;
 if(!account||!token)return {available:false,reason:'not_configured',day,resetAt,plan};
 const key=account+':'+day+':'+plan;
 if(cache?.key===key&&now-cache.value.checkedAt<ttl)return cache.value;
 if(inflight?.key===key)return inflight.promise;
 const promise=(async()=>{
  const response=await fetcher('https://api.cloudflare.com/client/v4/graphql',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({query,variables:{account,day}}),signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw Error('Analytics no disponible');
  const payload=await response.json(),groups=payload?.data?.viewer?.accounts?.[0]?.d1AnalyticsAdaptiveGroups;
  if(payload.errors?.length||!Array.isArray(groups)||!groups.length)throw Error('Analytics no disponible');
  const rowsRead=groups.reduce((n,g)=>n+Number(g.sum?.rowsRead??NaN),0),rowsWritten=groups.reduce((n,g)=>n+Number(g.sum?.rowsWritten??NaN),0);
  if(!Number.isFinite(rowsRead)||rowsRead<0||!Number.isFinite(rowsWritten)||rowsWritten<0)throw Error('Métricas inválidas');
  const daily=plan==='free',percent=daily?Math.max(rowsRead/readsLimit,rowsWritten/writesLimit)*100:null;
  const value={available:true,day,resetAt,plan,rowsRead,rowsWritten,readsLimit:daily?readsLimit:null,writesLimit:daily?writesLimit:null,percent,checkedAt:now,estimated:true};
  cache={key,value};return value;
 })();
 inflight={key,promise};try{return await promise;}finally{if(inflight?.promise===promise)inflight=null;}
}
export async function onRequest({request,env}){
 if(request.method!=='GET')return json({error:'Método no permitido.'},405);
 if(!sameOrigin(request))return json({error:'Origen no permitido.'},403);
 if(!env.LOTIGEST_DB)return json({error:'Base de datos no disponible.'},503);
 try{
  const user=await actor(request,env.LOTIGEST_DB);
  if(!user)return json({error:'Inicia sesión.'},401);
  if(user.role!=='admin')return json({error:'Se requiere administrador.'},403);
  try{return json(await readDailyUsage(env));}
  catch{return json({available:false,reason:'analytics_unavailable',day:new Date().toISOString().slice(0,10)});}
 }catch(e){return failure(e);}
}
