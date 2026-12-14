import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setup,boot,until,saved,login} from './test-ui.mjs';

test('todos los paneles originales abren, la guía está disponible y Configuración explica el guardado real',async()=>{
 const server=await setup(),app=boot(server);try{await login(app,server);const panels=[...app.d.querySelectorAll('.nav-btn[data-page]')].map(x=>x.dataset.page);assert.ok(panels.includes('help'));for(const page of panels){app.click(`.nav-btn[data-page="${page}"]`);assert.ok(app.d.querySelector('.page-head')||(page==='contracts'&&app.d.querySelector('.ct-module .ct-table')&&app.d.querySelector('.ct-contract-actions')),page);}
 app.click('[data-page=settings]');assert.ok(!app.d.body.textContent.includes('Este prototipo guarda datos en el navegador utilizado'));assert.ok(app.d.body.textContent.includes('Cloudflare D1'));assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});

test('Contratos conserva el centro de importaciones en el menú dentro del panel',async()=>{
 const server=await setup(),app=boot(server);
 try{
  await login(app,server);
  app.click('.lg-nav [data-page=contracts]');
  assert.equal(app.d.querySelector('.lg-topbar [data-contract-intake-open],.lg-topbar [data-import-hub-open]'),null);
  const menu=app.d.querySelector('.ct-contract-actions');
  assert.equal(menu.open,false);
  app.click('.ct-contract-actions summary');
  app.click('.ct-contract-actions [data-import-hub-open]');
  assert.match(app.d.querySelector('#modal-root h2').textContent,/Centro de importaciones/);
  assert.equal(app.d.querySelector('[data-import-hub-mode=contracts]').getAttribute('aria-pressed'),'true');
  assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});
test('el icono junto al pato abre Nuevo contrato en un clic',async()=>{
 const server=await setup(),app=boot(server);
 try{
  await login(app,server);
  app.click('[data-page=observations]');
  const shortcut=app.d.querySelector('.lg-topbar [data-ct-new-contract]');
  assert.equal(shortcut.getAttribute('aria-label'),'Nuevo contrato');
  assert.ok(shortcut.nextElementSibling.matches('.ct-connection-duck'));
  shortcut.click();
  assert.equal(app.d.querySelector('.lg-nav [aria-current]')?.dataset.page||app.d.querySelector('.lg-nav .active')?.dataset.page,'contracts');
  assert.match(app.d.querySelector('#modal-root h2').textContent,/Nuevo contrato/);
  assert.ok(app.d.querySelector('#contract-intake-form'));
  assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});
test('crear usuario permite mostrar ambas contraseñas y reutilizar el nombre eliminado',async()=>{
 const server=await setup(),app=boot(server);
 try{
  await login(app,server);
  app.click('[data-page=users]');
  const form=app.d.querySelector('#cloud-user-create'),{name,password,confirm,role}=form.elements;
  const toggle=form.querySelector('[data-show-new-password]');
  const status=form.querySelector('[role=status]');
  name.value='CARINA-QA';
  assert.equal(name.validity.patternMismatch,false);
  name.value='cari na';
  assert.equal(name.validity.patternMismatch,true);
  password.value=confirm.value='Temporal-123';
  assert.equal(password.type,'password');
  toggle.click();
  assert.equal(password.type,'text');
  assert.equal(confirm.type,'text');
  toggle.click();
  assert.equal(password.type,'password');
  assert.equal(password.value,'Temporal-123');
  toggle.click();
  app.change('#cloud-user-create [name=role]','admin');
  assert.equal(role.value,'admin');
  app.submit('#cloud-user-create',{name:'CARINA-QA'});
  await until(()=>status.textContent.includes('Cuenta creada'),'crear administradora ficticia');
  assert.equal(toggle.checked,false);
  assert.equal(password.type,'password');
  assert.equal(confirm.type,'password');
  assert.equal(password.value,'');
  app.click('[data-load-user-access]');
  await until(()=>app.d.querySelector('[data-disable-account="carina-qa"]'),'cargar usuaria ficticia');
  app.w.confirm=()=>true;
  app.click('[data-disable-account="carina-qa"]');
  await until(()=>!app.d.querySelector('[data-disable-account="carina-qa"]'),'eliminar acceso');
  app.change('#cloud-user-create [name=role]','admin');
  app.submit('#cloud-user-create',{name:'Carina-QA',password:'Nueva-456',confirm:'Nueva-456'});
  await until(()=>status.textContent.includes('Cuenta creada')&&!name.value,'volver a crear con la contraseña nueva');
  assert.equal(server.db.db.prepare('SELECT role FROM users WHERE name=?').get('carina-qa').role,'admin');
  assert.deepEqual(server.errors,[]);
 }finally{app.close();server.db.db.close();}
});

test('Excel de primas y abonos incluye clientes sin pagos en la residencial activa',async()=>{
 const server=await setup();
 let app=boot(server);
 try{
  await login(app,server);
  const before=await server.read(),rid=before.state.currentResidence||before.state.residences[0].id;
  before.state.clients.push({id:'EXCEL-CLIENT-A',name:'CLIENTE SIN ABONOS',identity:'0801199900700',phone:'99999999',residenceId:rid});
  before.state.lots.push({id:'EXCEL-LOT-A',residenceId:rid,ownerClientId:'EXCEL-CLIENT-A',stage:'2',block:'Z',sourceNumber:'17',status:'sold',price:null,area:120});
  before.state.contractTexts??=[];before.state.contractTexts.push({id:'EXCEL-DOC-A',lotId:'EXCEL-LOT-A',clientId:'EXCEL-CLIENT-A',residenceId:rid,status:'pending-sale',format:'manual',title:'CONTRATO FICTICIO',pages:[],structured:{price:10000,down:1000,months:12}});
  const write=await server.write({state:before.state,revision:before.revision,mutation:crypto.randomUUID()});
  assert.equal(write.status,200,'Guardar el cliente ficticio de la prueba');
  app.close();app=boot(server);
  await until(()=>app.d.querySelector('[data-page=collections]'),'iniciar LOTIGEST');
  app.click('[data-page=collections]');
  app.click('[data-action=payments-excel]');
  const prompt=app.d.querySelector('#excel-download-ready');
  assert.ok(prompt,'Debe ofrecerse un Excel aun sin primas ni abonos');
  assert.match(prompt.textContent,/filas de clientes\/solares y 0 movimientos/);
  assert.ok(prompt.querySelector('a[download$=".xlsx"]'));
 }finally{app.close();}
});

test('el acceso histórico de Contratos utiliza el nuevo buscador de abonos',async()=>{
 const server=await setup(),app=boot(server);
 try{
  await login(app,server);
  app.click('[data-page=contracts]');
  app.click('[data-action=manual-history-picker]');
  assert.ok(app.d.querySelector('.lg-payment-modern'),'la ventana histórica debe utilizar el estilo nuevo');
  assert.ok(app.d.querySelector('#manual-history-search'),'la búsqueda sigue disponible');
  assert.ok(app.d.querySelector('.lg-payment-modern .pm-picker-results'),'se muestran las fichas históricas');
  assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});


test('calendario histórico permite ver y seleccionar meses de 2024 aunque no existan cuotas contratadas',async()=>{
 const server=await setup();let app=boot(server);
 try{
  await login(app,server);
  const snapshot=await server.read(),rid=snapshot.state.currentResidence||snapshot.state.residences[0].id;
  snapshot.state.clients.push({id:'HIST-CAL-CLIENT',name:'CLIENTE PRUEBA CALENDARIO',identity:'0801199900311'});
  snapshot.state.lots.push({id:'HIST-CAL-SOLAR',residenceId:rid,stage:'1',block:'F',sourceNumber:'2',
   area:154,price:50000,status:'sold',ownerClientId:'HIST-CAL-CLIENT'});
  // Use a verified imported receipt, not an owner-payment statement: the latter
  // intentionally routes to the separate owner-abono form.
  snapshot.state.historicalContracts??=[];snapshot.state.historicalPayments??=[];
  snapshot.state.historicalContracts.push({id:'HIST-CAL-CONTRACT',clientId:'HIST-CAL-CLIENT',residenceId:rid,status:'needs-terms',paymentIds:['HIST-CAL-PAGO'],references:[{lotId:'HIST-CAL-SOLAR',stage:1,block:'F',lot:'2'}]});
  snapshot.state.historicalPayments.push({id:'HIST-CAL-PAGO',contractId:'HIST-CAL-CONTRACT',clientId:'HIST-CAL-CLIENT',residenceId:rid,lotId:'HIST-CAL-SOLAR',date:'2024-02-18',period:'2024-02',type:'ABONO',amountCents:250000,issues:[],references:[{lotId:'HIST-CAL-SOLAR',stage:1,block:'F',lot:'2'}]});
  const write=await server.write({state:snapshot.state,revision:snapshot.revision,mutation:crypto.randomUUID()});
  assert.equal(write.status,200,'El historial de prueba se guarda sin afectar otros datos');
  app.close();app=boot(server);
  await until(()=>app.d.querySelector('[data-page=contracts]'),'reinicio');
  app.click('[data-page=contracts]');
  app.click('[data-action=manual-history-picker]');
  app.input('#manual-history-search','CLIENTE PRUEBA CALENDARIO');
  app.click('[data-action=manual-history-person]');
  assert.ok(app.d.querySelector('#manual-history-form'),'Abrir registro histórico');
  assert.equal(app.d.querySelectorAll('#pm-history-calendar-body [data-pm-historical-month]').length,12);
  app.change('#manual-history-form [name=date]','2024-03-17');
  assert.equal(app.d.querySelector('#manual-history-form [name=period]').value,'2024-03','La fecha de un abono atrasado propone su mes');
  assert.equal(app.d.querySelector('[data-pm-historical-month="2024-03"]').getAttribute('aria-pressed'),'true');
  app.change('#pm-history-year-select','2024');
  assert.equal(app.d.querySelectorAll('#pm-history-calendar-body [data-pm-historical-month]').length,12);
  const feb=app.d.querySelector('[data-pm-historical-month="2024-02"]');
  assert.ok(feb.classList.contains('paid'),'Febrero registra abono asociado');
  const historyTable=app.d.querySelector('.pm-reconcile-table');
  assert.ok(historyTable,'se muestra el detalle de cliente, solar, fecha y monto');
  assert.match(historyTable.textContent,/2024-02-18/);
  assert.match(historyTable.textContent,/Etapa 1/);
  assert.match(historyTable.textContent,/2,500/);
  assert.match(historyTable.textContent,/2024-02/);
  const jan=app.d.querySelector('[data-pm-historical-month="2024-01"]');
  assert.ok(jan.classList.contains('none'),'Enero sin contrato no debe figurar como pagado ni en mora');
  feb.click();
  assert.equal(app.d.querySelector('#manual-history-form [name=period]').value,'2024-02');
  assert.equal(app.d.querySelector('[data-pm-historical-month="2024-02"]').getAttribute('aria-pressed'),'true');
  app.change('#manual-history-form [name=date]','2024-04-10');
  assert.equal(app.d.querySelector('#manual-history-form [name=period]').value,'2024-02','La corrección manual prevalece sobre la fecha');
  app.click('[data-pm-history-type="PRIMA"]');
  assert.equal(app.d.querySelector('#manual-history-form [name=period]').value,'','La prima no se declara cuota');
  app.click('[data-pm-history-type="ABONO"]');
  assert.equal(app.d.querySelector('#manual-history-form [name=period]').value,'2024-04','Al volver a Abono propone el mes de la fecha');
  assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});


test('abonos históricos importados se consultan por cliente y solar aunque no se seleccionen casillas',async()=>{
 const server=await setup();let app=boot(server);
 try{
  await login(app,server);
  const record=await server.read(),rid=record.state.currentResidence||record.state.residences[0].id;
  const clientId='HIST-ALL-CLIENT',ids=['HIST-ALL-L1','HIST-ALL-L2'];
  record.state.clients.push({id:clientId,name:'CLIENTE CON DOS SOLARES',identity:'0801199999998'});
  for(let n=0;n<2;n++)record.state.lots.push({
    id:ids[n],residenceId:rid,stage:1,block:'Z',sourceNumber:String(n+1),
    status:'sold',ownerClientId:clientId,area:170,price:50000
  });
  record.state.historicalPayments??=[];record.state.historicalContracts??=[];
  record.state.historicalContracts.push({id:'HC-AUTOMATIC-1',residenceId:rid,clientId,clientName:'CLIENTE CON DOS SOLARES',block:'Z',lot:'1',stage:1,externalId:null,paymentIds:['HP-AUTOMATIC-1'],status:'needs-terms',references:[{stage:1,block:'Z',lot:'1',lotId:ids[0]}]});
  record.state.historicalPayments.push({
    id:'HP-AUTOMATIC-1',contractId:'HC-AUTOMATIC-1',residenceId:rid,clientId,
    clientName:'CLIENTE CON DOS SOLARES',stage:1,block:'Z',lot:'1',lotId:ids[0],
    date:'2024-06-20',amountCents:150000,type:'ABONO',issues:[],
    references:[{stage:1,block:'Z',lot:'1',lotId:ids[0],candidateLotIds:[ids[0]]}]
  });
  const response=await server.write({state:record.state,revision:record.revision,mutation:crypto.randomUUID()});
  assert.equal(response.status,200);
  app.close();app=boot(server);
  await until(()=>app.d.querySelector('[data-page=contracts]'),'recuperar clientes');
  app.click('[data-page=contracts]');app.click('[data-action=manual-history-picker]');
  app.input('#manual-history-search','CLIENTE CON DOS SOLARES');
  app.click('[data-action=manual-history-person]');
  assert.ok(app.d.querySelector('#manual-history-form'));
  assert.equal(app.d.querySelectorAll('#manual-history-form [data-manual-lot]:checked').length,0,'no seleccionar automáticamente solares para cobrar');
  app.change('#pm-history-year-select','2024');
  const details=app.d.querySelector('.pm-reconcile-table').textContent;
  assert.match(details,/2024-06-20/);assert.match(details,/1,500/);
  assert.match(details,/Sin confirmar/);
  assert.ok(app.d.querySelector('[data-action="ledger-row-edit"][data-id="HP-AUTOMATIC-1"]'),'permite verificar la cuota real');
  assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});

test('recorrido cliente, terreno, venta crédito, abono, recibo histórico y finanzas se recupera al reabrir',async()=>{
 const server=await setup();let app=boot(server);try{
 await login(app,server);app.click('[data-page=clients]');app.click('[data-action=new-client]');app.submit('#modal-form',{name:'CLIENTE AUDITORIA',identity:'0801199900001',phone:'99999999'});await saved(app);
 const client=(await server.read()).state.clients[0];app.click('[data-page=lots]');app.click('[data-action=new-lot]');app.submit('#modal-form',{id:'AUD-001',block:'AUD',areaMode:'manual',area:'250',price:'100000',status:'available'});await saved(app);assert.ok((await server.read()).state.lots.some(l=>l.id==='AUD-001'));
 app.click('[data-page=sales]');app.click('[data-action=new-sale]');app.submit('#modal-form',{clientId:client.id,lotId:'AUD-001',type:'credit',downPayment:'10000',months:'12',date:'2026-01-15'});await saved(app);let data=(await server.read()).state;assert.equal(data.sales.length,1);assert.equal(data.payments[0].amount,10000);const sale=data.sales[0];
 app.click('[data-page=payments]');app.click('[data-action=payment-options]');assert.ok(app.d.querySelector('.lg-payment-modern'));if(app.d.querySelector('#owner-payment-search')){app.input('#owner-payment-search','CLIENTE AUDITORIA');app.click('[data-action=owner-payment-person]');}assert.ok(app.d.querySelector('#multi-payment-form'));
 const ref=app.d.querySelector('#multi-payment-form [name="receiptRef"]');
 assert.ok(ref,'Debe existir correlativo de pago debajo del monto');
 assert.ok(ref.required,'El correlativo es obligatorio');
 assert.ok(ref.closest('.pm-correlativo-field'),'Conserva el diseño rojo');
 assert.ok(ref.closest('.pm-fields')?.querySelector('#pm-amount-slot + .pm-correlativo-field'),'Correlativo inmediatamente debajo del monto verde');
 app.input('#multi-payment-form [name="receiptRef"]','00006159');
 assert.match(ref.closest('label').textContent,/6159/);

 const ocrTrigger=app.d.querySelector('.lg-payment-modern .modal-footer [data-pm-ocr-toggle]');
 const ocrPanel=app.d.querySelector('#multi-payment-form #pm-ocr-panel');
 assert.ok(ocrTrigger,'El escáner OCR debe aparecer abajo, junto a los botones del abono');
 assert.ok(ocrPanel?.hidden,'El panel OCR debe permanecer oculto mientras no se solicite');
 assert.equal(app.d.querySelector('#multi-payment-form > fieldset'),null,'El OCR no debe ocupar espacio arriba');
 assert.equal(ocrPanel.querySelectorAll('[data-paper-ocr-photo]').length,2,'Cámara y galería siguen disponibles');
 app.click('[data-pm-ocr-toggle]');assert.equal(ocrPanel.hidden,false,'Al pulsar se abre el OCR');
 app.click('[data-pm-ocr-close]');assert.equal(ocrPanel.hidden,true,'Se puede cerrar sin guardar');
 app.click(`[data-action=multi-payment-add][data-id="${sale.id}"]`);
 const amount=app.d.querySelector('#pm-amount-slot input');assert.ok(amount);
 assert.equal(amount.dataset.pmCurrency,'true');
 app.input('#pm-amount-slot input','10000');
 assert.equal(amount.value,'10,000');
 assert.equal(app.d.querySelector('#pm-amount-slot [data-payment-amount]').value,'10000');
 assert.equal(app.d.querySelectorAll('#pm-calendar-body .pm-month').length,12);app.click('[data-pm-method="Transferencia"]');assert.equal(app.d.querySelector('#multi-payment-form [name=method]').value,'Transferencia');app.input('#pm-amount-slot input','5000');assert.equal(amount.value,'5,000');app.submit('#multi-payment-form',{date:'2026-11-17',concept:'Abono de prueba',receiptRef:'00006159'});assert.ok(app.d.querySelector('.lg-partial-dialog'));app.click('[data-partial-apply]');await saved(app);data=(await server.read()).state;assert.equal(data.payments.length,2);const receipt=data.payments.find(p=>p.amount===5000).receiptInfo;assert.ok(receipt);assert.ok(app.d.querySelector('.modal-cover'));assert.match(data.payments.find(p=>p.amount===5000).verifyToken,/^[a-f0-9]{32}$/);assert.ok(app.d.querySelector('.lg-receipt-saved'));assert.ok(app.d.querySelector('[data-lg-print-receipt]'));assert.ok(app.d.querySelector('[data-lg-saved-share]'));assert.ok(app.d.querySelector('[data-lg-saved-next]'));
 app.click('[data-action=close-modal]');app.click('[data-page=payments]');app.click('[data-action=payment-options]');if(app.d.querySelector('#owner-payment-search')){app.input('#owner-payment-search','CLIENTE AUDITORIA');app.click('[data-action=owner-payment-person]');}app.click(`[data-action=multi-payment-add][data-id="${sale.id}"]`);app.input('#multi-payment-form [name="receiptRef"]','00006159');assert.match(app.d.querySelector('[data-correlativo-message]').textContent,/ya está registrado/i);app.input('#multi-payment-form [name="receiptRef"]','00006160');app.input('#pm-amount-slot input','1000000');app.submit('#multi-payment-form',{date:'2026-11-17',receiptRef:'00006160'});assert.ok(app.d.querySelector('#multi-payment-error').textContent.includes('saldo'));app.input('#pm-amount-slot input','1000');app.submit('#multi-payment-form',{date:'2026-11-17',receiptRef:'00006160'});assert.ok(app.d.querySelector('.lg-partial-dialog'));app.click('[data-partial-apply]');await saved(app);assert.equal((await server.read()).state.payments.length,3);assert.deepEqual((await server.read()).state.payments.find(p=>p.amount===5000).receiptInfo,receipt);
 app.click('[data-action=close-modal]');app.click('[data-page=finance]');app.click('[data-action=finance-expense]');app.submit('#finance-entry-form',{date:'2026-11-17',amount:'100',description:'COMBUSTIBLE PRUEBA'});await saved(app);assert.equal((await server.read()).state.cashEntries[0].amount,100);
 const cache=app.cache();app.close();app=boot(server,cache);await until(()=>app.d.querySelector('[data-page=clients]'),'sesión restaurada');app.click('[data-page=clients]');assert.ok(app.d.body.textContent.includes('CLIENTE AUDITORIA'));data=(await server.read()).state;assert.equal(data.sales[0].id,sale.id);assert.deepEqual(data.payments.find(p=>p.amount===5000).receiptInfo,receipt);assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});
test('un cambio sin red se conserva, cambios independientes se concilian y cambios sobre el mismo registro requieren recuperación',async()=>{
 const server=await setup();let app=boot(server);try{await login(app,server);server.offline=true;app.click('[data-page=clients]');app.click('[data-action=new-client]');app.submit('#modal-form',{name:'PENDIENTE SIN RED',identity:'0801199900002',phone:'99999998'});await until(()=>app.d.querySelector('#lotigest-cloud-status')?.textContent.includes('SIN RED'),'pendiente');const cache=app.cache();app.close();server.offline=false;app=boot(server,cache);await saved(app);assert.ok((await server.read()).state.clients.some(c=>c.name==='PENDIENTE SIN RED'));
 const before=await server.read(),next=structuredClone(before.state);next.company.name='CAMBIO DE OTRA SESION';assert.equal((await server.write({state:next,revision:before.revision,mutation:crypto.randomUUID()})).status,200);
 app.click('[data-page=clients]');app.click('[data-action=new-client]');app.submit('#modal-form',{name:'CAMBIO EN CONFLICTO',identity:'0801199900003',phone:'99999997'});await saved(app);const merged=(await server.read()).state;assert.equal(merged.company.name,'CAMBIO DE OTRA SESION');assert.ok(merged.clients.some(c=>c.name==='CAMBIO EN CONFLICTO'),'el cliente y el cambio independiente de empresa se conservan');
 const conflictBase=await server.read(),remote=structuredClone(conflictBase.state);const target=remote.clients.find(c=>c.name==='CAMBIO EN CONFLICTO');target.name='CLIENTE EDITADO EN SERVIDOR';assert.equal((await server.write({state:remote,revision:conflictBase.revision,mutation:crypto.randomUUID()})).status,200);
 app.click('[data-page=clients]');app.click('[data-action=edit-client][data-id="'+target.id+'"]');app.submit('#modal-form',{name:'CLIENTE EDITADO LOCALMENTE'});
 await until(()=>app.d.querySelector('#lotigest-cloud-status')?.textContent.includes('Coinciden cambios'),'conflicto sobre el mismo cliente');app.w.confirm=()=>true;const load=[...app.d.querySelectorAll('#lotigest-cloud-status button')].find(x=>x.textContent==='Usar datos del servidor');assert.ok(load);load.click();await saved(app);assert.equal((await server.read()).state.company.name,'CAMBIO DE OTRA SESION');assert.ok(!JSON.parse(app.cache()).latest.includes('CLIENTE EDITADO LOCALMENTE'));assert.ok(JSON.parse(app.cache()).latest.includes('CLIENTE EDITADO EN SERVIDOR'));app.click('[data-page=clients]');assert.ok(!app.d.body.textContent.includes('CLIENTE EDITADO LOCALMENTE'));assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});
test('apartado se convierte desde Contratos conservando el cliente y bloquea otra compra del mismo terreno',async()=>{
 const server=await setup();let app=boot(server);try{await login(app,server);
 app.click('[data-page=clients]');app.click('[data-action=new-client]');app.submit('#modal-form',{name:'CLIENTE APARTADO',identity:'0801199900004',phone:'99999994'});await saved(app);
 app.click('[data-page=lots]');app.click('[data-action=new-lot]');app.submit('#modal-form',{id:'AUD-RES',block:'AUD',areaMode:'manual',area:'200',price:'80000',status:'available'});await saved(app);
 app.click('[data-action=solar-open][data-id="AUD-RES"]');app.input('#solar-client-search','CLIENTE APARTADO');app.click('[data-action=solar-choose-client]');app.change('#solar-operation','reserve');const month=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Tegucigalpa'}).format(new Date()).slice(0,7);app.submit('#solar-form',{reserveMonth:month});await saved(app);
 let data=(await server.read()).state;assert.equal(data.reservations[0].status,'active');assert.equal(data.lots.find(l=>l.id==='AUD-RES').status,'reserved');const clientId=data.reservations[0].clientId;
 const current=await server.read();Object.assign(current.state.lots.find(l=>l.id==='AUD-RES'),{stage:1,sourceNumber:'91'});assert.equal((await server.write({state:current.state,revision:current.revision,mutation:crypto.randomUUID()})).status,200);app.close();app=boot(server);await login(app,server);
 app.click('[data-page=contracts]');app.click('[data-contract-intake-open]');await until(()=>app.d.querySelector('.cq-form'),'contrato manual');
 app.input('#contract-intake-client-search','CLIENTE APARTADO');await until(()=>app.d.querySelector('[data-contract-client-pick="'+clientId+'"]'),'titular del apartado');app.click('[data-contract-client-pick="'+clientId+'"]');await until(()=>app.d.querySelector('.cq-form'),'cliente seleccionado');
 app.click('[data-cq-mobile-nav=next]');
 assert.equal(app.d.querySelector('[name=lotId]').value,'AUD-RES');
 app.input('[name=solarPrice_0]','80000');app.input('[name=down]','5000');app.input('[name=solarPrice_0]','80000');app.input('[name=down]','5000');app.input('[name=months]','24');app.click('[data-cq-mobile-nav=next]');app.change('[name=date]','2026-11-17');app.change('[name=firstDueDate]','2026-12-17');app.click('[data-cq-mobile-nav=next]');app.d.querySelector('[name=primaPaid]').checked=false;await new Promise(resolve=>setTimeout(resolve,0));app.d.querySelector('#cq-reviewed').checked=true;app.submit('#contract-intake-form');
 await until(async()=>((await server.read()).state.contractTexts||[]).some(d=>d.lotId==='AUD-RES'),'ficha del apartado guardada');await saved(app);data=(await server.read()).state;assert.equal(data.reservations[0].status,'converted');assert.equal(data.sales.length,1);assert.equal(data.payments.length,0);
 const doc=data.contractTexts.find(d=>d.lotId==='AUD-RES');assert.equal(doc.clientId,clientId);assert.equal(doc.status,'active');await until(async()=>((await server.read()).state.sales||[]).some(s=>s.lotId==='AUD-RES'),'apartado convertido');await saved(app);data=(await server.read()).state;assert.equal(data.reservations[0].status,'converted');assert.equal(data.reservations[0].saleId,data.sales[0].id);assert.equal(data.sales[0].clientId,clientId);assert.equal(data.payments.length,0);assert.equal(data.lots.find(l=>l.id==='AUD-RES').status,'sold');
 app.click('[data-page=lots]');app.input('.workspace-inner input[data-filter="search"]','AUD-RES');app.click('[data-action=solar-open][data-id="AUD-RES"]');assert.ok(app.d.body.textContent.includes('Comprador:'));assert.equal(app.d.querySelector('#solar-form').dataset.canOperate,'no');assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});
test('contratos conserva el texto revisado sin fotos y muestra nombres como texto seguro',async()=>{
 const server=await setup(),app=boot(server);try{await login(app,server);app.click('[data-page=clients]');app.click('[data-action=new-client]');app.submit('#modal-form',{name:'CLIENTE <img src=x onerror=alert(1)>',identity:'0801199900005',phone:'99999995'});await saved(app);assert.equal(app.d.querySelector('img[src=x]'),null);
 app.click('[data-page=contracts]');app.click('[data-action=contract-scan-choose]');app.click('[data-action=contract-scan]');app.input('[data-contract-text="0"]','Texto revisado de un contrato ficticio. Lote 10, bloque A.');app.submit('#contract-scan-form',{title:'CONTRATO DE PRUEBA'});await saved(app);const doc=(await server.read()).state.contractTexts[0];assert.equal(doc.format,'text-only');assert.equal(doc.pages.length,1);assert.ok(doc.pages[0].text.includes('CONTRATO FICTICIO'));assert.ok(!JSON.stringify(doc).includes('data:image'));assert.equal(app.d.querySelector('img[src=x]'),null);assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});
test('la copia local no triplica los datos y conserva una recuperación si otra pestaña sustituye cambios pendientes',async()=>{
 const server=await setup(),app=boot(server);try{await login(app,server);let cache=JSON.parse(app.cache());assert.equal(cache.cacheVersion,3);assert.equal(cache.confirmed,true);assert.equal(cache.pending,null);assert.ok(app.cache().length<cache.latest.length*1.8+1000);
 server.offline=true;app.click('[data-page=clients]');app.click('[data-action=new-client]');app.submit('#modal-form',{name:'MI COPIA PENDIENTE',identity:'0801199900006',phone:'99999996'});await until(()=>app.d.querySelector('#lotigest-cloud-status')?.textContent.includes('SIN RED'),'sin red');cache=JSON.parse(app.cache());const other={...cache,latest:JSON.stringify({...JSON.parse(cache.latest),clients:[]})};app.w.localStorage.setItem('lotigest_d1_pending_v1',JSON.stringify(other));app.w.dispatchEvent(new app.w.StorageEvent('storage',{key:'lotigest_d1_pending_v1',newValue:JSON.stringify(other)}));
 const recovery=Object.keys(app.w.localStorage).find(k=>k.startsWith('lotigest_d1_pending_v1_recovery_'));assert.ok(recovery);assert.ok(JSON.parse(app.w.localStorage.getItem(recovery)).latest.includes('MI COPIA PENDIENTE'));app.click('[data-page=backup]');app.click('#cloud-recovery-copies');assert.ok(app.d.querySelector('[data-recovery-index="0"]'));assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});
test('al volver a entrar se conserva el módulo seleccionado, sin regresar al panel principal',async()=>{
 const server=await setup();let app=boot(server);
 try{
  await login(app,server);
  app.click('[data-page=payments]');
  const remembered=app.w.localStorage.getItem('lotigest_last_page_v1:admin');
  assert.equal(remembered,'payments');
  const cache=app.cache();
  app.close();
  app=boot(server,cache,{'lotigest_last_page_v1:admin':remembered});
  await until(()=>app.d.querySelector('.nav-btn.active')?.dataset.page==='payments','volver al módulo de pagos');
  assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});

test('el guardado automático mantiene cerrado el detalle y muestra el estado real de sincronización',async()=>{
 const server=await setup(),app=boot(server);
 try{
  await login(app,server);
  const notice=app.d.querySelector('#lotigest-cloud-status'),indicator=app.d.querySelector('#lotigest-sync-indicator');
  assert.equal(notice.hidden,true);
  assert.equal(indicator.hidden,false);
  await until(()=>indicator.dataset.state==='synced','indicador confirma datos en la nube');
  assert.match(indicator.textContent,/Al día/);
  assert.equal(indicator.getAttribute('aria-expanded'),'false');
  app.click('[data-page=clients]');
  const currentIndicator=()=>app.d.querySelector('#lotigest-sync-indicator');
  currentIndicator().click();assert.equal(notice.hidden,false);
  assert.doesNotMatch(notice.textContent,/Actualizar datos/);
  const writes=server.writes;
  app.click('[data-action=new-client]');
  app.submit('#modal-form',{name:'CLIENTE GUARDADO AUTOMÁTICO',identity:'0801199901260',phone:'99999999'});
  assert.equal(notice.hidden,true,'el detalle se cierra al registrar un cambio');
  await saved(app);
  assert.equal(notice.hidden,true,'el guardado confirmado no reabre el detalle');
  assert.equal(currentIndicator().getAttribute('aria-expanded'),'false');
  assert.match(currentIndicator().textContent,/Al día/);
  assert.equal(server.writes,writes+1);
  assert.ok((await server.read()).state.clients.some(c=>c.name==='CLIENTE GUARDADO AUTOMÁTICO'));
  currentIndicator().click();
  assert.match(notice.textContent,/sincronización es automática/i);
  assert.doesNotMatch(notice.textContent,/Actualizar datos|Cloudflare D1|revisión/);
  currentIndicator().click();assert.equal(notice.hidden,true);
  assert.ok(app.d.querySelector('[data-action="cloud-manual-update"]'));
  assert.equal(app.d.querySelector('#lotigest-update-checker'),null);
  assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});
test('reapertura sin internet exige la contraseña y sincroniza al recibir el evento online',async()=>{
 const server=await setup();let app=boot(server);try{await login(app,server);const cache=app.cache(),profile=app.w.localStorage.getItem('lotigest_offline_profile_v1');assert.ok(profile);app.close();server.offline=true;app=boot(server,cache,{'lotigest_offline_profile_v1':profile});
 app.submit('#login-form',{user:'admin',password:'contraseña incorrecta'});await until(()=>app.d.querySelector('#lotigest-cloud-status')?.textContent.includes('contraseña incorrectos'),'rechazo de contraseña offline');assert.ok(app.d.querySelector('#login-form'));
 app.submit('#login-form',{user:'admin',password:server.pass});await until(()=>app.d.querySelector('[data-page=clients]'),'sesión sin red');app.click('[data-page=clients]');app.click('[data-action=new-client]');app.submit('#modal-form',{name:'CREADO DESDE ARRANQUE OFFLINE',identity:'0801199900007',phone:'99999997'});await until(()=>app.cache()?.includes('CREADO DESDE ARRANQUE OFFLINE'),'copia offline conservada');server.offline=false;app.w.dispatchEvent(new app.w.Event('online'));await saved(app);assert.ok((await server.read()).state.clients.some(c=>c.name==='CREADO DESDE ARRANQUE OFFLINE'));assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});
test('documento PDF queda en la cola local sin red y se sube antes de confirmar el estado',async()=>{
 const server=await setup(),app=boot(server);try{await login(app,server);server.offline=true;const bytes='%PDF-1.4\nDOCUMENTO FICTICIO OFFLINE',file=new Blob([bytes],{type:'application/pdf'});await app.w.lotigestFiles.queue('PDF-OFFLINE-TEST',file);assert.equal((await app.w.lotigestFiles.pending()).length,1);assert.equal(await (await app.w.lotigestFiles.get('PDF-OFFLINE-TEST')).text(),bytes);
 server.offline=false;app.w.dispatchEvent(new app.w.Event('online'));await until(async()=>!(await app.w.lotigestFiles.pending()).length,'subida de PDF');const result=await server.env.LOTIGEST_DB.prepare('SELECT size FROM app_files WHERE key=?').bind('PDF-OFFLINE-TEST').first();assert.equal(result.size,new TextEncoder().encode(bytes).length);assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});
test('una copia local dañada no se sobrescribe silenciosamente y permite recuperar explícitamente el servidor',async()=>{
 const server=await setup();let app=boot(server);try{await login(app,server);app.close();const corrupt='{COPY-INCOMPLETA';app=boot(server,corrupt);await until(()=>app.d.querySelector('#lotigest-cloud-status')?.textContent.includes('se conservó intacta'),'copia dañada detectada');assert.equal(app.cache(),corrupt);app.w.confirm=()=>true;const recover=[...app.d.querySelectorAll('#lotigest-cloud-status button')].find(b=>b.textContent==='Recuperar del servidor');assert.ok(recover);recover.click();await saved(app);assert.notEqual(app.cache(),corrupt);assert.deepEqual(server.errors,[]);}finally{app.close();}
});
test('el panel de cobros importa el formato de ocho columnas, conserva historial y permite completar condiciones reales',async()=>{
 const server=await setup(),app=boot(server);try{await login(app,server);app.click('[data-page=lots]');app.click('[data-action=new-lot]');app.submit('#modal-form',{id:'IMPORT-1',block:'A',areaMode:'manual',area:'154',price:'50000',status:'available'});await saved(app);
 // The unique code is used explicitly during reconciliation; imported history never guesses a sale.
 app.click('[data-page=collections]');app.click('[data-page=payments]');app.click('[data-import-hub-open]');app.click('[data-import-hub-mode=payments]');const csv='CLIENTE;BLOQUE;SOLAR;FECHA DE PAGO;MONTO (L);TIPO DE PAGO;ESTADO;ID CONTRATO\nCLIENTE DEL EXCEL;A;1;15/01/2024;10000;PRIMA;ASIGNADO;123\nCLIENTE DEL EXCEL;A;1;15/02/2024;5000;ABONO;ASIGNADO;123';const file={name:'pagos.csv',size:csv.length,text:async()=>csv};const input=app.d.querySelector('#import-hub-file');Object.defineProperty(input,'files',{value:[file]});input.dispatchEvent(new app.w.Event('change',{bubbles:true}));await until(()=>!app.d.querySelector('#ledger-confirm').disabled,'vista previa');app.click('#ledger-confirm');await saved(app);let data=(await server.read()).state;assert.equal(data.historicalPayments.length,2);assert.equal(data.payments.length,0);assert.equal(data.historicalContracts.length,1);
 app.click('[data-page=collections]');assert.doesNotMatch(app.d.querySelector('.cc-list').textContent,/CLIENTE DEL EXCEL/);
 app.click('[data-page=contracts]');app.click('[data-action=ledger-review]');assert.ok(app.d.querySelector('#ledger-review-root').textContent.includes('CLIENTE DEL EXCEL'));app.input('#ledger-search','NO EXISTE');assert.doesNotMatch(app.d.querySelector('#ledger-review-root tbody').textContent,/CLIENTE DEL EXCEL/);app.input('#ledger-search','CLIENTE DEL EXCEL');assert.match(app.d.querySelector('#ledger-review-root tbody').textContent,/CLIENTE DEL EXCEL/);app.click('#ledger-review-root [data-action=ledger-contract]');app.submit('#ledger-contract-form',{lotId:'IMPORT-1',type:'credit',price:'50000',downPayment:'10000',months:'12',date:'2024-01-15',firstDueDate:'2024-02-15'});app.d.querySelector('#ledger-contract-form [name=reviewed]').checked=true;app.submit('#ledger-contract-form');await saved(app);data=(await server.read()).state;assert.equal(data.sales.length,1);assert.equal(data.payments.length,2);assert.ok(data.payments.every(p=>p.receiptInfo));assert.ok(data.historicalPayments.every(p=>p.postedPaymentId));assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});
test('el vendedor ve el catálogo y la ficha sin poder abrir altas ni cobros',async()=>{
 const server=await setup();server.db.db.prepare("UPDATE users SET role='sales'").run();const app=boot(server);try{await login(app,server);assert.ok(app.d.body.textContent.includes('Panel de consulta'));const nav=app.d.querySelector('[data-page=payments]');assert.equal(nav.style.display,'none');assert.equal(app.d.querySelector('[data-ct-new-contract]'),null);app.click('[data-page=lots]');const create=app.d.querySelector('[data-action=new-lot]');assert.equal(create.style.display,'none');create.click();assert.equal(app.d.querySelector('#modal-form'),null);assert.equal(JSON.parse(app.w.localStorage.getItem('lotigest_offline_profile_v1')).role,'sales');assert.equal(server.writes,0,'El vendedor no inicializa ni modifica D1');assert.equal(app.d.querySelector('[data-legacy-owner-cards]'),null);assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});

test('ficha de propietario muestra abonos y nombre en solar sin convertirlos en ingresos',async()=>{
 const {prepareOwnerWorkbooks}=await import('../../owner-workbooks.mjs');const server=await setup();let app=boot(server);try{await login(app,server);const before=await server.read(),rid=before.state.currentResidence||before.state.residences[0].id;before.state.lots.push({id:'OWNER-SOLAR',residenceId:rid,block:'Z',sourceNumber:'99',status:'available',area:154,price:50000});const book={file:'CLIENTE DE PRUEBA BLOQUE Z99.xlsx',sheets:[{sheet:'Hoja1',cells:Object.entries({B4:'PROPIETARIO DE PRUEBA',D4:'Z',E4:99,F4:1000,G4:'01\\02\\2024',K4:9000,G5:'1\\3\\2024',H5:500}).map(([cell,value])=>({cell,value}))}]};const result=await prepareOwnerWorkbooks(before.state,[book],rid);const response=await server.write({state:result.state,revision:before.revision,mutation:crypto.randomUUID()});assert.equal(response.status,200);app.close();app=boot(server);await until(()=>app.d.querySelector('[data-page=collections]'),'sesión');app.click('[data-page=collections]');assert.equal(app.d.querySelector('#app [data-owner-card]'),null);app.click('[data-page=contracts]');app.click('[data-legacy-owner-cards]');assert.ok(app.d.querySelector('[data-legacy-owner-list] [data-owner-card]'));assert.equal(app.d.querySelector('#app #ledger-search'),null);app.click('[data-action=collection-owner-ficha]');assert.ok(app.d.querySelector('#modal-root [data-owner-ficha-history]'));app.click('#modal-root [data-action=owner-statement]');assert.ok(app.d.body.textContent.includes('PROPIETARIO DE PRUEBA'));assert.ok(app.d.body.textContent.includes('Prima documentada'));assert.equal((await server.read()).state.payments.length,before.state.payments.length);app.click('[data-action=close-modal]');app.click('[data-page=lots]');app.input('.workspace-inner input[data-filter="search"]','OWNER-SOLAR');app.click('[data-action=solar-open][data-id="OWNER-SOLAR"]');assert.ok(app.d.body.textContent.includes('Propietario registrado'));assert.ok(app.d.body.textContent.includes('PROPIETARIO DE PRUEBA'));assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});

test('abono por persona muestra varios solares del Excel, funciona sin red y emite un solo ingreso y recibo recuperable',async()=>{
 const {prepareOwnerWorkbooks}=await import('../../owner-workbooks.mjs');const server=await setup();let app=boot(server);try{await login(app,server);const before=await server.read(),rid=before.state.currentResidence||before.state.residences[0].id;before.state.lots.push({id:'MULTI-31',residenceId:rid,block:'Z',sourceNumber:'31',status:'available',area:154,price:50000},{id:'MULTI-32',residenceId:rid,block:'Z',sourceNumber:'32',status:'available',area:154,price:50000});const book={file:'NOMBRE DIFERENTE BLOQUE X99.xlsx',sheets:[{sheet:'Hoja1',cells:Object.entries({B4:'PROPIETARIO MULTISOLAR',D4:'Z',E4:'31,32',F4:1000,G4:'01\\02\\2024',K4:9000,G5:'1\\3\\2024',H5:500}).map(([cell,value])=>({cell,value}))}]};const imported=await prepareOwnerWorkbooks(before.state,[book],rid);assert.equal(imported.summary.assignedLots,2);assert.equal((await server.write({state:imported.state,revision:before.revision,mutation:crypto.randomUUID()})).status,200);app.close();app=boot(server);await until(()=>app.d.querySelector('[data-page=payments]'),'sesión');app.click('[data-page=payments]');app.click('[data-action=payment-options]');app.input('#owner-payment-search','MULTISOLAR');app.click('[data-action=owner-payment-person]');app.change('#owner-abono-form [name=date]','2024-03-15');assert.equal(app.d.querySelector('#owner-abono-form [name=period]').value,'2024-03','El siguiente abono también selecciona el mes por fecha');app.change('#owner-abono-form [name=period]','2024-02');app.change('#owner-abono-form [name=date]','2026-11-17');assert.equal(app.d.querySelector('#owner-abono-form [name=period]').value,'2024-02','Un mes corregido manualmente se conserva');app.change('#owner-abono-form [name=period]','2026-11');assert.ok(app.d.body.textContent.includes('Solar 31'));assert.ok(app.d.body.textContent.includes('Solar 32'));const fields=[...app.d.querySelectorAll('[data-owner-statement]')];assert.equal(fields.length,3);app.input('[data-owner-reference="0"]','100');app.input('[data-owner-reference="1"]','200');app.d.querySelector('#owner-abono-form [name=reviewed]').checked=true;server.offline=true;app.submit('#owner-abono-form',{date:'2026-11-17',method:'Efectivo',concept:'ABONO MULTISOLAR',receiptRef:'990031'});await until(()=>app.cache()?.includes('ABONO MULTISOLAR'),'copia local');assert.equal(app.d.querySelector('.lg-receipt-saved h3')?.textContent,'L. 300.00');server.offline=false;app.w.dispatchEvent(new app.w.Event('online'));await saved(app);const stored=(await server.read()).state;assert.equal(stored.ownerPayments.length,1);assert.equal(stored.ownerPayments[0].amountCents,30000);assert.equal(stored.payments.length,before.state.payments.length);assert.equal(stored.historicalPayments.length,2);let pdf;app.w.URL.createObjectURL=blob=>{pdf=blob;return 'blob:receipt';};app.click('[data-lg-print-receipt]');assert.ok(pdf);assert.ok((await pdf.text()).startsWith('%PDF-'));app.click('[data-action=close-modal]');app.click('[data-page=finance]');assert.ok(app.d.body.textContent.includes('Libro diario mensual'));app.change('[data-fn-book-month]','11');assert.ok(app.d.body.textContent.includes('ABONO MULTISOLAR'));const cache=app.cache();app.close();app=boot(server,cache);await saved(app);app.click('[data-page=receipts]');pdf=null;app.w.URL.createObjectURL=blob=>{pdf=blob;return 'blob:reopened-receipt';};app.click('[data-lg-download-original][data-lg-download-kind=owner]');assert.ok(pdf);assert.ok((await pdf.text()).startsWith('%PDF-'));assert.ok(app.d.body.textContent.includes('PROPIETARIO MULTISOLAR'));assert.equal((await server.read()).state.ownerPayments.length,1);assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});

test('tarjetas de solares muestran dueños del Excel y mantienen primas y abonos dentro de Ficha sin asignar dos terrenos por una referencia ambigua',async()=>{
 const {prepareOwnerWorkbooks}=await import('../../owner-workbooks.mjs');const server=await setup();let app=boot(server);try{await login(app,server);const before=await server.read(),rid=before.state.currentResidence||before.state.residences[0].id;const originalCount=before.state.lots.length;before.state.lots.push({id:'FICHA-1-A',residenceId:rid,block:'Z',sourceNumber:'71',status:'sold',area:154,price:50000},{id:'FICHA-1-B',residenceId:rid,block:'Z',sourceNumber:'71',status:'available',area:160,price:60000},{id:'FICHA-2',residenceId:rid,block:'Z',sourceNumber:'72',status:'sold',area:154,price:50000});const book={file:'ARCHIVO CON NOMBRE DIFERENTE A99.xlsx',sheets:[{sheet:'Hoja1',cells:Object.entries({B4:'DUEÑO CON DOS SOLARES',D4:'Z',E4:'71,72',F4:1000,G4:'01\\02\\2024',K4:9000,G5:'1\\3\\2024',H5:500}).map(([cell,value])=>({cell,value}))}]};const prepared=await prepareOwnerWorkbooks(before.state,[book],rid);assert.equal(prepared.summary.assignedLots,1);assert.equal((await server.write({state:prepared.state,revision:before.revision,mutation:crypto.randomUUID()})).status,200);app.close();app=boot(server);await until(()=>app.d.querySelector('[data-page=collections]'),'sesión');app.click('[data-page=collections]');assert.equal(app.d.querySelector('[data-owner-card]'),null);app.click('[data-page=contracts]');app.click('[data-legacy-owner-cards]');const cards=[...app.d.querySelectorAll('[data-legacy-owner-list] [data-owner-card]')];assert.equal(cards.length,2);assert.ok(cards.every(card=>card.textContent.includes('DUEÑO CON DOS SOLARES')));assert.ok(cards.every(card=>card.textContent.includes('2 solares según Excel')));assert.equal(app.d.querySelector('#app #ledger-search'),null);assert.ok(![...app.d.querySelectorAll('#app h2')].some(h=>h.textContent.includes('Historial de Excel')));const pending=cards.find(c=>c.dataset.ownerCard==='Z:71');assert.ok(pending.textContent.includes('Código exacto del mapa por confirmar'));assert.ok(pending.querySelector('[data-action=collection-owner-abono]'));pending.querySelector('[data-action=collection-owner-ficha]').click();const ficha=app.d.querySelector('#modal-root .modal-content');assert.ok(ficha.textContent.includes('Bloque Z · Solar 71'));assert.ok(ficha.textContent.includes('Bloque Z · Solar 72'));assert.equal(ficha.querySelectorAll('[data-owner-ficha-history] tbody tr').length,2);assert.ok(ficha.textContent.includes('Prima documentada'));app.click('[data-action=close-modal]');app.click('[data-legacy-owner-cards]');app.d.querySelector('[data-owner-card="Z:71"] [data-action=collection-owner-abono]').click();assert.ok(app.d.querySelector('#owner-abono-form'));assert.ok(app.d.querySelector('#owner-abono-form').textContent.includes('Solar 71'));assert.ok(app.d.querySelector('#owner-abono-form').textContent.includes('Solar 72'));const stored=(await server.read()).state;assert.equal(stored.lots.length,originalCount+3);assert.equal(stored.lots.find(l=>l.id==='FICHA-1-A').ownerClientId,undefined);assert.equal(stored.lots.find(l=>l.id==='FICHA-1-B').ownerClientId,undefined);assert.equal(stored.historicalPayments.length,2);assert.equal(stored.payments.length,before.state.payments.length);assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});

test('mapa muestra I en los veinte solares superiores y L en los doce inferiores, y una referencia duplicada del mapa cuenta como un solo solar del cliente',async()=>{
 const {prepareOwnerWorkbooks}=await import('../../owner-workbooks.mjs');const server=await setup();let app=boot(server);try{await login(app,server);app.click('[data-page=arrayan]');const labels=[...app.d.querySelectorAll('.ar-block-label')];assert.ok(labels.length);assert.equal(labels.find(el=>el.getAttribute('transform')?.startsWith('translate(414 100)'))?.textContent,'BLOQUE I');assert.equal(labels.find(el=>el.getAttribute('transform')?.startsWith('translate(369 183)'))?.textContent,'BLOQUE L');assert.equal(labels.find(el=>el.getAttribute('transform')?.startsWith('translate(356 348)'))?.textContent,'BLOQUE J');const before=await server.read(),rid=before.state.currentResidence||before.state.residences[0].id;before.state.lots.push({id:'SINGLE-A',residenceId:rid,block:'Z',sourceNumber:'81',status:'sold',area:154,price:10000},{id:'SINGLE-B',residenceId:rid,block:'Z',sourceNumber:'81',status:'available',area:154,price:10000});const book={file:'DATOS.xlsx',sheets:[{sheet:'Hoja1',cells:Object.entries({B4:'DUEÑO DE UN SOLAR',D4:'Z',E4:81,F4:100,G4:'01\\02\\2024',K4:900}).map(([cell,value])=>({cell,value}))}]};const imported=await prepareOwnerWorkbooks(before.state,[book],rid);assert.equal((await server.write({state:imported.state,revision:before.revision,mutation:crypto.randomUUID()})).status,200);app.close();app=boot(server);await until(()=>app.d.querySelector('[data-page=collections]'),'sesión');app.click('[data-page=collections]');assert.equal(app.d.querySelector('[data-owner-card]'),null);app.click('[data-page=contracts]');app.click('[data-legacy-owner-cards]');const card=app.d.querySelector('[data-owner-card="Z:81"]');assert.ok(card);assert.ok(card.textContent.includes('1 solar según Excel'));assert.ok(!card.textContent.includes('2 solares'));card.querySelector('[data-action=collection-owner-ficha]').click();assert.ok(app.d.querySelector('#modal-root').textContent.includes('1 solar según Excel'));const stored=(await server.read()).state;assert.equal(stored.lots.filter(l=>l.sourceNumber==='81').length,2);assert.equal(stored.historicalPayments.length,1);assert.deepEqual(server.errors,[]);
 }finally{app.close();}
});

test('filtro por etapas separa bloques repetidos y mantiene el lindero del PDF',async()=>{const server=await setup(),app=boot(server);try{await login(app,server);app.click('[data-page=arrayan]');assert.equal(app.d.querySelectorAll('.ar-solar').length,416);assert.ok(app.d.querySelector('[data-stage-boundary="2"]'));app.change('#ar-stage-filter','1');assert.equal(app.d.querySelectorAll('.ar-solar:not(.lg-outside-scope)').length,142);assert.equal(app.d.querySelectorAll('.ar-solar').length,416,'El filtro visual conserva todos los trazados');app.change('#ar-stage-filter','2');assert.equal(app.d.querySelectorAll('.ar-solar:not(.lg-outside-scope)').length,274);assert.equal(app.d.querySelectorAll('.ar-solar').length,416,'El filtro visual conserva todos los trazados');const s=await server.read();assert.equal(s.state.lots.filter(l=>l.residenceId==='arrayan').length,416);assert.deepEqual(server.errors,[]);}finally{app.close();}});

test('servidor impide que una copia antigua omita colecciones financieras ya importadas',async()=>{const server=await setup(),app=boot(server);try{await login(app,server);const baseline=await server.read();baseline.state.ownershipStatements=[{id:'OS-guard',residenceId:'arrayan',clientId:baseline.state.clients[0]?.id||'',references:[],paymentIds:[],issues:[]}];
// Use SQL fixture directly to simulate a prior import without inventing a payment.
server.db.db.prepare("INSERT INTO app_records(key,payload) VALUES(?,?)").run('["ownershipStatements",0,0]',JSON.stringify(baseline.state.ownershipStatements[0]));const shape=server.db.db.prepare("SELECT payload FROM app_records WHERE key='$shape'").get();const parsed=JSON.parse(shape.payload);parsed.ownershipStatements=1;server.db.db.prepare("UPDATE app_records SET payload=? WHERE key='$shape'").run(JSON.stringify(parsed));const stale=await server.read();delete stale.state.ownershipStatements;const denied=await server.write({state:stale.state,revision:stale.revision,mutation:crypto.randomUUID()});assert.equal(denied.status,409);assert.equal((await server.read()).state.ownershipStatements.length,1);}finally{app.close();}});
