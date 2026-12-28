// Fluxo real do Pontal (modo de demonstração, dados fictícios, sem rede de produção).
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
import {checkAssistedBills} from './test-impressao-faturas.mjs';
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
 await page.reload({waitUntil:'domcontentloaded'});
 const el=s=>page.locator(s).first(), nav=id=>el('.nav.mobile [data-id="'+id+'"]').click();
 const menu=id=>el('.simple-menu:not(.home-search) [data-id="'+id+'"]').click();
 const check=async s=>{for(const width of [320,360,390,430,768,1280]){
  await page.setViewportSize({width,height:844});
  const dims=await el(s).evaluate(el=>[el.scrollWidth,el.clientWidth]);
  assert(dims[0]<=dims[1]+3,s+' '+width+' overflow '+dims);
 }await page.setViewportSize({width:390,height:844});};
 await check('.task-shortcuts');
 await el('.task-shortcuts [data-action=paymentnew]').click();
 await el('#payment-form').waitFor();
 await modal.locator('header button').first().click();
 await nav('mais');await menu('mensagens');
 assert.equal(await page.locator('#period-select,[data-action="invoicepack"],[data-action="downloadwa"]').count(),0);
 await el('[data-action="noticenew"]').click();
 await check('.modal');
 const form=el('#notice-form');
 await form.locator('[name=title]').fill('Feliz Natal');
 await form.locator('[name=body]').fill('Mensagem de teste');
 await form.locator('select[name=audience]').selectOption('selected');
 assert.equal(await form.locator('[type=submit]').isDisabled(),true);
 assert.ok(await form.locator('.notice-extra summary').isVisible());
 assert.ok(!(await form.locator('[data-audience-list]').locator('..').isVisible()));
 await form.locator('[type=search]').fill('lote 5');
 await form.locator('[type=checkbox]:visible').first().check();
 await form.locator('[type=search]').fill('outra');
 assert.equal(await form.locator('[type=checkbox]:checked').count(),1);
 for(const theme of ['sun','garden','dark','']){
  await page.evaluate(theme=>{
   document.documentElement.dataset.theme=theme;
   document.documentElement.dataset.texto='maior';
  },theme);
  await check('.modal');
 }
 await page.evaluate(()=>{delete document.documentElement.dataset.texto;delete document.documentElement.dataset.theme;});
 await form.locator('[type=submit]').click();
 await el('.notice-entry').waitFor();
 assert.equal(await el('.notice-entry h2').innerText(),'Feliz Natal');
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('pontal_da_serra_demo_v031')).announcements);
 assert.deepEqual(saved[0].target_owner_ids,[owner]);
 assert.match(confirmations.at(-1),/TITULAR FICTÍCIO.*4 \/ 5/);
 await check('.notice-board');
 console.log('Mural, destinatários e tamanhos OK');
 await el('[data-action="noticenew"]').click();
 await form.locator('[name=title]').fill('Teste geral');
 await form.locator('[name=body]').fill('Todos');
 assert.equal(await form.locator('#notice-picker').isVisible(),false);
 await form.locator('[type=submit]').click();
 await page.getByRole('heading',{name:'Teste geral'}).waitFor();
 assert.match(confirmations.at(-1),/TODOS os condôminos/);
 await el('[data-action=toggle]').evaluate(e=>e.click());
 await nav('faturas');
 const settled=el('.history-invoice [data-action=paymentreceipt][data-id="'+paid+'"]');
 await settled.waitFor();
 for(const width of [320,360,390,430,768,1280]){
  await page.setViewportSize({width,height:844});
  assert.ok(await page.locator('.history-invoice').evaluateAll(rows=>rows.every(r=>r.scrollWidth<=r.clientWidth+3)),'Histórico cortado em '+width);
 }
 await page.setViewportSize({width:390,height:844});
 await settled.click();
 await receipt.locator('.pdf-actions').waitFor();
 assert.equal(await modal.locator('[data-action=paymentadjust]').count(),0);
 await modal.locator('header button').first().click();
 console.log('Recibo diretamente no histórico individual, sem ajustes administrativos OK');
 await nav('avisos');
 assert.equal(await page.locator('.notice-entry').count(),2);
 assert.equal(await page.locator('[data-action="noticenew"],[data-action="notice-remove"],[data-action="noticewa"]').count(),0);
 await el('[data-action=toggle]').evaluate(e=>e.click());
 await nav('mais');await menu('envios');
 await el('[data-action="invoicepack"]').waitFor();
 assert.equal(await page.locator('[data-action="noticenew"]').count(),0);
 await el('#period-select').selectOption('2025-10');
 await el('[data-action="invoice"]').click();
 await el('[data-action="printinvoice"]').click();
 await el('[data-invoice-pdf-actions] button').waitFor();
 await page.evaluate(()=>{
  Object.defineProperty(navigator,'canShare',{value:({files})=>files?.length===1});
  Object.defineProperty(navigator,'share',{value:async({files})=>{window.testFile=files[0];}});
 });
 await el('[data-invoice-pdf-actions] button').click();
 assert.equal(await page.evaluate(()=>window.testFile?.type),'application/pdf');
 assert.equal(await page.evaluate(async()=>(await window.testFile.slice(0,5).text())),'%PDF-');
 assert.match(await el('[data-invoice-pdf-actions]').innerText(),/Baixar PDF/);
 console.log('Compartilhamento individual e opção de baixar OK');
 await el('.modal header button').click();
 await nav('dashboard');
 await el('.main [data-action="admin-bills"]:visible').click();
 await el('#assist-owner').selectOption(owner);
 assert.deepEqual(await page.locator('[name="assist-id"]').evaluateAll(rows=>rows.map(r=>r.value)),[b]);
 assert.equal(await page.locator('[name="assist-id"]').isChecked(),true);
 await el('#assist-format').selectOption('invoice');
 await el('[data-action="assist-prepare"]').click();
 await el('.modal .pdf-actions').waitFor();
 assert.deepEqual(errors,[]);
 assert.equal(await modal.getByRole('link',{name:'Abrir PDF para imprimir'}).count(),1);
 await checkAssistedBills({browser,origin,seed,owner,invoice,period});
 // Exercitar o arquivo em uma sessão independente da fatura corrente e dos recibos.
 const archive=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 await archive.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
 await archive.addInitScript(seed=>localStorage.setItem('pontal_da_serra_demo_v031',JSON.stringify(seed)),
  {...seed,historical_invoices:[{id:'old',period_id:'2025-08',owner_id:owner,original_amount:30,remaining_amount:30,due_date:'2025-08-20'}]});
 const past=await archive.newPage();
 past.on('pageerror',e=>errors.push(e.message));
 await past.goto(origin+'/');
 await past.locator('.task-shortcuts [data-id=envios]').click();
 await past.locator('#period-select').selectOption('history:2025-08');
 await past.locator('[data-action=invoicepack][data-id="2025-08"]').waitFor();
 assert.equal(await past.locator('[data-action=downloadwa]').count(),0);
 assert.equal(await past.locator('[data-action=invoice][data-id="history:old"]').count(),1);
 await past.locator('#period-select').selectOption('2025-11');
 await past.locator('[data-action=invoicepack][data-id="2025-11"]').waitFor();
 assert.equal(await past.locator('[data-action=downloadwa]').count(),1);
 const excel=await past.evaluate(async()=>{
  const {loadSheets}=await import('/planilhas.js');
  const x=await loadSheets(),book=x.utils.book_new();
  x.utils.book_append_sheet(book,x.utils.aoa_to_sheet([['Lote','Valor'],['9-A',123.45]]),'Conferência');
  const bytes=x.write(book,{type:'array',bookType:'xlsx'});
  const result=x.read(bytes,{type:'array'}).Sheets['Conferência'];
  return [x.version,result.A2.v,result.B2.v];
 });
 assert.deepEqual(excel,['0.20.3','9-A',123.45]);
 console.log('Excel local · exportação e leitura de lote, acento e valor numérico OK');
 await archive.close();
 console.log('Envios por competência e retorno do histórico OK');
 await page.reload({waitUntil:'domcontentloaded'});await nav('financeiro');
 await el('[data-action="finance-section"][data-id="payable"]').click();
 await el('[data-action="finance-new"][data-id="payable"]').click();
 const payable=el('#finance-entry-form'),expense=el('#paid-expense-form'),review=el('#paid-expense-review');
 await payable.locator('[name=description]').fill('Manutenção da bomba');
 await payable.locator('[name=category]').fill('Serviços');
 await payable.locator('[name=amount]').fill('100.30');
 await payable.locator('[type=submit]').click();
 await el('[data-action="finance-section"][data-id="summary"]').click();
 await el('[data-action="finance-paid-expense"]').click();
 await expense.locator('[name=description]').fill('Manutencao da bomba');
 await expense.locator('[name=amount]').fill('100.30');
 await expense.locator('[name=receipt]').setInputFiles({name:'anterior.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-anterior')});
 await expense.getByText('anterior.pdf',{exact:true}).waitFor();
 await expense.getByRole('button',{name:'Conferir PDF'}).waitFor();
 await expense.getByText(/Visível aos condôminos/).waitFor();
 await expense.locator('[name=receipt]').setInputFiles({name:'teste.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-teste')});
 assert.equal(await expense.getByText('anterior.pdf',{exact:true}).count(),0);
 await expense.getByText('teste.pdf',{exact:true}).waitFor();
 await expense.locator('[type=submit]').click();await review.waitFor();await check('.modal');
 await review.locator('[data-pontal-back]').click();
 assert.equal(await expense.locator('[name=receipt]').evaluate(input=>input.files[0].name),'teste.pdf');
 await expense.locator('[type=submit]').click();
 await page.evaluate(()=>{
  const write=Storage.prototype.setItem;
  window.settlementsWritten=0;
  Storage.prototype.setItem=function(key,value){
   if(key==='pontal_da_serra_demo_v031'&&JSON.parse(value).finance_settlements?.length)window.settlementsWritten++;
   return write.call(this,key,value);
  };
 });
 await review.locator('[name=settle]').evaluate(btn=>{btn.click();btn.click();});
 await el('[data-action="finance-correct"][data-kind="settlement"]').waitFor();
 const cash=await page.evaluate(()=>JSON.parse(localStorage.getItem('pontal_da_serra_demo_v031')));
 assert.equal(await page.evaluate(()=>window.settlementsWritten),1);
 assert.equal(cash.finance_entries.length,1);assert.equal(cash.finance_settlements.length,1);
 assert.equal(cash.finance_settlements[0].entry_id,cash.finance_entries[0].id);
 assert.equal(cash.finance_settlements[0].receipt_name,'teste.pdf');assert.deepEqual(errors,[]);
 console.log('Despesa repetida, retorno com comprovante e baixa única OK');
 // 188 · Antes de meia-noite em Brasília, a data UTC já é a do dia seguinte.
 const dates=await browser.newContext({viewport:{width:390,height:844},timezoneId:'UTC',serviceWorkers:'block'});
 await dates.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
 await dates.addInitScript(seed=>{
  const key='pontal_da_serra_demo_v031';
  if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(seed));
 },seed);
 const screen=await dates.newPage(),firstAt=s=>screen.locator(s).first();
 screen.on('pageerror',e=>errors.push(e.message));
 screen.on('dialog',d=>{confirmations.push(d.message());return d.accept();});
 await screen.clock.setFixedTime(new Date('2026-12-30T02:59:00Z'));
 await screen.goto(origin+'/',{waitUntil:'domcontentloaded'});
 const go=id=>firstAt('.nav.mobile [data-id="'+id+'"]').click();
 await go('mais');await firstAt('.simple-menu:not(.home-search) [data-id="mensagens"]').click();
 await firstAt('[data-action="noticenew"]').click();
 const field=name=>screen.locator('#notice-form [name="'+name+'"]');
 await field('title').fill('Virada 188');await field('body').fill('Mensagem programada de teste.');
 assert.equal(await field('publish_on').inputValue(),'2026-12-29');
 await field('urgent_until').fill('2026-12-29');
 await field('publish_on').fill('2026-12-30');
 const send=screen.locator('#notice-form [type=submit]');
 assert(await send.isDisabled());
 await field('urgent_until').fill('2026-12-31');
 assert.match(await send.innerText(),/Agendar para todos/);
 for(const size of ['','grande','maior']){
  await screen.evaluate(v=>document.documentElement.dataset.texto=v,size);
  for(const width of [320,360,390,430,768,1280]){
   await screen.setViewportSize({width,height:844});
   assert(await screen.locator('#notice-form').evaluate(el=>el.scrollWidth<=el.clientWidth+3),'Datas cortadas em '+width+' '+size);
  }
 }
 await screen.setViewportSize({width:390,height:844});
 await send.click();await firstAt('.notice-entry h2').waitFor();
 assert.match(confirmations.at(-1),/30\/12\/2026[\s\S]*31\/12\/2026/);
 assert.match(await firstAt('.notice-entry').innerText(),/Agendado para 30\/12\/2026/);
 await screen.reload({waitUntil:'domcontentloaded'});
 await firstAt('[data-action=toggle]').evaluate(e=>e.click());
 assert.doesNotMatch(await firstAt('.resident-stack').innerText(),/Virada 188/);
 await go('avisos');
 assert.doesNotMatch(await firstAt('.notice-board').innerText(),/Virada 188/);
 const asOf=async at=>{
  await screen.clock.setFixedTime(new Date(at));
  await screen.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
 };
 await asOf('2026-12-30T03:00:00Z');
 assert.match(await firstAt('.notice-board').innerText(),/Virada 188/);
 await go('inicio');
 assert.match(await firstAt('#home-featured-notices').innerText(),/Virada 188/);
 await asOf('2027-01-01T02:59:59Z');
 assert.match(await firstAt('#home-featured-notices').innerText(),/Virada 188/);
 await asOf('2027-01-01T03:00:00Z');
 assert.doesNotMatch(await firstAt('.resident-stack').innerText(),/Virada 188/);
 await go('avisos');
 assert.match(await firstAt('.notice-board').innerText(),/Virada 188[\s\S]*Histórico/);
 assert.deepEqual(errors,[]);
 await dates.close();
 console.log('188 · Agendamento, reinício, período em Brasília, seis larguras, três tamanhos e histórico OK');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
execFileSync(process.execPath,[fileURLToPath(new URL('../tests/vida-pontal-browser.cjs',import.meta.url))],{stdio:'inherit',timeout:120000});
