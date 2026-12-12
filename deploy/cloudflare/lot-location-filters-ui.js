// Filtros combinados del inventario: etapa, bloque y solar.
// Solo modifica la vista, nunca altera ventas, solares ni registros persistidos.
var lotInventoryWindow;
(function installLotLocationFilters(){
  const selection={stage:'all',solar:'all'};
  const compare=new Intl.Collator('es-HN',{numeric:true,sensitivity:'base'});
  const pageSize=50;
  let lastResidence=null,pageIndex=0,previousFilters='',previousSelection=null;
  const value=v=>String(v??'').trim();
  const number=v=>value(v).toUpperCase().replace(/^0+(?=\d)/,'');
  const stageOf=l=>value(l.stage)||'missing';
  const solarOf=l=>value(l.sourceNumber??l.number);
  const stageMatches=l=>selection.stage==='all'||stageOf(l)===selection.stage;
  const blockMatches=l=>inventoryBlockFilter==='all'||value(l.block)===value(inventoryBlockFilter);
  const solarMatches=l=>selection.solar==='all'||number(solarOf(l))===number(selection.solar);
  const option=(v,title,selected)=>'<option value="'+esc(v)+'"'+(selected?' selected':'')+'>'+esc(title)+'</option>';

  lotInventoryWindow=function(rows){
    const applicable=rows.filter(l=>stageMatches(l)&&solarMatches(l));
    const sort=typeof lgInventoryOrder!=='undefined'?lgInventoryOrder:'default';
    const signature=JSON.stringify([lastResidence,selection.stage,selection.solar,inventoryBlockFilter,inventoryStatusFilter,inventoryKindFilter,filter,sort]);
    if(signature!==previousFilters){pageIndex=0;previousFilters=signature;}
    if(sort!=='default'){
      const names=new Map(db.clients.map(c=>[c.id,c.name||'']));
      const sales=new Map();
      for(const sale of db.sales)if(!sales.has(sale.lotId))sales.set(sale.lotId,sale.clientId);
      const owners=new Map();
      for(const doc of db.ownershipStatements||[])for(const ref of doc.references||[])if(ref.lotId&&!owners.has(ref.lotId))owners.set(ref.lotId,doc.clientId);
      const ranked=applicable.map(l=>({lot:l,label:sort.startsWith('block-')?[l.block,l.stage,l.sourceNumber||l.id].join(' / '):names.get(l.ownerClientId||sales.get(l.id)||owners.get(l.id))||''}));
      ranked.sort((a,b)=>!a.label?Number(Boolean(b.label)):!b.label?-1:compare.compare(a.label,b.label)*(sort.endsWith('za')?-1:1));
      ranked.forEach((r,i)=>{applicable[i]=r.lot;});
    }
    if(selectedLot!==previousSelection){
      const index=applicable.findIndex(l=>l.id===selectedLot);
      if(index>=0)pageIndex=Math.floor(index/pageSize);
      previousSelection=selectedLot;
    }
    const total=applicable.length;
    pageIndex=Math.max(0,Math.min(pageIndex,Math.ceil(total/pageSize)-1));
    const from=pageIndex*pageSize,to=Math.min(total,from+pageSize);
    const pager=total<=pageSize?'':'<nav aria-label="Páginas de terrenos" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:8px 16px">'+
     '<button type="button" class="btn btn-outline btn-sm" data-lg-inventory-step="-1" '+(pageIndex===0?'disabled':'')+'>Anterior</button>'+
     '<small role="status">'+(from+1)+'–'+to+' de '+total+'</small>'+
     '<button type="button" class="btn btn-outline btn-sm" data-lg-inventory-step="1" '+(to===total?'disabled':'')+'>Siguiente</button></nav>';
    return {rows:applicable.slice(from,to),total,pager};
  };

  const priorLotsPage=lotsPage;
  lotsPage=function(){
    const rid=residence()?.id??null;
    if(rid!==lastResidence){
      lastResidence=rid;
      selection.stage='all';
      selection.solar='all';
      inventoryBlockFilter='all';
    }
    const original=priorLotsPage.apply(this,arguments);
    const pool=typeof residenceLots==='function'?residenceLots():db.lots;
    const stages=[...new Set(pool.map(stageOf))].sort(compare.compare);
    const stageOptions=option('all','Todas las etapas',selection.stage==='all')+
      stages.map(s=>option(s,s==='missing'?'Sin etapa':'Etapa '+s,selection.stage===s)).join('');
    const blocks=[...new Set(pool.filter(stageMatches).map(l=>value(l.block)).filter(Boolean))].sort(compare.compare);
    const blockOptions=option('all','Todos los bloques',inventoryBlockFilter==='all')+
      blocks.map(b=>option(b,'Bloque '+b,inventoryBlockFilter===b)).join('');
    const solarPool=pool.filter(l=>stageMatches(l)&&blockMatches(l));
    const numbers=[...new Set(solarPool.map(solarOf).filter(Boolean))].sort(compare.compare);
    const solarOptions=option('all','Todos los solares',selection.solar==='all')+
      numbers.map(n=>option(n,'Solar '+n,number(selection.solar)===number(n))).join('');
    const controls='<label for="inventory-stage">Etapa<select id="inventory-stage" aria-label="Filtrar terrenos por etapa">'+stageOptions+'</select></label>'+
      '<label for="inventory-block">Bloque<select id="inventory-block" aria-label="Filtrar terrenos por bloque">'+blockOptions+'</select></label>'+
      '<label for="inventory-solar">Solar<select id="inventory-solar" aria-label="Filtrar terrenos por número de solar">'+solarOptions+'</select></label>'+
      '<button type="button" class="btn btn-outline" id="inventory-location-clear" style="align-self:end;min-height:38px">Limpiar ubicación</button>';
    return original.replace(/<label>Bloque<select id="inventory-block">[\s\S]*?<\/select><\/label>/,controls);
  };

  document.addEventListener('change',event=>{
    const id=event.target?.id;
    if(id==='inventory-block'){
      // El controlador original actualiza inventoryBlockFilter y renderiza la vista.
      selection.solar='all';
    }else if(id==='inventory-stage'){
      selection.stage=event.target.value;
      selection.solar='all';
      inventoryBlockFilter='all';
      render();
    }else if(id==='inventory-solar'){
      selection.solar=event.target.value;
      render();
    }
  },true);
  document.addEventListener('click',event=>{
    const stepButton=event.target.closest?.('[data-lg-inventory-step]');
    if(stepButton&&page==='lots'&&!stepButton.disabled){
      const step=Number(stepButton.dataset.lgInventoryStep);
      if(step===-1||step===1){pageIndex+=step;render();
        (document.querySelector('[data-lg-inventory-step="'+step+'"]:not(:disabled)')||
         document.querySelector('[data-lg-inventory-step]:not(:disabled)'))?.focus({preventScroll:true});
      }
      return;
    }
    if(!event.target.closest?.('#inventory-location-clear'))return;
    selection.stage='all';
    selection.solar='all';
    inventoryBlockFilter='all';
    render();
  });
})();
