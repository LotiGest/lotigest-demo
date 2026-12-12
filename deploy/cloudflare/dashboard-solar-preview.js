
function dashboardSolarPreview(){
 const stage=arrayanStageFilter;
 let svg='',hasPlan=false;
 try{
  arrayanStageFilter='all';
  hasPlan=residenceFeatures().length>0;
  if(hasPlan)svg=arrayanSvg(true)
   .replace('id="arrayan-native"','id="lg-dashboard-solar-preview"')
   .replace(/\sdata-action="arrayan-select"/g,'')
   .replace(/\stabindex="0"/g,'')
   .replace(/\srole="button"/g,'');
 }finally{arrayanStageFilter=stage;}
 const states=[['available','Disponible'],['reserved','Apartado'],['sold','Vendido'],['debt','Debe cuota'],['unregistered','Pendiente de contrato'],['contracted','Contrato sin prima'],['prima-paid','Prima registrada'],['private','Privado']];
 const keys=states.filter(([key])=>arrayanColors[key]).map(([key,label])=>'<span><i style="background:'+esc(arrayanColors[key])+'"></i>'+label+'</span>').join('');
 return '<section class="card lg-dashboard-solar" data-solar-map="preview"><div class="card-header"><div><h2 class="card-title">'+ic('map')+' Mapa de solares</h2><p class="card-subtitle">'+esc(residence().name)+' · Vista general de todas las etapas</p></div><button type="button" class="btn btn-outline btn-sm" data-page="arrayan">Ver mapa completo</button></div>'+
 (hasPlan?'<div class="lg-dashboard-solar-plan" inert aria-hidden="true">'+svg+'</div><div class="lg-dashboard-solar-legend" aria-label="Estados de los solares">'+keys+'</div>':'<div class="empty">Todavía no hay un plano de solares para esta residencial.</div>')+'</section>';
}
