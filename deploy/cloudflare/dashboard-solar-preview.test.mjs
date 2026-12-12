import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {replaceDashboardGps} from './dashboard-solar-preview.mjs';
test('inicio sustituye GPS sin eliminar editor ni duplicar enlace al mapa',()=>{
 const source=readFileSync(new URL('../../prueba-diseno-v08.html',import.meta.url),'utf8');
 const patched=replaceDashboardGps(source);
 const dashboard=patched.slice(patched.indexOf('function dashboard(){'),patched.indexOf('function initials('));
 assert.ok(dashboard.includes('${dashboardSolarPreview()}'));
 assert.ok(!dashboard.includes('id="geo-map"'));
 assert.ok(!dashboard.includes('Abrir mapa de solares'));
 assert.ok(patched.includes('function gpsPage('));
});
test('vista real usa todas las etapas, respeta filtros previos y no activa edición',()=>{
 const code=readFileSync(new URL('./dashboard-solar-preview.js',import.meta.url),'utf8');
 const run=new Function('let arrayanStageFilter="2";const arrayanColors={available:"#ffff00"};const residence=()=>({name:"Altos del Arrayán"}),esc=String,ic=String;const residenceFeatures=()=>{assert.equal(arrayanStageFilter,"all");return [1,2]},arrayanSvg=full=>{assert.equal(full,true);return \'<svg id="arrayan-native"><g data-action="arrayan-select" tabindex="0" role="button"></g></svg>\'};'+code+';return [dashboardSolarPreview(),arrayanStageFilter];');
 globalThis.assert=assert;
 try{const [html,stage]=run();assert.equal(stage,'2');assert.match(html,/lg-dashboard-solar-preview/);assert.match(html,/data-page="arrayan"/);assert.doesNotMatch(html,/data-action="arrayan-select"/);assert.doesNotMatch(html,/geo-map/);}finally{delete globalThis.assert;}
});
