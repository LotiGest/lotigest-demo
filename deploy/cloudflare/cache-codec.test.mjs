import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./app-bridge.js',import.meta.url),'utf8');
const {encode,decode}=new Function(source.slice(source.indexOf('function cloudCompressCache('),source.indexOf('function cloudPackForStorage('))+';return {encode:cloudCompressCache,decode:cloudDecompressCache};')();
test('cache decoder preserves existing v4 tokens, overlap, Unicode and escaped markers',()=>{
 const marker='\uE000';
 assert.equal(decode('abc'+marker+String.fromCharCode(259,268)),'abc'.repeat(5));
 assert.equal(decode('Peña 😀 '+marker+'\u0100'),'Peña 😀 '+marker);
 for(const token of [marker,marker+'x',marker+String.fromCharCode(257,264), 'abc'+marker+String.fromCharCode(260,264)])assert.throws(()=>decode(token),/comprimida no válida/);
});
test('cache round trips mixed UTF-16 and many repeated records without dropping late changes',()=>{
 let seed=20261202;const chars=['a','ñ','😀','\uE000','\u0100','\u0000','"','\\','\ud800'];
 for(let n=0;n<30;n++){
  let raw='';for(let i=0;i<4000;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;raw+=chars[seed%chars.length];}
  raw=raw.slice(0,500)+raw.repeat(3)+'Último cambio '+n;
  assert.equal(decode(encode(raw)),raw);
 }
});
