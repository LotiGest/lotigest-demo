import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeReceiptCorrelativo} from '../../owner-payments.mjs';
const source=readFileSync(new URL('./multi-date-abonos-ui.js',import.meta.url),'utf8');
const parse=new Function('lotigestOwnerPayments',source.slice(0,source.indexOf('(function installLotigestMultiDateAbonos'))+';return mdExcelDraftRows;')({normalizeReceiptCorrelativo});
const context=()=>({clientName:'Ana López',today:'2026-11-29',parseDate:v=>/^\d{4}-\d{2}-\d{2}$/.test(v)?v:null,draftRefs:[],draftCount:0,lots:[{stage:1,block:'A',solar:'12'}],exists:()=>false});
const sheet=rows=>[{sheet:'Pagos',rows:[['Fecha de pago','Monto (L)','Correlativo','Cliente','Etapa','Bloque','Solar','Tipo'],...rows]}];
test('Excel reconoce encabezados, montos, fechas numéricas y conserva correlativos de texto',()=>{
 const result=parse(sheet([[45292,'L 1,500.00','0009001','ANA LOPEZ',1,'A',12,'Abono']]),context());
 assert.equal(result[0].date,'2024-01-01');assert.equal(result[0].amount,'1500.00');assert.equal(result[0].receiptRef,'0009001');
});
test('rechaza errores de cliente, solar, monto, fecha, tipo y correlativos sin normalizarlos como pagos válidos',()=>{
 for(const row of [['2026-12-01',1000,'9001'],['2026-11-01',-1,'9001'],['2026-11-01','1.001','9001'],['2026-11-01',1000,'9001','Otra persona'],['2026-11-01',1000,'9001','',1,'B',12],['2026-11-01',1000,'9001','',1,'A',12,'INTERES'],['2026-11-01',1000,9007199254740992]])assert.throws(()=>parse(sheet([row]),context()));
 const duplicate=sheet([['2026-11-01',1000,'09001'],['2026-11-02',1000,'9001']]);assert.throws(()=>parse(duplicate,context()),/repetido/);
 assert.throws(()=>parse(sheet([['2026-11-01',1000,'9001']]),{...context(),exists:()=>true}),/ya registrado/);
 assert.throws(()=>parse(sheet([['2026-11-01',1000,'9001']]),{...context(),draftCount:200}),/200/);
});

test('TIPO DE PAGO reconoce PRIMA y ABONO y conserva compatibilidad sin la columna',()=>{
 const rows=parse(sheet([['2026-01-01',3000,'9001','',1,'A',12,'PRIMA'],['2026-02-01',1000,'9002','',1,'A',12,'ABONO'],['2026-03-01',1000,'9003']]),context());
 assert.deepEqual(rows.map(r=>r.paymentType),['prima','monthly','auto']);
});

test('fechas reales de Excel en texto, decimales y fecha/hora conservan el día del recibo',()=>{
 for(const [raw,expected] of [['45292','2024-01-01'],['45292.75','2024-01-01'],[45292.25,'2024-01-01'],['4.5292E4','2024-01-01'],['2024-03-01T23:00:00-06:00','2024-03-01'],['2024-03-01 00:00:00','2024-03-01']]){
  assert.equal(parse(sheet([[raw,1000,'9001']]),context())[0].date,expected);
 }
});
test('correlativos nuevos no tienen que seguir el orden de fecha ni ser consecutivos',()=>{
 const rows=parse(sheet([['2024-06-15',1000,'9007'],['2024-03-01',1000,'3000'],['2024-06-15',1000,'9555']]),context());
 assert.deepEqual(rows.map(r=>r.receiptRef),['9007','3000','9555']);assert.deepEqual(rows.map(r=>r.date),['2024-06-15','2024-03-01','2024-06-15']);
});

test('importa centavos de Excel sin perder precisión y conserva los correlativos originales',()=>{
 const vals=['8653.030000000001','8653.029999999999',8653.03,'8,653.03','8.653,03','8653,03','8.65303E3','8636.010000000002','57509.00000000001'];
 const expected=['8653.03','8653.03','8653.03','8653.03','8653.03','8653.03','8653.03','8636.01','57509.00'];
 const rows=parse(sheet(vals.map((v,i)=>['2023-12-28',v,'0000'+(1152+i)])),context());
 assert.deepEqual(rows.map(r=>r.amount),expected);
 assert.equal(rows[0].receiptRef,'00001152');assert.equal(rows[0].date,'2023-12-28');
 for(const value of ['8653.031','8653.035','1.001','12,34,56','0','-1','NaN','Infinity','1e-10'])assert.throws(()=>parse(sheet([['2023-12-28',value,'00001152']]),context()),/monto inválido/);
});

test('Excel acepta AB3501 como texto, distinto de 3501 y rechaza ab0003501 duplicado',()=>{
 const rows=parse(sheet([['2024-01-01',1000,'3501'],['2024-01-02',1000,'AB3501']]),context());
 assert.deepEqual(rows.map(x=>x.receiptRef),['3501','AB3501']);
 assert.throws(()=>parse(sheet([['2024-01-01',1000,'AB3501'],['2024-01-02',1000,'ab0003501']]),context()),/repetido/);
});

test('valida correlativos repetidos en el Excel antes de consultar correlativos guardados',()=>{
 const duplicate=sheet([['2026-11-01',1000,'09001'],['2026-11-02',1000,'9001']]);
 assert.throws(()=>parse(duplicate,{...context(),exists:()=>assert.fail('Consulta anticipada')}),/repetido/);
});
