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
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 const origin='http://127.0.0.1:'+server.address().port;
 await context.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
 const page=await context.newPage();
 page.setDefaultTimeout(18000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.clock.setFixedTime(new Date('2027-02-19T16:00:00Z'));
 await page.route('**/app.js',async route=>route.fulfill({contentType:'text/javascript',body:(await readFile(new URL('app.js',root),'utf8'))+`
 window.testAdminDate=()=>{openAdminBills();const box=document.querySelector('#assist-owner');box.value=currentOwnerId;renderAssistedBills();};
 window.testOldPix=()=>{
 store.payments=[{id:'pg',owner_id:currentOwnerId,paid_at:'2027-01-30',amount:100,method:'pix',debt_targets:['d']}];
 hideModal();render();
 };
 window.test190=(person,target,enabled)=>{
 hideModal();role=person;active=target;currentOwnerId=store.owners[0].id;
 store.late_fees={enabled:enabled===true,scheduled:enabled==='scheduled',today:'2027-02-19',version:2,rates:[{month:'2027-01',bp:31,available_on:'2027-02-10'}]};
 store.invoices=[{id:'d',period_id:'2026-12',owner_id:currentOwnerId,current_amount:100,due_date:'2027-01-20',items:[{label:'Taxa ordinária',amount:100,code:'fee'}],snapshot:{owner_name:'Exemplo',lot_numbers:['4']}}];
 store.payments=[];store.owners[0].opening_balance=0;store.owners[0].opening_balance_reviewed=true;store.payment_config=[{pix_enabled:true,pix_name:'TESTE',pix_key:'teste@example.invalid',pix_city:'TESTE'}];
 render();
 };`}));
 await page.goto(origin+'/');await page.waitForFunction(()=>window.test190&&document.querySelector('.shell'));
 await page.evaluate(()=>test190('admin','ajustes','scheduled'));
 assert.match(await page.locator('#encargos-atraso').innerText(),/Programada para 21.01.2027/);
 await page.evaluate(()=>test190('admin','ajustes',false));
 const panel=page.locator('#encargos-atraso'),result=panel.locator('[data-late-result]');
 await panel.locator('summary').last().click();
 assert.match(await panel.innerText(),/Cobrança desativada/);
 assert.match(await result.innerText(),/102,03/);
 await panel.locator('#mora-paga').fill('2027-01-20');
 assert.match(await result.innerText(),/sem acréscimos/);
 await panel.locator('#mora-paga').fill('2027-02-19');
 assert.match(await result.innerText(),/103,11/);
 for(const width of [320,360,390,430,768,1280]){
  await page.setViewportSize({width,height:844});
  for(const size of ['','grande','maior']){
   await page.evaluate(size=>document.documentElement.dataset.texto=size,size);
   assert(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+2),width+' '+size);
  }
 }
 await page.setViewportSize({width:390,height:844});
 await page.evaluate(()=>test190('owner','faturas',true));
 assert.equal(await page.locator('#encargos-atraso').count(),0);
 assert.match(await page.locator('#select-payment-form').innerText(),/103,11/);
 const date=page.locator('#select-payment-form [data-pay-on]');
 await date.fill('2027-02-25');
 await date.dispatchEvent('change');
 assert.match(await page.locator('#select-payment-form output').innerText(),/103,31/);
 await page.locator('[data-action="invoice"][data-id="d"]').first().click();
 const bill=page.locator('#fatura-impressao');
 const txt=await bill.innerText();assert.match(txt,/Multa única/);assert.match(txt,/103,11/);assert.match(txt,/IPCA/);
 assert(await bill.evaluate(el=>el.scrollWidth<=el.clientWidth+2),'fatura');
 const modalDate=page.locator('.invoice-action [data-pay-on]');
 await modalDate.fill('2027-02-25');
 await modalDate.dispatchEvent('change');
 assert.match(await bill.innerText(),/103,31/);
 for(const width of [320,360,390,430,768,1280]){
  await page.setViewportSize({width,height:844});
  for(const size of ['','grande','maior']){
   await page.evaluate(size=>document.documentElement.dataset.texto=size,size);
   assert(await page.locator('.invoice-action').evaluate(el=>el.scrollWidth<=el.clientWidth+2),'data '+width+' '+size);
  }
 }
 await page.setViewportSize({width:390,height:844});
 const got=page.waitForEvent('download');
 await page.locator('[data-action="printinvoice"]').first().click();
 const download=await got;
 const bytes=await readFile(await download.path());
 assert.match(bytes.toString('latin1'),/\/Count 1\b/);
 if(process.env.PONTAL_TEST_PDF)await download.saveAs(process.env.PONTAL_TEST_PDF);
 await page.locator('[data-action="paydebt"]').first().click();
 await page.locator('#pix-qrcode').waitFor();
 assert.match(await page.locator('.pixtext').textContent(),/5406103.31/);
 await page.evaluate(()=>testOldPix());
 assert.match(await page.locator('.shell').innerText(),/2,33/);
 assert.equal(await page.locator('#select-payment-form').count(),0);
 await page.evaluate(()=>{test190('admin','ajustes',true);testAdminDate()});
 const assistance=page.locator('#assist-bills [data-pay-on]');
 await assistance.fill('2027-02-25');await assistance.dispatchEvent('change');
 assert.match(await page.locator('[data-quote-total]').last().innerText(),/103,31/);
 await page.locator('[data-action="assist-prepare"]').click();
 await page.locator('.pixtext').waitFor({state:'attached'});
 assert.match(await page.locator('.pixtext').textContent(),/5406103.31/);
 assert.deepEqual(errors,[]);
 console.log('191 · datas, PDF, tela administrativa, morador, acerto e Pix no navegador OK');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
