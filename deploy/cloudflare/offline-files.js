const database=()=>new Promise((resolve,reject)=>{const r=indexedDB.open('lotigest-offline-files',1);r.onupgradeneeded=()=>{r.result.createObjectStore('files');r.result.createObjectStore('outbox');};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
async function fileTransaction(stores,mode,task){const db=await database();return new Promise((resolve,reject)=>{let result;const tx=db.transaction(stores,mode);try{const request=task(tx);if(request)request.onsuccess=()=>result=request.result;}catch(e){db.close();reject(e);return;}tx.oncomplete=()=>{db.close();resolve(result);};tx.onerror=tx.onabort=()=>{db.close();reject(tx.error||Error('No se pudo conservar el documento en este equipo.'));};});}
window.lotigestFiles={
 async queue(key,file){await fileTransaction(['files','outbox'],'readwrite',tx=>{tx.objectStore('files').put(file,key);return tx.objectStore('outbox').put({key,file},key);});window.dispatchEvent(new Event('lotigest-attachments-changed'));},
 get(key){return fileTransaction(['files'],'readonly',tx=>tx.objectStore('files').get(key));},
 pending(){return fileTransaction(['outbox'],'readonly',tx=>tx.objectStore('outbox').getAll());},
 pendingCount(){return fileTransaction(['outbox'],'readonly',tx=>tx.objectStore('outbox').count());},
 async complete(key){await fileTransaction(['outbox'],'readwrite',tx=>tx.objectStore('outbox').delete(key));window.dispatchEvent(new Event('lotigest-attachments-changed'));},
 cache(key,file){return fileTransaction(['files'],'readwrite',tx=>tx.objectStore('files').put(file,key));}
};


// Separate local mirror; the synchronous localStorage queue remains the
// authoritative commit. An IndexedDB failure must never imply a saved payment.
const queueDB=()=>new Promise((resolve,reject)=>{
 const req=indexedDB.open('lotigest-local-recovery-v1',1);
 req.onupgradeneeded=()=>{req.result.createObjectStore('queue');req.result.createObjectStore('history');};
 req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
});
async function queueTx(store,mode,run){
 const db=await queueDB();
 return new Promise((resolve,reject)=>{
  let tx,request;try{tx=db.transaction(store,mode);request=run(tx.objectStore(store));}catch(error){db.close();reject(error);return;}
  tx.oncomplete=()=>{db.close();resolve(request?.result);};
  tx.onabort=tx.onerror=()=>{db.close();reject(tx.error||Error('No se pudo conservar la copia secundaria.'));};
 });
}
let mirrorTail=Promise.resolve();
window.lotigestLocalQueue={
 mirror(packed){
  if(!packed?.owner)return Promise.reject(Error('Copia sin propietario.'));
  const snapshot=JSON.stringify(packed);
  const task=mirrorTail.catch(()=>{}).then(()=>queueTx('queue','readwrite',s=>s.put(snapshot,packed.owner)));
  mirrorTail=task;return task;
 },
 get(owner){return mirrorTail.catch(()=>{}).then(()=>queueTx('queue','readonly',s=>s.get(owner)));},
 log(owner,entry){return queueTx('history','readwrite',s=>s.put({...entry,owner},owner+':'+String(entry.revision).padStart(16,'0')));},
 async history(owner){const entries=await queueTx('history','readonly',s=>s.getAll());return entries.filter(x=>x.owner===owner).sort((a,b)=>b.revision-a.revision).slice(0,30);}
};
