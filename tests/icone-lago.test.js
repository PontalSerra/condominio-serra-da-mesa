import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const file=path=>readFile(new URL('../'+path,import.meta.url));
test('O ícone do lago é opcional e conserva a entrada oficial',async()=>{
 const page=String(await file('lago.html'));
 const manifest=JSON.parse(await file('lago.webmanifest'));
 const home=String(await file('index.html'));
 assert.ok(home.includes('assets/apple-touch-icon-v0399.png') && !home.includes('lago.webmanifest'));
 assert.equal(manifest.start_url,'./lago.html');
 assert.equal(manifest.scope,'./');
 assert.equal(manifest.display,'standalone');
 assert.ok(page.includes('rel="apple-touch-icon" sizes="180x180" href="assets/identidade/lago-180.png"'));
 for(const n of [180,192,512]){
  const path='assets/identidade/lago-'+n+'.png',bytes=await file(path);
  assert.equal(bytes.readUInt32BE(16),n);assert.equal(bytes.readUInt32BE(20),n);
  if(n!==180)assert.ok(manifest.icons.some(i=>i.src===path));
 }
 const script=page.match(/<script>([\s\S]*?)<\/script>/)[1];
 for (const [ios,standalone] of [[false,false],[true,false],[false,true]]){
  const calls=[];
  vm.runInNewContext(script,{navigator:{standalone:ios},window:{matchMedia:()=>({matches:standalone})},location:{replace:u=>calls.push(u)},document:{documentElement:{}}});
  assert.deepEqual(calls,ios||standalone?['./']:[]);
 }
 assert.match(String(await file('app.js')),/Histórico do ícone[\s\S]*?pontal-lago\.webp[\s\S]*?href="lago\.html"/);
});
