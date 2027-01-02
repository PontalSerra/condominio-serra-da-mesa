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
 // A lista de coleta precisa dos quatro comuns, independentemente dos lotes.
 for(const kind of ['general','pump','caretaker_water','caretaker_energy']){
  await page.locator('[data-ronda="setup"]').click();
  await choice.selectOption('active');
  await page.locator('[data-ronda-form] button[type="submit"]').click();
  await page.waitForFunction(k=>window.testFeed.meters.at(-1)?.kind===k,kind);
 }
 await page.locator('[data-ronda="field-open"]').waitFor();
 await page.locator('[data-ronda="pane"][data-id="meters"]').click();
 for(const status of ['active','absent']){
  await page.locator('[data-ronda="setup"]').click();
  assert.equal(await choice.inputValue(),'');
  await choice.selectOption(status);
  await page.locator('[data-ronda-form] button[type="submit"]').click();
 }
 await page.locator('.meter-setup').waitFor({state:'detached'});
 const [a,b]=await page.evaluate(()=>window.testFeed.meters.slice(4));
 assert.equal(a.lot_id,'a');assert.equal(a.owner_id,'b');assert.equal(a.kind,'water');assert.match(a.code,/^PONTAL-/);
 assert.equal(b.kind,'energy');assert.equal(b.owner_id,null);assert.equal(b.code,'');assert.equal(b.status,'absent');
 assert.ok(await page.evaluate(async()=>{
  const {prepararLeitor}=await import('./ronda-reconhecer.js');
  return prepararLeitor();
 }));
 // Desliga a rede antes de abrir o worker. Os modelos vêm apenas do cache local.
 await page.context().setOffline(true);
 await page.evaluate(()=>{
  window.desenharPlaca=(label,reading)=>{
  const canvas=document.createElement('canvas');canvas.width=1120;canvas.height=695;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#eee';ctx.fillRect(0,0,1120,695);
  ctx.fillStyle='#111';ctx.font='bold 44px sans-serif';ctx.fillText('ENERGIA',90,110);
  ctx.fillStyle='#bdced0';ctx.fillRect(80,150,900,236);
  ctx.fillStyle='#151b1b';ctx.font='98px monospace';ctx.fillText(reading+' kWh',106,300);
  ctx.font='bold 58px sans-serif';ctx.fillText(label,90,540);
   return canvas;
  };
 });
 const detect=(label,reading)=>page.evaluate(async([label,reading])=>{
  const {detectarSeries}=await import('./ronda-reconhecer.js');
  const canvas=window.desenharPlaca(label,reading);
  const blob=await new Promise(done=>canvas.toBlob(done,'image/jpeg',.82));
  return detectarSeries(blob);
 },[label,reading]);
 assert.deepEqual(await detect('SERIAL 58273649','104589'),['58273649']);
 assert.deepEqual(await detect('SERIAL 58273649','109205'),['58273649']);
 assert.deepEqual(await detect('','58273649'),[]);
 page.on('dialog', d=>d.accept());
 await page.evaluate(async()=>{
  const {mountCollector}=await import('./ronda.js');
  const {queueGet}=await import('./ronda-local.js');
  const user='pessoa-ficticia';
  window.nextRound=async(period,serial_number,reading)=>{
  const label='SERIAL 58273649';
  const canvas=window.desenharPlaca(label,reading);
  const ctx=canvas.getContext('2d');

   // A primeira placa, legível com pouco contraste, antes impedia a captura.
   window.nitidez=height=>{
    ctx.fillStyle='#151b1b';
    for(let x=212;x<680;x+=11)ctx.fillRect(x,181,4,height);
   };
   window.nitidez(period==='2027-01'?23:33);
   navigator.mediaDevices.getUserMedia=async()=>{
    const stream=canvas.captureStream(12);
    let t=setInterval(()=>{if(!stream.active)clearInterval(t);ctx.fillRect(0,0,2,2)},100);
    return stream;
   };
   document.body.innerHTML='<main></main>';
   window.fila=()=>queueGet(user,period);
   await mountCollector(document.querySelector('main'),{user,sb:{},offline:{user,period,targets:[
    {meter_id:'outro',kind:'energy',label:'Energia 9-A',lot_number:'9-A',code:'FIC-A',serial_number:'00582734'},
    {meter_id:'correto',kind:'energy',label:'Energia 9-B',lot_number:'9-B',code:'FIC-B',serial_number}]}});
  };
  await nextRound('2027-01','','104589');
 });
 const disparar=async(first=false)=>{
  await page.locator('[data-ronda=unidentified]').click();
  await page.waitForFunction(()=>document.querySelector('video')?.videoWidth>0);
  if(first){
   await page.locator('.ronda-shot:not([disabled])').click();
   await page.locator('[data-photo-advice]').waitFor();
   const pending=await page.evaluate(async()=>(await window.fila()).map(q=>[q.unknown,q.blob.type,q.blob.size>0]));
   assert.deepEqual(pending,[[true,'image/jpeg',true]]);
   await page.getByRole('button',{name:'Tirar outra foto'}).click();
   await page.waitForFunction(()=>document.querySelector('video')?.videoWidth>0);
   assert.equal(await page.evaluate(async()=>(await window.fila()).length),1);
   await page.evaluate(()=>window.nitidez(33));
  }
  await page.getByText('Pode fotografar agora.',{exact:true}).waitFor();
  await page.locator('.ronda-shot:not([disabled])').click();

 };
 await disparar(true);
 const first=page.locator('[data-first-meter]');
 assert.equal(await first.locator('[name=serial]').inputValue(),'58273649');
 assert.deepEqual(await page.evaluate(async()=>(await window.fila()).map(q=>q.warning)),[false]);
 await first.locator('[name=meter]').selectOption('correto');
 await first.getByRole('button').click();
 await page.locator('.round-home').waitFor();
 const learned=await page.evaluate(async()=>(await window.fila())[0].learnSeries);
 assert.equal(learned,'58273649');
 await page.evaluate(async s=>window.nextRound('2027-02',s,'109205'),learned);
 await disparar();
 await page.getByText(/reconhecido pela série/).waitFor();
 assert.match(await page.locator('[data-match]').innerText(),/Lote 9-B/);
 assert.equal(await page.evaluate(async()=>(await window.fila())[0].unknown),true);
 await page.getByRole('button',{name:'Confirmar medidor'}).click();
 await page.locator('.round-home').waitFor();
 assert.equal(await page.evaluate(async()=>(await window.fila())[0].meter),'correto');
 console.log('Vínculo em duas rondas sintéticas sem QR no modo avião. Lotes 9-A e 9-B com energia e consumos diferentes. Acertou 9-B após ler duas vezes a série da imagem sintética e aguardou a confirmação.');
 assert.equal(downloads.length,2);
 console.log('Leitor local reconheceu o mesmo número de série com dois consumos diferentes e ignorou o visor isolado. Modelo e motor carregados uma vez.');
}finally{await browser?.close();server.close();}
