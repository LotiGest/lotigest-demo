const bytes = value=>new TextEncoder().encode(value);
function hex(value) {
  return Array.from(new Uint8Array(value),byte=>byte.toString(16).padStart(2,'0')).join('');
}
async function derive(password,salt) {
  const key=await crypto.subtle.importKey('raw',bytes(password),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:bytes(salt)},key,256));
}
async function api(token,options={}) {
  const {query='',data,method=data?'POST':'GET'}=options;
  const response=await fetch('/api/d1/users'+query,{
    method,cache:'no-store',
    headers:{...(token?{Authorization:'Bearer '+token}:{}),...(data?{'Content-Type':'application/json'}:{})},
    body:data?JSON.stringify(data):undefined
  });
  const result=await response.json();
  if (!response.ok) throw new Error(result.error || 'No fue posible completar la solicitud.');
  return result;
}
async function credentialWithSalt(username,password) {
  const name=username.trim().toLowerCase();
  if (!name) return {credential:password.trim(),salt:null};
  const {salt}=await api('',{query:'?'+new URLSearchParams({username:name})});
  return {credential:await derive(password,salt),salt};
}
window.lotigestAccess={
  credentialWithSalt,
  async credential(username,password) {
    return (await credentialWithSalt(username,password)).credential;
  },
  list(token,after='') {
    return api(token,{query:'?'+new URLSearchParams({after})});
  },
  async create(token,form,activate=false) {
    const name=form.get('name').trim().toLowerCase(), role=form.get('role');
    const password=form.get('password');
    const minimum=activate||role==='admin'?12:10;
    if (password.length<minimum||password.length>128||password!==form.get('confirm')) {
      throw new Error('Usa entre '+minimum+' y 128 caracteres y confirma la misma contraseña.');
    }
    const salt=hex(crypto.getRandomValues(new Uint8Array(32)));
    const credential=await derive(password,salt);
    const token_hash=hex(await crypto.subtle.digest('SHA-256',bytes(credential)));
    return api(token,{data:{name,role:activate?'admin':role,salt,token_hash},method:activate?'PUT':'POST'});
  }
};
