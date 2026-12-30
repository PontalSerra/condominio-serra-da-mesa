import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
const root=new URL('../',import.meta.url);
const types={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',webmanifest:'application/manifest+json',svg:'image/svg+xml',png:'image/png',webp:'image/webp',jpg:'image/jpeg',woff:'font/woff',woff2:'font/woff2',mp4:'video/mp4'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/config.js'){res.setHeader('content-type','text/javascript');res.end('window.PONTAL_CONFIG={supabaseUrl:"https://example.invalid",supabaseAnonKey:"fixture"};');return;}
  const file=new URL(path==='/'?'index.html':path.slice(1),root);
  if(!file.href.startsWith(root.href)){res.writeHead(403).end();return;}
  const body=await readFile(file);res.setHeader('content-type',types[path.split('.').at(-1)]||(path==='/'?types.html:'application/octet-stream'));res.end(body);
 }catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 const origin='http://127.0.0.1:'+server.address().port;
 // Apenas a cópia da aplicação entregue ao navegador de teste recebe estas contas fictícias.
 const page=await context.newPage(),errors=[];
 page.setDefaultTimeout(5000);
 page.on('dialog',d=>d.accept());page.on('pageerror',e=>errors.push(e.message));
 await context.route('**/*',async route=>{
  const url=route.request().url();
  if(!url.startsWith(origin+'/'))return route.abort();
  if(url!==origin+'/app.js')return route.continue();
  const src=await readFile(new URL('../app.js',import.meta.url),'utf8');
  const setup=()=> {
   const plan={road:[[16,0],[22,0],[22,60],[16,60]],lakeSide:[[0,0],[20,0],[38,0]],
    parcels:{4:[[0,15],[16,15],[16,30],[0,30]],5:[[0,30],[16,30],[16,45],[0,45]],
    6:[[22,30],[38,30],[38,45],[22,45]],7:[[22,15],[38,15],[38,30],[22,30]]}};
   const lots=['4','5','6','7'].map((number,i)=>({id:'l'+number,number,owner_id:i<2?'o':'o'+number,built:i===0||i===2}));
   const doc={published:false,document_path:'sample',lot_map_layout:{path:'sample',plan}};
   window.closePanel=()=>hideModal();
   window.place=()=>document.querySelector('#lot-map-view').captureMap().scene;
   window.run=async(admin=true)=>{
    role=admin?'admin':'owner';remoteUser={id:admin?'a':'u'};accountIsAdmin=admin;
    currentOwnerId=admin?null:'o';workingProfile=null;registrationGate=null;active='mapalotes';
    const owners=[{id:'o',name:'Pessoa A',login_user_id:'u'},{id:'o6',name:'Pessoa B'},{id:'o7',name:'Pessoa C'}];
    store={...freshDemo(),owners,lots,lot_access:[],community_items:[doc],owner_members:[]};
    missingFeatures=[];accessLoadedAt='agora';ownerships=[];
    accessOverview=owners.map(o=>({owner_id:o.id,users:o.id==='o'?[{user_id:'u',confirmed:true}]:[]}));
    portraitProfiles=[{user_id:'u',full_name:'Pessoa A'}];
    const context=peopleContext();
    window.directoryHTML=personList(owners.map(o=>household(o,context)),context);
    window.calls=[];
    sb={rpc:async fn=>{
     window.calls.push(fn);
     if(fn==='pontal_admin_map_ranches')return {data:[]};
     if(fn==='pontal_resident_lot_map')return {data:{plan,lots:lots.map(l=>({number:l.number,built:l.built,map_group:l.owner_id,people:[{name:'Nome fictício'}]}))}};
     throw Error(fn);
    }};
    document.querySelector('#app').innerHTML='<div class="shell '+(admin?'':'resident-shell')+'"><aside class="sidebar"></aside><main class="main"><section class="card plan-page community-plan-page"><div class="sect"><h2>Mapa dos lotes</h2><button>Voltar</button></div><div id="lot-map-view"></div></section></main></div><div id="modal-root"></div>';
    await showCommunityLotMap(document.querySelector('#lot-map-view'));
   };
   Object.defineProperty(navigator,'share',{value:async d=>{window.shared=d.text;}});
   Object.defineProperty(navigator,'clipboard',{value:{writeText:async d=>{window.copied=d;}}});
  };
  await route.fulfill({contentType:'text/javascript',body:src.replace('\nboot();','\n('+setup.toString()+')();')});
 });
 await page.goto(origin+'/');await page.waitForFunction(()=>!!window.run);
 await page.emulateMedia({reducedMotion:'reduce'});
 const by=s=>page.locator(s),mode=name=>by('button[data-view="'+name+'"]').click();
 const frame=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
 const check=async()=>{
  await frame();
  const result=await by('.lot-scene canvas').evaluate(c=>{
   const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   return [c.clientHeight,new Set(new Uint32Array(pixels.buffer)).size,
    document.documentElement.scrollWidth-innerWidth,c.parentElement.scrollWidth-c.parentElement.clientWidth,c.clientWidth];
  });
  assert.ok(result[0]>=120&&result[1]>12&&result[2]<=2&&result[3]<=2&&result[4]>=280,JSON.stringify(result));
 };
 for(const [width,height] of [[320,568],[360,640],[390,844],[430,932],[768,1024],[1366,768]]){
  await page.setViewportSize({width,height});
  await page.evaluate(()=>window.run());
  assert.deepEqual(await page.evaluate(()=>window.calls),['pontal_admin_map_ranches']);
  assert.match(await page.evaluate(()=>window.directoryHTML),/1 de 3 com cadastro/);
  assert.match(await by('.lot-key').innerText(),/1 de 3 com cadastro/);
  for(const [lot,kind,status] of [[4,'home','on'],[4,'lamp','on'],[6,'home','off'],[7,'lamp','off']]){
   assert.equal(await by('[data-map-lot="'+lot+'"] use.mh-'+status+'[href="#pontal-'+kind+'"]').count(),1);
  }
  await by('[data-map-find]').fill('4');
  await mode('model');await by('.lot-scene canvas').waitFor();await check();
  assert.equal(await page.evaluate(()=>window.place().view.selected),'4');
  for(const sky of ['day','dusk','night']){
   await by('[data-sky]').selectOption(sky);await check();
   assert.equal(await by('.lot-scene').getAttribute('data-sky-mode'),sky);
  }
  await by('[data-sky]').selectOption('auto');
  const original=await page.evaluate(()=>window.place().view);
  await by('[data-lake]').click();await check();
  assert.equal((await page.evaluate(()=>window.place())).view.atLake,true);
  await by('[data-lake]').click();await check();
  assert.deepEqual(await page.evaluate(()=>window.place().view),original);
  await mode('walk');await check();
  const start=await page.evaluate(()=>window.place());
  await by('[data-move="1"]').click();await frame();
  assert.ok((await page.evaluate(()=>window.place())).view.index>start.view.index);
  await by('[data-turn="-1"]').click();await frame();
  assert.notEqual((await page.evaluate(()=>window.place())).view.yaw,start.view.yaw);
  await page.evaluate(()=>document.documentElement.dataset.lighting='night');await check();
  assert.equal(await by('.lot-scene').getAttribute('data-sky-mode'),'night');
  await by('[data-map-find]').fill('Pessoa');await by('[data-lot-pick]').selectOption('6');
  await by('.modal .lot-registration.is-off').waitFor();
  await page.evaluate(()=>window.closePanel());
  await mode('flat');await by('[data-directions]').click();
  assert.equal(await by('.trip-links a').count(),3);
  await by('[data-copy-point]').click();
  await by('[data-share-point]').click();
  assert.equal(await page.evaluate(()=>window.copied),'-14.2993753,-48.2711598');
  assert.match(await page.evaluate(()=>window.shared),/google.com\/maps\/dir/);
  await page.evaluate(()=>{window.closePanel();document.documentElement.dataset.lighting='day';});
  await page.evaluate(()=>window.run(false));
  assert.deepEqual(await page.evaluate(()=>window.calls),['pontal_resident_lot_map']);
  assert.equal(await by('.lot-key,.lot-registration,.lot-art,.mh-off,.mh-on').count(),0);
  assert.doesNotMatch(await page.evaluate(()=>window.directoryHTML),/lot-registration/);
  await mode('model');await by('.lot-scene canvas').waitFor();await check();
  assert.equal((await page.evaluate(()=>window.place())).view.atLake,true);
  await by('[data-lake]').click();await check();
  assert.equal((await page.evaluate(()=>window.place())).view.atLake,false);
  await mode('flat');
  await by('[data-map-mine]').click();await mode('walk');await by('.lot-scene canvas').waitFor();await check();
  await mode('flat');await by('[data-lot-pick]').selectOption('4');await by('.modal').waitFor();
  assert.equal(await by('.modal .lot-registration').count(),0);
  await page.evaluate(()=>window.closePanel());
  console.log('Mapa e passeio, administração e morador · '+width+' px');
 }
 assert.deepEqual(errors,[]);
}finally{
 await browser?.close();server.close();
}
