import {actor,failure,json,sameOrigin} from './shared.js';
import {accountModuleAccess} from './module-access.js';
import {readCollections} from './state-records.js';

const columns={
 clients:{source:'clients',fields:[['id','Código'],['name','Nombre'],['identity','Identidad'],['phone','Teléfono']]},
 sales:{source:'sales',fields:[['id','Venta'],['clientId','Cliente'],['lotId','Solar'],['date','Fecha'],['type','Tipo'],['price','Precio (L)']]},
 contracts:{source:'contractTexts',fields:[['id','Ficha'],['title','Contrato'],['clientId','Cliente'],['saleId','Venta']]}
};
const limit=100;
const clean=value=>typeof value==='string'||Number.isFinite(value)?value:'';

export async function onRequest({request,env}){
 const db=env.LOTIGEST_DB;
 if(!db)return json({error:'Base no disponible.'},503);
 if(!sameOrigin(request))return json({error:'Origen no permitido.'},403);
 if(request.method!=='GET')return json({error:'Método no permitido.'},405);
 try{
  const user=await actor(request,db);
  if(!user)return json({error:'Inicia sesión.'},401);
  const params=new URL(request.url).searchParams;
  const module=params.get('module')||'',offset=Number(params.get('offset')||0);
  if(!Number.isSafeInteger(offset)||offset<0)return json({error:'Página inválida.'},400);
  if(user.role!=='admin'&&(user.role!=='sales'||!(await accountModuleAccess(db,user.name)).includes(module)))return json({error:'Tu cuenta no tiene permiso para este módulo.'},403);
  if(module==='pending'){
   const {results}=await db.prepare('SELECT id,lot_id,status,created_at FROM public_lot_requests ORDER BY created_at DESC,id LIMIT ? OFFSET ?').bind(limit+1,offset).all();
   return json({headers:['Solicitud','Solar','Estado','Fecha'],rows:results.slice(0,limit).map(r=>[r.id,r.lot_id,r.status,r.created_at]),more:results.length>limit});
  }
  if(['payments','collections','receipts','finance','accounting'].includes(module)){
   const financial=module==='finance'||module==='accounting';
   const {state}=await readCollections(db,financial?['payments','ownerPayments','cashEntries']:['payments','ownerPayments']);
   const records=[
    ...(state?.payments??[]).map(p=>({reference:p.receiptReference,sale:p.saleId,date:p.date,amount:p.amount,kind:'Ingreso',description:'Abono de venta'})),
    ...(state?.ownerPayments??[]).map(p=>({reference:p.receiptReference||p.id,sale:'',date:p.date,amount:p.amountCents/100,kind:'Ingreso',description:'Abono de titular'})),
    ...(state?.cashEntries??[]).filter(p=>!p.voidedAt).map(p=>({reference:p.reference,date:p.date,amount:p.amount,kind:p.kind==='expense'?'Egreso':'Ingreso',description:p.description}))
   ].sort((a,b)=>String(b.date??'').localeCompare(String(a.date??'')));
   const fields=financial?['date','kind','description','reference','amount']:module==='receipts'?['reference','date','amount']:['reference','date','amount','sale'];
   const labels={reference:financial?'Referencia':'Recibo',date:'Fecha',amount:'Monto (L)',sale:'Venta',kind:'Movimiento',description:'Concepto'};
   return json({headers:fields.map(key=>labels[key]),rows:records.slice(offset,offset+limit).map(record=>fields.map(key=>clean(record[key]))),more:records.length>offset+limit});
  }
  if(module==='reports'){
   const {state}=await readCollections(db,['sales','payments','ownerPayments']);
   return json({headers:['Registro','Cantidad'],rows:[['Ventas',state?.sales?.length??0],['Abonos de ventas',state?.payments?.length??0],['Pagos de titulares',state?.ownerPayments?.length??0]],more:false});
  }
  if(!Object.hasOwn(columns,module))return json({error:'Módulo inválido.'},404);
  const {source,fields}=columns[module];
  const {state}=await readCollections(db,[source]);
  const values=state?.[source]??[];
  return json({headers:fields.map(([,label])=>label),rows:values.slice(offset,offset+limit).map(record=>fields.map(([key])=>clean(record[key]))),more:values.length>offset+limit});
 }catch(e){return failure(e);}
}
