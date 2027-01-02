// Fluxo real do Pontal (modo de demonstração, dados fictícios, sem rede de produção).
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium,webkit} from 'playwright-core';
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
const ios=!!process.env.WEBKIT;
const browser=ios?await webkit.launch({executablePath:process.env.WEBKIT_BIN||webkit.executablePath()}):
 await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox']});
const origin='http://127.0.0.1:'+server.address().port;
const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
await context.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
await context.addInitScript(()=>{
 const sim=window.sim={started:0,stopped:0,allow:true};
 Object.defineProperty(window,'DeviceOrientationEvent',{configurable:true,value:{requestPermission:async()=>sim.allow?'granted':'denied'}});
 Object.defineProperty(navigator,'geolocation',{value:{
  watchPosition(success,err){
   sim.push=(latitude=-14.29584392,longitude=-48.2772462,heading=277,age=0,accuracy=5)=>success({
    timestamp:Date.now()-age,coords:{latitude,longitude,accuracy,heading,speed:heading===null?0:4}
   });
   sim.fail=code=>err({code});return ++sim.started;
  },clearWatch(){sim.stopped++;}
 }});
});
const page=await context.newPage(),errors=[];
page.setDefaultTimeout(20000);
page.on('pageerror',e=>{console.log('erro',e.message);errors.push(e.message);});
const el=k=>page.locator('#lag-'+k),panel=page.locator('pontal-proa');
const ready=async()=>page.waitForFunction(()=>{
 const root=document.querySelector('pontal-proa').shadowRoot;
 const c=root.querySelector('#lag-view');
 return !root.querySelector('#lag-content').hidden&&c.width>200&&c.getContext('2d').getImageData(10,10,1,1).data[3]===255;
});
const shot=async id=>{
 if(process.env.SNAPSHOTS)await panel.screenshot({path:process.env.SNAPSHOTS+'/'+(ios?'wk-':'cr-')+id+'.png'});
};
try{
 await page.goto(origin+'/');
 await page.locator('[data-action=toggle]').first().evaluate(e=>e.click());
 await page.locator('[data-action=nav][data-id=barco]:not(#gps-indicator)').first().evaluate(e=>e.click());
 await el('toggle').tap();await ready();
 await shot('demo');
 for(const [i,a] of ['277° O','224° SO','183° S','268° O'].entries()){
  await panel.locator('[data-spot="'+i+'"]').tap();assert.equal(await el('deg').innerText(),a);
 }
 await el('next').tap();assert.equal(await el('deg').innerText(),'283° O');
 await el('range').fill('90');assert.equal(await el('deg').innerText(),'90° L');
 await panel.locator('[data-target="1"]').tap();
 assert.equal(await page.evaluate(()=>sim.started),0);
 for(const width of [320,360,390,430,768,1280]){
  await page.setViewportSize({width,height:844});
  for(const size of ['14px','18px','22px']){
   const clipped=await panel.evaluate((e,size)=>{
    document.body.style.fontSize=size;
    return [e,...e.shadowRoot.querySelectorAll('button,summary,.lag-pitch,.lag-shell,.lag-meta,.lag-control')].filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.id||n.className||n.tagName);
   },size);
   assert.deepEqual(clipped,[]);
  }
  if(width===320)await shot('small');
 }
 await page.evaluate(()=>document.body.style.fontSize='');
 await page.setViewportSize({width:390,height:844});
 await el('gps').tap();
 await page.evaluate(()=>sim.push());
 await ready();
 await el('type').filter({hasText:'Deslocamento'}).waitFor();
 await shot('live');
 assert.equal(await el('deg').innerText(),'277° O');
 await el('more').tap();
 assert.match(await el('scale').innerText(),/4×/);
 await page.evaluate(()=>sim.push(-14.28279587,-48.28157127,183));
 await shot('c');
 await page.evaluate(()=>sim.push(undefined,undefined,null));
 assert.equal(await el('deg').innerText(),'—');
 await panel.getByText('Bússola',{exact:true}).tap();
 await page.evaluate(()=>window.dispatchEvent(Object.assign(new Event('deviceorientation'),{webkitCompassHeading:299,webkitCompassAccuracy:5})));
 assert.equal(await el('deg').innerText(),'277° O');
 await shot('compass');
 await el('next').tap();
 assert.equal(await el('type').innerText(),'Direção manual');
 await page.evaluate(()=>sim.allow=false);
 await panel.getByText('Bússola',{exact:true}).tap();
 await el('sensor').filter({hasText:'indisponível'}).waitFor();
 await page.evaluate(()=>sim.push(-14.2993753,-48.2711598));
 await el('place').filter({hasText:'fora da água'}).waitFor();
 await page.evaluate(()=>sim.push(0,0));
 await el('message').filter({hasText:'fora do trecho'}).waitFor();
 assert.ok(!await el('content').isVisible());
 await page.evaluate(()=>sim.push(undefined,undefined,180,25000));
 await el('message').filter({hasText:'posição antiga'}).waitFor();
 await page.evaluate(()=>sim.fail(1));
 await el('message').filter({hasText:'negada'}).waitFor();
 assert.equal(await page.evaluate(()=>sim.stopped),1);
 await el('gps').tap();await page.evaluate(()=>sim.push());await ready();
 await el('demo').tap();
 assert.equal(await page.evaluate(()=>sim.stopped),2);
 await el('toggle').tap();
 await page.locator('[data-action=navigation-depart]').click();
 const form=page.locator('#navigation-depart-form');
 await form.locator('[name=vessel]').fill('Lancha de teste');await form.locator('[name=destination]').fill('Lago');
 await form.locator('[name=gps]').check();await form.locator('[type=submit]').click();
 await page.locator('[data-trilha=pause]').waitFor();
 await page.evaluate(()=>{sim.push(undefined,undefined,277,9000);sim.push(-14.29585,-48.27745,277,3000);});
 await page.locator('[data-trilha=turn]').waitFor();
 await el('toggle').tap();await ready();
 assert.equal(await page.evaluate(()=>sim.started),3);
 assert.equal(await el('type').innerText(),'Deslocamento');
 await page.locator('[data-trilha=turn]').click();
 await el('scale').filter({hasText:'Setas'}).waitFor();
 await page.locator('[data-trilha=pause]').click();await el('panel').waitFor({state:'hidden'});
 await page.locator('[data-trilha=resume]').click();
 await page.evaluate(()=>sim.push());
 await el('toggle').tap();await ready();
 await el('toggle').tap();
 assert.equal(await page.evaluate(()=>sim.stopped),3);
 await page.locator('[data-trilha=pause]').click();
 await page.locator('[data-trilha=resume]').waitFor();
 assert.equal(await page.evaluate(()=>sim.stopped),4);
 assert.deepEqual(errors,[]);
 console.log('205 · quatro vistas, seis larguras, movimento, bússola, recorte, sinal, privacidade, trilha e volta OK');
}catch(e){
 console.log((await panel.evaluate(n=>n.shadowRoot?.textContent.split('</style>').at(-1).slice(-1900)).catch(()=>'')));
 await shot('error');throw e;
}finally{await browser.close();server.close();}
