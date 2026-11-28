// Recibo individual tamaño carta: misma plantilla para imprimir, descargar y compartir.
// Los importes se obtienen del recibo guardado; no se registran movimientos nuevos.
const lgReceiptGrupoHLogo={data:'data:image/jpeg;base64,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',width:110,height:112};
function lgSingleReceiptModel(kind,id){
 const owner=kind==='owner',rows=owner?(db.ownerPayments||[]).filter(p=>p.id===id):paymentReceiptRows(id);
 if(!rows.length)throw Error('No existe el recibo.');
 const p=rows[0],sale=owner?null:getSale(p.saleId),client=getClient(owner?p.clientId:sale?.clientId);
 const moneyOrNull=n=>n!==null&&n!==undefined&&n!==''&&Number.isFinite(Number(n))?Number(n):null;
 const sumKnown=a=>a.every(n=>n!==null)?a.reduce((s,n)=>s+n,0):null;
 const contracts=[],lots=[],applications=[],nextDates=[];
 let before=null,after=null,total=null,paid=null,rid=owner?p.residenceId:getLot(sale?.lotId)?.residenceId;
 if(owner){
  for(const a of p.allocations||[])for(const r of a.references||[])lots.push({stage:r.stage||getLot(r.lotId)?.stage,block:r.block,solar:r.solar||r.lot,area:getLot(r.lotId)?.area});
  for(const a of p.allocations||[])applications.push({label:a.references?.map(r=>'Bloque '+r.block+' / Solar '+(r.solar||r.lot)).join(', ')||'Abono',amount:a.amountCents/100});
 }else{
  const infos=rows.map(receiptInfo);
  if(infos.some(n=>!n))throw Error('Recibo pendiente de conciliación.');
  rows.forEach((row,i)=>{
   const n=infos[i],s=getSale(row.saleId),l=getLot(n.lotId||s?.lotId),doc=(db.contractTexts||[]).find(c=>c.saleId===s?.id||c.id===s?.documentId);
   if(doc?.number)contracts.push(doc.number);else if(s?.contractNumber)contracts.push(s.contractNumber);
   lots.push({stage:l?.stage,block:n.block,solar:n.solar,area:n.area});
   for(const a of n.allocations||[])applications.push({label:(rows.length>1?'Solar '+n.solar+' · ':'')+(a.label||a.month||'Pago')+(a.complete===false?' (parcial)':''),amount:a.amount});
   if(n.nextDueDate)nextDates.push(n.nextDueDate);
  });
  before=sumKnown(infos.map(n=>moneyOrNull(n.before)));after=sumKnown(infos.map(n=>moneyOrNull(n.after)));
  total=sumKnown(rows.map(row=>moneyOrNull(getSale(row.saleId)?.price)));
  if(total!==null&&after!==null)paid=Math.max(0,total-after);
 }
 const amount=owner?p.amountCents/100:rows.reduce((n,r)=>n+Number(r.amount),0);
 const info=owner?null:receiptInfo(p),reference=String(p.receiptReference||p.receiptReferenceNormalized||p.groupId||p.id);
 const branding=lgDocumentBranding(rid);if(!branding.company)branding.company=lgReceiptGrupoHLogo;
 let qr=null;try{qr=receiptQrUrl(owner?'owner':'payment',id);}catch{}
 return {reference,client:owner?p.clientName:info.clientName,identity:info?.identity||client?.identity||'',phone:client?.phone||'',contracts:[...new Set(contracts)],lots,applications,amount,before,after,total,paid,date:p.date,method:p.method||'No indicado',concept:p.concept||'Abono',residence:owner?p.residenceName:info.residence,next:nextDates.sort()[0]||'',qr,branding};
}
function lgSingleReceiptPdf(m,printPair=false){
 const green='0.035 0.32 0.15',lime='0.43 0.72 0.14',ink='0.07 0.13 0.19',muted='0.32 0.39 0.40',pale='0.93 0.97 0.91',red='0.68 0.07 0.12',line='0.76 0.82 0.78',white='1 1 1',cmd=[];
 const str=v=>String(v??'').replace(/[^\x20-\xFF]/g,c=>c==='–'||c==='—'?'-':' ').replace(/([\\()])/g,'\\$1');
 const rect=(x,y,w,h,fill,stroke=null)=>{cmd.push(fill+' rg '+x+' '+y+' '+w+' '+h+' re f');if(stroke)cmd.push(stroke+' RG .7 w '+x+' '+y+' '+w+' '+h+' re S');};
 const measure=(t,size)=>String(t).length*size*.58;
 const text=(t,x,y,size=10,bold=false,color=ink,width=520)=>{t=String(t??'');const s=Math.min(size,width/Math.max(1,measure(t,1)));cmd.push(color+' rg BT /'+(bold?'F2':'F1')+' '+s.toFixed(2)+' Tf 1 0 0 1 '+x+' '+y+' Tm ('+str(t)+') Tj ET');};
 const rule=(x,y,w)=>cmd.push(line+' RG .65 w '+x+' '+y+' m '+(x+w)+' '+y+' l S');
 const cash=n=>n==null||!Number.isFinite(Number(n))?'Por verificar':'L '+Number(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 const date=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'')?d.split('-').reverse().join('/'):'Por verificar';
 const box=(x,y,w,h,label)=>{rect(x,y,w,h,white,line);rect(x,y+h-23,w,23,green);text(label,x+10,y+h-16,11,true,white,w-20);};
 const field=(label,value,x,y,w)=>{text(label,x,y,9,true,green,w);text(value||'No registrado',x,y-14,11,false,ink,w);};
 const wrap=(s,max)=>{const out=[];let l='';for(const word of String(s||'').split(/\s+/)){if(l&&(l+' '+word).length>max){out.push(l);l='';}if(word.length>max){if(l){out.push(l);l='';}for(let i=0;i<word.length;i+=max)out.push(word.slice(i,i+max));}else l+=(l?' ':'')+word;}if(l)out.push(l);return out;};
 const brand=m.branding||{},logos=[['Logo',brand.company],['ResLogo',brand.residential]].filter(x=>x[1]);
 cmd.push(green+' rg 0 792 m 0 746 l 106 792 l f',lime+' rg 0 746 m 0 738 l 127 792 l 106 792 l f');
 if(brand.company)cmd.push(lgDocLogoCommand(brand.company,'Logo',90,674,124,106));else text('GRUPO H',91,720,22,true,green,124);
 cmd.push(line+' RG .8 w 223 680 m 223 773 l S');
 if(brand.residential)cmd.push(lgDocLogoCommand(brand.residential,'ResLogo',234,676,332,100));else text(m.residence||'Residencial',234,719,21,true,green,332);
 rect(32,618,357,45,green);text('RECIBO DE PAGO',47,634,23,true,white,327);
 rect(402,618,178,45,pale,line);text('RECIBO N.°',413,649,9,true,green);text(m.reference,413,627,24,true,red,156);
 box(32,486,270,121,'DATOS DEL CLIENTE');field('Cliente',m.client,44,567,246);field('Identidad',m.identity,44,535,246);field('Teléfono',m.phone,44,503,246);
 box(314,486,266,121,'DATOS DEL CONTRATO');field('Contrato',m.contracts.join(' / ')||'Por verificar',326,567,242);
 const lotText=m.lots.map(l=>'E'+(l.stage||'?')+' · B '+(l.block||'?')+' · S '+(l.solar||'?')).join(' / ');
 field('Etapa · Bloque · Solar',lotText,326,535,242);
 const areas=m.lots.map(l=>Number(l.area)).filter(n=>n>0);field('Medida / área',areas.length===m.lots.length&&areas.length?areas.reduce((a,b)=>a+b,0).toLocaleString('en-US',{maximumFractionDigits:2})+' m²':'Por verificar',326,503,242);
 box(32,390,548,85,'CONCEPTO DEL PAGO');
 const description=wrap(m.concept,58);description.slice(0,2).forEach((s,i)=>text(s+(i===1&&description.length>2?' ... (ver historial)':''),44,435-i*13,11,true,ink,330));
 text('Método: '+m.method,44,403,9,false,muted,328);rect(394,400,174,46,pale);text('MONTO PAGADO',404,433,10,true,green,154);text(cash(m.amount),404,411,21,true,green,154);
 box(32,266,300,112,'RESUMEN DEL CONTRATO');
 for(const [i,[label,v]] of [['Total del contrato',m.total],['Total abonado',m.paid],['Saldo pendiente',m.after]].entries()){
  const y=337-i*29;if(i===2)rect(40,y-8,284,23,'1 .92 .92');text(label,44,y,10,true,green,125);text(cash(v),176,y,13,true,i===2?red:ink,144);if(i<2)rule(44,y-9,276);
 }
 box(344,266,236,112,'FECHAS DEL PAGO');field('Fecha del pago',date(m.date),356,337,212);field('Próxima cuota pendiente',m.next?date(m.next):m.after===0?'Crédito cancelado':'Por verificar',356,301,212);
 text('Saldo anterior: '+cash(m.before),44,253,10,false,muted,270);text('Aplicación del recibo',344,253,10,true,green,236);
 const apps=m.applications||[],lines=apps.map(a=>a.label+' · '+cash(a.amount));
 if(lines.length<=4)lines.forEach((s,i)=>text(s,344,239-i*12,8,false,ink,236));
 else{lines.slice(0,3).forEach((s,i)=>text(s,344,239-i*12,8,false,ink,236));text('+'+(lines.length-3)+' aplicaciones; detalle en historial.',344,203,8,false,muted,236);}
 if(m.qr){try{const q=receiptQrModel(m.qr),n=q.getModuleCount(),u=91/(n+8);rect(42,124,91,91,white,line);for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))rect((42+(x+4)*u).toFixed(3),(124+(n+3-y)*u).toFixed(3),u.toFixed(3),u.toFixed(3),'0 0 0');text('Escanea el QR para verificar',147,183,10,true,green,180);text('este recibo en LOTIGEST PRO.',147,168,9,false,ink,180);}catch{text('QR no disponible. Verifica en el sistema.',44,174,9,false,muted,280);}}
 else text('QR pendiente de verificación en el sistema.',44,174,9,false,muted,280);
 text('Saldos al momento del pago.',344,178,9,false,muted,236);
 text('Documento no fiscal.',344,164,9,false,muted,236);
 rule(54,103,205);rule(350,103,205);text('Recibí conforme',105,88,11,false,ink,150);text('Entregó',426,88,11,false,ink,120);
 cmd.push(lime+' rg 0 60 m 170 95 390 28 612 65 c 612 0 l 0 0 l f',green+' rg 0 49 m 170 83 390 17 612 54 c 612 0 l 0 0 l f');
 text('LOTIGEST PRO',230,31,17,true,white,210);text('Sistema de Gestión de Lotificaciones',205,15,10,false,white,260);
 // Both printed pages reuse the exact same drawing and QR; only their label changes.
 const stream=cmd.join('\n'),labels=printPair?['ORIGINAL','COPIA']:[''];
 const streams=labels.map(label=>stream+(label?'\n'+green+' rg BT /F2 10 Tf 1 0 0 1 413 668 Tm ('+label+') Tj ET':''));
 const logoId=5+streams.length*2;
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids ['+streams.map((_,i)=>(5+i*2)+' 0 R').join(' ')+'] /Count '+streams.length+' >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
 const resources='<< /Font << /F1 3 0 R /F2 4 0 R >> '+(logos.length?'/XObject << '+logos.map(([key],i)=>'/'+key+' '+(logoId+i)+' 0 R').join(' ')+' >>':'')+' >>';
 streams.forEach((body,i)=>{objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources '+resources+' /Contents '+(6+i*2)+' 0 R >>','<< /Length '+body.length+' >>\nstream\n'+body+'\nendstream');});
 objects.push(...logos.map(([,logo])=>lgDocLogoObject(logo)));
 let pdf='%PDF-1.4\n',offsets=[0];objects.forEach((o,i)=>{offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+o+'\nendobj\n';});const xref=pdf.length;pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF';
 return new Blob([Uint8Array.from(pdf,c=>c.charCodeAt(0)&255)],{type:'application/pdf'});
}
function lgSingleReceiptDownload(kind,id,printPair=false){const m=lgSingleReceiptModel(kind,id);return {blob:lgSingleReceiptPdf(m,printPair),name:'Recibo-'+m.reference.replace(/[^A-Za-z0-9_-]/g,'_')+(printPair?'-Original-y-Copia':'')+'.pdf'};}
paymentReceiptPdf=function(id){return lgSingleReceiptDownload('sale',id);};
ownerPaymentPdf=function(id){return lgSingleReceiptDownload('owner',id);};

function lgPrintReceiptPair(kind,id){
 try{
  const pdf=lgSingleReceiptDownload(kind,id,true);
  const url=URL.createObjectURL(pdf.blob),a=document.createElement('a');
  a.href=url;a.target='_blank';a.rel='noopener noreferrer';document.body.append(a);
  try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),300000);}
  toast('Original y copia listos. Imprime todas las páginas del PDF, una vez cada una.');
  return true;
 }catch(err){toast(err.message||'No se pudo preparar la impresión.','error');return false;}
}
