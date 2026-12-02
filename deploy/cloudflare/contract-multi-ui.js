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
  // Reuse the single validated purchase term immediately after the first down payment.
  const months=field(form,'months')?.closest('.field-group');
  if(months){
   months.classList.add('cqm-term-inline');
   months.style.gridTemplateColumns='minmax(0,1fr)';
   const label=months.querySelector('span');if(label)label.textContent=count>1?'Plazo común (meses) · Todos los solares':'Plazo (meses)';
   const input=months.querySelector('input');if(input){input.inputMode='numeric';input.style.width='100%';}
   primary.append(months);
  }
  const cards=[primary,...extras];cards.forEach((card,i)=>{
   card.classList.add('cqm-card');card.dataset.cqmCard=String(i);
   const legend=card.querySelector(':scope > legend');if(legend)legend.remove();
   const heading=document.createElement('h4');heading.textContent='SOLAR '+(i+1);card.prepend(heading);
   const remove=card.querySelector('[data-contract-intake-remove-primary],[data-contract-intake-remove]');if(remove){remove.textContent='Quitar solar';remove.classList.add('cqm-remove');heading.append(remove);}
   const location=document.createElement('p');location.dataset.cqmLocation='true';location.className='cqm-location';heading.after(location);
   for(const name of ['solarPrice_'+i,count>1?'solarDown_'+i:'down']){
    const input=field(form,name),wrap=input?.closest('.field-group');if(!input||!wrap)continue;
    const label=wrap.querySelector('span');if(label)label.textContent=name.startsWith('solarPrice')?'Precio del solar (L)':'Prima pactada de este solar (L)';
    const pencil=document.createElement('button');pencil.type='button';pencil.className='btn btn-outline btn-sm cqm-pencil';pencil.dataset.cqmEdit=name;pencil.textContent='✎';pencil.setAttribute('aria-label','Editar '+(name.startsWith('solarPrice')?'precio':'prima')+' del solar '+(i+1));wrap.append(pencil);
   }
   const calc=document.createElement('div');calc.className='cqm-calc';calc.innerHTML='<p><span>Saldo a financiar</span><strong data-cqm-financed>—</strong></p><p><span>Cuota automática</span><strong data-cqm-monthly>—</strong></p>';card.append(calc);grid.append(card);
  });
  lots.append(grid);
  const actions=lots.querySelector('.lg-contract-lot-actions');if(actions){lots.querySelector('h3')?.after(actions);const add=actions.querySelector('button');if(add)add.textContent='+ Agregar solar';}
  const totals=document.createElement('div');totals.className='cqm-totals';totals.innerHTML=[['Precio total','price'],['Prima total','down'],['Saldo total','financed'],['Cuota mensual total','monthly']].map(([label,key])=>'<div><span>'+label+'</span><strong data-cqm-total="'+key+'">—</strong></div>').join('')+'<small>Totales automáticos · La prima pactada no registra un pago.</small>';lots.append(totals);
  const note=document.createElement('p');note.className='sm muted';note.textContent='Una compra para el mismo cliente y fecha. Cada solar conserva su precio, prima y saldo.';lots.append(note);
  contractIntakeManualRecalculate(form);paint(form);
 }
 const mount=contractQuickMount;
 contractQuickMount=function(...args){if(contractIntakeWorking?.mode==='manual')contractIntakeWorking.values.contractPriceMode='different';const result=mount(...args);decorate();return result;};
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


/* Mobile-only wizard. All original controls remain in one form and are never disabled. */
(()=>{
 const media=window.matchMedia('(max-width: 1000px) and (pointer: coarse)');
 const steps=[['client'],['lots'],['terms','dates'],['summary','extras']];
 const titles=['Cliente','Solares y financiamiento','Fechas y condiciones','Revisión final'];
 const initialized=new WeakSet();
 const mobile=()=>media.matches;
 const formNow=()=>document.querySelector('#contract-intake-form.cqm-form');
 const stepOf=field=>steps.findIndex(areas=>areas.includes(field.closest('[data-cq-area]')?.dataset.cqArea));
 const current=()=>Math.max(0,Math.min(3,Number(contractIntakeWorking?.mobileStep)||0));
 const style=document.createElement('style');
 style.textContent=`
 html body #modal-root .cq-mobile-wizard.cqm-modal [data-cq-mobile-hidden]{display:none!important}
 html body #modal-root .cq-mobile-wizard.cqm-modal .cqm-form{display:flex!important;flex-direction:column!important;gap:10px!important}
 #modal-root .cq-mobile-wizard .cqm-form>[data-cq-area]{width:100%!important;box-sizing:border-box}
 #modal-root .cq-mobile-wizard .cqm-cards{grid-template-columns:minmax(0,1fr)!important}
 #modal-root .cq-mobile-wizard .cq-mobile-progress{margin:0 0 10px;padding:10px;border-radius:10px;background:var(--lgc-card);color:var(--lgc-ink);border:1px solid var(--lgc-line)}
 #modal-root .cq-mobile-progress progress{display:block;width:100%;height:8px;margin-top:7px;accent-color:#168448}
 #modal-root .cq-mobile-wizard .modal-footer [data-cq-mobile-nav]{flex:1 1 120px!important;min-height:44px}
 #modal-root .modal:not(.cq-mobile-wizard) [data-cq-mobile-nav],#modal-root .modal:not(.cq-mobile-wizard) .cq-mobile-progress{display:none!important}
 `;
 document.head.append(style);
 function sync(form,scroll=false){
  const modal=form?.closest('.modal'),footer=modal?.querySelector('.modal-footer');if(!footer)return;
  const isMobile=mobile(),step=current();
  modal.classList.toggle('cq-mobile-wizard',isMobile);
  for(const panel of form.querySelectorAll(':scope > [data-cq-area]'))panel.toggleAttribute('data-cq-mobile-hidden',isMobile&&!steps[step].includes(panel.dataset.cqArea));
  let progress=modal.querySelector('.cq-mobile-progress');
  if(!progress){progress=document.createElement('div');progress.className='cq-mobile-progress';progress.innerHTML='<strong aria-live="polite" data-cq-mobile-label></strong><progress max="4" aria-label="Progreso del contrato"></progress>';form.before(progress);}
  const label=progress.querySelector('[data-cq-mobile-label]'),caption='Paso '+(step+1)+' de 4 · '+titles[step];
  if(label.textContent!==caption)label.textContent=caption;
  progress.querySelector('progress').value=step+1;
  let back=footer.querySelector('[data-cq-mobile-nav="back"]'),next=footer.querySelector('[data-cq-mobile-nav="next"]');
  if(!back){back=document.createElement('button');back.type='button';back.className='btn btn-outline';back.dataset.cqMobileNav='back';back.textContent='← Anterior';footer.prepend(back);}
  if(!next){next=document.createElement('button');next.type='button';next.className='btn btn-primary';next.dataset.cqMobileNav='next';next.textContent='Siguiente →';footer.append(next);}
  back.toggleAttribute('data-cq-mobile-hidden',!isMobile||step===0);
  next.toggleAttribute('data-cq-mobile-hidden',!isMobile||step===3);
  for(const b of footer.querySelectorAll('#contract-intake-save,[data-cq-again]'))b.toggleAttribute('data-cq-mobile-hidden',isMobile&&step!==3);
  footer.querySelector('#contract-intake-clear')?.toggleAttribute('data-cq-mobile-hidden',isMobile&&step!==0);
  if(scroll){const body=modal.querySelector('.modal-content');if(body)body.scrollTop=0;}
 }
 function go(form,step,scroll=true){if(!contractIntakeWorking)return;contractIntakeWorking.mobileStep=step;sync(form,scroll);}
 function showInvalid(form,field){
  const step=stepOf(field);if(step>=0&&step!==current())go(form,step,false);
  for(let el=field.parentElement;el&&el!==form;el=el.parentElement)if(el.tagName==='DETAILS')el.open=true;
 }
 const mount=contractQuickMount;
 contractQuickMount=function(...args){
  const result=mount(...args),form=formNow();
  if(form&&!initialized.has(form)){initialized.add(form);sync(form);}
  return result;
 };
 media.addEventListener?.('change',()=>{const form=formNow();if(form)sync(form);});
 document.addEventListener('invalid',event=>{
  const form=event.target.closest?.('.cqm-form');
  if(form&&mobile())showInvalid(form,event.target);
 },true);
 document.addEventListener('click',event=>{
  const nav=event.target.closest?.('[data-cq-mobile-nav]');
  if(!nav||!mobile())return;
  const form=formNow();if(!form||contractIntakeWorking?.busy)return;
  event.preventDefault();event.stopImmediatePropagation();
  const step=current();
  if(nav.dataset.cqMobileNav==='back'){go(form,Math.max(0,step-1));return;}
  if(step>=3)return;
  // Use native validation only for controls on the current visible step.
  for(const field of form.querySelectorAll('input,select,textarea')){
   if(stepOf(field)!==step||field.disabled||field.type==='hidden'||!field.willValidate||field.id==='cq-reviewed')continue;
   if(!field.checkValidity()){showInvalid(form,field);field.reportValidity();field.focus();return;}
  }
  contractIntakeRememberExtras(form);contractQuickPaint(form);
  go(form,step+1);
 },true);
 const ready=contractQuickReadyToSave;
 contractQuickReadyToSave=function(form){
  if(form?.classList.contains('cqm-form')&&mobile()&&current()!==3){toast('Avanza hasta la revisión final para guardar el contrato.','error');return false;}
  return ready(form);
 };
})();
