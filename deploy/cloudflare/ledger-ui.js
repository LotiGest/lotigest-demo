let ledgerPreview=null,ledgerReadVersion=0,ledgerFilter='',ledgerShowAll=false;
function ledgerPanel(){
 const rid=residence().id,all=(db.historicalPayments||[]).filter(p=>p.residenceId===rid),contracts=(db.historicalContracts||[]).filter(c=>c.residenceId===rid),q=normalizeClientLookup(ledgerFilter);
 const rows=all.filter(p=>(ledgerShowAll||p.issues.length||!p.postedPaymentId)&&(!q||normalizeClientLookup(p.clientName+' '+p.block+' '+p.lot+' '+(contracts.find(c=>c.id===p.contractId)?.externalId||'')).includes(q)));
 return `<section class="card" style="margin:18px 0;padding:18px"><div class="page-head"><div><h2>Historial de Excel · Primas y abonos</h2><p>Los importes históricos se conservan separados de los cobros nuevos hasta completar y revisar cada contrato.</p></div><button class="btn btn-primary" data-action="ledger-import">Importar Excel de pagos</button></div><div class="cards-four">${statCard('Movimientos conservados',all.length,'fileCheck','blue','Sin volver a cobrar al importarlos')}${statCard('Con observaciones',all.filter(p=>p.issues.length).length,'clock','amber','Revisar asignación, fecha o monto')}${statCard('Contratos por completar',contracts.filter(c=>!c.saleId).length,'fileCheck','amber','Faltan condiciones de venta')}${statCard('Importe documentado',money(sum(all,p=>(p.amountCents||0)/100)),'wallet','blue','Incluye movimientos por revisar; no es saldo')}</div><label for="ledger-search">Buscar cliente, contrato, bloque o solar</label><input id="ledger-search" value="${esc(ledgerFilter)}" placeholder="Nombre, bloque o ID de contrato"><label style="display:block;margin:10px 0"><input id="ledger-show-all" type="checkbox" ${ledgerShowAll?'checked':''}> Mostrar también movimientos contabilizados</label><div class="table-scroll"><table><thead><tr><th>Cliente / contrato</th><th>Bloque / solar</th><th>Fecha</th><th>Monto</th><th>Tipo</th><th>Revisión</th><th>Acciones</th></tr></thead><tbody>${rows.slice(0,150).map(p=>{const c=contracts.find(c=>c.id===p.contractId);return `<tr><td><strong>${esc(p.clientName)}</strong><br>Contrato ${esc(c?.externalId||'sin referencia')}</td><td>${esc(p.block||'Sin asignar')} / ${esc(p.lot||'Sin asignar')}${p.lotId?'<br><small>'+esc(p.lotId)+'</small>':''}</td><td>${p.date?fmtDate(p.date):'Por corregir'}</td><td>${p.amountCents==null?'Sin monto':money(p.amountCents/100)}</td><td>${esc(p.type)}</td><td>${p.postedPaymentId?'Contabilizado':p.issues.length?p.issues.map(i=>esc(lotigestLedger.historyIssueLabels[i]||i)).join('<br>'):'Listo para completar contrato'}</td><td><button class="btn btn-outline" data-action="ledger-contract" data-id="${esc(p.contractId)}">Ver contrato</button> <button class="btn btn-soft" data-action="ledger-row-edit" data-id="${esc(p.id)}">Revisar fila</button></td></tr>`;}).join('')||'<tr><td colspan="7">No hay movimientos para este filtro. Puedes importar tu Excel desde aquí.</td></tr>'}</tbody></table></div>${rows.length>150?'<p>Se muestran 150 filas. Usa el buscador para encontrar las restantes.</p>':''}</section>`;
}
function openLedgerReview(){
 if(!cloudReady||cloudUser?.role!=='admin'){toast('Se requiere una cuenta administradora para consultar el historial.','error');return;}
 ledgerFilter='';ledgerShowAll=false;
 showModal('Historial de Excel · '+residence().name,'<div id="ledger-review-root">'+ledgerPanel()+'</div>','<button class="btn btn-soft" data-action="close-modal">Cerrar</button>',true);
}
function refreshLedgerReview(focus=false,position=null){
 const root=document.getElementById('ledger-review-root');
 if(root)root.innerHTML=ledgerPanel();else render();
 const input=document.getElementById('ledger-search');
 if(focus&&input){input.focus();if(position!==null)input.setSelectionRange(position,position);}
}
function openLedgerImport(){ledgerPreview=null;ledgerReadVersion++;showModal('Importar historial de pagos desde Excel',`<p>Destino: <strong>${esc(residence().name)}</strong>.</p><p>Columnas: CLIENTE, ETAPA, BLOQUE, SOLARES, FECHA DE PAGO, MONTO (L), TIPO DE PAGO, ESTADO e ID CONTRATO. Se reconoce la hoja de movimientos; los totales por cliente no se importan como pagos.</p><p>Se conservan primas, abonos y filas incompletas. Importar no inventa precio, cuotas ni plazo y no elimina clientes o terrenos.</p><label class="btn btn-primary">Seleccionar Excel<input id="ledger-file" type="file" accept=".xlsx,.csv" hidden></label><div id="ledger-preview" role="status" style="margin-top:14px"></div>`,'<button class="btn btn-soft" data-action="close-modal">Cancelar</button><button id="ledger-confirm" class="btn btn-primary" data-action="ledger-confirm" disabled>Conservar historial en LOTIGEST</button>',true);}
async function readLedgerFile(file){const generation=++ledgerReadVersion,output=$('#ledger-preview');if(!file)return;try{if(file.size>15*1024*1024)throw Error('El Excel supera 15 MB.');output.textContent='Leyendo y conciliando columnas…';const sheets=/\.xlsx$/i.test(file.name)?await readExcelRows(file):/\.csv$/i.test(file.name)?[{sheet:'CSV',rows:buyerCsvRows(await file.text())}]:(()=>{throw Error('Selecciona .xlsx o CSV UTF-8.');})();const before=JSON.stringify(db),plan=await lotigestLedger.prepareLedgerImport(sheets,db,residence().id,file.name);if(generation!==ledgerReadVersion||!output.isConnected)return;ledgerPreview={plan,before};output.innerHTML=`<p><b>${plan.sourceRows}</b> filas leídas · <b>${plan.rows.length}</b> nuevas · <b>${plan.skipped}</b> ya existentes.</p><p>Clientes nuevos: ${plan.newClients.length}. Contratos de referencia: ${plan.contracts.length}. Con observaciones: ${plan.reviewCount}.</p><p>Importe de las filas nuevas: <b>${money(plan.totalCents/100)}</b>. Las filas sin monto no se convierten en abonos de cero.</p><p>Los ID de contrato agrupan el historial; no sustituyen el contrato firmado ni proporcionan por sí solos el precio o el plazo.</p>`;$('#ledger-confirm').disabled=!plan.rows.length;}catch(e){ledgerPreview=null;output.textContent=e.message;}}
function confirmLedgerImport(){try{if(!ledgerPreview)throw Error('Selecciona y revisa el archivo.');if(JSON.stringify(db)!==ledgerPreview.before)throw Error('Los datos cambiaron. Lee el archivo de nuevo antes de confirmar.');const next=lotigestLedger.applyLedgerImport(db,ledgerPreview.plan);cloudWrite(JSON.stringify(next));db=next;ledgerPreview=null;collectionFilter='all';closeModal();render();toast('Historial conservado. Revisa las observaciones y completa las condiciones de cada contrato.');}catch(e){$('#ledger-preview').textContent=e.message;}}
function ledgerContract(id){const c=(db.historicalContracts||[]).find(c=>c.id===id);if(!c)return;const rows=(db.historicalPayments||[]).filter(p=>p.contractId===id),total=sum(rows,p=>(p.amountCents||0)/100),primas=sum(rows.filter(p=>p.type==='PRIMA'),p=>(p.amountCents||0)/100),candidates=[...new Set(rows.flatMap(p=>p.candidateLotIds||[]))],lots=residenceLots().filter(l=>l.status!=='private'&&l.type!=='private'),options=[...lots.filter(l=>candidates.includes(l.id)),...lots.filter(l=>!candidates.includes(l.id))];
 showModal('Contrato de referencia '+esc(c.externalId||'sin número'),`<p><strong>${esc(c.clientName)}</strong> · ${rows.length} movimientos · Documentado ${money(total)} · Primas identificadas ${money(primas)}.</p><p>Excel: etapa ${esc(c.stage||'por confirmar')} · bloque ${esc(c.block||'sin dato')} · solar ${esc(c.lot||'sin dato')}. ${c.saleId?'Ya contabilizado como '+esc(c.saleId)+'.':'Faltan condiciones confirmadas para calcular capital, cuotas y mora.'}</p><div class="table-scroll" style="max-height:220px"><table><thead><tr><th>Fila Excel</th><th>Fecha</th><th>Tipo</th><th>Monto</th><th>Observaciones</th></tr></thead><tbody>${rows.map(p=>`<tr><td>${p.sourceRow}</td><td>${esc(p.date||p.sourceRaw.date||'Sin fecha')}</td><td>${esc(p.type)}</td><td>${p.amountCents==null?'Sin monto':money(p.amountCents/100)}</td><td>${p.issues.map(i=>esc(lotigestLedger.historyIssueLabels[i]||i)).join('; ')}</td></tr>`).join('')}</tbody></table></div>${!c.saleId?`<h3>Completar condiciones reales del contrato</h3><form id="ledger-contract-form"><input type="hidden" name="id" value="${esc(c.id)}"><div class="form-grid"><div class="field-group full"><label>Cliente confirmado</label><select name="clientId" required><option value="">Seleccionar cliente</option>${db.clients.map(client=>`<option value="${esc(client.id)}" ${c.clientId===client.id?'selected':''}>${esc(client.name)} · ${esc(client.identity||client.id)}</option>`).join('')}</select></div>${field('ID / referencia real del contrato','externalId',c.externalId||'',{required:true})}<div class="field-group full"><label>Solar exacto (se conserva su código único)</label><select name="lotId" required><option value="">Seleccionar después de revisar el mapa</option>${options.map(l=>`<option value="${esc(l.id)}">${esc(l.id)} · Etapa ${esc(l.stage||'por confirmar')} · Bloque ${esc(l.block)} · Solar ${esc(l.sourceNumber||l.id)}</option>`).join('')}</select></div><div class="field-group"><label>Modalidad</label><select name="type"><option value="credit">Crédito</option><option value="cash">Contado</option></select></div>${field('Precio total de venta (L.)','price','',{type:'number',min:'.01',step:'.01',required:true})}${field('Prima pactada (L.)','downPayment',primas,{type:'number',min:0,step:'.01',required:true})}${field('Plazo del crédito (meses)','months','',{type:'number',min:1,max:360})}${field('Fecha real de venta','date','',{type:'date',required:true})}${field('Primer vencimiento (para crédito)','firstDueDate','',{type:'date'})}</div><label style="display:block;margin:16px 0"><input type="checkbox" name="reviewed" required> Revisé los movimientos y confirmo que corresponden a este cliente, contrato y solar. No estoy duplicando pagos ya registrados.</label><p id="ledger-contract-error" role="alert"></p></form>`:''}`,'<button class="btn btn-soft" data-action="close-modal">Cerrar</button>'+(!c.saleId?'<button class="btn btn-primary" type="submit" form="ledger-contract-form">Validar y contabilizar contrato</button>':''),true);
}
function submitHistoricalContract(form){const error=$('#ledger-contract-error');try{const terms=Object.fromEntries(new FormData(form));terms.reviewed=terms.reviewed==='on';const next=lotigestLedger.regularizeHistoricalContract(db,terms.id,terms),old=db;try{db=next;const sale=next.sales.find(s=>s.historicalContractId===terms.id),payments=next.payments.filter(p=>p.saleId===sale.id).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));let prior=Number(sale.openingPaid)||0;for(const p of payments){p.receiptInfo??=buildReceiptInfo(p,prior);prior+=p.amount;}}finally{db=old;}cloudWrite(JSON.stringify(next));db=next;closeModal();render();toast('Contrato contabilizado. Cuotas, saldos y recibos ya utilizan sus condiciones confirmadas.');}catch(e){error.textContent=e.message;}}
function editHistoricalRow(id){const p=(db.historicalPayments||[]).find(p=>p.id===id);if(!p||p.postedPaymentId){toast('Un movimiento contabilizado no se modifica desde el historial.','error');return;}showModal('Revisar fila '+p.sourceRow+' del Excel',`<p>${esc(p.clientName)} · ${esc(p.block)} / ${esc(p.lot)}. El valor original se conserva para auditoría.</p><p>Fecha original: ${esc(p.sourceRaw.date??'sin dato')} · Monto original: ${esc(p.sourceRaw.amount??'sin dato')}.</p><form id="ledger-row-form"><input type="hidden" name="id" value="${esc(id)}">${field('Fecha confirmada','date',p.date||'',{type:'date',required:true})}${field('Monto confirmado (L.)','amount',p.amountCents==null?'':p.amountCents/100,{type:'number',min:'.01',step:'.01',required:true})}<p>Mes en que se recibió el dinero: <strong>${esc(p.date?.slice(0,7)||'Por confirmar')}</strong>. No equivale necesariamente al mes de la cuota.</p>${field('Mensualidad que cubre este abono (verificada con el recibo)','period',p.period||'',{type:'month'})}<p class="sm">Deja este mes vacío si el comprobante no indica a qué cuota corresponde. No afecta el importe, el cliente ni el solar.</p><label><input type="checkbox" name="reviewed" required> Revisé el documento original; este movimiento no está duplicado ni corresponde a otro cliente.</label><p id="ledger-row-error" role="alert"></p></form>`,'<button class="btn btn-soft" data-action="close-modal">Cancelar</button><button class="btn btn-primary" type="submit" form="ledger-row-form">Conservar corrección</button>');}
function submitHistoricalRow(form){const error=$('#ledger-row-error');try{const d=Object.fromEntries(new FormData(form)),date=lotigestLedger.parseHistoryDate(d.date),amount=lotigestLedger.historyCents(d.amount),period=String(d.period||'').trim();if(!date||date>businessToday()||!amount||d.reviewed!=='on')throw Error('Confirma una fecha no futura, un monto válido y la revisión del documento.');if(period&&!/^(?:19|20)\d{2}-(?:0[1-9]|1[0-2])$/.test(period))throw Error('Indica un mes de cuota válido o deja el campo vacío.');const next=JSON.parse(JSON.stringify(db)),p=next.historicalPayments.find(p=>p.id===d.id);if(!p||p.postedPaymentId)throw Error('El movimiento ya cambió.');p.corrections??=[];p.corrections.push({previousDate:p.date,previousAmountCents:p.amountCents,previousPeriod:p.period||null,previousIssues:p.issues,changedAt:new Date().toISOString()});p.date=date;p.amountCents=amount;p.period=period||null;p.periodSource=period?'recibo_revisado':null;if(period)p.periodReviewedAt=new Date().toISOString();p.issues=p.issues.filter(i=>!['missing_or_invalid_date','future_date','missing_or_invalid_amount','duplicate_signature','possible_previous_payment'].includes(i));p.reviewedAt=new Date().toISOString();cloudWrite(JSON.stringify(next));db=next;closeModal();render();}catch(e){error.textContent=e.message;}}
function officialMeasures(l){const factor=Number(db.company.varaM2Factor)||lotigestCadastre.DEFAULT_VARA_M2,area=Number(l.area)>0?Number(l.area):null,estimate=l.planAreaEstimate?.areaM2,cotas=l.planMeasurements||l.sourceMeasures||[],dimensionRows=Object.entries(l.dimensions||{}).filter(([,v])=>Number(v)>0).map(([k,v])=>`${esc({front:'Frente',depth:'Fondo',left:'Lateral izquierdo',right:'Lateral derecho'}[k]||k)}: ${number(v)} m`),label=area?l.areaVerified===false?'Área calculada de las cotas':'Área registrada':'Área por verificar';return ownershipLotInfo(l)+`<section class="card" style="padding:15px;margin-bottom:15px"><h3>Medidas, área y precio</h3><p><strong>${esc(l.id)}</strong> · Etapa ${esc(l.stage||'por confirmar')} · Bloque ${esc(l.block)} · ${esc(inventoryKind(l))} ${esc(l.sourceNumber||'')}</p><p>${label}: <strong>${area?number(area)+' m²':'Pendiente'}</strong>${area?' · <strong>'+number(lotigestCadastre.areaInVaras(area,factor))+' v²</strong>':''}</p>${!area&&estimate?'<p>Estimación del trazado: ≈ '+number(estimate)+' m² · ≈ '+number(lotigestCadastre.areaInVaras(estimate,factor))+' v². Requiere verificar el área antes de vender.</p>':''}<p>Precio total: <strong>${Number(l.price)>0?money(l.price):'Por confirmar'}</strong></p>${dimensionRows.length?'<p>'+dimensionRows.join(' · ')+'</p>':''}<p>Cotas identificadas en el plano: ${cotas.length?cotas.map(n=>number(typeof n==='object'?n.value:n)+' m').join(' · '):'No se han verificado cotas para este solar.'}</p><small>Conversión: 1 v² = ${factor} m². Las cotas no identifican automáticamente qué lado es frente o fondo. El área calculada no sustituye el área del contrato o catastro.</small>${l.historyRequiresReview?'<p class="notice-card">Este terreno tiene historial de pagos pendiente de completar. Se bloquea una nueva venta hasta revisarlo en Residenciales, solares y cobros.</p>':''}<p><button class="btn btn-outline" data-action="lot-client-card" data-id="${esc(l.id)}">Ver ficha para mostrar al cliente</button></p></section>`;}
function lotClientCard(id){const l=getLot(id);if(!l)return;const factor=Number(db.company.varaM2Factor)||lotigestCadastre.DEFAULT_VARA_M2;showModal('Ficha del terreno · '+esc(residenceName(l.residenceId)),`<div class="card card-padding"><h2>Bloque ${esc(l.block)} · ${esc(inventoryKind(l))} ${esc(l.sourceNumber||l.id)}</h2><p>Código: ${esc(l.id)}</p><p>Estado: ${esc(l.status==='sold'?'Comprado':l.status==='reserved'?'Apartado':l.status==='private'?'Propiedad privada':l.historyRequiresReview?'En revisión':'Disponible')}</p><p>Área: <strong>${Number(l.area)>0?number(l.area)+' m² · '+number(lotigestCadastre.areaInVaras(l.area,factor))+' v²':'Por confirmar'}</strong></p><p>Precio total: <strong>${Number(l.price)>0?money(l.price):'Consultar precio'}</strong></p><p>Cotas del plano: ${(l.planMeasurements||l.sourceMeasures||[]).map(n=>number(typeof n==='object'?n.value:n)+' m').join(' · ')||'Por verificar'}</p><p>${l.areaVerified===false?'Área calculada; debe confirmarse en la documentación del terreno.':''}</p><small>1 v² = ${factor} m². No se muestran datos personales ni movimientos de otros clientes.</small></div>`,'<button class="btn btn-primary" data-action="close-modal">Cerrar</button>',true);}
function cadastreSettings(){return `<section class="card card-padding" style="margin:16px 0"><h3>Unidades del terreno</h3><p>La superficie original permanece en metros cuadrados. La conversión no cambia precios, saldos ni cuotas.</p><form id="vara-settings-form">${field('Metros cuadrados equivalentes a una vara cuadrada','factor',db.company.varaM2Factor||lotigestCadastre.DEFAULT_VARA_M2,{type:'number',min:.5,max:1,step:'.000001',required:true})}<button class="btn btn-primary">Guardar factor</button></form><p><a href="${lotigestCadastre.VARA_SOURCE}" target="_blank" rel="noopener">Referencia de conversión del Instituto de la Propiedad · Artículo 23</a></p></section>`;}
document.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b)return;const id=b.dataset.id;if(b.dataset.action==='ledger-review')openLedgerReview();if(b.dataset.action==='ledger-import')openLedgerImport();if(b.dataset.action==='ledger-confirm')confirmLedgerImport();if(b.dataset.action==='ledger-contract')ledgerContract(id);if(b.dataset.action==='ledger-row-edit')editHistoricalRow(id);if(b.dataset.action==='lot-client-card')lotClientCard(id);});
document.addEventListener('change',e=>{if(e.target.id==='ledger-file')readLedgerFile(e.target.files[0]);if(e.target.id==='ledger-show-all'){ledgerShowAll=e.target.checked;refreshLedgerReview();}});
document.addEventListener('input',e=>{if(e.target.id==='ledger-search'){ledgerFilter=e.target.value;const pos=e.target.selectionStart;refreshLedgerReview(true,pos);}});
document.addEventListener('submit',e=>{if(e.target.id==='ledger-contract-form'){e.preventDefault();submitHistoricalContract(e.target);}if(e.target.id==='ledger-row-form'){e.preventDefault();submitHistoricalRow(e.target);}if(e.target.id==='vara-settings-form'){e.preventDefault();const factor=Number(new FormData(e.target).get('factor'));if(!Number.isFinite(factor)||factor<.5||factor>1){toast('Revisa el factor.','error');return;}db.company.varaM2Factor=factor;save();render();}});

function dashboard (){const count=(db.historicalPayments||[]).filter(p=>!p.postedPaymentId).length;return (count?'<div class="notice-card" style="margin-bottom:16px">Hay <strong>'+count+'</strong> movimientos históricos conservados por revisar o completar. No se han convertido en ingresos nuevos ni saldos inventados. <button class="btn btn-outline" data-page="collections">Abrir fichas de propietarios</button></div>':'')+baseDashboard();}

const officialPlanImages=new Map();
const officialPlanLoads=new Map();
function officialBackground(r){
 const key=r.officialPlan?.backgroundKey;
 if(!key)return r.officialPlan?.background||'';
 const source='/api/app/file?'+new URLSearchParams({key});
 const stored=officialPlanImages.get(key);
 if(stored)return stored;
 if(!officialPlanLoads.has(key)){
  const task=Promise.resolve().then(async()=>{
   try{
    let file;
    try{file=await window.lotigestFiles?.get(key);}catch{}
    if(!file&&navigator.onLine!==false){
     const response=await fetch(source,{cache:'no-store'});
     if(response.ok){file=await response.blob();try{await window.lotigestFiles?.cache(key,file);}catch{}}
    }
    if(file){
     const url=URL.createObjectURL(file);officialPlanImages.set(key,url);
     for(const image of document.querySelectorAll('image'))if(image.getAttribute('href')===source)image.setAttribute('href',url);
    }
   }catch{}finally{officialPlanLoads.delete(key);}
  });
  officialPlanLoads.set(key,task);
 }
 return source;
}
function sellerCanOpen(module){
 return module==='help'||module==='users'||(cloudUser?.modules??accountCatalogModules).includes(module);
}
const sellerActions=new Set(['logout','menu','close-menu','close-modal','view-lot','solar-open','arrayan-select','arrayan-less','arrayan-more','arrayan-fit','arrayan-download-pdf','residence-pdf','residence-switch','inventory-map','geo-view','geo-home','geo-focus','geo-show-geometry','lot-client-card','check-update']);
function sellerCanUseAction(action){
 if(!sellerActions.has(action))return false;
 if(['view-lot','solar-open','lot-client-card','inventory-map','arrayan-select','arrayan-less','arrayan-more','arrayan-fit','arrayan-download-pdf','residence-pdf','geo-view','geo-home','geo-focus','geo-show-geometry'].includes(action))
  return ['lots','arrayan','gps'].some(sellerCanOpen);
 return true;
}
function cloudRenderAccountIdentity(){
 if(!cloudUser?.name)return;
 const name=String(cloudUser.name),role=cloudUser.role==='sales'?'Vendedor':'Administrador';
 const button=document.querySelector('.lg-user-button');if(!button)return;
 const avatar=button.querySelector('.lg-avatar');if(avatar)avatar.textContent=name.slice(0,1).toUpperCase();
 const label=button.querySelector('.lg-username');
 if(label){const small=document.createElement('small');small.textContent=role;label.replaceChildren(document.createTextNode(name),small);}
 button.setAttribute('aria-label',name+' · '+role+' · Menú de usuario');
 const title=document.querySelector('#lgUserPopup>strong');if(title)title.textContent=name+' · '+role;
}
function render (){if(cloudUser?.role==='sales'&&!sellerCanOpen(page))page=(cloudUser.modules??accountCatalogModules).find(id=>Object.hasOwn(pages,id))||'users';if(cloudReady&&cloudUser?.name&&Object.prototype.hasOwnProperty.call(pages,page)){try{localStorage.setItem('lotigest_last_page_v1:'+cloudUser.name.toLowerCase(),page);}catch{}}renderBase();cloudRenderAccountIdentity();if(cloudUser?.role!=='sales')return;document.querySelectorAll('[data-page]').forEach(el=>{if(!sellerCanOpen(el.dataset.page))el.style.setProperty('display','none','important');});document.querySelectorAll('[data-action]').forEach(el=>{if(!sellerCanUseAction(el.dataset.action))el.style.setProperty('display','none','important');});document.querySelectorAll('input[type=file],.leaflet-draw').forEach(el=>el.style.setProperty('display','none','important'));}
function sellerDashboard(){
 const stats=cloudUser.catalogStats??{lots:db.lots.length,available:db.lots.filter(l=>l.status==='available'&&!l.historyRequiresReview).length,review:db.lots.filter(l=>l.historyRequiresReview).length,residences:db.residences.length};
 return header('Panel de consulta','Accede a los módulos que te asignaron.')+`<div class="cards-four">${statCard('Terrenos',stats.lots,'map','blue','Catálogo')}${statCard('Disponibles',stats.available,'map','green','Estado actual')}${statCard('Por revisar',stats.review,'clock','amber','Pendientes de verificar')}${statCard('Residenciales',stats.residences,'home','blue','Proyectos')}</div><div class="card card-padding">${Object.entries(accountModules).filter(([module])=>module!=='dashboard'&&sellerCanOpen(module)).map(([module,label])=>'<button class="btn btn-outline" data-page="'+module+'">'+esc(label)+'</button>').join(' ')}</div>`;
}
function sellerHelpPage(){return header('Guía para el vendedor','Catálogo privado para consultar y presentar terrenos.')+'<div class="card card-padding"><ol><li>Selecciona la residencial y abre Mapa de solares.</li><li>Haz clic en un terreno para ver su código, bloque, número, área, varas cuadradas, cotas y precio.</li><li>Utiliza la ficha para mostrar esos datos al cliente. No se muestran nombres ni pagos de compradores.</li><li>Si el precio o el área dicen por confirmar, solicita su verificación al administrador.</li><li>Abre el programa e inicia sesión con internet una vez en este equipo para preparar la consulta sin red.</li></ol></div>';}
function accountModuleOptions(selected=[]){
 return Object.entries(accountModules).map(([key,label])=>'<label class="lg-module-option"><input type="checkbox" name="module" value="'+key+'" '+(selected.includes(key)?'checked':'')+'> '+esc(label)+'</label>').join('');
}
const showAccountPassword = '<label class="lg-show-account-password"><input type="checkbox" data-show-new-password> Mostrar contraseña</label>';
function resetAccountPasswordForm(form){
 form.reset();
 for(const field of form.querySelectorAll('[name=password],[name=confirm]'))field.type='password';
}
function accountCreationForm(){
 return '<section class="lg-user-access"><h3>Crear usuario</h3><form id="cloud-user-create"><label>Usuario<input name="name" autocomplete="off" required minlength="3" maxlength="40" pattern="[A-Za-z0-9][A-Za-z0-9_\\-]{2,39}"></label><label>Perfil<select name="role"><option value="sales">Usuario con permisos de consulta</option><option value="admin">Administrador · acceso completo</option></select></label><fieldset class="lg-module-options"><legend>Módulos permitidos</legend>'+accountModuleOptions(accountCatalogModules)+'</fieldset><label>Contraseña inicial <small data-password-min>Desde 6 caracteres</small><input name="password" type="password" minlength="6" maxlength="128" autocomplete="new-password" required></label><label>Confirmar contraseña<input name="confirm" type="password" minlength="6" maxlength="128" autocomplete="new-password" required></label>'+showAccountPassword+'<button class="btn btn-primary">Crear cuenta</button><p id="cloud-user-result" role="status"></p></form><h3>Administrar usuarios existentes</h3><button class="btn btn-outline" type="button" data-load-user-access>Ver usuarios</button><div id="lg-user-access-list"></div></section>';
}
document.addEventListener('change',event=>{
 const role=event.target;
 if(!role.matches?.('#cloud-user-create [name=role]'))return;
 const form=role.form,minimum=accountPasswordMinimum(role.value),modules=form.querySelector('fieldset');
 modules.hidden=modules.disabled=role.value==='admin';
 form.elements.password.minLength=form.elements.confirm.minLength=minimum;
 form.querySelector('[data-password-min]').textContent='Desde '+minimum+' caracteres';
});
function accountManagementFields(user){
 if(user.name===cloudUser.name)return '<p>Esta es tu cuenta. Usa Cambiar contraseña para modificar tu acceso.</p>';
 const name=esc(user.name),admin=user.role==='admin';
 return '<form data-edit-account-access data-username="'+name+'"><label>Perfil<select name="role"><option value="sales" '+(!admin?'selected':'')+'>Consulta</option><option value="admin" '+(admin?'selected':'')+'>Administrador</option></select></label><fieldset class="lg-module-options" '+(admin?'hidden disabled':'')+'><legend>Módulos permitidos</legend>'+accountModuleOptions(user.modules??accountCatalogModules)+'</fieldset><button class="btn btn-primary">Guardar cambios</button><p role="status"></p></form>'+
 '<form data-reset-account-password data-username="'+name+'"><p>La contraseña anterior no se puede mostrar. Puedes establecer una nueva.</p><label>Nueva contraseña (mínimo 6 caracteres)<input name="password" type="password" minlength="6" maxlength="128" autocomplete="new-password" required></label><label>Confirmar contraseña<input name="confirm" type="password" minlength="6" maxlength="128" autocomplete="new-password" required></label>'+showAccountPassword+'<button class="btn btn-outline">Restablecer contraseña</button><p role="status"></p></form>'+
 '<button type="button" class="btn btn-outline" data-disable-account="'+name+'">Eliminar usuario</button><p role="status" data-disable-status></p>';
}
document.addEventListener('change',event=>{
 const el=event.target;
 if(el.matches?.('[data-show-new-password]'))for(const field of el.form.querySelectorAll('[name=password],[name=confirm]'))field.type=el.checked?'text':'password';
 if(el.matches?.('[data-edit-account-access] [name=role]')){const modules=el.form.querySelector('fieldset');modules.hidden=modules.disabled=el.value==='admin';}
});
document.addEventListener('submit',async event=>{
 const form=event.target;if(!form.matches?.('[data-reset-account-password]')||cloudUser?.role!=='admin')return;
 event.preventDefault();const button=form.querySelector('button'),status=form.querySelector('[role=status]'),fields=new FormData(form),password=String(fields.get('password')||'');
 button.disabled=true;
 try{
  if(password.length<6||password.length>128||password!==fields.get('confirm'))throw Error('Usa de 6 a 128 caracteres y confirma la contraseña.');
  const salt=hex(crypto.getRandomValues(new Uint8Array(32))),credential=await derive(password,salt),token_hash=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(credential)));
  await cloudApi('users',{method:'PATCH',body:JSON.stringify({name:form.dataset.username,operation:'reset-password',salt,token_hash})});
  resetAccountPasswordForm(form);
  status.textContent='Contraseña restablecida. Se cerraron las sesiones en línea.';
 }catch(error){status.textContent=error.message;}finally{button.disabled=false;}
});
document.addEventListener('click',async event=>{
 const button=event.target.closest?.('[data-disable-account]');if(!button||cloudUser?.role!=='admin'||button.disabled)return;
 if(!confirm('¿Eliminar el acceso de '+button.dataset.disableAccount+'? Su historial se conservará.'))return;
 button.disabled=true;const status=button.parentElement.querySelector('[data-disable-status]');
 try{await cloudApi('users',{method:'DELETE',body:JSON.stringify({name:button.dataset.disableAccount})});button.closest('details').remove();}
 catch(error){status.textContent=error.message;button.disabled=false;}
});
async function loadAccountAccess(button,after=''){
 const list=document.getElementById('lg-user-access-list');
 if(!list||cloudUser?.role!=='admin')return;
 button.disabled=true;list.textContent='Cargando usuarios…';
 try{
  const data=await cloudApi('users'+(after?'?'+new URLSearchParams({after}):''));
  list.innerHTML=data.users.map(user=>'<details class="lg-user-access-item"><summary>'+esc(user.name)+' · '+(user.role==='admin'?'Administrador':'Consulta')+'</summary>'+
   accountManagementFields(user)+'</details>').join('')+
   (data.next?'<button class="btn btn-outline" type="button" data-load-user-access="'+esc(data.next)+'">Siguiente página</button>':'');
 }catch(error){list.textContent=error.message;}
 finally{button.disabled=false;}
}
document.addEventListener('click',event=>{
 const button=event.target.closest?.('[data-load-user-access]');
 if(button)void loadAccountAccess(button,button.dataset.loadUserAccess);
});
document.addEventListener('submit',async event=>{
 const form=event.target,creating=form.id==='cloud-user-create';
 if((!creating&&!form.hasAttribute('data-edit-account-access'))||cloudUser?.role!=='admin')return;
 event.preventDefault();
 const button=form.querySelector('button'),status=form.querySelector('[role=status]'),fields=new FormData(form);
 button.disabled=true;
 try{
  const modules=fields.getAll('module');
  if(creating){
   const name=String(fields.get('name')||'').trim().toLowerCase(),role=fields.get('role'),password=String(fields.get('password')||''),minimum=accountPasswordMinimum(role);
   if(password.length<minimum||password.length>128||password!==fields.get('confirm'))throw Error('Usa entre '+minimum+' y 128 caracteres y confirma la contraseña.');
   const salt=hex(crypto.getRandomValues(new Uint8Array(32))),credential=await derive(password,salt),token_hash=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(credential)));
   await cloudApi('users',{method:'POST',body:JSON.stringify({name,role,salt,token_hash,modules})});
   resetAccountPasswordForm(form);form.elements.role.dispatchEvent(new Event('change',{bubbles:true}));
   status.textContent='Cuenta creada. Ya puede iniciar sesión.';
   const list=document.getElementById('lg-user-access-list');
   if(list?.children.length)void loadAccountAccess(document.querySelector('[data-load-user-access]'));
  }else{
   await cloudApi('users',{method:'PATCH',body:JSON.stringify({name:form.dataset.username,operation:'edit',role:fields.get('role'),modules})});
   status.textContent='Cambios guardados. Se cerraron las sesiones en línea.';
  }
 }catch(error){status.textContent=error.message;}
 finally{button.disabled=false;}
});
function cloudPageContent(){
 if(cloudUser?.role==='sales'&&Object.hasOwn(accountModules,page)&&!accountCatalogModules.includes(page))
  return sellerModulePage(page);
 return pageContent();
}
function sellerModulePage(module){
 requestAnimationFrame(()=>{
  const view=document.querySelector('[data-account-module="'+module+'"]');
  if(view&&view.dataset.loaded!=='yes'){view.dataset.loaded='yes';void loadSellerModule(view,0);}
 });
 return header(accountModules[module],'Consulta autorizada para tu cuenta.')+'<div class="card card-padding" data-account-module="'+module+'" aria-live="polite">Cargando datos…</div>';
}
async function loadSellerModule(view,offset){
 const module=view.dataset.accountModule;
 try{
  const result=await cloudApi('module-view?'+new URLSearchParams({module,offset}));
  if(!view.isConnected)return;
  view.innerHTML=result.rows.length?'<div class="table-scroll"><table><thead><tr>'+result.headers.map(label=>'<th>'+esc(label)+'</th>').join('')+'</tr></thead><tbody>'+
   result.rows.map(row=>'<tr>'+row.map(value=>'<td>'+esc(String(value))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'<p>Sin registros disponibles.</p>';
  for(const [label,next] of [[offset?'Anterior':'',offset-100],[result.more?'Siguiente':'',offset+100]]){
   if(!label)continue;
   const button=document.createElement('button');button.type='button';button.className='btn btn-outline';button.textContent=label;
   button.onclick=()=>{for(const control of view.querySelectorAll('button'))control.disabled=true;void loadSellerModule(view,next);};view.append(button);
  }
 }catch(error){if(view.isConnected)view.textContent=error.message;}
}
document.addEventListener('click',e=>{if(cloudUser?.role!=='sales')return;const nav=e.target.closest('[data-page]'),action=e.target.closest('[data-action]');if(nav&&!sellerCanOpen(nav.dataset.page)||action&&!sellerCanUseAction(action.dataset.action)){e.preventDefault();e.stopImmediatePropagation();toast('Tu cuenta tiene acceso de consulta a los módulos asignados.','error');}},true);
document.addEventListener('submit',e=>{if(cloudUser?.role!=='sales'||['login-form','cloud-password-form'].includes(e.target.id))return;e.preventDefault();e.stopImmediatePropagation();toast('Solo un administrador puede modificar registros.','error');},true);

function editLot (id){baseEditLot(id);const form=$('#modal-form[data-form="lot"]');if(!form)return;const label=document.createElement('label');label.style.cssText='display:block;margin-top:14px';label.innerHTML='<input type="checkbox" name="areaVerified" '+(getLot(id)?.areaVerified===true?'checked':'')+'> Confirmo que el área ingresada coincide con la documentación del solar.';form.append(label);}

function ownershipPanel(){const rows=(db.ownershipStatements||[]).filter(s=>s.residenceId===residence().id);if(!rows.length)return '';return `<section class="card card-padding" style="margin-bottom:18px"><h2>Propietarios de los Excel</h2><p>Las fichas conservan la referencia del archivo y sus abonos. Los saldos documentados no sustituyen un saldo calculado con condiciones de venta verificadas.</p><div class="table-scroll"><table><thead><tr><th>Propietario</th><th>Bloque / solar</th><th>Asignación</th><th>Abonos</th><th>Ficha</th></tr></thead><tbody>${rows.map(s=>`<tr><td>${esc(s.clientName)}</td><td>${s.references.length?s.references.map(r=>esc(r.block+' / '+r.lot)).join('<br>'):esc(String(s.rawReference.block||'Sin bloque')+' / '+String(s.rawReference.lot||'Sin solar'))}</td><td>${s.references.length&&s.references.every(r=>r.lotId)?'Asignado':s.references.some(r=>r.lotId)?'Asignación parcial':'Revisar solar exacto'}</td><td>${s.paymentIds.length} movimientos</td><td><button class="btn btn-outline" data-action="owner-statement" data-id="${esc(s.id)}">Ver ficha y abonos</button></td></tr>`).join('')}</tbody></table></div></section>`;}
function ownershipLotInfo(l){if(!l.ownerClientId)return '';const c=getClient(l.ownerClientId),docs=(db.ownershipStatements||[]).filter(s=>(l.ownershipStatementIds||[]).includes(s.id));return `<section class="notice-card" style="margin-bottom:14px"><h3>Propietario registrado</h3><p><strong>${esc(c?.name||'Propietario por verificar')}</strong></p><p>Asignado desde su ficha Excel. Los abonos se conservan en el historial; no representan un cobro nuevo.</p>${docs.map(s=>`<button class="btn btn-outline" data-action="owner-statement" data-id="${esc(s.id)}">Ver ficha y ${s.paymentIds.length} movimientos</button>`).join(' ')}</section>`;}
function ownerStatement(id){const s=(db.ownershipStatements||[]).find(x=>x.id===id);if(!s)return;const rows=(db.historicalPayments||[]).filter(p=>s.paymentIds.includes(p.id)),open=s.references.filter(r=>!r.lotId),fields=open.length?open:[...(s.references.length?[]:[{block:'',lot:'',candidateLotIds:[]}])];showModal('Propietario · Ficha de Excel',`<h2>${esc(s.clientName)}</h2><p>Archivo: ${esc(s.sourceName)}</p><p>Referencia original: bloque ${esc(s.rawReference.block||'sin dato')} · solar ${esc(s.rawReference.lot||'sin dato')}.</p>${s.issues.map(i=>'<p class="notice-card">'+esc(i)+'</p>').join('')}<p>Prima documentada: ${s.documentedDownPaymentCents?money(s.documentedDownPaymentCents/100):'Sin monto válido'} · Saldo inicial documentado: ${s.documentedOpeningBalanceCents?money(s.documentedOpeningBalanceCents/100):'Sin monto válido'}. Estos valores no generan cuotas automáticamente.</p><ul>${s.references.map(r=>`<li>Etapa ${esc(r.stage||getLot(r.lotId)?.stage||'por confirmar')} · Bloque ${esc(r.block)} · Solar ${esc(r.lot)}: ${r.lotId?'asignado a '+esc(r.lotId):esc(r.issue||'Pendiente de confirmar')}</li>`).join('')}</ul><div class="table-scroll" style="max-height:260px"><table><thead><tr><th>Fila</th><th>Fecha</th><th>Tipo</th><th>Monto</th><th>Observaciones</th></tr></thead><tbody>${rows.map(p=>`<tr><td>${p.sourceWorkbookRow||p.sourceRow}</td><td>${p.date?fmtDate(p.date):esc(p.sourceRaw.date||'Sin fecha')}</td><td>${esc(p.type)}</td><td>${p.amountCents==null?esc(p.sourceRaw.amount??'Sin monto'):money(p.amountCents/100)}</td><td>${p.issues.filter(i=>!['source_needs_review','missing_lot','ambiguous_lot'].includes(i)).map(i=>esc(lotigestLedger.historyIssueLabels[i]||i)).join('; ')} <button class="btn btn-soft" data-action="ledger-row-edit" data-id="${esc(p.id)}">Revisar fila</button></td></tr>`).join('')}</tbody></table></div>${fields.length?`<h3>Confirmar solar exacto</h3><form id="owner-review-form"><input type="hidden" name="id" value="${esc(s.id)}">${fields.map((r,i)=>`<label style="display:block;margin:12px 0">Referencia ${esc(r.block+' '+r.lot)}<select name="lot${i}"><option value="">Dejar pendiente</option>${db.lots.filter(l=>l.residenceId===s.residenceId&&l.type!=='private'&&l.status!=='private').sort((a,b)=>Number((r.candidateLotIds||[]).includes(b.id))-Number((r.candidateLotIds||[]).includes(a.id))).map(l=>`<option value="${esc(l.id)}">${esc(l.id)} · Etapa ${esc(l.stage||'por confirmar')} · Bloque ${esc(l.block)} · Solar ${esc(l.sourceNumber||'')}</option>`).join('')}</select></label>`).join('')}<label><input type="checkbox" name="reviewed" required> Verifiqué el código del terreno en el plano y confirmo que pertenece a esta persona.</label><p id="owner-review-error" role="alert"></p></form>`:''}`,'<button class="btn btn-soft" data-action="close-modal">Cerrar</button>'+(fields.length?'<button class="btn btn-primary" form="owner-review-form" type="submit">Guardar asignación verificada</button>':''),true);}
function submitOwnerReview(form){try{const data=new FormData(form),next=JSON.parse(JSON.stringify(db)),s=next.ownershipStatements.find(s=>s.id===data.get('id'));if(!s||data.get('reviewed')!=='on')throw Error('Confirma la revisión del plano.');let refs=s.references.filter(r=>!r.lotId);if(!s.references.length){s.references.push({block:'',lot:'',candidateLotIds:[],lotId:null,issue:'Referencia original incompleta'});refs=s.references;}let count=0;const selected=new Set(s.references.filter(r=>r.lotId).map(r=>r.lotId));for(let i=0;i<refs.length;i++){const id=String(data.get('lot'+i)||'');if(!id)continue;if(selected.has(id))throw Error('Un mismo solar no puede asignarse dos veces.');selected.add(id);const l=next.lots.find(l=>l.id===id&&l.residenceId===s.residenceId),sale=l&&next.sales.find(v=>v.lotId===l.id);if(!l||!s.clientId||l.type==='private'||l.status==='private')throw Error('Selecciona un solar válido.');if(l.ownerClientId&&l.ownerClientId!==s.clientId||sale&&sale.clientId!==s.clientId)throw Error('El solar ya tiene otro propietario o una venta registrada.');refs[i].lotId=id;refs[i].confirmedAt=new Date().toISOString();refs[i].issue=null;l.ownerClientId=s.clientId;l.ownershipStatementIds=[...new Set([...(l.ownershipStatementIds||[]),s.id])];l.status='sold';l.historyRequiresReview=true;count++;}if(!count)throw Error('Selecciona al menos un terreno para confirmar.');cloudWrite(JSON.stringify(next));db=next;closeModal();render();toast('Propietario asignado. Los movimientos históricos se conservan sin duplicar cobros.');}catch(e){$('#owner-review-error').textContent=e.message;}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-action="owner-statement"]');if(b)ownerStatement(b.dataset.id);});
document.addEventListener('submit',e=>{if(e.target.id==='owner-review-form'){e.preventDefault();submitOwnerReview(e.target);}});
