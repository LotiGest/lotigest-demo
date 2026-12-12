import {correctStage2CommercialHtml,correctStage2CommercialMeasurements} from './stage2-commercial-order.mjs';
import {OFFICIAL_MAP_MEASUREMENTS} from '../../official-map-measurements-data.mjs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { buildPagesFiles } from './pages-files.mjs';
import { installOcrAssets } from './ocr-assets.mjs';

const controlPanelsCss=await readFile(new URL('./control-panels.css',import.meta.url),'utf8');
const contractNumbersJs=(await readFile(new URL('../../contract-numbers.mjs',import.meta.url),'utf8')).replace(/export /g,'');
const controlPanelsJs=await readFile(new URL('./control-panels-ui.js',import.meta.url),'utf8');
const root = new URL('../../', import.meta.url);
const out = new URL('cloudflare-pages/', root);
const [sourceHtml, version, parser] = await Promise.all(
  ['prueba-diseno-v08.html', 'version.json', 'payment-fields.mjs'].map(path => readFile(new URL(path, root), 'utf8'))
);
const html=correctStage2CommercialHtml(sourceHtml);
const contractOwnerRead=(await readFile(new URL('contract-owner-payments.mjs',new URL('../../',import.meta.url)),'utf8')).replace(/export /g,'');
const installmentStatus=(await readFile(new URL('installment-status.mjs',root),'utf8')).replace(/export /g,'');
const accountModuleBridge=(await readFile(new URL('account-modules.mjs',root),'utf8')).replace(/^export /gm,'');
const bridge = accountModuleBridge+'\n'+(await readFile(new URL('./app-bridge.js', import.meta.url), 'utf8'))+'\n'+(await readFile(new URL('./ledger-ui.js', import.meta.url), 'utf8'))+'\n'+(await readFile(new URL('./owner-payments-ui.js', import.meta.url), 'utf8'))+'\n'+(await readFile(new URL('./collection-fichas.js', import.meta.url), 'utf8'))+'\n'+(await readFile(new URL('./manual-owner-history-ui.js', import.meta.url), 'utf8'))+'\n'+(await readFile(new URL('./receipt-ocr-ui.js', import.meta.url), 'utf8'))+'\n'+(await readFile(new URL('./receipt-qr-ui.js', import.meta.url), 'utf8'))+'\n'+installmentStatus+'\n'+(await readFile(new URL('./payment-modal-ui.js', import.meta.url), 'utf8'))+'\n'+(await readFile(new URL('./payment-last-date-ui.js', import.meta.url), 'utf8'))+'\n'+(await readFile(new URL('./payment-history-ui.js', import.meta.url), 'utf8'))+'\n'+(await readFile(new URL('./historical-payment-modal-ui.js', import.meta.url), 'utf8'))+'\n'+(await readFile(new URL('./payment-money-ui.js', import.meta.url), 'utf8'))+'\n'+(await readFile(new URL('./prima-status-ui.js', import.meta.url), 'utf8'));
const landBridge=(await readFile(new URL('land-inventory.mjs',root),'utf8')).replace(/export /g,'')+'\n'+await readFile(new URL('./land-inventory-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./client-name-identity-search-ui.js',import.meta.url),'utf8')+'\n'+(await readFile(new URL('official-prices.mjs',root),'utf8')).replace(/export /g,'')+'\n'+await readFile(new URL('./official-prices-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./client-public-notifications-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./import-center-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./solar-touch-zoom.js',import.meta.url),'utf8')+'\n'+(await readFile(new URL('contract-intake-core.mjs',root),'utf8')).replace(/export /g,'')+'\n'+await readFile(new URL('./contract-intake-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./contract-multi-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./contract-client-edit-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./text-normalization-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./contract-ficha-link-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./contract-map-lime-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./contract-owner-assign-ui.js',import.meta.url),'utf8')+'\n'+(await readFile(new URL('owner-link-cleanup.mjs',root),'utf8')).replace(/export /g,'')+'\n'+(await readFile(new URL('geo-plan-affine.mjs',root),'utf8')).replace(/export /g,'')+'\n'+await readFile(new URL('./gps-plan-alignment-ui.js',import.meta.url),'utf8');
const mapMeasurementBridge='const OFFICIAL_MAP_MEASUREMENTS='+JSON.stringify(correctStage2CommercialMeasurements(OFFICIAL_MAP_MEASUREMENTS))+';'+'\n'+(await readFile(new URL('map-measurements.mjs',root),'utf8')).replace(/^import .*;\n/gm,'').replace(/^const OFFICIAL_MAP_MEASUREMENTS=.*;\n/m,'').replace(/export /g,'')+'\n'+await readFile(new URL('./map-measurements-ui.js',import.meta.url),'utf8');
const map3DBridge=landBridge+'\n'+await readFile(new URL('./solar-3d-map-ui.js',import.meta.url),'utf8')+'\n'+mapMeasurementBridge;
const files = buildPagesFiles(html.replace('let hasStored=false;',()=>contractNumbersJs+'\n'+controlPanelsJs+'\nlet hasStored=false;').replace(/CURRENT_VERSION='[^']+'/, "CURRENT_VERSION='"+JSON.parse(version).version+"'"), version, parser, bridge+'\n'+contractOwnerRead+'\n'+map3DBridge+'\n'+(await readFile(new URL('monthly-payment-rules.mjs',root),'utf8')).replace(/^import .*;\n/gm,'').replace(/export /g,'')+'\n'+await readFile(new URL('./monthly-payment-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./payment-batch-ui.js',import.meta.url),'utf8')+'\n'+(await readFile(new URL('contract-sheet-pdf.mjs',root),'utf8')).replace(/export /g,'')+'\n'+await readFile(new URL('./contract-sheet-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./clients-search-fast-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./alphabetical-sort-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./lot-location-filters-ui.js',import.meta.url),'utf8')+'\n'+(await readFile(new URL('voided-contract-lot-release.mjs',root),'utf8')).replace(/export /g,'')+'\n'+await readFile(new URL('./contracts-dashboard-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./orphan-owner-cleanup-ui.js',import.meta.url),'utf8')+'\n'+(await readFile(new URL('uncontracted-sales-cleanup.mjs',root),'utf8')).replace(/export /g,'')+'\n'+await readFile(new URL('./lot-contract-first-ui.js',import.meta.url),'utf8')+'\n'+(await readFile(new URL('contract-collections-scope.mjs',root),'utf8')).replace(/^import .*;\n/gm,'').replace(/export /g,'')+'\n'+await readFile(new URL('./contract-collections-only-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./multi-date-abonos-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./shortcut-settings-ui.js',import.meta.url),'utf8')+'\n'+(await readFile(new URL('finance-journal.mjs',root),'utf8')).replace(/export /g,'')+'\n'+await readFile(new URL('./finance-dashboard-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./enter-next-field-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./global-money-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./compact-panels-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./document-branding-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./receipt-one-page-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./payment-desktop-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./quick-collection-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./contract-owner-payments-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./pwa-fluid-ui.js',import.meta.url),'utf8')+'\n'+(await readFile(new URL('../../accounting-report.mjs',import.meta.url),'utf8')).replace(/export /g,'')+'\n'+await readFile(new URL('./accounting-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./payment-observations-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./workspace-tabs-ui.js',import.meta.url),'utf8')+'\n'+await readFile(new URL('./compact-header-ui.js',import.meta.url),'utf8'));
const compactHeaderCss=await readFile(new URL('./compact-header.css',import.meta.url),'utf8');
const observationsCss=await readFile(new URL('./payment-observations.css',import.meta.url),'utf8');
files['index.html']=files['index.html'].replace('</head>',()=>'<style id="lotigest-observations">'+observationsCss+'</style></head>');
const workspaceTabsCss=await readFile(new URL('./workspace-tabs.css',import.meta.url),'utf8');
files['index.html']=files['index.html'].replace('</head>',()=>'<style id="lotigest-workspace-tabs">'+workspaceTabsCss+'</style></head>');
files['altos-arrayan-vista-proyecto.webp']=await readFile(new URL('./assets/altos-arrayan-vista-proyecto.webp',import.meta.url));
files['acceso-nube.js'] = await readFile(new URL('./acceso-nube.js', import.meta.url), 'utf8');
files['seleccionar-solar.html'] = await readFile(new URL('./seleccionar-solar.html', import.meta.url), 'utf8');
files['mobile-layout.js'] = await readFile(new URL('./mobile-layout.js', import.meta.url), 'utf8');
files['mobile-layout.css'] = await readFile(new URL('./mobile-layout.css', import.meta.url), 'utf8');
files['payment-modal.css'] = await readFile(new URL('./payment-modal.css', import.meta.url), 'utf8');
files['multi-date-abonos.css'] = await readFile(new URL('./multi-date-abonos.css', import.meta.url), 'utf8');
files['shortcut-settings.css'] = await readFile(new URL('./shortcut-settings.css', import.meta.url), 'utf8');
files['global-money.css'] = await readFile(new URL('./global-money.css', import.meta.url), 'utf8');
files['finance-dashboard.css'] = await readFile(new URL('./finance-dashboard.css', import.meta.url), 'utf8');
files['finance-dashboard.css'] += '\n'+await readFile(new URL('./accounting.css',import.meta.url),'utf8');
files['contracts-dashboard.css'] = await readFile(new URL('./contracts-dashboard.css', import.meta.url), 'utf8');
files['contract-intake-modern.css'] = await readFile(new URL('./contract-intake-modern.css', import.meta.url), 'utf8');
files['sidebar-click.css'] = await readFile(new URL('./sidebar-click.css', import.meta.url), 'utf8');
files['index.html']=files['index.html'].replace('</head>','<script src="/qr-generator.js"></script><script src="/lotigestPaperReceipt.js"></script><script src="/lotigestOcrAbonos.js"></script><link rel="stylesheet" href="/mobile-layout.css"><link rel="stylesheet" href="/payment-modal.css"><link rel="stylesheet" href="/multi-date-abonos.css"><link rel="stylesheet" href="/shortcut-settings.css"><link rel="stylesheet" href="/contracts-dashboard.css"><link rel="stylesheet" href="/finance-dashboard.css"><link rel="stylesheet" href="/global-money.css"><link rel="stylesheet" href="/contract-intake-modern.css"><link rel="stylesheet" href="/sidebar-click.css"><script src="/mobile-layout.js" defer></script></head>');
files['index.html']=files['index.html'].replace('</head>',()=>'<style id="lotigest-control-panels">'+controlPanelsCss+'</style></head>');
files['qr-generator.js']=await readFile(new URL('./vendor/qr-generator.js',import.meta.url),'utf8');
files['verificar-recibo.html']=await readFile(new URL('./verificar-recibo.html',import.meta.url),'utf8');
// El paquete Pages no contiene /ocr local. Usar el lector Tesseract del CDN en esta compilación.
files['index.html']=files['index.html'].replace(/const pagesContractOcr\s*=\s*[^;]+;/, 'const pagesContractOcr = true;');
files['offline-files.js'] = await readFile(new URL('./offline-files.js', import.meta.url), 'utf8');
for (const [path,name,exports] of [['ledger-import.mjs','lotigestLedger',['prepareLedgerImport','applyLedgerImport','regularizeHistoricalContract','historyCents','parseHistoryDate','historyLotCandidates','historyIssueLabels']],['owner-payments.mjs','lotigestOwnerPayments',['createOwnerPayment','ownerStatementBalance','ownerAllocationReferences','validateOwnerPayments','normalizeReceiptCorrelativo','requireReceiptCorrelativo','findReceiptCorrelativo','buildReceiptCorrelativoIndex','receiptCorrelativoMessage','validateNewReceiptCorrelativos']],['cadastre.mjs','lotigestCadastre',['applyOfficialPlan','areaInVaras','DEFAULT_VARA_M2','VARA_SOURCE']],['paper-receipt-parser.mjs','lotigestPaperReceipt',['extractPaperReceipt']],['ocr-abonos-core.mjs','lotigestOcrAbonos',['ocrReference','normOcr','ownerLotsForOcr','matchOcrReceipt','receiptDuplicate','verifiedInstallments']]]) { const source=(await readFile(new URL(path,root),'utf8')).replace(/export /g,''); files[name+'.js']='(()=>{'+source+';window.'+name+'={'+exports.join(',')+'};})();'; }
// Keep receipt validation in the same release as the payment form, not in a stale cached script.
const ownerScript='<script src="/lotigestOwnerPayments.js"></script>';
if(!files['index.html'].includes(ownerScript)||!files['lotigestOwnerPayments.js'].includes('receiptCorrelativoMessage'))throw Error('Falta el módulo de validación de recibos.');
files['index.html']=files['index.html'].replace(ownerScript,()=>'<script id="lotigest-owner-payments">'+files['lotigestOwnerPayments.js'].replace(/<\/script/gi,'<\\/script')+'</script>');
// La barra usa CSS de la misma versión del HTML, incluso con caché anterior.
files['index.html']=files['index.html'].replace('<link rel="stylesheet" href="/sidebar-click.css">',()=>'<style id="lotigest-sidebar-layout">'+files['sidebar-click.css']+'</style>');
// Keep the payment layout in the same HTML release: an old service worker must not serve stale payment CSS to new markup.
files['index.html']=files['index.html'].replace('<link rel="stylesheet" href="/payment-modal.css">',()=>'<style id="lotigest-payment-layout">'+files['payment-modal.css']+'</style>');
const compactPanelsCss=await readFile(new URL('./compact-panels.css',import.meta.url),'utf8');
files['index.html']=files['index.html'].replace('</head>',()=>'<style id="lotigest-compact-panels">'+compactPanelsCss+'</style></head>');
const pwaFluidCss=await readFile(new URL('./pwa-fluid.css',import.meta.url),'utf8');
const desktopPaymentCss=await readFile(new URL('./payment-desktop.css',import.meta.url),'utf8');
files['index.html']=files['index.html'].replace('</head>',()=>'<style id="lotigest-payment-desktop">'+desktopPaymentCss+'</style></head>');
files['index.html']=files['index.html'].replace('</head>',()=>'<style id="lotigest-pwa-fluid">'+pwaFluidCss+'</style></head>');
files['index.html']=files['index.html'].replace('</head>',()=>'<style id="lotigest-compact-header">'+compactHeaderCss+'</style></head>');
files['service-worker.js'] = (await readFile(new URL('./service-worker.js', import.meta.url), 'utf8')).replace('__LOTIGEST_VERSION__', JSON.parse(version).version);
const icon = /<link rel="icon" href="(data:image\/webp;base64,[^"]+)"/.exec(html)?.[1];
if (!icon) throw new Error('Falta el icono original de LOTIGEST.');
files['app-icon.svg'] = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="100" fill="#164532"/><image href="${icon}" x="32" y="88" width="448" height="336"/></svg>`;
for(const size of [192,512])files['app-icon-'+size+'.png']=await readFile(new URL('./assets/app-icon-'+size+'.png',import.meta.url));
files['manifest.webmanifest'] = JSON.stringify({id:'/',name:'LOTIGEST PRO · Sistema de Gestión de Lotificaciones',short_name:'LOTIGEST PRO',start_url:'/',scope:'/',display:'standalone',background_color:'#164532',theme_color:'#164532',lang:'es-HN',icons:[{src:'/app-icon-192.png',sizes:'192x192',type:'image/png',purpose:'any'},{src:'/app-icon-512.png',sizes:'512x512',type:'image/png',purpose:'any'},{src:'/app-icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any'}]});
files['_headers'] += '/service-worker.js\n  Cache-Control: no-cache\n';

files['_redirects'] += '/clientes-nube / 302\n/clientes-nube.html / 302\n/operaciones-nube / 302\n/operaciones-nube.html / 302\n';
// Render startup feedback before downloading application dependencies.
const startupUi=await readFile(new URL('./startup-ui.js',import.meta.url),'utf8');
const lazyMapUi=await readFile(new URL('./lazy-map-ui.js',import.meta.url),'utf8');
let startupHtml=files['index.html'];
startupHtml=startupHtml.replace(/<link[^>]+href="https:\/\/cdn\.jsdelivr\.net\/npm\/leaflet[^>]*>/g,'').replace(/<script[^>]+src="https:\/\/cdn\.jsdelivr\.net\/npm\/leaflet[^>]*><\/script>/g,'');
// Local presentation styles ship with the HTML, avoiding render-blocking requests.
startupHtml=startupHtml.replace(/<link rel="stylesheet" href="\/([^"?]+\.css)">/g,(tag,path)=>files[path]?'<style>'+files[path]+'</style>':tag);
const startupDependencies=[];
startupHtml=startupHtml.replace(/<script src="\/[^"<>]+"><\/script>/g,tag=>{startupDependencies.push(tag);return '';});
const splash='<section id="lg-startup" role="status" aria-label="Iniciando LOTIGEST" style="position:fixed;inset:0;z-index:20000;display:grid;place-content:center;gap:16px;text-align:center;background:#164532;color:white;font:16px system-ui"><img src="/app-icon-192.png" alt="LOTIGEST" width="140" height="140" style="margin:auto"><span data-startup-label>Iniciando LOTIGEST…</span><progress max="100" value="1" aria-label="Progreso de inicio" style="width:min(260px,75vw);height:12px;accent-color:#a6e637"></progress><strong data-startup-percent>1%</strong></section>';
startupHtml=startupHtml.replace('<div id="app"></div>',()=>'<div id="app"></div>'+splash+'<script>'+startupUi+'</script>'+startupDependencies.join('')+'<script>window.lotigestStartupProgress?.(40,"Preparando acceso…");'+lazyMapUi+'</script>');
startupHtml=startupHtml.replace("function initGeoMap(){let box=", "function initGeoMap(){if(!window.L&&window.lotigestLoadMap){window.lotigestLoadMap().then(()=>{if(document.querySelector('#geo-map')&&!geoMap)initGeoMap();}).catch(()=>{});}let box=");
startupHtml=startupHtml.replace("function renderLogin(){const art=mapSvg(1,'hero');", "function renderLogin(){window.lotigestStartupProgress?.(85,'Abriendo inicio de sesión…');const art='';");
files['index.html']=startupHtml;
await mkdir(out, { recursive: true });
await Promise.all(Object.entries(files).map(([name, content]) => writeFile(new URL(name, out), content)));
await installOcrAssets(out);
console.log('Cloudflare Pages: ' + Object.keys(files).join(', '));
