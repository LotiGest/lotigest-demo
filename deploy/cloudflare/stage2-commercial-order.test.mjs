import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {correctStage2CommercialHtml,correctStage2CommercialMeasurements} from './stage2-commercial-order.mjs';
import {OFFICIAL_MAP_MEASUREMENTS} from '../../official-map-measurements-data.mjs';
const original=readFileSync(new URL('../../prueba-diseno-v08.html',import.meta.url),'utf8');
const corrected=correctStage2CommercialHtml(original);
const features=html=>JSON.parse(html.match(/const arrayanStage2CommercialFive=(\[[\s\S]*?\]);/)[1]);
test('C1 queda junto a LC1 y el orden se invierte sin renumerar identidades ni cambiar otras figuras',()=>{
 const before=features(original),after=features(corrected);
 for(let i=0;i<5;i++){
  assert.equal(after[i].key,before[i].key);assert.equal(after[i].number,before[i].number);assert.equal(after[i].displayLabel,before[i].displayLabel);
  assert.deepEqual(after[i].points,before[4-i].points);assert.deepEqual(after[i].label,before[4-i].label);
 }
 assert.equal(corrected.replace(/const arrayanStage2CommercialFive=(\[[\s\S]*?\]);/,'MAP'),original.replace(/const arrayanStage2CommercialFive=(\[[\s\S]*?\]);/,'MAP'));
});
test('las cotas siguen las figuras corregidas y sus linderos compartidos apuntan al nuevo número',()=>{
 const source=JSON.stringify(OFFICIAL_MAP_MEASUREMENTS),result=correctStage2CommercialMeasurements(OFFICIAL_MAP_MEASUREMENTS);
 assert.equal(JSON.stringify(OFFICIAL_MAP_MEASUREMENTS),source);
 for(let n=1;n<=5;n++){
  const row=result.lots['commercial-stage2-0'+n],physical=OFFICIAL_MAP_MEASUREMENTS.lots['commercial-stage2-0'+(6-n)];
  assert.equal(row.number,n);assert.deepEqual(row.edges.map(e=>[e.points,e.value]),physical.edges.map(e=>[e.points,e.value]));
 }
 assert.equal(result.lots['commercial-stage2-03'].edges.find(e=>e.sourceFeatureKey).sourceFeatureKey,'commercial-stage2-04');
});
test('sincronizar figuras conserva cada dueño, contrato, recibo, precio y medidas pactadas',()=>{
 const five=features(corrected),lots=five.map((f,i)=>({id:'L'+i,sourceFeatureKey:f.key,residenceId:'arrayan',sourceNumber:String(f.number),status:'sold',ownerClientId:'C'+i,price:1000+i,area:200+i,dimensions:{front:10},sourceMapPoints:[[0,0]]}));
 const db={lots,clients:five.map((f,i)=>({id:'C'+i,name:'CLIENTE '+i})),sales:five.map((f,i)=>({id:'S'+i,clientId:'C'+i,lotId:'L'+i})),payments:five.map((f,i)=>({id:'P'+i,saleId:'S'+i,amount:100+i,receiptReference:'900'+i}))};
 const before=structuredClone(db),residence={id:'arrayan',builtin:'arrayan',records:{},inventoryMapVersion:2,inventoryImportSummary:{sourceCount:416}};
 const code=corrected.slice(corrected.indexOf('function syncMapInventory('),corrected.indexOf('function inventoryArea('));
 const sync=new Function('db','mapFeatures','arrayanStage2CommercialFive','getLot','importedLotId',code+';return syncMapInventory;')(db,()=>Array(416).fill({}),five,id=>db.lots.find(l=>l.id===id),()=>{throw Error('No debe crear solares');});
 assert.equal(sync(residence),true);assert.equal(sync(residence),false);
 for(const key of ['clients','sales','payments'])assert.deepEqual(db[key],before[key]);
 for(const [i,lot] of db.lots.entries()){
  assert.deepEqual(lot.sourceMapPoints,five[i].points);
  const {sourceMapPoints,...rest}=lot,{sourceMapPoints:oldPoints,...old}=before.lots[i];assert.deepEqual(rest,old);
 }
});
