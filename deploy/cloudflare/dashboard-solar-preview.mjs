import {readFileSync} from 'node:fs';
export function replaceDashboardGps(html){
 const old="<div class=\"card\"><div class=\"card-header\"><div><h2 class=\"card-title\">${ic('pin')} Mapa GPS de terrenos</h2><p class=\"card-subtitle\">Polígonos con coordenadas reales, vinculados al inventario</p></div><button class=\"btn btn-outline btn-sm\" data-page=\"gps\">${ic('external')} Abrir editor GPS</button></div><div class=\"map-holder\"><div id=\"geo-map\" class=\"geo-map geo-map-compact\"></div></div>${legend()}<div class=\"map-note\">${ic('info','small-icon')} Ubica tu lotificación y dibuja los predios desde «Mapa GPS». Aún no hay ubicación definida hasta que la configures.</div></div>";
 const duplicate="<div class=\"card\" style=\"padding:16px;margin-bottom:18px;display:flex;justify-content:space-between;gap:15px;align-items:center;flex-wrap:wrap\"><div><strong>${esc(residence().name)}</strong><p class=\"sm muted\">Mapa de calles y solares de la residencial seleccionada.</p></div><button class=\"btn btn-primary\" data-page=\"arrayan\">Abrir mapa de solares</button></div>";
 if(!html.includes(old)||!html.includes(duplicate)||!html.includes('function dashboard(){'))throw Error('No se encontró la vista GPS original del inicio');
 const helper=readFileSync(new URL('./dashboard-solar-preview.js',import.meta.url),'utf8');
 const css=readFileSync(new URL('./dashboard-solar-preview.css',import.meta.url),'utf8');
 return html.replace(old,()=>'${dashboardSolarPreview()}').replace(duplicate,'').replace('function dashboard(){',()=>helper+'\nfunction dashboard(){').replace('</head>',()=>'<style id="lg-dashboard-solar-style">'+css+'</style></head>');
}
