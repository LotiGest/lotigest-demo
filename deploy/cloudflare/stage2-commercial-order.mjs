// Approved map order: C-1 next to LC-1, then C-2 through C-5.
// Stable keys/numbers keep clients, contracts and receipts on their existing solar.
const commercialKey=n=>'commercial-stage2-0'+n;
const reverseKey=key=>/^commercial-stage2-0[1-5]$/.test(key)?commercialKey(6-Number(key.at(-1))):key;
export function correctStage2CommercialHtml(html){
 let matched=false;
 const result=html.replace(/const arrayanStage2CommercialFive=(\[[\s\S]*?\]);/,(_,json)=>{
  const original=JSON.parse(json);if(original.length!==5)throw Error('Se esperaban cinco comerciales de Etapa 2.');
  const byKey=new Map(original.map(f=>[f.key,f]));
  const corrected=original.map(feature=>{
   const shape=byKey.get(reverseKey(feature.key));if(!shape)throw Error('Falta una figura comercial.');
   return {...feature,points:shape.points.map(p=>[...p]),label:[...shape.label]};
  });
  matched=true;return 'const arrayanStage2CommercialFive='+JSON.stringify(corrected)+';';
 });
 if(!matched)throw Error('No se encontró el mapa comercial de Etapa 2.');
 return result;
}
export function correctStage2CommercialMeasurements(data){
 const result=JSON.parse(JSON.stringify(data));
 for(let n=1;n<=5;n++){
  const key=commercialKey(n),physical=data.lots[reverseKey(key)];
  if(!physical)throw Error('Faltan medidas de un comercial de Etapa 2.');
  result.lots[key]={...JSON.parse(JSON.stringify(physical)),number:n};
 }
 for(const row of Object.values(result.lots))for(const edge of row.edges||[])if(edge.sourceFeatureKey)edge.sourceFeatureKey=reverseKey(edge.sourceFeatureKey);
 return result;
}
