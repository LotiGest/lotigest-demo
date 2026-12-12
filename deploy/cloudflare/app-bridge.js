// Runs inside the original application closure. All writes to STORAGE use this bridge.
const CLOUD_CACHE='lotigest_d1_pending_v1';
let cloudReady=false,cloudBusy=false,cloudBlocked=false,cloudUser=null,cloudQueue=null,cloudTimer,cloudCredential=null,cloudOffline=false,cloudRegistration=null,cloudRefreshBusy=false,cloudAuthBusy=false,cloudUserRequestedUpdate=false;
const CLOUD_PAGE_KEY='lotigest_last_page_v1';
function cloudSavedPage(owner){try{const name=String(owner||'').trim().toLowerCase(),value=localStorage.getItem(CLOUD_PAGE_KEY+':'+name);return name&&Object.prototype.hasOwnProperty.call(pages,value)?value:null;}catch{return null;}}
function cloudRestorePage(owner){const restored=cloudSavedPage(owner);if(restored)page=restored;}
document.addEventListener('click',event=>{
 const nav=event.target.closest?.('[data-page]');if(!nav||!cloudUser?.name)return;
 const target=nav.dataset.page;if(Object.prototype.hasOwnProperty.call(pages,target)){
  try{localStorage.setItem(CLOUD_PAGE_KEY+':'+cloudUser.name.toLowerCase(),target);}catch{}
 }
},true);
sessionStorage.removeItem(SESSION);
let cloudSyncMessage='',cloudSyncError=false,cloudAttachmentCount=null;
let cloudAttachmentCheck=0,cloudAttachmentOwner=null;
function cloudDataPending(){
 return Boolean(cloudQueue&&(cloudQueue.pending||cloudQueue.latest!==cloudQueue.confirmed));
}
function cloudHasPending(){
 return cloudDataPending()||cloudAttachmentCount>0;
}
function cloudSetSyncDetails(panel,open){
 panel.hidden=!open;
 document.getElementById('lotigest-sync-indicator')?.setAttribute('aria-expanded',String(open));
}
function cloudPaintSync(anchor=document.querySelector('.ct-d1-usage')){
 const tools=document.querySelector('.lg-topbar .lg-top-tools')||anchor?.parentElement;
 const enabled=cloudReady&&cloudUser?.role!=='sales'&&tools;
 let indicator=document.getElementById('lotigest-sync-indicator');
 const panel=document.getElementById('lotigest-cloud-status');
 if(!enabled){
  indicator?.remove();
  if(panel&&cloudReady)cloudSetSyncDetails(panel,false);
  return;
 }
 if(cloudAttachmentOwner!==cloudUser.name){
  cloudAttachmentOwner=cloudUser.name;cloudAttachmentCount=null;void cloudCheckAttachments();
 }
 if(!indicator){
  indicator=document.createElement('button');indicator.id='lotigest-sync-indicator';indicator.type='button';
  indicator.setAttribute('aria-controls','lotigest-cloud-status');indicator.setAttribute('aria-expanded',String(Boolean(panel&&!panel.hidden)));
  indicator.innerHTML='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 19a4 4 0 1 1 .6-7.95 5.5 5.5 0 0 1 10.7-.7A4.4 4.4 0 0 1 18 19M12 20v-8m-3 3 3-3 3 3"/></svg><span aria-live="polite"></span>';
  indicator.onclick=()=>{
   if(!document.getElementById('lotigest-cloud-status'))cloudStatus(cloudSyncMessage||'Consulta el estado de los datos en este equipo.');
   const detail=document.getElementById('lotigest-cloud-status');
   detail.style.top=Math.ceil(indicator.getBoundingClientRect().bottom+8)+'px';
   cloudSetSyncDetails(detail,detail.hidden);
  };
 }
 if(anchor?.parentElement===tools){
  if(anchor.nextElementSibling!==indicator)anchor.after(indicator);
 }else if(indicator.parentElement!==tools)tools.prepend(indicator);
 const pending=cloudHasPending(),paused=cloudD1Paused(),offline=cloudOffline||navigator.onLine===false;
 const uploading=cloudBusy&&/^(Guardando|Subiendo)/.test(cloudSyncMessage);
 const state=cloudBlocked||cloudSyncError?'error':pending?'pending':offline||paused||cloudAttachmentCount===null?'waiting':'synced';
 const label=cloudBlocked?'Revisar':pending?(uploading?'Subiendo':'Pendiente'):state==='error'?'Revisar':offline?'Sin conexión':paused?'Pausado':state==='waiting'?'Verificando':'Al día';
 indicator.dataset.state=state;
 const text=indicator.querySelector('span');if(text.textContent!==label)text.textContent=label;
 const summary=pending?'Hay datos de este equipo sin confirmar en Cloudflare.':state==='synced'?'Todos los cambios de este equipo están confirmados en Cloudflare.':'Estado de sincronización: '+label+'.';
 indicator.title=summary+' Pulsa para ver el detalle.';
 indicator.setAttribute('aria-label',indicator.title);
}
async function cloudCheckAttachments(){
 const check=++cloudAttachmentCheck;
 try{
  const count=window.lotigestFiles?.pendingCount?await window.lotigestFiles.pendingCount():0;
  if(check!==cloudAttachmentCheck)return;
  cloudAttachmentCount=count;
 }catch{return;}
 cloudPaintSync();
}
window.addEventListener('lotigest-attachments-changed',()=>{void cloudCheckAttachments();});
document.addEventListener('keydown',event=>{
 const panel=document.getElementById('lotigest-cloud-status');
 if(event.key==='Escape'&&panel&&!panel.hidden&&document.getElementById('lotigest-sync-indicator')){
  cloudSetSyncDetails(panel,false);document.getElementById('lotigest-sync-indicator').focus();
 }
});
function cloudStatus(message,error=false,{dismiss=false}={}){
 cloudSyncMessage=message;cloudSyncError=error;
 let el=document.getElementById('lotigest-cloud-status');
 if(!el){el=document.createElement('aside');el.id='lotigest-cloud-status';el.hidden=true;el.setAttribute('aria-label','Sincronización de datos');document.body.append(el);}
 el.replaceChildren(document.createTextNode(message+' '));el.dataset.error=String(error);
 const close=document.createElement('button');close.type='button';close.textContent='×';close.className='cloud-notice-close';close.setAttribute('aria-label','Cerrar detalle');close.onclick=()=>cloudSetSyncDetails(el,false);el.append(close);
 if(cloudReady){
  const actions=cloudDataPending()||cloudBlocked?[['Sincronizar ahora',cloudRetryPending],['Descargar mi copia',cloudDownload],['Usar datos del servidor',cloudReload]]:
   cloudAttachmentCount>0?[['Sincronizar ahora',cloudRetryPending]]:[];
  for(const [label,run] of actions){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=run;el.append(b);}
 }
 if(error&&!cloudReady&&localStorage.getItem(CLOUD_CACHE)){const b=document.createElement('button');b.textContent='Descargar copia local';b.onclick=()=>download('LOTIGEST_copia_local_original.json',localStorage.getItem(CLOUD_CACHE),'application/json');el.append(b);const restore=document.createElement('button');restore.textContent='Recuperar del servidor';restore.onclick=async()=>{if(!confirm('¿Recuperar los datos del servidor? Se descargará primero la copia local original para conservarla.'))return;b.click();try{await cloudLoad({discardPending:true});}catch(e){cloudStatus(e.message,true);}};el.append(restore);}
 if(!cloudReady)cloudSetSyncDetails(el,error);
 else if(dismiss)cloudSetSyncDetails(el,false);
 cloudPaintSync();
}
const CLOUD_D1_PAUSE='lotigest_d1_pause_v1';
let cloudD1Pause=null;
try{const pause=JSON.parse(localStorage.getItem(CLOUD_D1_PAUSE)||'null');if(pause?.until>Date.now()&&pause.until<=Date.now()+86400000)cloudD1Pause=pause;}catch{}
function cloudD1Paused(){return cloudD1Pause?.until>Date.now();}
 // Existing local queue is the authority until D1 accepts the revision.
 // Only a previously authenticated administrator with a confirmed baseline
 // can add financial records while the cloud is unavailable.
 function cloudLocalWorkAllowed(){
  return Boolean(cloudReady&&cloudUser?.role==='admin'&&cloudQueue?.owner===cloudUser.name&&cloudQueue.confirmed&&!cloudBlocked&&!cloudBusy&&
   (cloudD1Paused()||cloudOffline||navigator.onLine===false));
 }

function cloudRememberQuota(result){
 if(result?.code!=='D1_DAILY_LIMIT'||!Number.isFinite(result.retryAt)||result.retryAt<=Date.now())return;
 cloudD1Pause={until:Math.min(result.retryAt,Date.now()+86400000),message:result.error};
 try{localStorage.setItem(CLOUD_D1_PAUSE,JSON.stringify(cloudD1Pause));}catch{}
}
let cloudLastRefresh=0;
let cloudBootEpoch=0;
function resetCloudSession(){
 cloudBootEpoch++;
 cloudNextWrite=0;cloudRetryDelay=0;cloudLastRefresh=0;
 cloudSyncMessage='';cloudSyncError=false;cloudAttachmentOwner=null;cloudAttachmentCount=null;cloudAttachmentCheck++;
 const detail=document.getElementById('lotigest-cloud-status');if(detail)cloudSetSyncDetails(detail,false);
 if(typeof resetClientRequests==='function')resetClientRequests();
}
async function cloudApi(path,options={}){
 if(cloudD1Paused())throw Object.assign(Error(cloudD1Pause.message),{status:503,code:'D1_DAILY_LIMIT',retryAt:cloudD1Pause.until});
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
 try{
  const r=await fetch('/api/app/'+path,{cache:'no-store',credentials:'same-origin',...options,signal:controller.signal,headers:{...(options.body?{'Content-Type':'application/json'}:{}),...options.headers}});
  cloudOffline=false;
  let result;try{result=await r.json();}catch{throw Object.assign(Error('Respuesta del servidor no válida. Tus cambios pendientes se conservan.'),{status:r.status||502});}
  if(!r.ok){
   cloudRememberQuota(result);
   throw Object.assign(Error(result.error||'No se pudo conectar.'),{status:r.status,code:result.code,retryAt:result.retryAt});
  }return result;
 }catch(e){if(e.name==='AbortError')throw Error('La conexión tardó demasiado. Tus cambios siguen pendientes; puedes reintentar.');throw e;}
 finally{clearTimeout(timer);}
}
// Conciliación de tres versiones: base confirmada, copia local y servidor.
function cloudMergeIndependent(base,local,remote){
 const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const conflict=()=>{throw Object.assign(Error('Coinciden cambios sobre un mismo cliente, solar, contrato o configuración. Tus datos pendientes se conservan; revisa antes de continuar.'),{status:409});};
 if(!base||!local||!remote||base.version!==3||local.version!==3||remote.version!==3)conflict();
 const known=new Set(['clients','lots','sales','payments','reservations','historicalContracts','historicalPayments','ownershipStatements','ownerPayments','cashEntries','residences','contractTexts','ledgerImportBatches','paymentObservationEvidence','paymentObservationReviews']);
 const map=rows=>{
  if(!Array.isArray(rows)||rows.some(r=>!r||typeof r.id!=='string'||!r.id)||new Set(rows.map(r=>r.id)).size!==rows.length)conflict();
  return new Map(rows.map(r=>[r.id,r]));
 };
 const touched=(a,b)=>{
  const keys=new Set();
  const token=(k,v)=>{if(v!==undefined&&v!==null&&String(v)!=='')keys.add(k+':'+String(v));};
  const lookup=(state,key,id)=>state[key]?.find(r=>r.id===id);
  const collect=(k,r,state)=>{
   if(!r)return;
   token(k,r.id);
   if(k==='clients')token('client',r.id);
   if(k==='lots'){token('lot',r.id);token('client',r.ownerClientId);}
   if(k==='sales')token('sale',r.id);
   token('client',r.clientId);token('lot',r.lotId);token('sale',r.saleId);
   if(r.saleId){const sale=lookup(state,'sales',r.saleId);token('client',sale?.clientId);token('lot',sale?.lotId);}
   if(r.contractId){token('contract',r.contractId);const contract=lookup(state,'historicalContracts',r.contractId);token('client',contract?.clientId);token('lot',contract?.lotId);}
   if(k==='historicalContracts')token('contract',r.id);
   if(k==='payments'||k==='ownerPayments'){
    const raw=String(r.receiptReference||r.receiptRef||r.originalReceiptRef||r.receiptReferenceNormalized||'').trim().toUpperCase().replace(/^([A-Z]*)0+(?=\d+$)/,'$1');
    token('receipt',raw);token('receipt-group',r.groupId);
   }
   for(const ref of r.references||[])token('lot',ref?.lotId);
   for(const allocation of r.allocations||[]){token('statement',allocation?.statementId);for(const ref of allocation?.references||[])token('lot',ref?.lotId);}
   if(k==='ownershipStatements')token('statement',r.id);
  };
  for(const k of known){
   if(eq(a[k],b[k]))continue;
   const before=map(a[k]??[]),after=map(b[k]??[]);
   for(const id of new Set([...before.keys(),...after.keys()])){
    const x=before.get(id),y=after.get(id);if(eq(x,y))continue;
    if(k==='residences'&&x&&y){
     const {records:ar,...ax}=x,{records:br,...bx}=y;
     if(!eq(ax,bx))token('residences',id);
     const A=ar||{},B=br||{};
     for(const key of new Set([...Object.keys(A),...Object.keys(B)]))if(!eq(A[key],B[key])){token('map',id+'/'+key);for(const v of [A[key],B[key]])token('lot',v?.lotId);}
    }else{collect(k,x,a);collect(k,y,b);}
   }
  }
  return keys;
 };
 const left=touched(base,local),right=touched(base,remote);
 if([...left].some(k=>right.has(k)))conflict();
 const pick=(b,l,r)=>eq(l,b)?r:eq(r,b)?l:eq(l,r)?l:conflict();
 const mergeRecord=(k,b,l,r)=>{
  if(k!=='residences'||!b||!l||!r)return pick(b,l,r);
  const out={};
  for(const key of new Set([...Object.keys(b),...Object.keys(l),...Object.keys(r)])){
   let value;
   if(key==='records'&&[b[key],l[key],r[key]].every(x=>x===undefined||(x&&typeof x==='object'&&!Array.isArray(x)))){
    const B=b[key]||{},L=l[key]||{},R=r[key]||{};value={};
    for(const id of new Set([...Object.keys(B),...Object.keys(L),...Object.keys(R)])){const v=pick(B[id],L[id],R[id]);if(v!==undefined)value[id]=v;}
   }else value=pick(b[key],l[key],r[key]);
   if(value!==undefined)out[key]=value;
  }
  return out;
 };
 const out={};
 for(const k of new Set([...Object.keys(base),...Object.keys(remote),...Object.keys(local)])){
  const b=base[k],l=local[k],r=remote[k];let value;
  if(eq(l,b))value=r;
  else if(eq(r,b)||eq(l,r))value=l;
  else if(known.has(k)&&Array.isArray(l)&&Array.isArray(r)){
   const B=map(b??[]),L=map(l),R=map(r);value=[];
   for(const id of new Set([...R.keys(),...L.keys(),...B.keys()])){const v=mergeRecord(k,B.get(id),L.get(id),R.get(id));if(v!==undefined)value.push(v);}
  }else if(['paymentEditHistory','paymentVoidHistory','contractAudit','auditLog'].includes(k)&&Array.isArray(b)&&Array.isArray(l)&&Array.isArray(r)&&eq(l.slice(0,b.length),b)&&eq(r.slice(0,b.length),b)){
   value=[...r,...l.slice(b.length)];
  }else conflict();
  if(value!==undefined)out[k]=value;
 }
 return out;
}
function cloudCompressCache(raw){
 const marker='\uE000',last=new Int32Array(65536);last.fill(-1);
 const chunks=[];let start=0,i=0;
 // Matches shorter than eight characters cannot save space. Index the full
 // minimum match so repeated three-character JSON prefixes do not evict it.
 const hash=p=>{let value=0;for(let j=0;j<8;j++)value=Math.imul(value,31)+raw.charCodeAt(p+j);return value&65535;};
 const literal=(a,b)=>raw.slice(a,b).split(marker).join(marker+'\u0100');
 while(i+7<raw.length){
  const h=hash(i),p=last[h];last[h]=i;
  if(p<0||i-p>32767||raw.slice(p,p+3)!==raw.slice(i,i+3)){i++;continue;}
  let n=3;while(n<32767&&i+n<raw.length&&raw[p+n]===raw[i+n])n++;
  if(n<8){i++;continue;}
  if(start<i)chunks.push(literal(start,i));
  chunks.push(marker+String.fromCharCode(256+i-p,256+n));
  for(let j=i+1;j<i+n&&j+7<raw.length;j++)last[hash(j)]=j;
  i+=n;start=i;
 }
 if(start<raw.length)chunks.push(literal(start,raw.length));
 return chunks.join('');
}
function cloudDecompressCache(encoded){
 const marker=0xE000;let buffer=new Uint16Array(Math.max(1024,encoded.length*4)),size=0;
 function reserve(extra){if(size+extra<=buffer.length)return;const next=new Uint16Array(Math.max(buffer.length*2,size+extra));next.set(buffer);buffer=next;}
 for(let i=0;i<encoded.length;i++){
  const value=encoded.charCodeAt(i);
  if(value!==marker){reserve(1);buffer[size++]=value;continue;}
  const offset=encoded.charCodeAt(++i)-256;
  if(offset===0){reserve(1);buffer[size++]=marker;continue;}
  const length=encoded.charCodeAt(++i)-256;
  if(!Number.isInteger(offset)||offset<1||offset>32767||offset>size||!Number.isInteger(length)||length<8||length>32767)throw Error('Copia comprimida no válida.');
  reserve(length);for(let j=0;j<length;j++){buffer[size]=buffer[size-offset];size++;}
 }
 const chunks=[];for(let i=0;i<size;i+=8192)chunks.push(String.fromCharCode(...buffer.subarray(i,Math.min(size,i+8192))));
 return chunks.join('');
}
function cloudPackForStorage(packed){
 const raw=JSON.stringify(packed);
 const compact=JSON.stringify({cacheVersion:4,compressed:cloudCompressCache(raw)});
 return compact.length<raw.length?compact:raw;
}
function cloudPersist(){
 const packed={...cloudQueue,cacheVersion:3,confirmed:cloudQueue.latest===cloudQueue.confirmed?true:cloudQueue.confirmed,
  pending:cloudQueue.pending?{...cloudQueue.pending,raw:cloudQueue.pending.raw===cloudQueue.latest?null:cloudQueue.pending.raw}:null};
 try{localStorage.setItem(CLOUD_CACHE,JSON.stringify(packed));}catch(e){if(e.name!=='QuotaExceededError'&&e.code!==22&&e.code!==1014)throw e;localStorage.setItem(CLOUD_CACHE,cloudPackForStorage(packed));}
 if(typeof window!=='undefined'&&window.lotigestLocalQueue)void window.lotigestLocalQueue.mirror(packed).catch(()=>{});
}
function cloudUnpack(raw){
 let saved=JSON.parse(raw||'null');if(saved?.cacheVersion===4)saved=JSON.parse(cloudDecompressCache(saved.compressed));if(saved?.cacheVersion===2){saved.confirmed=saved.confirmed?saved.latest:null;}else if(saved?.cacheVersion===3&&saved.confirmed===true)saved.confirmed=saved.latest;if(saved?.pending?.raw===null)saved.pending.raw=saved.latest;return saved;
}
function cloudWrite(raw){
 if(!cloudReady||cloudUser?.role==='sales')return;
 if(cloudBlocked)throw Error('Guardado pausado. Descarga el respaldo pendiente y carga los datos del servidor.');
 const old=cloudQueue.latest;
 // Navigation can call save() even when nothing changed. The current latest
 // snapshot has already been persisted (including pending changes). Do not
 // rewrite it or postpone its existing flush timer on repeated navigation.
 if(raw===old)return;
 cloudQueue.latest=raw;
 try{cloudPersist();}catch(e){cloudQueue.latest=old;cloudStatus('No hay espacio para conservar cambios. Descarga un respaldo.',true);throw e;}
 cloudStatus('Guardado en este equipo. Envío pendiente.',false,{dismiss:true});clearTimeout(cloudTimer);cloudTimer=setTimeout(cloudFlush,80);
}
let cloudFlushFlight=null,cloudRetryDelay=0,cloudNextWrite=0;
function cloudFlush(manual=false){
 if(cloudD1Paused()||(!manual&&Date.now()<cloudNextWrite))return Promise.resolve();
 if(cloudFlushFlight)return cloudFlushFlight;
 const flight=cloudFlushRun();cloudFlushFlight=flight;
 return flight.finally(()=>{if(cloudFlushFlight===flight)cloudFlushFlight=null;});
}
async function cloudFlushRun(){
 if(!cloudReady||cloudBusy||cloudBlocked)return;if(cloudUser?.role==='sales')return;if(navigator.onLine===false){cloudOffline=true;cloudStatus('Sin conexión. Los cambios se conservan en este equipo y se enviarán automáticamente.');return;}cloudBusy=true;
 try{
  const confirmedFiles=await cloudFlushFiles();
  let rebases=0,mergedRemote=false,confirmedWrite=false;
  while(cloudQueue.pending||cloudQueue.latest!==cloudQueue.confirmed){
   if(!cloudQueue.pending){cloudQueue.pending={raw:cloudQueue.latest,mutation:crypto.randomUUID(),revision:cloudQueue.revision};cloudPersist();}
   const p=cloudQueue.pending;cloudStatus('Guardando cambios…');
   // p.raw is already the exact persisted JSON snapshot. Avoid parsing and
   // serializing the entire database again on every payment or cancellation.
   const payload={method:'PUT',body:'{"state":'+p.raw+',"revision":'+JSON.stringify(p.revision)+',"mutation":'+JSON.stringify(p.mutation)+'}'};
   let result;
   try{
    try{result=await cloudApi('state',payload);}catch(e){if(e.status!==401||!cloudCredential)throw e;await cloudApi('session',{method:'POST',body:JSON.stringify({credential:cloudCredential})});result=await cloudApi('state',payload);}
   }catch(e){
    if(e.status!==409||!cloudQueue.confirmed||rebases++>=6)throw e;
    const remote=await cloudApi('state');
    if(!remote.state||remote.revision<=p.revision)throw e;
    const base=JSON.parse(cloudQueue.confirmed),local=JSON.parse(cloudQueue.latest);
    const normalized=readStoredLotigest(JSON.stringify(remote.state));
    const merged=cloudMergeIndependent(base,local,normalized);
    const prior=cloudQueue;
    cloudQueue={...prior,revision:remote.revision,confirmed:JSON.stringify(normalized),latest:JSON.stringify(merged),pending:null};
    try{cloudPersist();}catch(error){cloudQueue=prior;throw error;}
    db=merged;mergedRemote=true;
    continue; // Nueva mutación, misma validación y transacción de D1.
   }
   cloudQueue.revision=result.revision;cloudQueue.confirmed=p.raw;cloudQueue.pending=null;cloudPersist();confirmedWrite=true;
   if(typeof window!=='undefined'&&window.lotigestLocalQueue)void window.lotigestLocalQueue.log(cloudQueue.owner,{revision:result.revision,at:new Date().toISOString()}).catch(()=>{});
  }
  if(mergedRemote&&!activeModal)render();
  if(confirmedWrite||confirmedFiles){cloudRetryDelay=0;cloudNextWrite=0;cloudOffline=false;cloudStatus('Cambios guardados. La sincronización es automática.',false,{dismiss:true});}
  return confirmedWrite;
 }catch(e){if(!e.status||e.status>=500||e.status===429){cloudRetryDelay=Math.min((cloudRetryDelay||5000)*2,300000);cloudNextWrite=Date.now()+cloudRetryDelay;}
  cloudOffline=!e.status;if(e.status===401){cloudReady=false;sessionStorage.removeItem(SESSION);render();}if([409,413,400,403].includes(e.status))cloudBlocked=true;cloudStatus(e.message||'Sin conexión. Cambios pendientes conservados en este equipo.',cloudBlocked||e.status===401||e.status>=500||e.status===429);}
 finally{cloudBusy=false;cloudPaintSync();}
}
// Retry only through the existing revision guard and three-way merge. Never force a stale snapshot.
async function cloudRetryPending(){
 if(!cloudReady||!cloudQueue)return false;
 if(cloudBusy)await cloudFlush();
 if(cloudBlocked){
  if(!cloudQueue.confirmed){cloudStatus('No existe una base confirmada para recuperar automáticamente. Descarga tu copia pendiente.',true);return false;}
  try{
   const other=cloudUnpack(localStorage.getItem(CLOUD_CACHE));
   if(other&&(other.pending||other.latest!==other.confirmed)&&other.latest!==cloudQueue.latest)localStorage.setItem(CLOUD_CACHE+'_recovery_'+crypto.randomUUID(),JSON.stringify(other));
   cloudPersist();
  }catch(e){cloudStatus('No se pudo conservar las dos copias pendientes. Descarga tu copia antes de continuar.',true);return false;}
  cloudBlocked=false;
 }
 await cloudFlush(true);
 if(cloudBlocked||cloudOffline||!cloudReady||cloudQueue.pending||cloudQueue.latest!==cloudQueue.confirmed)return false;
 await cloudRefresh();return true;
}
function cloudDownload(){const raw=cloudQueue?.latest||JSON.stringify(db);download('LOTIGEST_respaldo_pendiente_'+dateKey(new Date())+'.json',raw,'application/json');}
async function cloudReload(){
 if(cloudBusy){toast('Espera a que termine el guardado actual.','error');return;}
 if(cloudQueue&&(cloudQueue.pending||cloudQueue.latest!==cloudQueue.confirmed)){
  cloudDownload();if(!confirm('Se descargó tu respaldo pendiente. ¿Cargar los datos del servidor y descartar los cambios pendientes de este equipo?'))return;
 }
 cloudReady=false;cloudBlocked=false;
 try{await cloudLoad({discardPending:true});}catch(e){cloudReady=Boolean(cloudQueue);cloudBlocked=true;cloudStatus(e.message,true);}
}
function cloudEmpty(){return {version:3,created:dateKey(new Date()),company:{name:'GRUPO H',location:'Honduras',phone:'',email:'',documentBrandVersion:1},lots:[],clients:[],sales:[],payments:[]};}
async function cloudLoad({discardPending=false,preservePage=true,initialRemote=null}={}){
 const previousPage=page;
 const remote=initialRemote??await cloudApi('state');cloudUser=remote.user;
 if(cloudUser?.role==='sales'){try{const profile=JSON.parse(localStorage.getItem(CLOUD_PROFILE)||'null');if(profile?.username===cloudUser.name){profile.modules=cloudUser.modules;profile.catalogStats=cloudUser.catalogStats;localStorage.setItem(CLOUD_PROFILE,JSON.stringify(profile));}}catch{}}
 let saved=null;if(!discardPending){try{saved=cloudUnpack(localStorage.getItem(CLOUD_CACHE));}catch{throw Object.assign(Error('La copia local pendiente no pudo leerse y se conservó intacta. Descárgala antes de recuperar los datos del servidor.'),{status:422});}}
 if(cloudUser?.role!=='sales'&&!discardPending&&saved&&saved.owner===cloudUser.name&&(saved.pending||saved.latest!==saved.confirmed)){
  cloudQueue=saved;db=readStoredLotigest(saved.latest);cloudReady=true;sessionStorage.setItem(SESSION,'yes');if(page==='dashboard')cloudRestorePage(cloudUser.name);render();await cloudFlush();if(cloudReady&&cloudUser?.role==='admin')setTimeout(refreshClientRequests,250);return;
 }
 if(saved&&(saved.owner!==cloudUser.name||cloudUser?.role==='sales')&&(saved.pending||saved.latest!==saved.confirmed))localStorage.setItem(CLOUD_CACHE+'_recovery_'+crypto.randomUUID(),JSON.stringify(saved));
 db=remote.state?readStoredLotigest(JSON.stringify(remote.state)):cloudEmpty();
 const raw=JSON.stringify(db);
 cloudQueue={owner:cloudUser.name,revision:remote.revision,confirmed:remote.state||cloudUser?.role==='sales'?raw:null,latest:raw,pending:null};
 cloudPersist();cloudReady=true;sessionStorage.setItem(SESSION,'yes');page=preservePage?previousPage:'dashboard';if(page==='dashboard')cloudRestorePage(cloudUser.name);cloudOffline=false;render();
 // render may initialize the built-in inventory; persist the resulting state.
 cloudWrite(JSON.stringify(db));await cloudFlush();
 if(cloudReady&&!cloudBlocked&&!cloudOffline&&!cloudD1Paused()&&!cloudHasPending()&&!cloudSyncError)cloudStatus('Datos al día. La sincronización es automática.');
 if(cloudUser?.role==='admin')setTimeout(refreshClientRequests,250);
 /* Las copias antiguas se revisan solo desde Respaldo. */
}
function cloudImportOffer(){
 sessionStorage.setItem('lotigest_migration_offer_seen','yes');
 const raw=localStorage.getItem(STORAGE);if(!raw){toast('No hay una copia anterior en este navegador.','error');return;}
 let info;try{info=validateLotigestBackup(JSON.parse(raw));}catch(e){toast('La copia anterior requiere revisión. Descárgala antes de importar.','error');download('LOTIGEST_copia_anterior.json',raw,'application/json');return;}
 showModal('Revisar tu copia anterior',`<p>Se conservó la información anterior de este navegador. Puede incluir datos de demostración: revísala antes de importarla.</p><p><strong>${info.clients} clientes · ${info.lots} terrenos · ${info.sales} ventas · ${info.payments} abonos.</strong></p><p>Importar reemplaza los registros actuales de D1 por esta copia completa. Los PDF antiguos deben adjuntarse de nuevo desde sus archivos originales.</p><button class="btn btn-outline" id="cloud-old-backup">Descargar copia para revisar</button> <button class="btn btn-primary" id="cloud-old-import">Importar esta copia a D1</button>`);
 document.getElementById('cloud-old-backup').onclick=()=>download('LOTIGEST_copia_anterior.json',raw,'application/json');
 document.getElementById('cloud-old-import').onclick=async()=>{
  if(cloudBusy||cloudBlocked){toast('Resuelve primero el guardado pendiente.','error');return;}
  if(!confirm('¿Importar esta copia completa al servidor? Se descargará antes un respaldo del estado actual.'))return;
  download('LOTIGEST_antes_de_importar.json',JSON.stringify(db),'application/json');
  try{const next=readStoredLotigest(raw);cloudWrite(JSON.stringify(next));db=next;closeModal();render();await cloudFlush();}catch(e){toast(e.message,'error');}
 };
}
document.addEventListener('click',e=>{if(e.target.closest('#cloud-local-review'))cloudImportOffer();});
async function cloudLogin(form){
 cloudBootEpoch++;cloudAuthBusy=true;const button=form.querySelector('button[type="submit"],.login-submit');if(button)button.disabled=true;
 const d=new FormData(form),username=String(d.get('user')||'').trim().toLowerCase(),password=String(d.get('password')||'');
 try{
  const supportsSalt=typeof lotigestAccess.credentialWithSalt==='function';
  const {credential,salt}=supportsSalt?await lotigestAccess.credentialWithSalt(username,password):{credential:await lotigestAccess.credential(username,password),salt:null};
  const login=await cloudApi('session',{method:'POST',body:JSON.stringify({credential})});resetCloudSession();cloudUser=login.user;cloudCredential=credential;cloudBlocked=false;sessionStorage.removeItem('lotigest_signed_out');
  try{
   if(typeof salt==='string'&&salt)await cloudRememberLogin(username,salt,credential);
   else if(!supportsSalt&&username){const r=await fetch('/api/d1/users?'+new URLSearchParams({username}),{cache:'no-store'});if(r.ok){const {salt}=await r.json();await cloudRememberLogin(username,salt,credential);}}
  }catch{}
  form.reset();await cloudLoad();
 }catch(e){
  if(!e.status||e.status>=500){try{await cloudOfflineUnlock(username,password);return;}catch(offline){e=offline;}}
  cloudStatus(e.message,true);toast(e.message,'error');
 }finally{cloudAuthBusy=false;if(button)button.disabled=false;}
}
async function cloudLogout(){
 await cloudFlush();if(cloudQueue&&(cloudQueue.pending||cloudQueue.latest!==cloudQueue.confirmed)){if(!confirm('Hay cambios pendientes. Se conservarán en este equipo para enviarlos cuando vuelvas a entrar. ¿Cerrar sesión?'))return;}
 resetCloudSession();sessionStorage.setItem('lotigest_signed_out','yes');
 try{await cloudApi('session',{method:'DELETE'});sessionStorage.removeItem('lotigest_signed_out');}catch{}
 cloudReady=false;cloudQueue=null;cloudCredential=null;cloudOffline=false;sessionStorage.removeItem(SESSION);db=cloudEmpty();page='dashboard';render();cloudStatus('Sesión cerrada. Los datos del servidor y la copia pendiente se conservaron.');
}
async function cloudBoot(){
 if(cloudAuthBusy)return;
 if(sessionStorage.getItem('lotigest_signed_out')==='yes'){try{await cloudApi('session',{method:'DELETE'});sessionStorage.removeItem('lotigest_signed_out');}catch{}return;}
 cloudStatus('Comprobando conexión con Cloudflare…');
 const epoch=++cloudBootEpoch;
 try{if(navigator.onLine===false)throw Error('Sin conexión');const initialRemote=await cloudApi('state');if(epoch===cloudBootEpoch&&!cloudAuthBusy)await cloudLoad({initialRemote});}catch(e){if(epoch!==cloudBootEpoch||cloudAuthBusy)return;cloudStatus(e.code==='D1_DAILY_LIMIT'?e.message:e.status===401?'Inicia sesión.':e.status&&e.status<500?e.message:'Sin conexión. Puedes entrar con tu contraseña si preparaste una copia local.',Boolean(e.status!==401&&navigator.onLine!==false));}
}
window.addEventListener('online',()=>{cloudNextWrite=0;void cloudRefresh();});
window.addEventListener('offline',()=>{cloudOffline=true;cloudStatus('Sin conexión. Se conservan los cambios de este equipo.');});
function cloudBackgroundRefresh(){
 if(document.visibilityState==='hidden'||Date.now()-cloudLastRefresh<300000)return;
 void cloudRefresh();
}
window.addEventListener('focus',cloudBackgroundRefresh);
// Mobile/PWA tabs may suspend timers. Resume dirty writes immediately when
// visible, while retaining the quota pause, retry backoff and revision guards.
document.addEventListener('visibilitychange',()=>{
 if(document.visibilityState!=='visible'||!cloudReady||cloudBlocked||!cloudQueue||navigator.onLine===false)return;
 if(cloudHasPending())void cloudFlush();
 else cloudBackgroundRefresh();
});
window.addEventListener('beforeunload',e=>{if(cloudQueue&&(cloudQueue.pending||cloudQueue.latest!==cloudQueue.confirmed)){e.preventDefault();e.returnValue='Hay cambios pendientes de guardar.';}});
setInterval(()=>{if(document.visibilityState!=='hidden'&&cloudReady&&!cloudD1Paused()&&!cloudBlocked&&cloudHasPending())cloudFlush();},5000);
setInterval(cloudBackgroundRefresh,300000);
function cloudUsersPage(){return `${header('Cuenta del servidor','Acceso privado conectado a D1.')}<div class="card card-padding"><p>Sesión: <strong>${esc(cloudUser?.name||'')}</strong> · ${cloudUser?.role==='sales'?'Cuenta con permisos de consulta':'Administrador'}</p>${cloudUser?.role==='admin'?accountCreationForm():''}<form id="cloud-password-form"><label>Contraseña actual<input name="current" type="password" autocomplete="current-password" required></label><label>Nueva contraseña (mínimo ${accountPasswordMinimum(cloudUser?.role)} caracteres)<input name="password" type="password" minlength="${accountPasswordMinimum(cloudUser?.role)}" maxlength="128" autocomplete="new-password" required></label><label>Confirmar nueva contraseña<input name="confirm" type="password" minlength="${accountPasswordMinimum(cloudUser?.role)}" maxlength="128" autocomplete="new-password" required></label><button class="btn btn-primary">Cambiar contraseña</button><p id="cloud-password-result" role="status"></p></form></div>`;}
document.addEventListener('submit',async e=>{
 if(e.target.id!=='cloud-password-form')return;e.preventDefault();const form=e.target,button=form.querySelector('button'),output=form.querySelector('#cloud-password-result');button.disabled=true;
 try{
  const d=new FormData(form);const password=String(d.get('password')||''),minimum=accountPasswordMinimum(cloudUser.role);
  if(password.length<minimum||password.length>128)throw Error('Usa de '+minimum+' a 128 caracteres.');
  if(password!==d.get('confirm'))throw Error('Las contraseñas no coinciden.');
  const current=await lotigestAccess.credential(cloudUser.name,d.get('current'));
  const salt=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
  const token=await derive(d.get('password'),salt),token_hash=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)));
  await cloudApi('password',{method:'PUT',body:JSON.stringify({current,salt,token_hash})});cloudCredential=token;await cloudRememberLogin(cloudUser.name,salt,token);form.reset();output.textContent='Contraseña actualizada. Las demás sesiones se cerraron.';
 }catch(error){output.textContent=error.message;}finally{button.disabled=false;}
});

for(const event of ['submit','change'])document.addEventListener(event,e=>{if(!cloudBlocked||e.target.closest?.('#login-form,#cloud-password-form'))return;e.preventDefault();e.stopImmediatePropagation();toast('Guardado pausado: descarga el respaldo pendiente y carga los datos del servidor.','error');},true);
document.addEventListener('click',e=>{if(!cloudBlocked)return;const action=e.target.closest('[data-action]');if(!action||['close-modal','print-doc','backup-export','menu','close-menu'].includes(action.dataset.action))return;e.preventDefault();e.stopImmediatePropagation();toast('Resuelve el guardado pendiente antes de modificar datos.','error');},true);
async function cloudPdfStore(mode,operation){
 let result;
 const store={put(file,key){result=(async()=>{if(file.size>12*1024*1024)throw Error('El PDF supera 12 MB. Reduce su tamaño antes de adjuntarlo.');if(!window.lotigestFiles)throw Error('El almacenamiento de documentos no está disponible.');await lotigestFiles.queue(key,file);cloudStatus('Documento conservado en este equipo. Envío pendiente.',false,{dismiss:true});return key;})();return {};},get(key){result=(async()=>{const local=await window.lotigestFiles?.get(key);if(local)return local;const r=await fetch('/api/app/file?'+new URLSearchParams({key}),{cache:'no-store'});if(!r.ok){const msg=await r.json();throw Error(msg.error);}const file=await r.blob();await window.lotigestFiles?.cache(key,file);return file;})();return {};},delete(){result=Promise.resolve();return {};}};
 operation(store);return result;
}
async function cloudFlushFiles(){
 if(!window.lotigestFiles||cloudUser?.role==='sales')return;
 const pending=await lotigestFiles.pending();
 for(const row of pending){
  cloudStatus('Subiendo documento pendiente…');
  try{await cloudApi('file?'+new URLSearchParams({key:row.key}),{method:'PUT',headers:{'Content-Type':['application/pdf','image/png','image/jpeg','image/webp'].includes(row.file.type)?row.file.type:'application/pdf'},body:row.file});}
  catch(e){if(e.status!==401||!cloudCredential)throw e;await cloudApi('session',{method:'POST',body:JSON.stringify({credential:cloudCredential})});await cloudApi('file?'+new URLSearchParams({key:row.key}),{method:'PUT',headers:{'Content-Type':['application/pdf','image/png','image/jpeg','image/webp'].includes(row.file.type)?row.file.type:'application/pdf'},body:row.file});}
  await lotigestFiles.complete(row.key);
 }
 return pending.length>0;
}
window.addEventListener('storage',e=>{
 if(e.key!==CLOUD_CACHE||!cloudReady||!cloudQueue||!e.newValue)return;
 let other;try{other=cloudUnpack(e.newValue);}catch{return;}
 if(other.owner===cloudQueue.owner&&other.latest===cloudQueue.latest)return;
 // A confirmed snapshot from another window is not an unsaved conflict. D1 checks revision on write.
 if(other.owner===cloudQueue.owner&&!other.pending&&other.latest===other.confirmed){
  if(cloudQueue.pending||cloudQueue.latest!==cloudQueue.confirmed){if(!cloudBlocked)void cloudFlush();}
  else if(other.revision>cloudQueue.revision&&!activeModal)void cloudRefresh();
  return;
 }
 if(cloudQueue.pending||cloudQueue.latest!==cloudQueue.confirmed){
  const rescue=CLOUD_CACHE+'_recovery_'+crypto.randomUUID();
  try{localStorage.setItem(rescue,JSON.stringify(cloudQueue));}catch{cloudDownload();}
  cloudBlocked=true;cloudStatus('Otra pestaña cambió la copia local. Se conservó una copia de recuperación. Descarga tus cambios antes de cargar el servidor.',true);
 }
});
function cloudHelpPage(){if(cloudUser?.role==='sales')return sellerHelpPage();return `${header('Guía de uso','Empieza aquí y sigue este recorrido para registrar una operación.')}<p id="cloud-offline-readiness">${'serviceWorker' in navigator?(navigator.serviceWorker.controller?'Inicio sin conexión preparado en este equipo.':'Preparando el inicio sin conexión; mantén esta pestaña conectada hasta que termine.'):'Este navegador no permite preparar el arranque sin conexión.'}</p><div class="card card-padding"><ol class="cloud-guide"><li><strong>Selecciona la residencial.</strong> Usa Residenciales para agregarla y el selector superior para trabajar en la correcta.</li><li><strong>Prepara el terreno.</strong> En Terrenos / Predios revisa bloque, número, medidas, área y precio. Los solares sin precio o área no pueden venderse.</li><li><strong>Registra al cliente.</strong> En Clientes agrega nombre, identidad y contacto. Busca primero para evitar duplicados.</li><li><strong>Aparta o vende.</strong> Abre el solar en el mapa, selecciona al cliente y elige Apartado, Contado o Crédito. Revisa prima, fecha y plazo antes de confirmar.</li><li><strong>Registra el abono.</strong> En Cuotas y pagos elige registro normal o OCR. Con OCR revisa el monto y el cliente detectados antes de confirmar; la foto no se archiva.</li><li><strong>Comprueba el recibo y el guardado.</strong> Abre Recibos para descargar o compartir. El guardado se hace automáticamente. Si estás sin conexión, los movimientos quedan pendientes y se envían cuando regrese internet; si hay un conflicto, revisa la advertencia antes de continuar.</li></ol><p>Los cambios independientes de otras sesiones se concilian y guardan automáticamente. Si dos personas modifican el mismo cliente, solar o contrato, revisa el conflicto y descarga tu copia antes de recuperar datos del servidor.</p><p>Sin internet, tus cambios quedan pendientes en este equipo y se envían automáticamente cuando vuelve la conexión. Después de abrirlo una vez con internet y preparar la copia de este equipo, puedes volver a abrirlo sin red e iniciar sesión con tu contraseña. El acceso sin conexión debe renovarse con internet cada siete días.</p><p>En Respaldo puedes exportar tus datos o revisar la copia anterior del navegador. Los PDF se adjuntan aparte y admiten hasta 12 MB por archivo. El OCR y los mapas de fondo necesitan haberse descargado previamente; WhatsApp y las funciones externas requieren internet.</p><p>Los administradores gestionan registros y las cuentas de vendedor consultan el catálogo sin datos personales ni cobros. Los recordatorios automáticos de WhatsApp y el mapa público requieren terminar su integración; compartir un recibo es una acción manual.</p><button class="btn btn-primary" data-page="clients">Ir a Clientes</button> <button class="btn btn-outline" data-page="lots">Ir a Terrenos</button> <button class="btn btn-outline" data-page="payments">Ir a Cuotas y pagos</button></div>`;}

function cloudRecoveryCopies(){
 const copies=[];for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(!key.startsWith(CLOUD_CACHE+'_recovery_'))continue;try{const q=cloudUnpack(localStorage.getItem(key));if(q?.owner===cloudUser?.name&&q.latest)copies.push({key,raw:q.latest});}catch{}}
 showModal('Copias locales de recuperación',copies.length?'<p>Descarga y revisa estas copias antes de importarlas desde Respaldo. No se fusionan automáticamente.</p>'+copies.map((c,i)=>'<button class="btn btn-outline" data-recovery-index="'+i+'">Descargar copia '+(i+1)+'</button>').join(' '):'<p>No hay copias adicionales pendientes en este navegador.</p>');
 document.querySelectorAll('[data-recovery-index]').forEach(b=>b.onclick=()=>download('LOTIGEST_recuperacion_'+(Number(b.dataset.recoveryIndex)+1)+'.json',copies[Number(b.dataset.recoveryIndex)].raw,'application/json'));
}
document.addEventListener('click',e=>{if(e.target.closest('#cloud-recovery-copies'))cloudRecoveryCopies();});

const CLOUD_PROFILE='lotigest_offline_profile_v1';
async function cloudVerifier(credential,nonce){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(credential+':'+nonce));return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');}
async function cloudRememberLogin(username,salt,credential){const nonce=crypto.randomUUID();localStorage.setItem(CLOUD_PROFILE,JSON.stringify({username,salt,nonce,verifier:await cloudVerifier(credential,nonce),verifiedAt:Date.now(),role:cloudUser?.role||'admin',...(Array.isArray(cloudUser?.modules)?{modules:cloudUser.modules}:{})}));}
async function cloudOfflineUnlock(username,password){
 let profile;try{profile=JSON.parse(localStorage.getItem(CLOUD_PROFILE)||'null');}catch{}
 if(!profile||profile.username!==username||!['admin','sales'].includes(profile.role)||!Number.isFinite(profile.verifiedAt)||!/^[a-f0-9]{64}$/.test(profile.salt||'')||!/^[a-f0-9]{64}$/.test(profile.verifier||'')||Date.now()-profile.verifiedAt>7*86400000)throw Error('Este equipo no tiene acceso sin conexión vigente. Conéctate e inicia sesión una vez para prepararlo.');
 const credential=await derive(password,profile.salt),actual=await cloudVerifier(credential,profile.nonce);let difference=actual.length^profile.verifier.length;for(let i=0;i<actual.length;i++)difference|=actual.charCodeAt(i)^profile.verifier.charCodeAt(i);
 if(difference)throw Error('Usuario o contraseña incorrectos para la copia sin conexión.');
 const saved=cloudUnpack(localStorage.getItem(CLOUD_CACHE));if(!saved||saved.owner!==username)throw Error('No hay datos guardados de esta cuenta en el equipo.');
 resetCloudSession();cloudQueue=saved;cloudUser={name:username,role:profile.role,...(validAccountModules(profile.modules)?{modules:profile.modules,catalogStats:profile.catalogStats}:{})};cloudCredential=credential;cloudOffline=true;cloudReady=true;cloudBlocked=false;db=readStoredLotigest(saved.latest);sessionStorage.setItem(SESSION,'yes');cloudRestorePage(username);render();cloudStatus('Sin conexión. Puedes trabajar; los cambios se enviarán automáticamente al volver internet.');
}
async function cloudRefresh(){
 if(document.visibilityState==='hidden'||cloudD1Paused())return;
 if(cloudAuthBusy||cloudRefreshBusy||cloudBusy||cloudBlocked||navigator.onLine===false)return;
 if(!cloudReady){if(cloudCredential)await cloudBoot();return;}
 cloudLastRefresh=Date.now();cloudRefreshBusy=true;
 try{
  const confirmedByThisFlush=await cloudFlush();
  if(cloudBlocked||!cloudReady||cloudHasPending())return;
  if(confirmedByThisFlush===true)return;
  let check;try{check=await cloudApi('state?revision=1');}catch(e){if(e.status!==401||!cloudCredential)throw e;await cloudApi('session',{method:'POST',body:JSON.stringify({credential:cloudCredential})});check=await cloudApi('state?revision=1');}
  const accessChanged=cloudUser?.role==='sales'&&check.user?.role==='sales'&&JSON.stringify(check.user.modules)!==JSON.stringify(cloudUser.modules);
  if((accessChanged||check.revision!==cloudQueue.revision)&&!activeModal)await cloudLoad({preservePage:true});
  cloudOffline=false;cloudStatus('Datos al día. La sincronización es automática.');
 }catch(e){cloudOffline=!e.status;cloudStatus(e.code==='D1_DAILY_LIMIT'?e.message:e.status===401?'Sesión vencida. Los datos de este equipo se conservan; vuelve a iniciar sesión.':e.status===403?'No se pudo verificar el acceso a Cloudflare. Los datos locales se conservan.':'No se pudo actualizar con Cloudflare. Se conservaron los datos de este equipo; se reintentará automáticamente.');}
 finally{cloudRefreshBusy=false;}
}
function cloudActivateUpdate(){if(!cloudUserRequestedUpdate||cloudAuthBusy||document.querySelector('#login-form [name=password]')?.value)return;const dirty=cloudQueue&&(cloudQueue.pending||cloudQueue.latest!==cloudQueue.confirmed);if(cloudRegistration?.waiting&&!dirty&&!activeModal)cloudRegistration.waiting.postMessage({type:'ACTIVATE_UPDATE'});}
async function cloudPrepareOffline(){
 if(!('serviceWorker' in navigator))return;
 try{
  // La única navegación de actualización ocurre al terminar cloudManualUpdate.
  cloudRegistration=await navigator.serviceWorker.register('/service-worker.js',{updateViaCache:'none'});navigator.serviceWorker.ready.then(()=>{const label=document.getElementById('cloud-offline-readiness');if(label)label.textContent='Inicio sin conexión preparado en este equipo.';});
 }catch{cloudStatus('No se pudo preparar el arranque sin conexión. El guardado sigue disponible; vuelve a intentar con internet.',true);}
}

async function cloudManualUpdate(){
 if(navigator.onLine===false){toast('Necesitas internet para actualizar LOTIGEST.','error');return;}
 // Intentar primero el guardado con las mismas reglas de revisión y conciliación.
 // Una descarga de respaldo por sí sola no confirma los cambios en el servidor.
 if(cloudBlocked||cloudBusy||(cloudQueue&&(cloudQueue.pending||cloudQueue.latest!==cloudQueue.confirmed))){
  try{await cloudRetryPending();}catch{
   cloudStatus('No se pudo confirmar el guardado. Descarga tu copia y reintenta Sincronizar ahora. La actualización sigue pausada para proteger tus cambios.',true);
   return;
  }
  if(cloudBlocked||cloudBusy||(cloudQueue&&(cloudQueue.pending||cloudQueue.latest!==cloudQueue.confirmed))){
   cloudStatus('La actualización está pausada: quedan cambios sin confirmar en el servidor. Descarga tu copia y pulsa Sincronizar ahora; si persiste, comparte el mensaje de sincronización. No uses datos del servidor sin revisar tu copia.',true);
   return;
  }
 }
 try{
  const response=await fetch('/version.json?manual='+Date.now(),{cache:'no-store'});
  if(!response.ok)throw Error('No se pudo comprobar la versión publicada.');
  const info=await response.json();
  if(typeof info.version!=='string'||!/^[0-9]+\.[0-9]+\.[0-9]+$/.test(info.version))throw Error('Versión del servidor inválida.');
  const current=CLOUD_BUILD_VERSION.split('.').map(Number),latest=info.version.split('.').map(Number);
  const newer=latest.some((v,i)=>v>current[i]&&latest.slice(0,i).every((n,j)=>n===current[j]));
  if(!newer){toast('LOTIGEST '+CLOUD_BUILD_VERSION+' ya está actualizado. Tus datos se sincronizan por separado.');return;}
  if(!confirm('¿Instalar LOTIGEST '+info.version+'? La pantalla se recargará sin eliminar pagos.'))return;
  const updateHasPendingChanges=()=>cloudBlocked||cloudBusy||(cloudQueue&&(cloudQueue.pending||cloudQueue.latest!==cloudQueue.confirmed));
  if(updateHasPendingChanges()){cloudStatus('Guarda y sincroniza los cambios pendientes antes de actualizar.',true);return;}
  cloudUserRequestedUpdate=true;
  const registration='serviceWorker' in navigator?(cloudRegistration||await navigator.serviceWorker.getRegistration()):null;
  if(registration){
   await registration.update();
   if(registration.installing){
    const installing=registration.installing;
    await Promise.race([
     new Promise(resolve=>{
      const check=()=>{
       if(['installed','redundant','activated'].includes(installing.state)){
        installing.removeEventListener('statechange',check);resolve();
       }
      };
      installing.addEventListener('statechange',check);check();
     }),
     new Promise(resolve=>setTimeout(resolve,4500))
    ]);
   }
   if(registration.waiting){
    const controllerChanged=new Promise(resolve=>{
     const done=()=>{navigator.serviceWorker.removeEventListener('controllerchange',done);resolve();};
     navigator.serviceWorker.addEventListener('controllerchange',done);
     setTimeout(done,4500);
    });
    registration.waiting.postMessage({type:'ACTIVATE_UPDATE'});
    await controllerChanged;
   }
  }
  // La navegación lleva un parámetro nuevo; el Service Worker obtiene la página de la red.
  // Es una acción exclusivamente manual, nunca desde el guardado ni al entrar.
  if(updateHasPendingChanges()){cloudUserRequestedUpdate=false;cloudStatus('Se detectaron cambios pendientes. Sincronízalos antes de actualizar.',true);return;}
  location.replace('/?lotigestVersion='+encodeURIComponent(info.version)+'&manual='+Date.now());
 }catch(error){
  cloudUserRequestedUpdate=false;
  toast(error.message||'No se pudo completar la actualización.','error');
 }
}

document.addEventListener('click',event=>{
 const button=event.target.closest?.('[data-action="cloud-manual-update"]');if(!button)return;
 event.preventDefault();event.stopImmediatePropagation();
 if(button.disabled)return;
 button.disabled=true;
 Promise.resolve(cloudManualUpdate()).finally(()=>{if(button.isConnected)button.disabled=false;});
},true);

setTimeout(cloudPrepareOffline,0);

 
// Aviso automático de versiones; instalar sigue siendo una acción del usuario.
let cloudVersionChecking=false,cloudVersionCheckedAt=0,cloudAvailableVersion=null;
const CLOUD_DISMISSED_RELEASE='lotigest_dismissed_release_v1';
const CLOUD_SEEN_RELEASE='lotigest_seen_release_v1';
function cloudSeenRelease(){try{return localStorage.getItem(CLOUD_SEEN_RELEASE);}catch{return null;}}
function cloudDismissedRelease(){try{return localStorage.getItem(CLOUD_DISMISSED_RELEASE);}catch{return null;}}
function cloudVersionIsNewer(value){
 if(typeof value!=='string'||!/^\d+\.\d+\.\d+$/.test(value))return false;
 const latest=value.split('.').map(Number),current=CLOUD_BUILD_VERSION.split('.').map(Number);
 for(let i=0;i<3;i++){if(latest[i]!==current[i])return latest[i]>current[i];}
 return false;
}
async function cloudCheckAvailableVersion(){
 if(cloudVersionChecking||navigator.onLine===false||document.visibilityState==='hidden'||Date.now()-cloudVersionCheckedAt<30000)return;
 cloudVersionChecking=true;cloudVersionCheckedAt=Date.now();
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
 try{
  const response=await fetch('/version.json?check='+Date.now(),{cache:'no-store',signal:controller.signal});
  if(!response.ok)return;
  const info=await response.json();
  if(!cloudVersionIsNewer(info.version)){
   if(info.version===CLOUD_BUILD_VERSION){const notice=document.getElementById('lgUpdateNotice');if(notice)notice.hidden=true;}
   return;
  }
  cloudAvailableVersion=info.version;
  if(cloudDismissedRelease()===info.version||cloudSeenRelease()===info.version)return;
  const notice=document.getElementById('lgUpdateNotice'),version=document.getElementById('lgUpdateVersion'),now=document.getElementById('lgUpdateNow'),later=document.getElementById('lgUpdateLater');
  if(!notice||!now)return;
  if(version)version.textContent='LOTIGEST '+info.version+' disponible. Puedes seguir trabajando e instalarla desde el menú de tu usuario.';
  now.dataset.action='cloud-manual-update';
  if(later&&!later.dataset.cloudBound){later.dataset.cloudBound='true';later.addEventListener('click',()=>{try{localStorage.setItem(CLOUD_DISMISSED_RELEASE,cloudAvailableVersion);}catch{}notice.hidden=true;});}
  notice.style.bottom='calc(115px + env(safe-area-inset-bottom, 0px))';
  notice.hidden=false;
  try{localStorage.setItem(CLOUD_SEEN_RELEASE,info.version);}catch{}
 }catch{/* Una comprobación sin conexión no interrumpe el trabajo. */}
 finally{clearTimeout(timer);cloudVersionChecking=false;}
}
window.addEventListener('focus',cloudCheckAvailableVersion);
window.addEventListener('online',cloudCheckAvailableVersion);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){void cloudCheckAvailableVersion();cloudBackgroundRefresh();}});
setInterval(cloudCheckAvailableVersion,600000);
setTimeout(cloudCheckAvailableVersion,3500);


// Respaldo de cambios pendientes: includes the confirmed base, never blindly
// replaces the current server snapshot. No session credentials in the file.
function cloudPendingEnvelope(q){
 if(!q?.owner||!q.confirmed||!Number.isSafeInteger(q.revision)||q.revision<0)throw Error('No hay una revisión confirmada para recuperar cambios.');
 return {format:'lotigest-pending-v1',origin:location.origin,owner:q.owner,revision:q.revision,createdAt:new Date().toISOString(),base:JSON.parse(q.confirmed),local:JSON.parse(q.latest)};
}
function cloudPendingMerge(file,q,origin,validate=validateLotigestBackup){
 if(!file||file.format!=='lotigest-pending-v1'||file.origin!==origin||file.owner!==q.owner||!Number.isSafeInteger(file.revision)||file.revision<0||file.revision>q.revision)throw Error('El respaldo no corresponde a esta cuenta, sitio o revisión.');
 if(!q.confirmed||q.pending||q.latest!==q.confirmed)throw Error('Primero sincroniza los cambios pendientes de este equipo.');
 validate(file.base);validate(file.local);
 const current=JSON.parse(q.confirmed);
 if(JSON.stringify(file.local)===JSON.stringify(current)||JSON.stringify(file.local)===JSON.stringify(file.base))return current;
 if(file.revision===q.revision&&JSON.stringify(file.base)!==q.confirmed)throw Error('La base del respaldo no coincide con la revisión confirmada.');
 const merged=cloudMergeIndependent(file.base,file.local,current);
 validate(merged);
 return merged;
}
(()=>{
 const oldBackup=typeof backupPage==='function'?backupPage:null;
 if(!oldBackup)return;
 const can=()=>cloudReady&&cloudUser?.role==='admin'&&cloudQueue?.owner===cloudUser.name;
 const dirty=()=>Boolean(cloudQueue&&(cloudQueue.pending||cloudQueue.latest!==cloudQueue.confirmed));
 const status=()=>cloudBlocked?'Conflicto por revisar':cloudD1Paused()?'Modo local · límite D1 agotado':cloudOffline||navigator.onLine===false?'Modo local · sin conexión':dirty()?'Cambios locales pendientes':'Sincronizado';
 let countCache=null;
 function pendingCount(){
  if(!dirty())return '0 registros pendientes';
  if(!cloudQueue.confirmed)return 'Pendientes sin base confirmada';
  if(countCache?.latest===cloudQueue.latest&&countCache?.base===cloudQueue.confirmed)return countCache.label;
  try{
   const base=JSON.parse(cloudQueue.confirmed),local=JSON.parse(cloudQueue.latest);
   const keys=['clients','lots','sales','contractTexts','payments','ownerPayments','reservations','cashEntries','ownershipStatements'];
   let count=0;
   for(const k of keys){
    const a=new Map((base[k]||[]).map(x=>[x.id,JSON.stringify(x)])),b=new Map((local[k]||[]).map(x=>[x.id,JSON.stringify(x)]));
    for(const id of new Set([...a.keys(),...b.keys()]))if(a.get(id)!==b.get(id))count++;
   }
   const label=count?count+' registros de gestión pendientes':'Otros cambios de configuración o datos pendientes';
   countCache={base:cloudQueue.confirmed,latest:cloudQueue.latest,label};return label;
  }catch{return 'Cambios pendientes de revisar';}
 }

 function paint(){
  const node=document.getElementById('cloud-local-work-state');if(!node)return;
  node.textContent=status();
  const count=document.getElementById('cloud-local-work-count');if(count)count.textContent=pendingCount();
  const rev=document.getElementById('cloud-local-work-revision');if(rev)rev.textContent=String(cloudQueue?.revision??'—');
  const next=document.getElementById('cloud-local-work-reset');if(next)next.textContent=cloudD1Paused()?'Se reintenta al restablecerse la cuota (6 p. m. de Honduras).':'Se sincroniza automáticamente al recuperar conexión.';
 }
 function exportEnvelope(q){
  const data=cloudPendingEnvelope(q);
  download('LOTIGEST_pendientes_'+dateKey(new Date())+'.json',JSON.stringify(data),'application/json');
 }
 backupPage=function(...args){
  const html=oldBackup.apply(this,args);if(!can())return html;
  return '<section class="card card-padding" id="cloud-local-work"><h2>Respaldo y sincronización local</h2><p><strong id="cloud-local-work-state">'+esc(status())+'</strong> · Revisión confirmada: <b id="cloud-local-work-revision">'+esc(String(cloudQueue.revision))+'</b></p><p id="cloud-local-work-count">'+esc(pendingCount())+'</p><p id="cloud-local-work-reset"></p><p>Durante una interrupción registra pagos y contratos desde un solo dispositivo. El respaldo contiene datos privados: guárdalo en un lugar seguro. Los documentos adjuntos se conservan por separado en este equipo.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn btn-primary" data-cloud-local-sync>Sincronizar pendientes</button><button type="button" class="btn btn-outline" data-cloud-local-export>Descargar respaldo pendiente</button><button type="button" class="btn btn-outline" data-cloud-local-import>Importar y conciliar respaldo</button><button type="button" class="btn btn-outline" data-cloud-local-mirror>Descargar copia IndexedDB</button><button type="button" class="btn btn-outline" data-cloud-local-history>Historial de sincronizaciones</button><input id="cloud-pending-file" type="file" accept=".json,application/json" hidden></div><p class="sm muted">La importación conserva la revisión base y no sobrescribe automáticamente contratos ni recibos del servidor.</p></section>'+html;
 };
 const previousStatus=cloudStatus;
 cloudStatus=function(...args){const value=previousStatus.apply(this,args);paint();return value;};
 document.addEventListener('click',async e=>{
  const button=e.target.closest?.('[data-cloud-local-sync],[data-cloud-local-export],[data-cloud-local-import],[data-cloud-local-mirror],[data-cloud-local-history]');
  if(!button||!can())return;
  try{
   if(button.hasAttribute('data-cloud-local-export'))return exportEnvelope(cloudQueue);
   if(button.hasAttribute('data-cloud-local-sync')){
    if(cloudD1Paused())return toast('D1 aún no ha restablecido la cuota. Tus cambios siguen guardados localmente.','error');
    const ok=await cloudRetryPending();paint();return toast(ok?'Sincronización confirmada.':'Los cambios siguen pendientes. Revisa el estado de conexión.');
   }
   if(button.hasAttribute('data-cloud-local-import')){
    if(cloudBlocked||cloudBusy||dirty()||cloudD1Paused()||cloudOffline||navigator.onLine===false)throw Error('Espera a que D1 esté disponible y sincroniza primero este equipo. No borres tu respaldo.');
    return document.getElementById('cloud-pending-file')?.click();
   }
   const mirror=window.lotigestLocalQueue;
   if(!mirror)throw Error('IndexedDB no está disponible en este equipo.');
   if(button.hasAttribute('data-cloud-local-mirror')){
    const packed=await mirror.get(cloudUser.name);if(!packed)throw Error('No hay copia secundaria guardada.');
    return exportEnvelope(cloudUnpack(packed));
   }
   const entries=await mirror.history(cloudUser.name);
   showModal('Historial local de sincronizaciones',entries.length?'<p>Últimas revisiones confirmadas en este dispositivo.</p>'+entries.map(r=>'<p>Revisión '+esc(String(r.revision))+' · '+esc(new Date(r.at).toLocaleString('es-HN'))+'</p>').join(''):'<p>No hay confirmaciones registradas todavía.</p>');
  }catch(error){toast(error.message,'error');}
 });
 document.addEventListener('change',async e=>{
  const input=e.target;if(input.id!=='cloud-pending-file'||!can())return;
  const file=input.files?.[0];input.value='';if(!file)return;
  try{
   if(file.size>100*1024*1024)throw Error('El respaldo supera 100 MB.');
   const value=JSON.parse(await file.text());
   if(cloudBusy||cloudBlocked||dirty()||cloudD1Paused()||cloudOffline||navigator.onLine===false)throw Error('Sincroniza primero este equipo.');
   const before=cloudQueue.latest,merged=cloudPendingMerge(value,cloudQueue,location.origin);
   if(JSON.stringify(merged)===before)return toast('El respaldo no contiene cambios nuevos.');
   if(!confirm('¿Conciliar los cambios de este respaldo con la revisión actual? Los conflictos y correlativos repetidos se rechazarán; se conservará una copia previa.'))return;
   if(cloudQueue.latest!==before||cloudBusy||cloudBlocked||dirty())throw Error('Los datos cambiaron. Vuelve a seleccionar el respaldo.');
   download('LOTIGEST_antes_de_conciliar_'+dateKey(new Date())+'.json',before,'application/json');
   cloudWrite(JSON.stringify(merged));db=merged;render();await cloudFlush();
   toast(dirty()?'Respaldo conservado localmente; pendiente de confirmación.':'Cambios conciliados y confirmados por D1.');
  }catch(error){toast(error.message,'error');}
 });
 setInterval(()=>{if(page==='backup')paint();},10000);
})();
