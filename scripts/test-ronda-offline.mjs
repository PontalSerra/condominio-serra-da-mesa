// Somente localhost. Sem contas reais ou conexão com serviços de produção.
// CHROME_BIN=... node scripts/test-ronda-offline.mjs   ou   WEBKIT=1 node scripts/test-ronda-offline.mjs
import {readFile, mkdtemp,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:https';
import {tmpdir} from 'node:os';
import {join,extname} from 'node:path';
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright-core';
const root=new URL('../',import.meta.url),dir=await mkdtemp(join(tmpdir(),'ronda-'));
const key=join(dir,'localhost.key'),cert=join(dir,'localhost.crt');
execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-keyout',key,'-out',cert,'-days','1','-nodes','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost,IP:127.0.0.1'],{stdio:'ignore'});
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.webmanifest':'application/manifest+json','.wasm':'application/wasm','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
let disconnected=false;
const server=createServer({key:await readFile(key),cert:await readFile(cert)},async(req,res)=>{
 try{
  if(disconnected)return req.socket.destroy();
  const path=new URL(req.url,'https://localhost').pathname;
  if(!path.startsWith('/app/')||path.includes('/.'))throw Error();
  const f=new URL(path.slice(5)||'index.html',root);
  if(!f.href.startsWith(root.href))throw Error();
  res.setHeader('Content-Type',types[extname(f.pathname)]||'application/octet-stream');
  res.end(await readFile(f));
 }catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='https://127.0.0.1:'+server.address().port+'/app/';
const useWebkit=!!process.env.WEBKIT;
let b,p,ctx;
const errors=[];
try{
 b=useWebkit?await webkit.launch():await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox','--ignore-certificate-errors']});
 ctx=await b.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',ignoreHTTPSErrors:true,timezoneId:'America/Sao_Paulo'});
 const newPage=async(path='')=>{
  p=await ctx.newPage();
  p.setDefaultTimeout(14000);
  if(disconnected){
   await p.addInitScript(wifi=>{
    window.noNetwork=true;
    if(wifi)return;
    Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>!window.noNetwork});
   },path.includes('wifi'));
   if(!useWebkit)await ctx.setOffline(false);
   if(!useWebkit)await ctx.setOffline(true);
  }
  p.on('pageerror',e=>errors.push(e.message));
  p.on('dialog',d=>d.accept());
  await p.goto(url+path,{waitUntil:'domcontentloaded'});
 };
 await ctx.addInitScript(()=>{
  Object.defineProperty(navigator,"connection",{configurable:true,value:{saveData:true}}); // Pula o vídeo de entrada durante a coleta.
  const fake={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',email:'teste@example.invalid',user_metadata:{},app_metadata:{},aud:'authenticated',role:'authenticated'};
  const original=window.fetch.bind(window);
  const json=data=>new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json'}});
  const period='2030-02';
  const targets=[
   {kind:'caretaker_water',meter_id:'c',label:'Água da casa do caseiro',code:'A1'},
   {kind:'energy',meter_id:'two',lot_number:'2',label:'Lote 2 · Energia'},
   {kind:'pump',meter_id:'pump',label:'Relógio da bomba'},
   {kind:'water',meter_id:'one',lot_number:'1',label:'Lote 1 · Água',pending_slot:true},
   {kind:'energy',meter_id:'e',lot_number:'10/11',label:'Lotes 10/11 · Energia',pending_slot:true},
   {kind:'water',meter_id:'w',lot_number:'10/11',label:'Lotes 10/11 · Água',pending_slot:true},
   {kind:'water',meter_id:'b',lot_number:'18-B',label:'Lote 18-B · Água',code:'B1'}
  ];
  Object.defineProperty(window,'PONTAL_CONFIG',{configurable:true,set(cfg){
   const auth='sb-'+new URL(cfg.supabaseUrl).hostname.split('.')[0]+'-auth-token';
   if(!localStorage.getItem(auth))localStorage.setItem(auth,JSON.stringify({access_token:'so-para-teste',refresh_token:'ficticio',token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,user:fake}));
   window.authKey=auth;
   Object.defineProperty(window,'PONTAL_CONFIG',{value:cfg});
  }});
  window.fetch=async(input,init={})=>{
   const u=new URL(input.url||input,location.href);
   if(u.origin===location.origin)return original(input,init);
   const method=u.pathname.split('/').pop(),params=typeof init.body==='string'?JSON.parse(init.body):{};
   if(!navigator.onLine||window.noNetwork)throw new TypeError('Failed to fetch');
   if(method==='user')return json(fake);
   if(method==='pontal_pendencia_cadastro')return json(null);
   if(method==='pontal_ronda_access')return json({manager:false,caretaker:true,collector:true});
   if(method==='pontal_ronda_field_feed')return json({period,targets});
   if(method==='pontal_ronda_meter_ids')return json([{meter_id:'b',serial_number:''}]);
   if(method==='pontal_ronda_field_record'||method==='pontal_ronda_receive'){
    const t=targets.find(t=>t.meter_id===params.p_meter);
    if(!t||params.p_period!==period)throw Error('Destino inesperado');
    if(params.p_absent){targets.splice(targets.indexOf(t),1);return json({absent:true});}
    if(params.p_confirm){t.photo={received_at:'2030-03-01'};t.pending_slot=false;}
    return json({received:!!t.photo,path:params.p_id+'.jpg'});
   }
   if(u.pathname.includes('/storage/v1/object/ronda-medidores/')){
    if(!(init.body instanceof FormData)||init.body.get('')?.type!=='image/jpeg')throw Error('Foto inválida');
    window.uploads=(window.uploads||0)+1;return json({Key:'arquivo.jpg'});
   }
   return json([]);
  };
  window.voicesPlayed=[];
  Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class{constructor(text){this.text=text;}}});
  Object.defineProperty(window,'speechSynthesis',{value:{
   getVoices:()=>[],cancel(){},speak(u){
    window.voicesPlayed.push([u.lang,u.volume,u.text,!!window.openingCamera]);
    if(window.failVoice)u.onerror();else{u.onstart();u.onend();}
   }
  }});
  if(navigator.mediaDevices)navigator.mediaDevices.getUserMedia=async()=>{
   window.openingCamera=true;
   const canvas=document.createElement('canvas');canvas.width=720;canvas.height=540;
   const g=canvas.getContext('2d');
   const draw=()=>{
    g.fillStyle='#ddd';g.fillRect(0,0,720,540);g.fillStyle='#666';g.font='bold 35px monospace';g.fillText('012345 m³',240,280);
   };
   draw();setInterval(draw,90);return canvas.captureStream(12);
  };
 });
 const ready=async()=>p.locator('[data-offline-state=ready]').waitFor();
 const queue=()=>p.evaluate(async()=>{const {currentOfflineRoute}=await import('./ronda.js'),{queueGet}=await import('./ronda-local.js');const r=await currentOfflineRoute();return (await queueGet(r.user,r.period)).map(row=>[row.meter,row.absent||false,row.blob?.type]);});
 await newPage();await ready();
 assert.equal(await p.locator('[data-field-place]').inputValue(),'Casa do caseiro');
 console.log('Interface e lista conferidas.');
 await p.close();disconnected=true;if(!useWebkit)await ctx.setOffline(true);
 await newPage('?origem=wifi');await ready();
 await p.getByText('Sem internet',{exact:true}).waitFor();
 await p.close();
 await newPage('index.html?origem=icone#ronda');await ready();
 await p.getByText('Sem internet',{exact:true}).waitFor();
 const places=p.locator('[data-field-place]');
 assert.deepEqual(await places.locator('option').allTextContents(),['Casa do caseiro','Lote 1','Relógio da bomba','Lote 2','Lotes 10/11','Lote 18-B']);
 await places.selectOption('Lote 1');
 await p.locator('[data-ronda=absent][data-id=one]').click();
 await p.locator('[data-ronda=shoot][data-id=pump]').waitFor();
 assert.equal(await places.inputValue(),'Relógio da bomba');
 await p.locator('[data-ronda=undo-absence]').click();
 await p.locator('[data-ronda=undo-absence]').waitFor({state:'detached'});
 await p.locator('[data-field-place]').selectOption('Lotes 10/11');
 for(const width of [320,360,390,430,768,1366]){
  await p.setViewportSize({width,height:844});
  for(const size of ['normal','grande','maior']){
   assert.ok(await p.evaluate(size=>{
    document.documentElement.dataset.texto=size;
    return document.documentElement.scrollWidth<=innerWidth+1&&[...document.querySelectorAll('.round-picker :is(button,select)')].filter(x=>x.getClientRects().length).every(x=>x.getBoundingClientRect().right<=innerWidth+1&&x.getBoundingClientRect().height>=43);
   },size),'Layout '+width+' '+size);
  }
 }
 await p.setViewportSize({width:390,height:844});
 await p.evaluate(()=>document.documentElement.dataset.texto='normal');
 if(process.env.RONDA_SCREEN)await p.screenshot({path:process.env.RONDA_SCREEN,fullPage:true});
 await p.locator('[data-ronda=absent][data-id=e]').click();
 await p.locator('[data-ronda=undo-absence]').click();
 await p.locator('[data-ronda=absent][data-id=e]').click();
 await p.locator('[data-ronda=undo-absence]').waitFor();
 assert.equal((await queue()).length,1);
 await p.locator('[data-ronda=pending]').click();
 assert.equal(await p.evaluate(()=>window.voicesPlayed.length),1);
 if(!useWebkit){
  await p.locator('[data-ronda=shoot][data-id=w]').click();
  await p.waitForFunction(()=>document.querySelector('video')?.videoWidth>0);
  assert.deepEqual(await p.evaluate(()=>window.voicesPlayed.at(-1)),['pt-BR',1,'Lotes 10/11 · Água. Enquadre os números e toque em Fotografar visor.',false]);
  await p.evaluate(()=>window.failVoice=true);
  await p.locator('.ronda-repeat').click();
  await p.getByText(/A voz não iniciou/).waitFor();
  await p.evaluate(()=>window.failVoice=false);
  await p.locator('.ronda-repeat').click();
  await p.locator('[data-voice-status]').waitFor({state:'hidden'});
  await p.locator('.ronda-shot:not([disabled])').click();
  await p.locator('[data-photo-advice]').waitFor();
  await p.locator('[data-ronda=retake]').click();
  await p.locator('.ronda-exit').click();
  await p.locator('[data-ronda=identify]').click();
  await p.locator('[data-photo-advice]').waitFor();
  await p.getByRole('button',{name:'Cadastrar medidor e salvar foto'}).click();
  await p.locator('[data-field-place]').waitFor();
  assert.equal((await queue()).find(t=>t[0]==='w')[2],'image/jpeg');
  await places.selectOption('Relógio da bomba');
  await p.locator('[data-ronda=shoot][data-id=pump]').click();
  await p.waitForFunction(()=>document.querySelector('video')?.videoWidth>0);
  await p.locator('.ronda-shot:not([disabled])').click();
  await p.getByRole('button',{name:'Salvar foto',exact:true}).click();
  await p.locator('[data-ronda=shoot][data-id=two]').waitFor();
  assert.equal(await places.inputValue(),'Lote 2');
  assert.equal((await queue()).find(t=>t[0]==='pump')[2],'image/jpeg');
 }
 await p.close();await newPage();await ready();
 assert.equal((await queue()).length,useWebkit?1:3);
 console.log('Três reaberturas sem rede, fila e 18 combinações de tela conferidas.');
 disconnected=false;await p.evaluate(()=>window.noNetwork=false);if(!useWebkit)await ctx.setOffline(false);await p.evaluate(()=>window.dispatchEvent(new Event('online')));
 await p.waitForFunction(async()=>{const r=await (await import('./ronda.js')).currentOfflineRoute();return !(await (await import('./ronda-local.js')).queueGet(r.user,r.period)).length;});
 assert.equal(await p.evaluate(()=>window.uploads||0),useWebkit?0:2);
 await p.evaluate(()=>{const v=JSON.parse(localStorage.getItem(authKey));v.user.id='outra-conta';localStorage.setItem(authKey,JSON.stringify(v));});
 await p.close();disconnected=true;if(!useWebkit)await ctx.setOffline(true);
 await newPage();
 await p.locator('#retry-app,#login-form').first().waitFor();
 assert.equal(await p.locator('[data-field-place]').count(),0);
 assert.deepEqual(errors,[]);
 console.log('Reenvio e bloqueio em outra conta conferidos.');
} catch(e){
 console.error(errors,await p?.locator('body').innerText({timeout:1700}).catch(()=>''),await p?.evaluate(async()=>({worker:navigator.serviceWorker?.controller?.state,cache:await caches.keys()})).catch(()=>null));throw e;
} finally{await b?.close();server.closeAllConnections();server.close();await rm(dir,{recursive:true,force:true});}
