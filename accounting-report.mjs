// Read-only receipt book. Virtual owner allocations are never new cash.
const accActive=p=>!p.voidedAt&&!p.cancelledAt&&!p.deletedAt&&!['voided','cancelled','annulled','deleted'].includes(p.status);
const accDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(String(s))&&!Number.isNaN(Date.parse(s+'T12:00:00Z'))&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;
export function accountingPeriod(f){
 const iso=d=>d.toISOString().slice(0,10),day=s=>new Date(s+'T12:00:00Z');
 let from,to;
 if(['month','year'].includes(f.period)){
  const year=Number(f.year),month=f.period==='year'?1:Number(f.month);if(!Number.isInteger(year)||year<1900||year>2200||!Number.isInteger(month)||month<1||month>12)throw Error('Selecciona un año y mes válidos.');
  from=iso(new Date(Date.UTC(year,month-1,1,12)));to=iso(new Date(Date.UTC(year,month-1+(f.period==='year'?12:1),0,12)));
 }else if(f.period==='week'){
  if(!accDate(f.date))throw Error('Selecciona una fecha válida.');const d=day(f.date);d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);from=iso(d);d.setUTCDate(d.getUTCDate()+6);to=iso(d);
 }else if(f.period==='custom'){from=f.from;to=f.to;}else throw Error('Selecciona un período válido.');
 if(!accDate(from)||!accDate(to)||from>to)throw Error('Revisa las fechas del período.');
 return {from,to,label:from+' al '+to};
}
export function accountingPaymentRows(state){
 const sales=new Map((state.sales||[]).map(s=>[s.id,s])),lots=new Map((state.lots||[]).map(l=>[l.id,l])),clients=new Map((state.clients||[]).map(c=>[c.id,c])),residences=new Map((state.residences||[]).map(r=>[r.id,r]));
 const company=state.company?.name||'Lotificadora',ownerIds=new Set((state.ownerPayments||[]).map(p=>p.id));
 const location=r=>'Etapa '+(r.stage||'?')+' · Bloque '+(r.block||'?')+' · Solar '+(r.sourceNumber||r.number||r.solar||r.lot||r.lotId||r.id||'?');
 const base=(p,rid,cents,key,client,terrain)=>{
  const r=residences.get(rid),prima=p.paymentApplication==='prima'||/^prima\b/i.test(p.concept||'');
  return {id:key,date:p.date,reference:String(p.receiptReference||p.receiptRef||p.originalReceiptRef||'Sin correlativo'),client:client||'Cliente por verificar',residenceId:rid||'unknown',residence:r?.name||p.residenceName||'Residencial por verificar',company:r?.companyName||company,terrain,concept:p.concept||(prima?'Prima':'Abono'),type:prima?'Prima':'Abono',cents,primaCents:prima?cents:0,receiptKey:key};
 };
 const rows=[];
 for(const p of state.payments||[]){
  if(!accActive(p)||p.contractOwnerView||(p.sourceOwnerPaymentId&&ownerIds.has(p.sourceOwnerPaymentId)))continue;
  const cents=Math.round(Number(p.amount)*100);if(!Number.isSafeInteger(cents)||cents<=0||!accDate(p.date))continue;
  const s=sales.get(p.saleId),l=lots.get(s?.lotId),r=base(p,l?.residenceId,cents,'payment:'+p.id,clients.get(s?.clientId)?.name||p.receiptInfo?.clientName,l?location(l):'Terreno por verificar');
  const documentedPrima=(p.receiptInfo?.allocations||[]).filter(a=>/^prima\b/i.test(a.label||'')).reduce((n,a)=>n+Math.round(Number(a.amount||0)*100),0);
  if(documentedPrima>0&&Number.isSafeInteger(documentedPrima)){r.primaCents=Math.min(cents,documentedPrima);r.type=r.primaCents===cents?'Prima':'Prima y abono';}
  // Group IDs are scoped by client, residence and date; reused folios alone never merge receipts.
  r.receiptKey=p.groupId?JSON.stringify(['group',s?.clientId,l?.residenceId,p.date,p.groupId]):r.id;
  rows.push(r);
 }
 for(const p of state.ownerPayments||[]){
  if(!accActive(p)||!Number.isSafeInteger(p.amountCents)||p.amountCents<=0||!accDate(p.date))continue;
  const allocations=p.allocations||[],valid=allocations.length&&allocations.every(a=>Number.isSafeInteger(a.amountCents)&&a.amountCents>0)&&allocations.reduce((n,a)=>n+a.amountCents,0)===p.amountCents;
  const parts=valid?allocations:[{amountCents:p.amountCents,references:[]}];
  parts.forEach((a,i)=>{const terrain=(a.references||[]).map(r=>location({...lots.get(r.lotId),...r})).join(' / ')||'Distribución por confirmar';const row=base(p,p.residenceId,a.amountCents,'owner:'+p.id,p.clientName||clients.get(p.clientId)?.name,terrain);row.id+=':'+i;rows.push(row);});
 }
 return rows.sort((a,b)=>a.date.localeCompare(b.date)||a.reference.localeCompare(b.reference,undefined,{numeric:true})||a.id.localeCompare(b.id));
}
export function accountingReport(state,filter){
 const period=accountingPeriod(filter),all=accountingPaymentRows(state),rows=all.filter(r=>r.date>=period.from&&r.date<=period.to&&(!filter.residenceId||filter.residenceId==='all'||r.residenceId===filter.residenceId)&&(!filter.company||filter.company==='all'||r.company===filter.company));
 const totalCents=rows.reduce((n,r)=>n+r.cents,0),primaCents=rows.reduce((n,r)=>n+r.primaCents,0),groups=new Map();
 for(const r of rows){const g=groups.get(r.company)||{company:r.company,cents:0,receipts:new Set()};g.cents+=r.cents;g.receipts.add(r.receiptKey);groups.set(r.company,g);}
 return {period,rows,totalCents,primaCents,abonoCents:totalCents-primaCents,receiptCount:new Set(rows.map(r=>r.receiptKey)).size,companies:[...new Set(all.map(r=>r.company).concat(state.company?.name||'Lotificadora'))].sort(),summary:[...groups.values()].map(g=>({...g,receiptCount:g.receipts.size,receipts:undefined}))};
}
export function accountingReportPdf(report,{company='LOTIGEST PRO',scope='Todas las lotificadoras',branding=null,logoCommand=null,logoObject=null}={}){
 const logos=typeof logoCommand==='function'&&typeof logoObject==='function'?[['CompanyLogo',branding?.company],['ResidenceLogo',branding?.residential]].filter(([,logo])=>logo):[];
 const pages=[];let cmd=[],y=0;
 const green='0.04 0.28 0.14',light='0.93 0.97 0.93';
 const clean=v=>String(v??'').replace(/[–—·]/g,'-').replace(/[^\x20-\xFF]/g,' '),escape=v=>clean(v).replace(/[\\()]/g,'\\$&');
 const text=(v,x,at,size=9,bold=false,color=green)=>cmd.push(`${color} rg BT /${bold?'F2':'F1'} ${size} Tf 1 0 0 1 ${x} ${at} Tm (${escape(v)}) Tj ET`);
 const rect=(x,at,w,h,color)=>cmd.push(`${color} rg ${x} ${at} ${w} ${h} re f`);
 const wrap=(value,length)=>{const out=[];let line='';for(const word of clean(value).split(/\s+/)){if(line&&(line+' '+word).length>length){out.push(line);line='';}if(word.length>length){if(line){out.push(line);line='';}for(let i=0;i<word.length;i+=length)out.push(word.slice(i,i+length));}else line+=(line?' ':'')+word;}if(line)out.push(line);return out.length?out:[''];};
 const money=cents=>'L '+(cents/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 const xs=[24,90,158,272,428,570,682],lens=[10,10,18,25,23,17,17];
 function footer(){text('LOTIGEST PRO · Libro de pagos recibidos',24,25,8);text('Página '+(pages.length+1),700,25,8);pages.push(cmd.join('\n'));}
 function start(){cmd=[];let shift=0;if(logos.length){for(const [key,logo] of logos)cmd.push(logoCommand(logo,key,key==='CompanyLogo'?24:155,532,key==='CompanyLogo'?115:270,64));text('LOTIGEST PRO',580,576,16,true);shift=48;}else text(company,24,580,14,true);text('LIBRO DIARIO DE PAGOS',24,552-shift,21,true);text(report.period.label,24,531-shift,10);const lines=wrap(scope,115);lines.forEach((v,i)=>text(v,24,513-shift-i*12,9));y=490-shift-(lines.length-1)*12;rect(24,y-24,744,24,green);['Fecha','Correlativo','Cliente','Lotificadora / Residencial','Terreno','Concepto','Monto'].forEach((v,i)=>text(v,xs[i]+3,y-15,8,true,'1 1 1'));y-=24;}
 start();
 for(const [index,row] of report.rows.entries()){
  const values=[row.date,row.reference,row.client,row.company+' / '+row.residence,row.terrain,row.type+' / '+row.concept,money(row.cents)],cells=values.map((v,i)=>wrap(v,lens[i]));let offset=0,total=Math.max(...cells.map(v=>v.length));
  while(offset<total){if(y<90){footer();start();}const take=Math.min(total-offset,Math.max(1,Math.floor((y-64)/11))),height=take*11+10;if(index%2===0)rect(24,y-height,744,height,light);cells.forEach((lines,col)=>lines.slice(offset,offset+take).forEach((v,i)=>text(v,xs[col]+3,y-13-i*11,8,col===6)));y-=height;offset+=take;}
 }
 if(!report.rows.length){text('No hay pagos registrados en este período.',28,y-22);y-=40;}
 const notes=[['Total recibido',money(report.totalCents)],['Primas',money(report.primaCents)],['Abonos',money(report.abonoCents)],['Recibos únicos',report.receiptCount],...report.summary.map(g=>['Lotificadora: '+g.company,money(g.cents)])];
 for(const [label,value] of notes){const lines=wrap(label,90),height=lines.length*12+10;if(y-height<100){footer();start();}lines.forEach((v,i)=>text(v,30,y-18-i*12,10,true));text(value,650,y-18,10,true);y-=height;}
 if(y<135){footer();start();}text('Primas y abonos recibidos; excluye anulados. Los pagos conjuntos no duplican ingresos.',30,y-25,9);text('Elaborado por: ____________________',50,y-64,9);text('Revisado por: ____________________',450,y-64,9);footer();
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(5+i*2)+' 0 R').join(' ')+'] >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
 pages.forEach((body,i)=>objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 792 612] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> '+(logos.length?'/XObject << '+logos.map(([key],index)=>'/'+key+' '+(5+pages.length*2+index)+' 0 R').join(' ')+' >>':'')+' >> /Contents '+(6+i*2)+' 0 R >>','<< /Length '+body.length+' >>\nstream\n'+body+'\nendstream'));
 objects.push(...logos.map(([,logo])=>logoObject(logo)));
 let pdf='%PDF-1.4\n',offsets=[0];objects.forEach((o,i)=>{offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+o+'\nendobj\n';});const xref=pdf.length;pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF';return new Blob([Uint8Array.from(pdf,c=>c.charCodeAt(0)&255)],{type:'application/pdf'});
}
