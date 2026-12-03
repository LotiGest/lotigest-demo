import test from 'node:test';import assert from 'node:assert/strict';
import {accountingPeriod,accountingPaymentRows,accountingReport,accountingReportPdf} from '../accounting-report.mjs';
const filter={period:'month',year:2026,month:11,company:'all',residenceId:'all'};
function fixture(){return {company:{name:'Grupo H'},residences:[{id:'r1',name:'Arrayán'},{id:'r2',name:'Pinos',companyName:'Otra lotificadora'}],clients:[{id:'c1',name:'Ana'},{id:'c2',name:'José'}],lots:[{id:'l1',residenceId:'r1',stage:1,block:'B',sourceNumber:'10'},{id:'l2',residenceId:'r1',stage:1,block:'F',sourceNumber:'9'},{id:'l3',residenceId:'r2',stage:2,block:'A',sourceNumber:'3'}],sales:[{id:'s1',clientId:'c1',lotId:'l1'},{id:'s2',clientId:'c1',lotId:'l2'},{id:'s3',clientId:'c2',lotId:'l3'}],payments:[{id:'p1',saleId:'s1',date:'2026-11-01',receiptReference:'100',concept:'Prima',amount:30000},{id:'p2',saleId:'s1',date:'2026-11-30',receiptReference:'101',groupId:'g1',amount:2500},{id:'p3',saleId:'s2',date:'2026-11-30',receiptReference:'101',groupId:'g1',amount:3500},{id:'p4',saleId:'s3',date:'2026-11-30',receiptReference:'101',amount:9000}],ownerPayments:[]};}
test('períodos inclusivos, año bisiesto y semana de lunes a domingo cruzando el año',()=>{
 assert.deepEqual(accountingPeriod({period:'week',date:'2027-01-01'}),{from:'2026-12-28',to:'2027-01-03',label:'2026-12-28 al 2027-01-03'});
 assert.equal(accountingPeriod({period:'month',month:2,year:2024}).to,'2024-02-29');assert.equal(accountingPeriod({period:'year',year:2026}).to,'2026-12-31');
 for(const f of [{period:'custom',from:'2026-02-30',to:'2026-03-01'},{period:'custom',from:'2026-12-01',to:'2026-11-01'},{period:'month',month:13,year:2026}])assert.throws(()=>accountingPeriod(f));
});
test('suma exacta y recibo conjunto único; folios iguales de otros clientes siguen separados',()=>{
 const s=fixture(),before=JSON.stringify(s),r=accountingReport(s,filter);assert.equal(r.totalCents,4500000);assert.equal(r.primaCents,3000000);assert.equal(r.abonoCents,1500000);assert.equal(r.receiptCount,3);assert.equal(r.rows.length,4);assert.equal(JSON.stringify(s),before);
 assert.equal(accountingReport(s,{...filter,company:'Grupo H'}).totalCents,3600000);assert.equal(accountingReport(s,{...filter,residenceId:'r2'}).totalCents,900000);
});
test('recibo de propietario no duplica su proyección y conserva asignaciones sin inventar desglose',()=>{
 const s=fixture();s.ownerPayments=[{id:'op',date:'2026-11-20',clientName:'Ana',residenceId:'r1',amountCents:800000,allocations:[{amountCents:800000,references:[{lotId:'l1'},{lotId:'l2'}]}]}];s.payments.push({id:'v',contractOwnerView:true,sourceOwnerPaymentId:'op',saleId:'s1',date:'2026-11-20',amount:8000});
 const r=accountingReport(s,filter);assert.equal(r.totalCents,5300000);assert.equal(r.receiptCount,4);assert.match(r.rows.find(v=>v.id.startsWith('owner:')).terrain,/Solar 10.*Solar 9/);
 s.ownerPayments[0].allocations[0].amountCents=100;assert.equal(accountingReport(s,filter).totalCents,5300000);assert.equal(accountingPaymentRows(s).at(1).terrain,'Distribución por confirmar');
});
test('excluye anulados, eliminados, fechas inválidas, gastos y meses fuera del filtro',()=>{
 const s=fixture();for(const [i,extra] of [{voidedAt:'hoy'},{status:'annulled'},{deletedAt:'hoy'},{date:'2026-02-30'},{date:'2026-12-01'}].entries())s.payments.push({id:'x'+i,saleId:'s1',date:'2026-11-20',amount:999,...extra});s.cashEntries=[{kind:'expense',date:'2026-11-01',amount:5000}];assert.equal(accountingReport(s,filter).totalCents,4500000);
});
test('prima y mensualidad mezcladas conservan las aplicaciones documentadas',()=>{
 const s=fixture();s.payments=[{id:'mixed',saleId:'s1',date:'2026-11-20',amount:3500,receiptInfo:{allocations:[{label:'Prima inicial',amount:1000},{label:'Cuota 1',amount:2500}]}}];const r=accountingReport(s,filter);assert.equal(r.primaCents,100000);assert.equal(r.abonoCents,250000);assert.equal(r.rows[0].type,'Prima y abono');
});
test('PDF incluye todos los pagos, totales y paginación, aun con nombres largos',async()=>{
 const s=fixture();s.payments=Array.from({length:90},(_,i)=>({id:'p'+i,saleId:'s1',date:'2026-11-20',receiptReference:'REF-'+i,amount:10.01}));s.clients[0].name='Cliente con un nombre largo de prueba '.repeat(5);const r=accountingReport(s,filter),blob=accountingReportPdf(r),pdf=Buffer.from(await blob.arrayBuffer()).toString('latin1');assert.equal(blob.type,'application/pdf');assert.ok(Number(pdf.match(/\/Count (\d+)/)[1])>1);for(let i=0;i<90;i++)assert.ok(pdf.includes('REF-'+i));assert.match(pdf,/901.00|900.90/);assert.match(pdf,/LIBRO DIARIO DE PAGOS/);
});

test('PDF usa los dos logos del recibo con proporciones originales en todas las páginas',async()=>{
 const {readFileSync}=await import('node:fs');
 const receipts=readFileSync(new URL('../deploy/cloudflare/receipt-one-page-ui.js',import.meta.url),'utf8');
 const company=new Function(receipts.slice(0,receipts.indexOf('function lgSingleReceiptModel('))+';return lgReceiptGrupoHLogo;')();
 const history=readFileSync(new URL('../deploy/cloudflare/payment-history-ui.js',import.meta.url),'utf8'),residential={data:'data:image/jpeg;base64,'+JSON.parse(history.match(/const pmStatementArrayanLogo=("[^"]+")/)[1]),width:600,height:224};
 const source=readFileSync(new URL('../deploy/cloudflare/document-branding-ui.js',import.meta.url),'utf8');
 const helpers=new Function(source.slice(source.indexOf('function lgDocLogoCommand('),source.indexOf('function lgDocumentBrandHtml('))+';return {lgDocLogoCommand,lgDocLogoObject};')();
 const s=fixture();s.payments=Array.from({length:80},(_,i)=>({id:'p'+i,saleId:'s1',date:'2026-11-20',receiptReference:'REF-'+i,amount:10}));
 const pdf=Buffer.from(await accountingReportPdf(accountingReport(s,filter),{branding:{company,residential},logoCommand:helpers.lgDocLogoCommand,logoObject:helpers.lgDocLogoObject}).arrayBuffer()).toString('latin1');
 const count=Number(pdf.match(/\/Count (\d+)/)[1]);assert.ok(count>1);assert.equal((pdf.match(/\/CompanyLogo Do/g)||[]).length,count);assert.equal((pdf.match(/\/ResidenceLogo Do/g)||[]).length,count);assert.equal((pdf.match(/\/Subtype \/Image/g)||[]).length,2);assert.match(pdf,/\/Width 600 \/Height 224/);assert.match(pdf,/800.00/);
 for(const key of ['CompanyLogo','ResidenceLogo']){const id=Number(pdf.match(new RegExp('/'+key+' (\\d+) 0 R'))[1]);assert.match(pdf,new RegExp('\\n'+id+' 0 obj\\n<< /Type /XObject /Subtype /Image'));}
 const {writeFileSync}=await import('node:fs');if(process.env.ACCOUNTING_LOGO_PREVIEW)writeFileSync(process.env.ACCOUNTING_LOGO_PREVIEW,Buffer.from(pdf,'latin1'));
});
