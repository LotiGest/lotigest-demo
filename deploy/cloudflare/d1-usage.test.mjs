import test from 'node:test';
import assert from 'node:assert/strict';
import {readDailyUsage,onRequest} from '../../functions/api/app/d1-usage.js';
const now=Date.parse('2026-12-08T18:00:00Z');
test('account-wide stats calculate max of reads and writes, cache, and reset in UTC',async()=>{
 let calls=0;
 const env={CF_D1_ACCOUNT_ID:'test-account-1',CF_D1_ANALYTICS_TOKEN:'test-only',LOTIGEST_D1_PLAN:'free'};
 const fetcher=async(url,options)=>{
  calls++;assert.equal(url,'https://api.cloudflare.com/client/v4/graphql');
  assert.equal(options.headers.Authorization,'Bearer test-only');
  const body=JSON.parse(options.body);assert.equal(body.variables.account,env.CF_D1_ACCOUNT_ID);
  assert.doesNotMatch(body.query,/databaseId/);
  return {ok:true,json:async()=>({data:{viewer:{accounts:[{d1AnalyticsAdaptiveGroups:[{sum:{rowsRead:3500000,rowsWritten:85000}}]}]}}})};
 };
 const first=await readDailyUsage(env,now,fetcher);
 assert.equal(first.available,true);assert.equal(first.percent,85);assert.equal(first.estimated,true);assert.equal(first.resetAt,Date.parse('2026-12-09T00:00:00Z'));
 assert.equal(JSON.stringify(first).includes('test-only'),false);
 assert.deepEqual(await readDailyUsage(env,now+10000,fetcher),first);assert.equal(calls,1);
 await readDailyUsage(env,now+600001,fetcher);assert.equal(calls,2);
 await readDailyUsage(env,first.resetAt+1,fetcher);assert.equal(calls,3);
});
test('missing permission is unknown; never reports invented zero',async()=>{
 const no=await readDailyUsage({},now,()=>{throw Error('unexpected fetch');});
 assert.equal(no.available,false);assert.equal(no.reason,'not_configured');assert.equal(no.percent,undefined);
 await assert.rejects(readDailyUsage({CF_D1_ACCOUNT_ID:'test-account-2',CF_D1_ANALYTICS_TOKEN:'test-only'},now,async()=>({ok:false})));
});
test('paid plan is not represented as a free daily quota',async()=>{
 const result=await readDailyUsage({CF_D1_ACCOUNT_ID:'test-paid',CF_D1_ANALYTICS_TOKEN:'test-only',LOTIGEST_D1_PLAN:'paid'},now,async()=>({ok:true,json:async()=>({data:{viewer:{accounts:[{d1AnalyticsAdaptiveGroups:[{sum:{rowsRead:8000000,rowsWritten:2}}]}]}}})}));
 assert.equal(result.percent,null);assert.equal(result.readsLimit,null);
});
test('analytics requires admin auth and rejects cross-origin requests',async()=>{
 const db={prepare(){return {bind(){return {first:async()=>({name:'test',role:'sales'})}}}}};
 const req=new Request('https://example.test/api/app/d1-usage',{headers:{Cookie:'lotigest_session='+ 'a'.repeat(64)}});
 const r=await onRequest({request:req,env:{LOTIGEST_DB:db}});assert.equal(r.status,403);
 const bad=await onRequest({request:new Request('https://example.test/api/app/d1-usage',{headers:{Origin:'https://other.test'}}),env:{LOTIGEST_DB:db}});assert.equal(bad.status,403);
});
