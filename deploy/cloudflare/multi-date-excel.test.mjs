import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./multi-date-abonos-ui.js',import.meta.url),'utf8');
const parse=new Function(source.slice(0,source.indexOf('(function installLotigestMultiDateAbonos'))+';return mdExcelDraftRows;')();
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
