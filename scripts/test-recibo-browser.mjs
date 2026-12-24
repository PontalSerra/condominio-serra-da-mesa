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
 const owner='10000000-0000-4000-8000-000000000001',paid='10000000-0000-4000-8000-000000000002',a='10000000-0000-4000-8000-000000000003',b='10000000-0000-4000-8000-000000000004';
 const period=id=>({id,due_date:id+'-20',status:'closed',energy_rate:1,general_prev:0,general_curr:0,general_invoice:0,pump_prev:0,pump_curr:0,pump_invoice:0,pump_inside_general:true,water_unit_confirmed:true,water_divisor:1,caretaker:0,lighting:0,provision:0,extra_amount:0,extra_scope:'built',solar_per_lot:0});
 const invoice=(id,period_id,amount)=>({id,period_id,owner_id:owner,current_amount:amount,due_date:period_id+'-20',items:[{label:'Taxa ordinária',amount,code:'fee'}],snapshot:{owner_name:'TITULAR FICTÍCIO PARA TESTE DE RECIBO',lot_numbers:['4','5']}});
 const seed={owners:[{id:owner,name:'TITULAR FICTÍCIO PARA TESTE DE RECIBO',opening_balance:0,opening_balance_reviewed:true,active:true}],lots:[{id:'lot-1',owner_id:owner,number:'4',built:true},{id:'lot-2',owner_id:owner,number:'5',built:false}],periods:[period('2025-10'),period('2025-11')],meter_readings:[],invoices:[invoice(a,'2025-10',100),invoice(b,'2025-11',90)],payments:[{id:paid,owner_id:owner,amount:100,paid_at:'2025-10-22',method:'pix',reference:'Teste',debt_targets:[a]}],payment_config:[{id:1,pix_enabled:false}],announcements:[]};
 await context.addInitScript(seed=>{localStorage.setItem('pontal_da_serra_demo_v031',JSON.stringify(seed));},seed);
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const confirmations=[];page.on('dialog',d=>{confirmations.push(d.message());return d.accept();});
 await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
 await page.locator('[data-action="finance-section"][data-id="receipts"]').first().waitFor({state:'attached'});
 await page.locator('[data-action="finance-section"][data-id="receipts"]').first().evaluate(el=>el.click());
 const historical=page.locator('[data-action="paymentreceipt"][data-id="'+paid+'"]');
 await historical.waitFor();
 await historical.click();
 const modal=page.locator('#modal-root [role="dialog"]');
 const receipt=modal.locator('[data-payment-receipt]');
 await receipt.getByRole('button',{name:'Enviar recibo pelo WhatsApp'}).waitFor();
 assert.equal(await modal.locator('.pdf-actions').count(),1);
 assert.match(await receipt.innerText(),/Quitação:/);
 assert.doesNotMatch(await modal.innerText(),/Comprovante do lançamento|TypeError|Load failed/);
 for(const width of [320,360,390,430,768,1280]){
  await page.setViewportSize({width,height:844});
  const dimensions=await modal.evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth,actions:[...el.querySelectorAll('.pdf-actions .btn')].map(b=>{const r=b.getBoundingClientRect();return {left:r.left,right:r.right}})}));
  assert(dimensions.scroll<=dimensions.width+3,'Recibo excede a largura '+width);
  for(const btn of dimensions.actions)assert(btn.left>=-1&&btn.right<=width+1,'Ação cortada na largura '+width);
 }
 await page.setViewportSize({width:390,height:844});
 const dl=page.waitForEvent('download');await receipt.getByRole('link',{name:'Baixar PDF',exact:true}).click();
 const pdf=(await readFile(await (await dl).path())).toString('latin1');
 assert.match(pdf,/<5041474f> Tj/);assert.match(pdf,/\/Count 1/);
 await modal.locator('header button').first().click();
 await page.locator('[data-action="paymentnew"]').click();
 await page.locator('#payment-owner').selectOption(owner);
 await page.locator('#payment-form [name="amount"]').fill('90');
 await page.locator('#payment-period').selectOption('2025-11');
 await page.locator('#payment-form [type="submit"]').click();
 assert.match(confirmations.at(-1),/Novembro de 2025/);assert.match(confirmations.at(-1),/Previsão de abatimento/);
 await receipt.getByRole('button',{name:'Enviar recibo pelo WhatsApp'}).waitFor();
 assert.equal(await modal.locator('.pdf-actions').count(),1);assert.match(await receipt.innerText(),/Quitação:/);
 const next=page.waitForEvent('download');await receipt.getByRole('link',{name:'Baixar PDF',exact:true}).click();
 const newPdf=(await readFile(await (await next).path())).toString('latin1');
 assert.match(newPdf,/<5041474f> Tj/);assert.match(newPdf,/\/Count 1/);
 // Usabilidade do Caixa: as rotas abrem os mesmos documentos e o período é explícito.
 await modal.locator('header button').first().click();
 await page.locator('.nav.mobile [data-id="mais"]').click();
 await page.locator('#resident-search').fill('balancete');
 await page.locator('[data-entry][data-id="relatorios"]').click();
 await page.locator('#period-select').selectOption('2025-11');
 await page.locator('[data-action="finance-report"]').click();
 assert.equal(await page.locator('#finance-report-form [name="from"]').inputValue(),'2025-11-01');
 assert.equal(await page.locator('#finance-report-form [name="to"]').inputValue(),'2025-11-30');
 await page.locator('#finance-report-form [type="submit"]').click();
 await modal.getByRole('heading',{name:'Balancete financeiro gerencial',exact:true}).first().waitFor();
 assert.match(await modal.innerText(),/01\/11\/2025 a 30\/11\/2025/);
 assert.match(await modal.innerText(),/Contas em aberto/);
 await modal.locator('header button').first().click();
 await modal.locator('header button').first().click();
 await page.locator('.nav.mobile [data-id="financeiro"]').click();
 await page.locator('[data-action="finance-section"][data-id="owner-debts"]').click();
 for(const width of [320,390,760,1280]){
  await page.setViewportSize({width,height:844});
  assert.equal(await page.locator('.owner-debt-overview [data-action="debt-image"]').isVisible(),true);
  assert.equal(await page.locator('[data-action="debt-image"]').count(),1);
 }
 await page.setViewportSize({width:390,height:844});
 await page.locator('.owner-debt-overview [data-action="debt-image"]').click();
 await modal.getByRole('heading',{name:'Relatório de inadimplência',exact:true}).waitFor();
 const reachable=await modal.locator('[data-debt-authorize]').evaluate(el=>{
  const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
  return !!hit?.closest('#debt-image-panel');
 });
 assert(reachable,'O painel de débitos ficou sobre a janela de imagem');
 await modal.locator('header button').first().click();
 assert.deepEqual(errors,[]);
 console.log('Recibo único, confirmação dos abatimentos, balancete no mês escolhido e imagem de inadimplência acessível no celular.');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
