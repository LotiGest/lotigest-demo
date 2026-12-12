import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('./premium-mobile.css',import.meta.url),'utf8');
function luminance(hex){const rgb=hex.match(/\w\w/g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;}
function contrast(a,b){const x=[luminance(a),luminance(b)].sort((x,y)=>y-x);return (x[0]+.05)/(x[1]+.05);}
test('login premium: contraste de texto, campos, pie, ayuda y botón',()=>{
 for(const [a,b] of [['183629','fffdf8'],['183629','ffffff'],['496355','fffdf8'],['496355','f5f2e9'],['496355','edf2e9'],['526b5d','ffffff'],['ffffff','21583e']])assert.ok(contrast(a,b)>=4.5,a+' / '+b);
 assert.ok(contrast('81988a','ffffff')>=3);
 assert.match(css,/\.login-page\[data-login-theme\] \.login-card :is\(h2,\.login-company,\.field-label\)/);
 assert.match(css,/input:not\(\[type=checkbox\]\)\{\s*color:#183629!important;-webkit-text-fill-color:#183629!important/);
 assert.match(css,/input::placeholder\{\s*color:#526b5d!important/);
});
