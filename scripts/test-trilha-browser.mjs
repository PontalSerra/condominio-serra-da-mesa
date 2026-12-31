// Fluxo real do Pontal (modo de demonstração, dados fictícios, sem rede de produção).
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
const root=new URL('../',import.meta.url);
const types={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',webmanifest:'application/manifest+json',svg:'image/svg+xml',png:'image/png',webp:'image/webp',jpg:'image/jpeg',woff:'font/woff',woff2:'font/woff2',mp4:'video/mp4'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/config.js'){res.setHeader('content-type','text/javascript');res.end('window.PONTAL_CONFIG={};');return;}
  const file=new URL(path==='/'?'index.html':path.slice(1),root);
  if(!file.href.startsWith(root.href)){res.writeHead(403).end();return;}
  const body=await readFile(file);res.setHeader('content-type',types[path.split('.').at(-1)]||(path==='/'?types.html:'application/octet-stream'));res.end(body);
 }catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true,serviceWorkers:'block'});
 const origin='http://127.0.0.1:'+server.address().port;
 await context.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
 await context.addInitScript(()=>{
  let cb,err;
  window.sim={watches:0,stops:0,
   push:(lat,lon,age=0,accuracy=5)=>cb({timestamp:Date.now()-age,coords:{latitude:lat,longitude:lon,accuracy,speed:3}}),
   fail:code=>err({code}),
   hide:hidden=>{Object.defineProperty(document,'hidden',{value:hidden,configurable:true});document.dispatchEvent(new Event('visibilitychange'));}
  };
  Object.defineProperty(navigator,'geolocation',{value:{
   watchPosition(success,failure){cb=success;err=failure;return ++window.sim.watches;},
   clearWatch(){window.sim.stops++;}
  }});
 });
 const page=await context.newPage(),errors=[];
 page.setDefaultTimeout(7000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',d=>d.accept(d.type()==='prompt'?'Pedra <privada>':undefined));
 const go=async()=>{await page.locator('[data-action=nav][data-id=barco]:not(#gps-indicator)').first().evaluate(e=>e.click());await page.locator('#gps-spots').waitFor({state:'attached'});};
 const control=action=>page.locator('[data-trilha='+action+']').first();
 const depart=async()=>{
  await page.locator('[data-action=navigation-depart]').click();
  const form=page.locator('#navigation-depart-form');
  await form.locator('[name=vessel]').fill('Barco fictício');
  await form.locator('[name=destination]').fill('Lago de teste');
  assert.equal(await form.locator('[name=gps]').isChecked(),false);
  assert.equal(await form.locator('[name=gpsMode]').isVisible(),false);
  return form;
 };
 await page.goto(origin+'/');
 await page.locator('[data-action=toggle]').first().evaluate(e=>e.click());
 await go();
 let form=await depart();
 await form.locator('[type=submit]').click();
 await control('start').waitFor();
 assert.equal(await page.evaluate(()=>sim.watches),0);
 await page.locator('[data-action=navigation-return]').click();
 form=await depart();
 await form.locator('[name=gps]').check();
 assert.equal(await form.locator('[name=gpsMode]').inputValue(),'private');
 await form.locator('[name=gpsMode]').selectOption('late');
 await form.locator('[type=submit]').click();
 await page.getByText(/Escolha quem avisar ou selecione/).first().waitFor();
 assert.equal(await page.evaluate(()=>sim.watches),0);
 await form.locator('[name=gpsMode]').selectOption('private');
 await form.locator('[type=submit]').click();
 await control('pause').waitFor();
 await page.evaluate(()=>sim.fail(1));
 await page.getByText(/Localização negada/).first().waitFor();
 await control('resume').click();
 await context.setOffline(true);
 await page.evaluate(()=>{sim.push(0,0,16000);sim.push(.0004,.0003,12000);sim.push(.0005,.0006,9000);});
 await control('mark').click();
 await page.locator('#gps-spots summary').filter({hasText:'(1)'}).waitFor();
 await page.evaluate(()=>{sim.hide(true);sim.push(0.001,0.001,7500);sim.hide(false);sim.push(.0008,.001,5000);});
 await page.getByText(/Há lacunas/).first().waitFor();
 await control('turn').click();
 await page.locator('#gps-current h3').filter({hasText:'Voltar pela trilha'}).waitFor();
 await page.evaluate(()=>sim.push(.0007,.0008,2000));
 await control('plus').click();await control('fit').click();
 for(const width of [320,390,430,768,1280]){
  await page.setViewportSize({width,height:844});
  await page.evaluate(w=>document.documentElement.dataset.lighting=w===390?'night':'day',width);
  assert.equal(await page.locator('#gps-panel').evaluate(el=>el.scrollWidth<=el.clientWidth+2),true,'largura '+width);
  if(process.env.TRILHA_SHOTS&&[320,390].includes(width))await page.locator('#gps-current').screenshot({path:'/tmp/gps-'+width+'.png'});
 }
 await control('pause').click();
 await context.setOffline(false);
 await page.locator('[data-action=navigation-return]').click();
 await page.locator('#gps-trips summary').filter({hasText:'(1)'}).waitFor();
 assert.equal(await page.evaluate(()=>sim.watches===sim.stops),true);
 await page.reload();await go();
 assert.equal(await page.evaluate(()=>sim.watches),0);
 await page.locator('#gps-spots summary').click();
 await page.getByText('Pedra <privada>',{exact:true}).first().waitFor();
 await control('spot').click();
 await control('locate').click();
 await page.evaluate(()=>sim.push(.0005,.0006));
 await page.getByText(/Distância em linha reta até o ponto/).waitFor();
 await control('close').click();
 await page.locator('#gps-trips summary').click();
 await control('trip').click();
 await page.locator('#gps-current h3').filter({hasText:'Lago de teste'}).waitFor();
 await control('removeTrip').click();
 await page.locator('#gps-spots summary').filter({hasText:'(0)'}).waitFor();
 // Controlador de produção isolado. A conexão é simulada e nenhuma posição sai da máquina.
 const trial=await context.newPage();
 await trial.goto(origin+'/instalar.html');
 trial.setDefaultTimeout(8000);
 trial.on('pageerror',e=>errors.push(e.message));
 trial.on('dialog',d=>d.accept(d.type()==='prompt'?'Local secreto':undefined));
 await trial.evaluate(async()=>{
  document.body.innerHTML='<div id="gps-panel"></div>';
  const {createTrackController}=await import('./trilha.js');
  window.uid='A';window.calls=[];window.returns=0;
  window.controller=createTrackController({account:()=>uid,h:x=>x,notify:()=>{},reload:async()=>{},
   rpc:async(name,args)=>{
    if(name==='tracks')return [];
    calls.push(args);return args.p_offset+args.p_points.length;
   },returnPlan:async()=>{window.returns++;}});
  window.plan={id:'p1',mine:true,expected_at:new Date(Date.now()+3600000).toISOString(),destination:'Lago'};
  await controller.start(plan,'late');
  sim.push(0,0,15000);
 });
 await trial.waitForFunction(()=>window.calls.length===1);
 await trial.locator('[data-trilha=mark]').click();
 await context.setOffline(true);
 await trial.evaluate(()=>sim.push(.0003,.0003,9000));
 assert.equal(await trial.evaluate(()=>calls.length),1);
 await context.setOffline(false);
 await trial.waitForFunction(()=>window.calls.length===2);
 assert.deepEqual(await trial.evaluate(()=>calls.map(c=>[c.p_offset,c.p_mode,c.p_points[0].length,JSON.stringify(c).includes('secreto')])),[[0,'late',5,false],[1,'late',5,false]]);
 await trial.locator('[data-trilha=revoke]').click();
 await trial.waitForFunction(()=>window.calls.at(-1).p_mode==='off');
 await trial.evaluate(()=>sim.push(.0004,.0005,5000));
 await context.setOffline(true);
 await trial.evaluate(()=>controller.finish('p1'));
 await trial.getByText('Volta pendente',{exact:true}).waitFor();
 assert.equal(await trial.evaluate(()=>window.returns),0);
 await context.setOffline(false);
 await trial.waitForFunction(()=>window.returns===1);
 await trial.locator('#gps-trips summary').filter({hasText:'(1)'}).waitFor();
 assert.equal(await trial.evaluate(()=>calls.length),3);
 await trial.evaluate(async()=>{uid='B';await controller.init();controller.render();});
 await trial.locator('#gps-spots summary').filter({hasText:'(0)'}).waitFor();
 assert.doesNotMatch(await trial.locator('#gps-panel').innerText(),/secreto/);
 await trial.evaluate(async()=>{uid='A';await controller.init();controller.render();});
 await trial.locator('#gps-spots summary').filter({hasText:'(1)'}).waitFor();
 await trial.close();
 assert.deepEqual(errors,[]);
 console.log('199 · GPS opcional, privado, sem internet, retomada, volta, histórico de pesca e cinco larguras OK');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
