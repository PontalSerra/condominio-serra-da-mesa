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
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',timezoneId:'America/Sao_Paulo',serviceWorkers:'block'});
 const origin='http://127.0.0.1:'+server.address().port;
 await context.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
 const today='2027-03-16',month='2027-03',owner='10000000-0000-4000-8000-000000000099';
 const period={id:month,status:'closed',due_date:'2027-04-20',energy_rate:1,general_prev:0,general_curr:10,general_invoice:10,pump_prev:0,pump_curr:0,pump_invoice:0,pump_inside_general:true,water_unit_confirmed:true,water_divisor:1,caretaker:0,lighting:0,provision:0,extra_amount:0,extra_scope:'built',solar_per_lot:0};
 const seed={
  owners:[{id:owner,name:'Pessoa de teste',opening_balance:0,opening_balance_reviewed:true,active:true}],
  lots:[{id:'a',owner_id:owner,number:'9-A',built:true},{id:'b',owner_id:owner,number:'9-B',built:false}],
  periods:[period],payment_config:[{id:1,pix_enabled:false}],
  invoices:[{id:'fatura',owner_id:owner,period_id:month,current_amount:1234.56,due_date:period.due_date,
   items:[{label:'Taxa de teste',amount:1234.56,code:'fee'}],snapshot:{owner_name:'Pessoa de teste',lot_numbers:['9-A','9-B']}}],
  finance_entries:[{id:'conta',description:'Bomba de água',due_on:today,amount:120,direction:'payable',issued_on:'2027-03-01',category:'Teste'}]
 };
 const page=await context.newPage(),errors=[],cuts=[];
 page.setDefaultTimeout(7000);
 page.on('pageerror',error=>errors.push(error.message));
 page.on('response',res=>{if(res.url().includes('/assets/retro/')&&!res.ok())errors.push(res.status()+' '+res.url());});
 await page.clock.setFixedTime(new Date(today+'T15:00:00Z'));
 await page.addInitScript(data=>localStorage.setItem('pontal_da_serra_demo_v031',JSON.stringify(data)),seed);
 await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
 const admin=page.locator('.admin-home .main>.top'),resident=page.locator('.resident-cover');
 const theme=page.locator('.settings-compact [data-theme-select]');
 const nav=id=>page.locator('.nav [data-id="'+id+'"]:visible').first().tap();
 const saved=value=>page.evaluate(v=>document.documentElement.dataset.theme===v&&localStorage.getItem('pontal_theme')===v,value);
 async function choose(value){
  await theme.selectOption(value);
  assert.equal(await theme.inputValue(),value);
  assert.ok(await saved(value),'Aplicar e salvar o tema '+value);
 }
 async function hasArt(target){
  return target.evaluate(el=>[el,...el.querySelectorAll('*')].some(node=>
   node.currentSrc?.includes('/assets/retro/lago.webp')||[null,'::before','::after'].some(pseudo=>
    getComputedStyle(node,pseudo).backgroundImage.includes('/assets/retro/lago.webp'))));
 }
 async function checkArt(target){
  assert.ok(await hasArt(target),'Paisagem retrô no cabeçalho');
  await page.evaluate(async()=>{const img=new Image();img.src='assets/retro/lago.webp';await img.decode();});
  await page.emulateMedia({media:'print'});
  assert.equal(await hasArt(target),false,'Retirar paisagem na impressão');
  await page.emulateMedia({media:'screen'});
 }
 async function layout(view,selector){
  const root=page.locator(selector);
  await root.waitFor();
  for(const width of [320,360,390,430,768,1366]){
   await page.setViewportSize({width,height:844});
   for(const size of ['normal','grande','maior']){
    const issues=await root.evaluate(async(el,size)=>{
     document.documentElement.dataset.texto=size;
     await new Promise(requestAnimationFrame);
     await document.fonts.ready;
     const items=[el,...el.querySelectorAll('button,select,input,textarea,summary,label,h1,h2,h3,.resident-amount,.theme-preferences,.task-shortcuts,.settings-compact')];
     const errors=[],measure=document.createElement('canvas').getContext('2d');
     if(document.documentElement.scrollWidth>innerWidth+1)errors.push('página '+document.documentElement.scrollWidth);
     for(const item of items){
      if(!item.checkVisibility()||!item.getClientRects().length)continue;
      const rect=item.getBoundingClientRect();
      // O select fechado pode truncar a opção mesmo com scrollWidth igual a clientWidth.
      if(item.matches('select:not([multiple])')){
       const css=getComputedStyle(item),label=item.selectedOptions[0]?.label||'';
       const available=item.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight)-18; // seta nativa
       measure.font=css.fontWeight+' '+css.fontSize+' '+css.fontFamily;
       if(measure.measureText(label).width>available+2)errors.push(['Opção cortada',item.id,label]);
      }
      if(rect.left< -1||rect.right>innerWidth+1||item.scrollWidth>item.clientWidth+2||
       (item.matches('button,summary')&&item.scrollHeight>item.clientHeight+2)){
       errors.push([item.tagName,item.className,item.textContent.trim().slice(0,32),Math.round(rect.left),Math.round(rect.right),item.clientWidth,item.scrollWidth,item.clientHeight,item.scrollHeight]);
      }
     }
     return errors;
    },size);
    if(issues.length)cuts.push({view,width,size,issues});
   }
  }
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(()=>{document.documentElement.dataset.texto='normal';});
 }
 await admin.waitFor();
 assert.equal(await page.evaluate(()=>localStorage.getItem('pontal_theme')),null);
 assert.equal(await hasArt(admin),false);
 await nav('mais');
 assert.equal(await theme.inputValue(),'sun');
 assert.equal(await page.locator('.settings-compact [data-lighting-select]').inputValue(),'auto');
 assert.match(await theme.locator('option[value="retro"]').innerText(),/Retrô/i);
 await choose('retro');
 await checkArt(page.locator('.settings-compact .theme-preferences'));
 await layout('Mais · administração','.shell');
 await nav('dashboard');
 await checkArt(admin);
 await layout('Painel','.shell');
 await page.locator('.admin-home .size-control').tap();
 assert.equal(await page.locator('#modal-root [data-theme-select]').inputValue(),'retro');
 assert.ok(await page.locator('#modal-root [data-retro-note]').isVisible());
 await page.locator('#modal-root [data-text-size]').selectOption('maior');
 await layout('Letra e tema','#modal-root [role=dialog]');
 await page.evaluate(()=>{document.documentElement.dataset.texto=localStorage.getItem('pontal_tamanho_do_texto');});
 await page.locator('#modal-root [data-action="closemodal"].primary').tap();
 assert.equal(await page.evaluate(()=>document.documentElement.dataset.texto),'maior');
 await page.reload({waitUntil:'domcontentloaded'});
 await admin.waitFor();
 assert.ok(await saved('retro'),'Persistir o tema após recarregar');
 assert.equal(await page.evaluate(()=>document.documentElement.dataset.texto),'maior','Preservar o tamanho escolhido em A+');
 await page.locator('.task-shortcuts [data-action="paymentnew"]').tap();
 await page.locator('#payment-owner').selectOption(owner);
 await page.locator('#payment-specific summary').tap();
 await layout('Recebimento','#modal-root [role=dialog]');
 page.once('dialog',dialog=>dialog.accept()); // Descartar o formulário de teste sem gravar.
 await page.locator('#modal-root [role=dialog] header button').first().tap();
 await page.locator('#modal-root [role=dialog]').waitFor({state:'detached'});
 await nav('mais');
 assert.equal(await theme.inputValue(),'retro');
 await choose('light');
 await nav('dashboard');
 assert.equal(await hasArt(admin),false);
 // Alternar o perfil da demonstração sem expor esse controle no aplicativo on-line.
 await page.locator('[data-action="toggle"]').first().evaluate(el=>el.click());
 await resident.waitFor();
 await nav('mais');
 assert.equal(await theme.inputValue(),'light');
 await choose('retro');
 await layout('Mais · morador','.shell');
 await nav('inicio');
 await checkArt(resident);
 assert.match(await page.locator('.resident-amount').innerText(),/1\.234,56/);
 await layout('Início do morador','.shell');
 const ratios=await page.evaluate(()=>{
  function luminance(rgb){
   const [r,g,b]=rgb.match(/\d+/g).map(v=>Number(v)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
   return .2126*r+.7152*g+.0722*b;
  }
  return ['.resident-cover h1','.resident-invoice h2','.resident-amount','.resident-invoice .btn.primary','.nav.mobile .active','.nav.mobile button:not(.active)','.resident-cover .size-control'].map(sel=>{
   let el=document.querySelector(sel),bg=getComputedStyle(el).backgroundColor;
   const text=luminance(getComputedStyle(el).color);
   while(el&&bg==='rgba(0, 0, 0, 0)'){
    el=el.parentElement;
    bg=getComputedStyle(el).backgroundColor;
   }
   const paper=luminance(bg);
   return [sel,(Math.max(text,paper)+.05)/(Math.min(text,paper)+.05)];
  });
 });
 for(const [sel,ratio] of ratios)assert.ok(ratio>=4.5,sel+' contraste '+ratio);
 console.log('Contraste mínimo dos textos avaliados no Início',Math.min(...ratios.map(r=>r[1])).toFixed(2));
 await nav('mais');
 await choose('light');
 await nav('inicio');
 assert.equal(await hasArt(resident),false);
 for(const term of ['retrô','vintage']){
  await page.locator('.home-search #resident-search').fill(term);
  await page.locator('[data-action=theme-options]:visible').first().tap();
  await page.locator('#modal-root [data-theme-select]').selectOption('retro');
  assert.ok(await saved('retro'));
  await page.locator('#modal-root [data-action="closemodal"].primary').tap();
  await page.locator('[data-clear-search]').tap();
  await page.locator('.resident-cover .size-control').tap();
  await page.locator('#modal-root [data-theme-select]').selectOption('light');
  assert.ok(await saved('light'));
  assert.equal(await page.locator('#modal-root [data-retro-note]').isVisible(),false);
  await page.locator('#modal-root [data-action="closemodal"].primary').tap();
 }
 assert.deepEqual(errors,[]);
 assert.deepEqual(cuts,[],'Cortes de tela '+JSON.stringify(cuts));
 console.log('Retrô · administração e morador, persistência, retorno ao Claro, impressão, contraste e seis telas em 6 larguras × 3 tamanhos de letra.');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
