// Vista para compras de varios solares: mueve los controles originales, sin crear pagos.
(()=>{
 function field(form,name){return form.elements.namedItem(name);}
 function cash(v){return 'L '+contractIntakeManualCash(v);}
 function text(node,value){if(node&&node.textContent!==value)node.textContent=value;}
 function paint(form){
  if(!form?.classList.contains('cqm-form'))return;
  const count=1+(contractIntakeWorking.extraLots||[]).length,months=Number(field(form,'months')?.value);
  let priceTotal=0,downTotal=0,quotaTotal=0,complete=true;
  for(let i=0;i<count;i++){
   const card=form.querySelector('[data-cqm-card="'+i+'"]');if(!card)continue;
   const lot=getLot(field(form,i?'extraLotId_'+(i-1):'lotId')?.value);
   const priceRaw=field(form,'solarPrice_'+i)?.value,downRaw=field(form,count>1?'solarDown_'+i:'down')?.value;
   const price=Number(priceRaw),down=Number(downRaw);
   const valid=Boolean(lot)&&priceRaw!==''&&downRaw!==''&&Number.isFinite(price)&&price>0&&Number.isFinite(down)&&down>=0&&down<price;
   const balance=valid?Math.round((price-down)*100):null;
   const quota=balance!==null&&Number.isInteger(months)&&months>0?Math.round(balance/months):null;
   text(card.querySelector('[data-cqm-location]'),lot?'Etapa '+lot.stage+' · Bloque '+lot.block+' · Solar '+(lot.sourceNumber||lot.number||lot.id):'Selecciona un solar disponible');
   text(card.querySelector('[data-cqm-financed]'),balance===null?'—':cash(balance/100));
   text(card.querySelector('[data-cqm-monthly]'),quota===null?'—':cash(quota/100));
   if(valid&&quota!==null){priceTotal+=Math.round(price*100);downTotal+=Math.round(down*100);quotaTotal+=quota;}else complete=false;
  }
  const values={price:priceTotal,down:downTotal,financed:priceTotal-downTotal,monthly:quotaTotal};
  for(const [key,value] of Object.entries(values))text(form.querySelector('[data-cqm-total="'+key+'"]'),complete?cash(value/100):'—');
 }
 function decorate(){
  const form=document.getElementById('contract-intake-form'),draft=contractIntakeWorking;
  if(!form||!draft||draft.mode!=='manual'||!form.classList.contains('cq-form'))return;
  let launcher=form.querySelector('[data-cqm-open]');
  if(!launcher){
   launcher=document.createElement('button');launcher.type='button';launcher.className='btn btn-primary cqm-launch';launcher.dataset.cqmOpen='true';launcher.textContent='Ingresar contrato de 2 o más solares';
   form.querySelector('[data-cq-area=client]')?.append(launcher);
  }
  if(!draft.multiMode)return;
  if(form.classList.contains('cqm-form')){paint(form);return;}
  const lots=form.querySelector('[data-cq-area=lots]'),terms=form.querySelector('[data-cq-area=terms]');
  if(!lots||!terms)return;
  form.classList.add('cqm-form');form.closest('.modal')?.classList.add('cqm-modal');
  const count=1+(draft.extraLots||[]).length;
  const title=form.closest('.modal')?.querySelector('.modal-header h2');if(title)title.textContent='Nuevo contrato · Compra de '+count+' solar'+(count===1?'':'es');
  const h=lots.querySelector('h3');if(h)h.textContent='Solares, precios y primas';
  const th=terms.querySelector('h3');if(th)th.textContent='Condiciones comunes de la compra';
  const mode=field(form,'contractPriceMode');if(mode)mode.value='different';
  draft.values.contractPriceMode='different';form.dataset.contractPrimaMode='individual';
  const grid=document.createElement('div');grid.className='cqm-cards';
  const primary=document.createElement('section');primary.className='cqm-card';primary.dataset.cqmCard='0';
  const extras=[...lots.querySelectorAll(':scope > fieldset')];
  for(const node of [...lots.children])if(node.matches('.lg-contract-lot-fields,.lg-contract-solar-info'))primary.append(node);
  for(const name of ['solarPrice_0',count>1?'solarDown_0':'down']){
   const input=field(form,name),wrap=input?.closest('.field-group');if(wrap)primary.append(wrap);
  }
  const cards=[primary,...extras];cards.forEach((card,i)=>{
   card.classList.add('cqm-card');card.dataset.cqmCard=String(i);
   const legend=card.querySelector(':scope > legend');if(legend)legend.remove();
   const heading=document.createElement('h4');heading.textContent='SOLAR '+(i+1);card.prepend(heading);
   const location=document.createElement('p');location.dataset.cqmLocation='true';location.className='cqm-location';heading.after(location);
   for(const name of ['solarPrice_'+i,count>1?'solarDown_'+i:'down']){
    const input=field(form,name),wrap=input?.closest('.field-group');if(!input||!wrap)continue;
    const label=wrap.querySelector('span');if(label)label.textContent=name.startsWith('solarPrice')?'Precio del solar (L)':'Prima pactada de este solar (L)';
    const pencil=document.createElement('button');pencil.type='button';pencil.className='btn btn-outline btn-sm cqm-pencil';pencil.dataset.cqmEdit=name;pencil.textContent='✎';pencil.setAttribute('aria-label','Editar '+(name.startsWith('solarPrice')?'precio':'prima')+' del solar '+(i+1));wrap.append(pencil);
   }
   const calc=document.createElement('div');calc.className='cqm-calc';calc.innerHTML='<p><span>Saldo a financiar</span><strong data-cqm-financed>—</strong></p><p><span>Cuota automática</span><strong data-cqm-monthly>—</strong></p>';card.append(calc);grid.append(card);
  });
  lots.append(grid);
  const actions=lots.querySelector('.lg-contract-lot-actions');if(actions){lots.append(actions);const add=actions.querySelector('button');if(add)add.textContent='+ Agregar solar';}
  const totals=document.createElement('div');totals.className='cqm-totals';totals.innerHTML=[['Precio total','price'],['Prima total','down'],['Saldo total','financed'],['Cuota mensual total','monthly']].map(([label,key])=>'<div><span>'+label+'</span><strong data-cqm-total="'+key+'">—</strong></div>').join('')+'<small>Totales automáticos · La prima pactada no registra un pago.</small>';lots.append(totals);
  const months=field(form,'months')?.closest('.field-group');if(months)terms.append(months);
  const note=document.createElement('p');note.className='sm muted';note.textContent='Una compra para el mismo cliente y fecha. Cada solar conserva su precio, prima y saldo.';lots.append(note);
  contractIntakeManualRecalculate(form);paint(form);
 }
 const mount=contractQuickMount;
 contractQuickMount=function(...args){const result=mount(...args);decorate();return result;};
 // Window capture runs before the existing add/remove handlers. Preserve individual prices.
 window.addEventListener('click',event=>{
  const open=event.target.closest?.('[data-cqm-open]'),add=event.target.closest?.('[data-contract-intake-add]');
  const form=document.getElementById('contract-intake-form'),draft=contractIntakeWorking;
  if((!open&&!add)||!form||!draft||draft.mode!=='manual'||draft.busy)return;
  draft.multiMode=true;
  const mode=field(form,'contractPriceMode');if(mode)mode.value='different';
  draft.values.contractPriceMode='different';
  if(!open)return;
  event.preventDefault();event.stopImmediatePropagation();
  const original=form.querySelector('[data-contract-intake-add]');
  if(!(draft.extraLots||[]).length&&original){original.click();return;}
  contractIntakeRememberExtras(form);document.getElementById('contract-intake-review').innerHTML=contractIntakeFields();
 },true);
 document.addEventListener('click',event=>{
  const button=event.target.closest?.('[data-cqm-edit]');if(!button)return;
  const input=field(button.closest('form'),button.dataset.cqmEdit);
  const visible=input?.closest('.lg-money-control,.pm-currency-control')?.querySelector('[data-lg-money-display],.pm-currency-visible')||input;visible?.focus();visible?.select();
 });
 for(const type of ['input','change'])document.addEventListener(type,event=>{
  const form=event.target.closest?.('.cqm-form');if(!form)return;
  // Existing handlers update the draft and its validators first.
  if(type==='input'&&event.target.name&&/^(solarPrice_|solarDown_|down$)/.test(event.target.name))form.dataset.contractPrimaMode='individual';
  paint(form);
 });
})();
