// Leitor efetivo, sem QR, sem stub de OCR, em imagens JPEG de teste.
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const root=new URL('../',import.meta.url);
const downloads=[];
const server=createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/teste.html'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Ronda</title>');return;}
 try{
  const file=new URL(path==='/'?'index.html':path.slice(1),root);
  if(!file.href.startsWith(root.href)||path.includes('/.git'))throw Error();
  if(/\.(wasm|gz)$/.test(path))downloads.push(path);
  res.setHeader('Content-Type',path.endsWith('.js')?'text/javascript':'application/octet-stream');
  res.end(await readFile(file));
 }catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox']});
 const page=await browser.newPage();
 const origin='http://127.0.0.1:'+server.address().port;
 await page.context().route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
 await page.goto(origin+'/teste.html');
 page.setDefaultTimeout(12000);
 await page.evaluate(async()=>{
  await navigator.serviceWorker.register('./sw.js');
  await navigator.serviceWorker.ready;
 });
 await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
 assert.equal(downloads.length,0);
 await page.evaluate(async()=>{
  const {mountRondaAdmin}=await import('./ronda.js');
  const feed={period:'2027-02',round:null,lots:[{id:'a',number:'9-A',owners:[{id:'b',name:'Titular fictício'}]}],meters:[],targets:[],delegations:[]};
  const sb={rpc:async (name,args)=>{
   if(name==='pontal_ronda_feed')return {data:structuredClone(feed)};
   if(name!=='pontal_ronda_manage'||args.p_operation!=='meter')throw Error('Operação inesperada');
   feed.meters.push(args.p_data);return {data:{ok:true}};
  }};
  window.testFeed=feed;
  await mountRondaAdmin(document.body,{sb,period:feed.period});
 });
 const choice=page.locator('[name="status"]');
 for(const status of ['active','absent']){
  await page.locator('[data-ronda="setup"]').click();
  assert.equal(await choice.inputValue(),'');
  await choice.selectOption(status);
  await page.locator('[data-ronda-form] button[type="submit"]').click();
 }
 await page.locator('.meter-setup').waitFor();
 const [a,b]=await page.evaluate(()=>window.testFeed.meters);
 assert.equal(a.lot_id,'a');assert.equal(a.owner_id,'b');assert.equal(a.kind,'water');assert.match(a.code,/^PONTAL-/);
 assert.equal(b.kind,'energy');assert.equal(b.owner_id,null);assert.equal(b.code,'');assert.equal(b.status,'absent');
 assert.ok(await page.evaluate(async()=>{
  const {prepararLeitor}=await import('./ronda-reconhecer.js');
  return prepararLeitor();
 }));
 // Desliga a rede antes de abrir o worker. Os modelos vêm apenas do cache local.
 await page.context().setOffline(true);
 const detect=(label,reading)=>page.evaluate(async([label,reading])=>{
  const {detectarSeries}=await import('./ronda-reconhecer.js');
  const canvas=document.createElement('canvas');canvas.width=1120;canvas.height=695;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#eee';ctx.fillRect(0,0,1120,695);
  ctx.fillStyle='#111';ctx.font='bold 44px sans-serif';ctx.fillText('ENERGIA',90,110);
  ctx.fillStyle='#bdced0';ctx.fillRect(80,150,900,236);
  ctx.fillStyle='#151b1b';ctx.font='98px monospace';ctx.fillText(reading+' kWh',106,300);
  ctx.font='bold 58px sans-serif';ctx.fillText(label,90,540);
  const blob=await new Promise(done=>canvas.toBlob(done,'image/jpeg',.82));
  return detectarSeries(blob);
 },[label,reading]);
 assert.deepEqual(await detect('SERIAL 58273649','104589'),['58273649']);
 assert.deepEqual(await detect('SERIAL 58273649','109205'),['58273649']);
 assert.deepEqual(await detect('','58273649'),[]);
 assert.equal(downloads.length,2);
 console.log('Leitor local reconheceu o mesmo número de série com dois consumos diferentes e ignorou o visor isolado. Modelo e motor carregados uma vez.');
}finally{await browser?.close();server.close();}
