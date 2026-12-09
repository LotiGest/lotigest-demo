// Recibo individual tamaño carta: misma plantilla para imprimir, descargar y compartir.
// Los importes se obtienen del recibo guardado; no se registran movimientos nuevos.
const lgReceiptGrupoHLogo={data:'data:image/jpeg;base64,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',width:110,height:112};
function lgSingleReceiptModel(kind,id){
 const owner=kind==='owner',rows=owner?(db.ownerPayments||[]).filter(p=>p.id===id):paymentReceiptRows(id);
 if(!rows.length)throw Error('No existe el recibo.');
 const p=rows[0],sale=owner?null:getSale(p.saleId),client=getClient(owner?p.clientId:sale?.clientId);
 const moneyOrNull=n=>n!==null&&n!==undefined&&n!==''&&Number.isFinite(Number(n))?Number(n):null;
 const sumKnown=a=>a.every(n=>n!==null)?a.reduce((s,n)=>s+n,0):null;
 const contracts=[],lots=[],applications=[],nextDates=[],lotBalances=[];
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
   lotBalances.push({saleId:row.saleId,stage:l?.stage,block:n.block,solar:n.solar,before:moneyOrNull(n.before),amount:Number(row.amount),after:moneyOrNull(n.after)});
   for(const a of n.allocations||[])applications.push({label:(rows.length>1?'Solar '+n.solar+' · ':'')+(a.label||a.month||'Pago')+(a.complete===false?' (parcial)':''),amount:a.amount});
   if(n.nextDueDate)nextDates.push(n.nextDueDate);
  });
  before=sumKnown(infos.map(n=>moneyOrNull(n.before)));after=sumKnown(infos.map(n=>moneyOrNull(n.after)));
  total=sumKnown(rows.map(row=>moneyOrNull(getSale(row.saleId)?.price)));
  if(total!==null&&after!==null)paid=Math.max(0,total-after);
 }
 if(owner)for(const lot of lots)lotBalances.push({...lot,before:null,amount:null,after:null});
 const amount=owner?p.amountCents/100:rows.reduce((n,r)=>n+Number(r.amount),0);
 const info=owner?null:receiptInfo(p),reference=String(p.receiptReference||p.receiptReferenceNormalized||p.groupId||p.id);
 const branding=lgDocumentBranding(rid);if(!branding.company)branding.company=lgReceiptGrupoHLogo;
 let qr=null;try{qr=receiptQrUrl(owner?'owner':'payment',id);}catch{}
 return {reference,client:owner?p.clientName:info.clientName,identity:info?.identity||client?.identity||'',phone:client?.phone||'',contracts:[...new Set(contracts)],lots,lotBalances,applications,amount,before,after,total,paid,date:p.date,method:p.method||'No indicado',concept:p.concept||'Abono',residence:owner?p.residenceName:info.residence,next:nextDates.sort()[0]||'',qr,branding};
}
function lgSingleReceiptPdf(m,printPair=false,paper='letter'){
 const detail=m.lotBalances||[],joint=detail.length>1,capacity=4;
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
 // Layout derived from approved reference: large logos, unified client card, green table,
 // red folio, pink balance highlight, floral watermark, QR and signatures.
 const rounded=(x,y,w,h,r,fill,stroke=null)=>{
  const k=r*.55228475,path=x+r+' '+y+' m '+(x+w-r)+' '+y+' l '+(x+w-r+k)+' '+y+' '+(x+w)+' '+(y+r-k)+' '+(x+w)+' '+(y+r)+' c '+(x+w)+' '+(y+h-r)+' l '+(x+w)+' '+(y+h-r+k)+' '+(x+w-r+k)+' '+(y+h)+' '+(x+w-r)+' '+(y+h)+' c '+(x+r)+' '+(y+h)+' l '+(x+r-k)+' '+(y+h)+' '+x+' '+(y+h-r+k)+' '+x+' '+(y+h-r)+' c '+x+' '+(y+r)+' l '+x+' '+(y+r-k)+' '+(x+r-k)+' '+y+' '+(x+r)+' '+y+' c h';
  cmd.push(fill+' rg '+(stroke?stroke+' RG .8 w ':'')+path+(stroke?' B':' f'));
 };
 const center=(t,x,y,w,size,bold=false,color=ink)=>{const s=Math.min(size,w/Math.max(1,measure(t,1)));text(t,x+Math.max(0,(w-measure(t,s))/2),y,s,bold,color,w);};
 const circle=(x,y,r,c)=>{const k=r*.55228475;cmd.push(c+' rg '+(x+r)+' '+y+' m '+(x+r)+' '+(y+k)+' '+(x+k)+' '+(y+r)+' '+x+' '+(y+r)+' c '+(x-k)+' '+(y+r)+' '+(x-r)+' '+(y+k)+' '+(x-r)+' '+y+' c '+(x-r)+' '+(y-k)+' '+(x-k)+' '+(y-r)+' '+x+' '+(y-r)+' c '+(x+k)+' '+(y-r)+' '+(x+r)+' '+(y-k)+' '+(x+r)+' '+y+' c f');};
 const icon=(kind,x,y)=>{const c=green;cmd.push('q 1 0 0 1 '+x+' '+y+' cm '+c+' RG '+c+' rg 2 w 1 J 1 j');
  if(kind==='person'){cmd.push('7 7 12 9 re f');circle(13,22,6,c);}
  else if(kind==='calendar'){cmd.push('3 3 21 20 re S 3 17 m 24 17 l S 8 21 m 8 27 l S 19 21 m 19 27 l S');for(let i=0;i<3;i++)for(let j=0;j<2;j++)cmd.push((7+i*6)+' '+(6+j*5)+' 3 3 re f');}
  else if(kind==='id'){cmd.push('1 5 26 19 re S 14 18 m 23 18 l S 14 12 m 23 12 l S');circle(8,17,3,c);cmd.push('4 8 8 5 re f');}
  else if(kind==='phone'){cmd.push('5 24 m 1 20 6 9 14 4 c 20 0 25 3 26 7 c 21 12 l 16 8 l 9 17 l 12 22 l 5 24 l f');}
  else if(kind==='pin'){circle(13,17,9,c);cmd.push('5 13 m 13 1 l 21 13 l f');circle(13,17,3,white);}
  else if(kind==='ruler'){cmd.push('2 2 m 26 2 l 26 26 l h S 12 5 m 12 9 l S 18 5 m 18 10 l S 23 5 m 23 8 l S');}
  else if(kind==='money'){for(let i=0;i<3;i++){rounded(3,3+i*7,21,6,3,c);}}
  else{cmd.push('4 2 19 25 re S 8 20 m 19 20 l S 8 14 m 19 14 l S 8 8 m 17 8 l S');}
  cmd.push('Q');
 };
 cmd.push(green+' rg 0 792 m 0 689 l 139 792 l f',lime+' rg 0 745 m 50 779 86 782 156 792 c 125 792 l 0 722 l f');
 if(brand.company)cmd.push(lgDocLogoCommand(brand.company,'Logo',88,668,146,118));else center(brand.companyName||'GRUPO H',88,715,146,26,true,green);
 cmd.push(green+' RG 1 w 242 677 m 242 776 l S');
 if(brand.residential)cmd.push(lgDocLogoCommand(brand.residential,'ResLogo',252,669,279,117));else center(brand.name||m.residence||'Residencial',252,716,279,24,true,green);
 cmd.push(lime+' rg 247 672 m 328 704 382 651 528 683 c 403 640 333 692 247 672 c f',green+' rg 247 669 m 330 692 400 649 528 680 c 407 636 330 686 247 669 c f');
 rounded(52,596,356,47,18,green);cmd.push('1 1 1 RG 2 w 68 605 24 30 re S 73 628 m 86 628 l S 73 620 m 86 620 l S 73 613 m 83 613 l S');
 center(brand.receiptTitle||'RECIBO DE PAGO',100,610,297,29,true,white);
 rounded(435,589,153,72,10,'1 .98 .93',line);rounded(435,636,153,25,8,green);rect(435,636,153,10,green);center('Recibo N.°',440,644,143,16,true,white);center(m.reference,443,601,137,34,true,red);
 rounded(16,452,580,122,10,white,line);cmd.push(line+' RG .9 w 310 465 m 310 561 l S');
 icon('person',30,532);text('Cliente:',68,554,14,true,green,230);text(m.client,68,537,16,true,ink,230);
 icon('id',30,495);text('Identidad:',68,516,13,true,green,230);text(m.identity||'No registrada',68,500,14,false,ink,230);
 icon('phone',30,460);text('Teléfono:',68,480,13,true,green,230);text(m.phone||'No registrado',68,464,14,false,ink,230);
 icon('doc',322,532);text('Contrato: '+(m.contracts.join(' / ')||'Por verificar'),356,542,16,true,ink,228);
 icon('pin',322,495);const lotText=m.lots.map(l=>'Etapa: '+(l.stage||'?')+'   Bloque: '+(l.block||'?')+'   Solar: '+(l.solar||'?')).join(' / ');
 text(lotText||'Solar por verificar',356,507,14,false,ink,228);
 icon('ruler',322,460);const areas=m.lots.map(l=>Number(l.area)).filter(n=>n>0),area=areas.length===m.lots.length&&areas.length?areas.reduce((a,b)=>a+b,0):null;
 text('Medida: '+(area===null?'Por verificar':area.toFixed(2)+' m² | '+(area*1.4312).toFixed(2)+' v²'),356,473,13,false,ink,228);
 rounded(16,368,580,70,8,white,green);rounded(16,411,580,27,8,green);rect(16,411,580,11,green);
 rect(414,369,181,42,'0.85 0.96 0.73');cmd.push(line+' RG .8 w 414 369 m 414 438 l S');
 center('CONCEPTO DEL PAGO',22,419,385,17,true,white);center('MONTO',421,419,168,17,true,white);
 if(brand.receiptTitle&&brand.companyName)text(brand.companyName+' · '+(brand.name||m.residence||''),25,581,9,false,green,400);
 const description=wrap(m.concept,47);description.slice(0,2).forEach((s,i)=>text(s+(i===1&&description.length>2?' ... (ver historial)':''),30,393-i*15,15,true,ink,373));
 center(cash(m.amount),420,382,170,23,true,ink);
 rounded(16,250,322,105,10,white,line);
 for(const [i,[label,v]] of [['Total del contrato',m.total],['Total abonado',m.paid],['Saldo pendiente',m.after]].entries()){
  const y=333-i*34;icon(i===2?'calendar':'money',27,y-6);if(i===2)rounded(194,y-9,133,26,6,'1 .86 .89');text(label,62,y,14,true,green,128);text(cash(v),199,y,16,true,i===2?red:ink,125);if(i<2)rule(192,y-10,135);
 }
 cmd.push(line+' RG .8 w 352 255 m 352 350 l S');
 const longDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'')?new Intl.DateTimeFormat('es-HN',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z')):'Por verificar';
 icon('calendar',366,320);text('Fecha del pago:',403,341,15,true,green,183);text(longDate(m.date),403,324,14,false,ink,183);
 icon('calendar',366,275);text('Próxima cuota:',403,296,15,true,green,183);text(m.next?longDate(m.next):m.after===0?'Crédito cancelado':'Por verificar',403,279,14,false,ink,183);
 // Pale house/tree motif; no fake QR or fabricated payment data.
 cmd.push('0.90 0.95 0.90 rg 349 112 m 423 166 l 465 134 l 514 178 l 590 118 l 514 163 l 465 121 l 423 152 l f','0.89 0.94 0.89 rg 426 112 24 23 re f 518 112 22 23 re f','0.88 0.93 0.88 RG 4 w 484 132 m 483 203 l S 484 160 m 451 192 l S 484 172 m 523 209 l S');
 for(const [x,y,r] of [[448,207,8],[461,220,9],[477,218,8],[492,229,8],[511,217,10],[526,224,7],[542,208,9],[513,197,8],[464,195,7]])circle(x,y,r,'0.98 0.90 0.94');
 if(m.qr){try{const q=receiptQrModel(m.qr),n=q.getModuleCount(),u=94/(n+8);rounded(41,130,94,94,6,white,green);for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))rect((41+(x+4)*u).toFixed(3),(130+(n+3-y)*u).toFixed(3),u.toFixed(3),u.toFixed(3),'0 0 0');text('Escanea el código QR',151,193,12,true,green,187);text('para verificar este recibo',151,177,12,false,ink,187);text('en LOTIGEST PRO.',151,161,12,true,green,187);}catch{text('QR no disponible. Verifica en el sistema.',41,174,10,false,muted,290);}}
 else text('QR pendiente de verificación en el sistema.',41,174,10,false,muted,290);
 const apps=m.applications||[];text('Método: '+m.method+' · Saldo anterior: '+cash(m.before),22,239,9,false,muted,566);
 if(apps.length>3)text('3 aplicaciones mostradas en historial; '+(apps.length-3)+' aplicaciones adicionales.',22,226,9,false,muted,566);
 else if(apps.length)text(apps.map(a=>a.label+' '+cash(a.amount)).join(' | '),22,226,9,false,muted,566);
 text('Saldos al momento del pago · Documento no fiscal.',151,144,8,false,muted,190);
 rule(65,104,197);rule(350,104,197);center('Recibí Conforme',65,89,197,13,false,ink);center('Entregó',350,89,197,13,false,ink);
 cmd.push(lime+' rg 0 61 m 170 105 390 28 612 65 c 612 0 l 0 0 l f','1 1 1 rg 0 49 m 170 95 390 18 612 55 c 612 0 l 0 0 l f',green+' rg 0 45 m 170 87 390 14 612 51 c 612 0 l 0 0 l f');
 center('LOTIGEST PRO',110,30,392,23,true,white);center('Sistema de Gestión de Lotificaciones',110,12,392,13,false,white);

 // Media carta horizontal: distribución propia, sin encoger la plantilla vertical.
 const half=paper==='half';
 if(half){
  cmd.length=0;
  if(brand.company)cmd.push(lgDocLogoCommand(brand.company,'Logo',18,331,78,51));else center(brand.companyName||'GRUPO H',18,353,78,14,true,green);
  if(brand.residential)cmd.push(lgDocLogoCommand(brand.residential,'ResLogo',104,330,130,52));else center(brand.name||m.residence||'Residencial',104,353,130,14,true,green);
  rounded(242,344,253,32,8,green);center(brand.receiptTitle||'RECIBO DE PAGO',248,354,241,19,true,white);
  rounded(507,330,87,53,6,white,line);rect(507,366,87,17,green);
  center('Recibo N.º',511,371,79,9,true,white);center(m.reference,512,346,77,17,true,red);
  if(brand.receiptTitle&&brand.companyName)text(brand.companyName+' · '+(brand.name||m.residence||''),20,319,8,false,green,560);
  box(18,212,264,103,'DATOS DEL CLIENTE');
  field('Cliente',m.client,28,278,244);
  field('Identidad',m.identity||'No registrada',28,246,137);
  field('Teléfono',m.phone||'No registrado',171,246,101);
  if(!joint){
  box(18,105,264,98,'DATOS DEL TERRENO');
  text('Contrato: '+(m.contracts.join(' / ')||'Por verificar'),28,166,10,true,ink,244);
  const locations=m.lots.map(l=>'Etapa '+(l.stage||'?')+' · Bloque '+(l.block||'?')+' · Solar '+(l.solar||'?')).join(' / ');
  const locationLines=wrap(locations||'Solar por verificar',47);
  locationLines.slice(0,2).forEach((v,i)=>text(v+(i===1&&locationLines.length>2?' ... (ver historial)':''),28,148-i*13,10,false,ink,244));
  text('Área: '+(area===null?'Por verificar':area.toFixed(2)+' m² / '+(area*1.4312).toFixed(2)+' v²'),28,113,9,false,ink,244);
  }
  rounded(294,255,300,60,6,white,line);rect(294,294,300,21,green);
  text('CONCEPTO',304,301,10,true,white,183);center('MONTO',499,301,85,10,true,white);
  rule(493,255,0);cmd.push(line+' RG .6 w 493 255 m 493 315 l S');
  wrap(m.concept,35).slice(0,2).forEach((v,i)=>text(v,304,278-i*12,10,true,ink,180));
  center(cash(m.amount),498,272,89,13,true,ink);
  if(!joint){
  box(294,105,300,140,'RESUMEN FINANCIERO');
  const balances=[['Total del contrato',m.total],['Saldo anterior',m.before],['Abono recibido',m.amount],['Total abonado',m.paid],['Saldo pendiente',m.after]];
  balances.forEach(([label,value],i)=>{
   const y=208-i*21;
   if(i===4)rounded(301,y-6,286,19,4,'1 .86 .89');
   else rule(304,y-7,280);
   text(label,304,y,10,true,i===4?red:green,157);
   text(cash(value),467,y,11,true,i===4?red:ink,117);
  });
  }
  rounded(18,73,576,24,5,white,line);
  text('Fecha del pago: '+date(m.date),26,82,9,true,green,182);
  text('Próxima cuota: '+(m.next?date(m.next):m.after===0?'Crédito cancelado':'Por verificar'),214,82,9,true,green,215);
  text('Método: '+m.method,439,82,9,true,green,147);
  rule(40,38,192);center('Recibí conforme',40,26,192,9,false,ink);
  rule(380,38,192);center('Entregó',380,26,192,9,false,ink);
  if(m.qr){try{
   const q=receiptQrModel(m.qr),n=q.getModuleCount(),u=45/(n+8);
   for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))rect((283+(x+4)*u).toFixed(3),(20+(n+3-y)*u).toFixed(3),u.toFixed(3),u.toFixed(3),'0 0 0');
  }catch{text('QR no disponible',269,42,7,false,muted,75);}}
  rect(0,0,612,17,green);center('LOTIGEST PRO · Sistema de Gestión de Lotificaciones',18,5,576,9,true,white);
 }
 // Original y copia usan los mismos datos, distribución y código QR.
 const base=cmd.join('\n'),pages=[];
 const count=joint?Math.ceil(detail.length/capacity):1;
 for(let page=0;page<count;page++){
  cmd.length=0;cmd.push(base);
  if(joint){
   const bottom=half?105:250,top=half?203:355;
   rect(16,bottom,580,top-bottom,white,line);rect(16,top-21,580,21,green);
   const title='SALDOS POR TERRENO'+(count>1?' · '+(page+1)+'/'+count:'');
   text(title,25,top-14,10,true,white,560);
   const xs=[25,255,369,483],widths=[222,106,106,104];
   ['Etapa / Bloque / Solar','Saldo anterior','Abono','Saldo restante'].forEach((v,i)=>text(v,xs[i],top-34,9,true,green,widths[i]));
   detail.slice(page*capacity,(page+1)*capacity).forEach((row,i)=>{
    const y=top-49-i*(half?9:12);
    const values=['E'+(row.stage||'?')+' / '+(row.block||'?')+' / '+(row.solar||'?'),cash(row.before),cash(row.amount),cash(row.after)];
    values.forEach((v,j)=>text(v,xs[j],y,9,j===3,ink,widths[j]));
   });
   rule(25,bottom+18,562);
   ['TOTAL DEL RECIBO',cash(m.before),cash(m.amount),cash(m.after)].forEach((v,i)=>text(v,xs[i],bottom+5,9,true,green,widths[i]));
   if(!half){rect(16,233,580,14,white);text('Fecha del pago: '+date(m.date)+' · Método: '+m.method+' · Saldos al momento del pago',22,239,9,false,muted,566);}
  }
  pages.push(cmd.join('\n'));
 }
 const labels=printPair?['ORIGINAL','COPIA']:[];
 const streams=labels.length?labels.flatMap(label=>pages.map(stream=>stream+'\n'+green+' rg BT /F2 '+(half?'8':'10')+' Tf 1 0 0 1 '+(half?'518 334':'450 580')+' Tm ('+label+') Tj ET')):pages;
 const media=half?'612 396':'612 792';
 // Reserve 12pt on every edge for printers without borderless support.
 const height=half?396:792,scale=Math.min((612-24)/612,(height-24)/height);
 const insetX=(612-612*scale)/2,insetY=(height-height*scale)/2;
 const printSafe=stream=>'q '+scale.toFixed(6)+' 0 0 '+scale.toFixed(6)+' '+insetX.toFixed(4)+' '+insetY.toFixed(4)+' cm\n'+stream+'\nQ';
 const logoId=5+streams.length*2;
 const objects=['<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>','<< /Type /Pages /Kids ['+streams.map((_,i)=>(5+i*2)+' 0 R').join(' ')+'] /Count '+streams.length+' >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
 const resources='<< /Font << /F1 3 0 R /F2 4 0 R >> '+(logos.length?'/XObject << '+logos.map(([key],i)=>'/'+key+' '+(logoId+i)+' 0 R').join(' ')+' >>':'')+' >>';
 streams.forEach((stream,i)=>{const body=printSafe(stream);objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+media+'] /Resources '+resources+' /Contents '+(6+i*2)+' 0 R >>','<< /Length '+body.length+' >>\nstream\n'+body+'\nendstream');});
 objects.push(...logos.map(([,logo])=>lgDocLogoObject(logo)));
 let pdf='%PDF-1.4\n',offsets=[0];objects.forEach((o,i)=>{offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+o+'\nendobj\n';});const xref=pdf.length;pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF';
 return new Blob([Uint8Array.from(pdf,c=>c.charCodeAt(0)&255)],{type:'application/pdf'});
}
function lgSingleReceiptDownload(kind,id,printPair=false,paper=lgReceiptPaperSize()){const m=lgSingleReceiptModel(kind,id);return {blob:lgSingleReceiptPdf(m,printPair,paper),name:'Recibo-'+m.reference.replace(/[^A-Za-z0-9_-]/g,'_')+(paper==='half'?'-Media-Carta':'')+(printPair?'-Original-y-Copia':'')+'.pdf'};}
paymentReceiptPdf=function(id){return lgSingleReceiptDownload('sale',id);};
ownerPaymentPdf=function(id){return lgSingleReceiptDownload('owner',id);};

function lgPrintReceiptPair(kind,id){
 try{
  const pdf=lgSingleReceiptDownload(kind,id,true);
  const url=URL.createObjectURL(pdf.blob);
  // Keep the receipt and its confirmation modal in the original window.
  // A separate browser tab owns the PDF; never close it after printing.
  let tab=null;
  try{
   tab=window.open('','_blank');
   if(!tab)throw Error('Permite las ventanas emergentes para imprimir. El recibo sigue abierto.');
   tab.opener=null;
   tab.location.replace(url);
  }catch(error){URL.revokeObjectURL(url);if(tab&&!tab.closed)tab.close();throw error;}
  const cleanup=setInterval(()=>{if(tab.closed){clearInterval(cleanup);URL.revokeObjectURL(url);}},5000);
  toast('Original y copia listos. Imprime desde el PDF y vuelve al recibo cuando quieras.');
  return true;
 }catch(err){toast(err.message||'No se pudo preparar la impresión.','error');return false;}
}
