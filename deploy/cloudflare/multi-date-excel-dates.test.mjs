import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,boot,login} from './test-ui.mjs';
test('XLSX real entrega fecha numérica como texto y se importa conservando el día original',async()=>{
 const server=await setup(),app=boot(server,null,{},html=>html.replace('function downloadExcel(', 'window.__dateDownload=downloadExcel;function downloadExcel(').replace('function mdExcelDraftRows(', 'window.__dateParser=mdExcelDraftRows;function mdExcelDraftRows('));
 try{
  await login(app,server);const initialWrites=server.writes;let blob;
  app.w.URL.createObjectURL=b=>{blob=b;return 'blob:date-regression';};app.d.addEventListener('click',e=>{if(e.target.closest('a[download]'))e.preventDefault();});
  app.w.__dateDownload('Fechas.xlsx',['Fecha','Monto (L)','Correlativo'],[[45292.75,1000,'9007'],[45352,1000,'3000']]);assert.ok(blob);
  const sheets=await app.w.eval('readExcelRows')({arrayBuffer:()=>blob.arrayBuffer()});assert.equal(typeof sheets[0].rows[1][0],'string');
  const rows=app.w.__dateParser(sheets,{clientName:'Ana',today:'2026-11-29',parseDate:v=>/^\d{4}-\d{2}-\d{2}$/.test(v)?v:null,draftRefs:[],draftCount:0,lots:[],exists:()=>false});
  assert.deepEqual(Array.from(rows,r=>r.date),['2024-01-01','2024-03-01']);assert.deepEqual(Array.from(rows,r=>r.receiptRef),['9007','3000']);assert.equal(server.writes,initialWrites);assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});
