import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('./receipt-one-page-ui.js',import.meta.url),'utf8');
const renderer=new Function('lgDocLogoCommand','lgDocLogoObject','receiptQrModel',src.slice(src.indexOf('function lgSingleReceiptPdf('),src.indexOf('function lgSingleReceiptDownload('))+';return lgSingleReceiptPdf;')(()=>'',()=>'',()=>({getModuleCount:()=>21,isDark:()=>false}));
test('recibo carta individual, correlativo original y resumen incluso con muchas aplicaciones',async()=>{
 const blob=renderer({reference:'005526',client:'CLIENTE FICTICIO',contracts:['CM-0007'],lots:[{stage:1,block:'A',solar:'12',area:200}],applications:Array.from({length:84},(_,i)=>({label:'Cuota '+(i+1),amount:3500})),amount:7500,total:450000,paid:112500,after:337500,before:345000,date:'2026-11-28',next:'2026-12-28',concept:'Abono',method:'Efectivo',branding:{},qr:null});
 const s=new TextDecoder('latin1').decode(await blob.arrayBuffer());
 assert.match(s,/\/Count 1\b/);assert.match(s,/\/MediaBox \[0 0 612 792\]/);assert.match(s,/005526/);assert.match(s,/337,500\.00/);assert.match(s,/81 aplicaciones/);assert.equal(blob.type,'application/pdf');
});

test('impresión genera original y copia idénticos con un solo correlativo y descarga normal de una página',async()=>{
 const model={reference:'005526',client:'CLIENTE FICTICIO',contracts:['CM-0007'],lots:[],applications:[],amount:7500,total:450000,paid:112500,after:337500,before:345000,date:'2026-11-28',concept:'Abono',method:'Efectivo',branding:{},qr:null};
 const pdf=new TextDecoder('latin1').decode(await renderer(model,true).arrayBuffer());
 assert.match(pdf,/\/Count 2\b/);assert.match(pdf,/\/Kids \[5 0 R 7 0 R\]/);
 const streams=[...pdf.matchAll(/stream\n([\s\S]*?)\nendstream/g)].map(x=>x[1]);
 assert.equal(streams.length,2);assert.match(streams[0],/\(ORIGINAL\)/);assert.match(streams[1],/\(COPIA\)/);
 assert.equal(streams[0].replace('(ORIGINAL)','(COPIA)'),streams[1]);assert.equal((pdf.match(/005526/g)||[]).length,2);
 const single=new TextDecoder('latin1').decode(await renderer(model).arrayBuffer());assert.match(single,/\/Count 1\b/);assert.doesNotMatch(single,/\(COPIA\)/);
});

test('media carta horizontal, una página para PDF y dos para impresión',async()=>{
 const model={reference:'5526',client:'Cliente ficticio',contracts:[],lots:[],applications:[],amount:3500,date:'2026-11-28',concept:'Abono',method:'Efectivo',branding:{}};
 for(const pair of [false,true]){
  const pdf=new TextDecoder('latin1').decode(await renderer(model,pair,'half').arrayBuffer());
  assert.match(pdf,/\/MediaBox \[0 0 612 396\]/);assert.match(pdf,new RegExp('/Count '+(pair?2:1)+'\\b'));assert.match(pdf,/DATOS DEL CLIENTE/);assert.match(pdf,/RESUMEN FINANCIERO/);
 }
});

test('media carta horizontal imprime original y copia con cifras guardadas',async()=>{
 const model={reference:'005526',client:'CLIENTE DE EJEMPLO',contracts:['CM-0001'],lots:[{stage:1,block:'A',solar:'1',area:200}],applications:[],amount:3500,total:250000,paid:33500,after:216500,before:220000,date:'2026-12-01',next:'2027-01-01',concept:'Abono mensual',method:'Efectivo',branding:{}};
 const pdf=new TextDecoder('latin1').decode(await renderer(model,true,'half').arrayBuffer());
 const streams=[...pdf.matchAll(/stream\n([\s\S]*?)\nendstream/g)].map(x=>x[1]);
 assert.equal(streams.length,2);assert.match(streams[0],/ORIGINAL/);assert.match(streams[1],/COPIA/);
 assert.equal(streams[0].replace('(ORIGINAL)','(COPIA)'),streams[1]);
 for(const value of ['250,000.00','220,000.00','3,500.00','33,500.00','216,500.00','005526'])assert.ok(streams[0].includes(value));
 assert.match(pdf,/MediaBox \[0 0 612 396\]/);
});

test('recibo conjunto conserva saldos por terreno, total y todos los solares al paginar',async()=>{
 const lotBalances=Array.from({length:9},(_,i)=>({stage:1,block:'B',solar:String(i+1),before:20000+i*1000,amount:2500+i*100,after:17500+i*900}));
 const model={reference:'999114',client:'Cliente ficticio',contracts:[],lots:lotBalances,lotBalances,applications:[],amount:26100,before:216000,after:189900,total:216000,paid:26100,date:'2026-12-03',concept:'Pago conjunto',method:'Efectivo',branding:{}};
 for(const paper of ['letter','half'])for(const pair of [false,true]){
  const pdf=new TextDecoder('latin1').decode(await renderer(model,pair,paper).arrayBuffer());
  assert.match(pdf,new RegExp('/Count '+(3*(pair?2:1))+'\\b'));
  assert.match(pdf,/SALDOS POR TERRENO/);assert.match(pdf,/Saldo anterior/);assert.match(pdf,/Saldo restante/);
  for(const row of lotBalances){assert.ok(pdf.includes('E1 / B / '+row.solar));for(const value of [row.before,row.amount,row.after])assert.ok(pdf.includes(value.toLocaleString('en-US',{minimumFractionDigits:2})));}
  assert.match(pdf,/189,900\.00/);
 }
});

test('recibo conjunto histórico usa los saldos guardados y conserva desconocidos',()=>{
 const make=new Function('db','paymentReceiptRows','getSale','getClient','receiptInfo','getLot','lgDocumentBranding','receiptQrUrl',src.slice(src.indexOf('function lgSingleReceiptModel('),src.indexOf('function lgSingleReceiptPdf('))+';return lgSingleReceiptModel;');
 const rows=[{id:'p1',saleId:'s1',amount:2500,receiptReference:'114',date:'2026-12-03'},{id:'p2',saleId:'s2',amount:3500}];
 const snapshots=[{clientName:'Ficticio',block:'A',solar:'1',before:20000,after:17500},{block:'B',solar:'2',before:null,after:null}];
 const model=make({contractTexts:[]},()=>rows,id=>({id,lotId:id,price:999999}),()=>({}),p=>snapshots[rows.indexOf(p)],()=>({stage:2}),()=>({company:true}),()=>null)('sale','p1');
 assert.deepEqual(model.lotBalances.map(r=>[r.before,r.amount,r.after]),[[20000,2500,17500],[null,3500,null]]);assert.equal(model.after,null);
});

test('imprimir mantiene el recibo original abierto y conserva el PDF hasta cerrar su pestaña',()=>{
 const calls=[],tab={closed:false,opener:{},location:{replace:url=>calls.push(['pdf',url])},close(){this.closed=true;}};
 let check;
 const print=new Function('lgSingleReceiptDownload','URL','window','setInterval','clearInterval','toast',src.slice(src.indexOf('function lgPrintReceiptPair('))+';return lgPrintReceiptPair;')(
  (...args)=>{calls.push(['generate',...args]);return {blob:new Blob(['pdf'])};},
  {createObjectURL:()=> 'blob:receipt',revokeObjectURL:url=>calls.push(['revoke',url])},
  {open:()=>tab},fn=>{check=fn;return 1;},()=>{},()=>{});
 assert.equal(print('sale','P1'),true);assert.equal(tab.opener,null);assert.equal(tab.closed,false);
 assert.deepEqual(calls,[['generate','sale','P1',true],['pdf','blob:receipt']]);
 check();assert.equal(calls.length,2);
 tab.closed=true;check();assert.deepEqual(calls.at(-1),['revoke','blob:receipt']);
});
test('ambos formatos reservan margen físico sin cambiar las dimensiones del papel',async()=>{
 const model={reference:'123',client:'Ficticio',contracts:[],lots:[],applications:[],amount:100,date:'2026-12-09',concept:'Abono',method:'Efectivo',branding:{}};
 for(const paper of ['letter','half']){
  const pdf=new TextDecoder('latin1').decode(await renderer(model,false,paper).arrayBuffer());
  assert.match(pdf,/\/PrintScaling \/None/);
  const matrix=pdf.match(/stream\nq ([\d.]+) 0 0 ([\d.]+) ([\d.]+) ([\d.]+) cm/);
  assert.ok(matrix);assert.ok(Number(matrix[3])>=12);assert.ok(Number(matrix[4])>=12);
 }
});
