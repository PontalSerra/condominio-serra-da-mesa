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
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:false,reducedMotion:'reduce',timezoneId:'America/Sao_Paulo',serviceWorkers:'block'});
 const origin='http://127.0.0.1:'+server.address().port;
 await context.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
 const today='2027-09-16',month='2027-09',owner='10000000-0000-4000-8000-000000000099';
 const period={id:month,status:'closed',due_date:'2027-10-20',energy_rate:1,general_prev:0,general_curr:10,general_invoice:10,pump_prev:0,pump_curr:0,pump_invoice:0,pump_inside_general:true,water_unit_confirmed:true,water_divisor:1,caretaker:0,lighting:0,provision:0,extra_amount:0,extra_scope:'built',solar_per_lot:0};
 const seed={
  owners:[{id:owner,name:'Pessoa de teste',opening_balance:0,opening_balance_reviewed:true,active:true}],
  lots:[{id:'a',owner_id:owner,number:'9-A',built:true},{id:'b',owner_id:owner,number:'9-B',built:false}],
  periods:[period],payment_config:[{id:1,pix_enabled:false}],
  invoices:[{id:'fatura',owner_id:owner,period_id:month,current_amount:1234.56,due_date:period.due_date,
   items:[{label:'Taxa de teste',amount:1234.56,code:'fee'}],snapshot:{owner_name:'Pessoa de teste',lot_numbers:['9-A','9-B']}}],
  finance_entries:[{id:'conta',description:'Bomba de água',due_on:today,amount:120,direction:'payable',issued_on:'2027-09-01',category:'Teste'}]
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
 const nav=id=>page.locator('.nav [data-id="'+id+'"]:visible').first().press('Enter');
 const saved=value=>page.evaluate(v=>document.documentElement.dataset.theme===v&&localStorage.getItem('pontal_theme')===v,value);
 async function choose(value){
  await theme.selectOption(value);
  assert.equal(await theme.inputValue(),value);
  assert.ok(await saved(value),'Aplicar e salvar o tema '+value);
 }

 // Preferência real de fonte do Chromium, sem alterar o CSS nem simular zoom com DPR.
 const client=await context.newCDPSession(page);
 const modal=page.locator('#modal-root [role=dialog]');
 await admin.waitFor();
 await nav('mais');await choose('retro');

 async function checkScreen(name,selector='.shell'){
  const root=page.locator(selector);
  await root.waitFor();
  for(const width of [320,360,390,430,640,768,1366]){
   await page.setViewportSize({width,height:844});
   for(const standard of [16,24,32]){
    await client.send('Page.setFontSizes',{fontSizes:{standard}});
    for(const size of ['normal','grande','maior']){
     const issues=await root.evaluate(async(el,{standard,size})=>{
      document.documentElement.dataset.texto=size;
      const prefs=el.querySelector('[data-text-size]');
      if(prefs)prefs.value=size;
      await new Promise(requestAnimationFrame);
      await document.fonts.ready;
      const issues=[],canvas=document.createElement('canvas').getContext('2d');
      if(getComputedStyle(document.documentElement).fontSize!==standard+'px')issues.push('Tamanho padrão não aplicado');
      if(el.matches('.shell')&&document.documentElement.scrollWidth>innerWidth+1)issues.push('Página com rolagem horizontal');
      const bar=el.querySelector('.nav.mobile');
      if(bar?.checkVisibility()&&bar.clientHeight>parseFloat(getComputedStyle(el.querySelector('.main')).paddingBottom))issues.push('Barra inferior cobre conteúdo');
      const items=el.querySelectorAll('button,select,input,summary,label,h1,h2,h3,.resident-amount,.theme-preferences,.touch-preferences,.settings-compact,.bill,.bill-body,.bill-grid,.bill-total,.balance-row,p,.day-plan');
      for(const item of [el,...items]){
       if(!item.checkVisibility()||!item.getClientRects().length)continue;
       const r=item.getBoundingClientRect();
       if(r.left< -1||r.right>innerWidth+1||item.scrollWidth>item.clientWidth+2||
         (item.matches('button,summary')&&item.scrollHeight>item.clientHeight+2)){
        issues.push([item.tagName,item.id||item.className,item.innerText.slice(0,32)]);
       }
       if(item.matches('select:not([multiple])')){
        const s=getComputedStyle(item),label=item.selectedOptions[0]?.label||'';
        canvas.font=s.fontWeight+' '+s.fontSize+' '+s.fontFamily;
        if(canvas.measureText(label).width>item.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight)-16)issues.push('Opção cortada '+label);
       }
      }
      return issues;
     },{standard,size});
     if(issues.length)cuts.push({name,width,standard,size,issues});
    }
   }
  }
  await page.setViewportSize({width:390,height:844});
  await client.send('Page.setFontSizes',{fontSizes:{standard:16}});
  await page.evaluate(()=>{document.documentElement.dataset.texto='normal';});
 }
 await checkScreen('Mais · administração');
 await nav('dashboard');
 await checkScreen('Painel');
 await page.locator('.admin-home .size-control').press('Enter');
 await checkScreen('Letra e tema','#modal-root [role=dialog]');
 await page.keyboard.press('Escape');
 await modal.waitFor({state:'detached'});
 await page.locator('[data-action="toggle"]').first().evaluate(el=>el.click());
 await resident.waitFor();
 await checkScreen('Início');
 await page.locator('.resident-invoice button').press('Enter');
 await checkScreen('Fatura','#modal-root [role=dialog]');
 await page.keyboard.press('Escape');
 await modal.waitFor({state:'detached'});
 await nav('mais');
 await checkScreen('Mais · morador');
 await nav('inicio');
 await page.setViewportSize({width:320,height:640});
 await client.send('Page.setFontSizes',{fontSizes:{standard:32}});
 // O foco do teclado precisa permanecer visível, inclusive acima da barra fixa.
 async function press(key,selector){
  await page.keyboard.press(key);
  await page.waitForFunction(selector=>{
   const el=document.activeElement,r=el.getBoundingClientRect();
   return el.matches(selector+':focus-visible')&&getComputedStyle(el).outlineStyle!=='none'&&
    el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  },selector);
 }
 await page.locator('.resident-cover .size-control').focus();
 await press('Enter','.modal');
 await press('Tab','.modal [data-pontal-back]');
 await press('Tab','[data-text-size]');
 await press('End','[data-text-size]');
 assert.equal(await page.evaluate(()=>document.documentElement.dataset.texto),'maior');
 await press('Tab','.modal [data-theme-select]');
 await press('Tab','.modal [data-lighting-select]');
 await press('Tab','.modal .primary');
 await press('Tab','.modal [data-pontal-back]');
 await press('Shift+Tab','.modal .primary');
 await page.keyboard.press('Enter');
 await modal.waitFor({state:'detached'});
 await page.waitForFunction(()=>document.activeElement.matches('.resident-cover .size-control:focus-visible'));
 await page.locator('.resident-invoice button').focus();
 await press('Enter','.modal');
 await press('Tab','.modal [data-pontal-back]');
 await press('Tab','.modal [data-action=paydebt]');
 await page.keyboard.press('Escape');
 await modal.waitFor({state:'detached'});
 await page.waitForFunction(()=>document.activeElement.matches('.resident-invoice button:focus-visible'));
 assert.deepEqual(errors,[]);
 assert.deepEqual(cuts,[]);
 console.log('Retrô · teclado e 6 telas em 7 larguras × 3 fontes do navegador × 3 opções de A+.');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
