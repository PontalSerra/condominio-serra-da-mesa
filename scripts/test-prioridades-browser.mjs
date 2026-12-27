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
 const entry=(id,description,due_on,amount,direction='payable')=>({id,description,due_on,amount,direction,issued_on:'2027-03-01',category:'Teste'});
 const settlement=(entry_id,amount)=>({id:'baixa-'+entry_id,entry_id,amount,settled_on:'2027-03-14',method:'pix'});
 const sample={
  owners:[{id:owner,name:'Pessoa de teste',opening_balance:0,opening_balance_reviewed:true,active:true}],
  lots:[{id:'lote',owner_id:owner,number:'9-A',built:true}],periods:[period],
  finance_entries:[
   entry('parcial','Manutenção da bomba de água','2027-03-13',175.12),
   entry('hoje','Limpeza do reservatório',today,44.05),
   {...entry('cancelada','Conta cancelada','2027-03-12',999),cancelled_at:'2027-03-13T15:00:00Z'},
   entry('paga','Compra já quitada','2027-03-14',500)],
  finance_settlements:[settlement('parcial',75.01),settlement('paga',500)],
  payment_config:[{id:1,pix_enabled:false}]
 };
 const errors=[];
 async function open(seed){
  const page=await context.newPage();
  page.setDefaultTimeout(7000);
  page.on('pageerror',error=>errors.push(error.message));
  await page.clock.setFixedTime(new Date(today+'T15:00:00Z'));
  await page.addInitScript(data=>localStorage.setItem('pontal_da_serra_demo_v031',JSON.stringify(data)),seed);
  await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await page.locator('[data-action="toggle"]').first().waitFor({state:'attached'});
  return page;
 }
 async function layout(page,selector){
  const host=page.locator(selector);
  await host.waitFor();
  for(const width of [320,360,390,430,768,1366]){
   await page.setViewportSize({width,height:844});
   for(const size of ['normal','grande','maior']){
    await page.evaluate(s=>{document.documentElement.dataset.texto=s;},size);
    const cuts=await host.evaluate(el=>[el,...el.querySelectorAll('button')].filter(e=>{
     if(!e.getClientRects().length)return false;
     const box=e.getBoundingClientRect();
     return box.x<-1||box.right>innerWidth+1||e.scrollWidth>e.clientWidth+3||e.scrollHeight>e.clientHeight+3;
    }).map(e=>e.textContent.trim().slice(0,75)));
    assert.deepEqual(cuts,[],selector+' com corte em '+width+' px e letra '+size);
   }
  }
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(()=>{document.documentElement.dataset.texto='normal';});
 }
 const back=page=>page.locator('[data-pontal-back]:visible').first().tap();
 async function query(page,source,status){
  const plan=page.locator('.day-plan');
  await plan.waitFor();
  const tasks=plan.locator('button.day-task');
  assert.ok((await tasks.count())>0&&(await tasks.count())<=3,'Mostrar até três prioridades');
  const task=tasks.and(page.locator('[data-action="dashboard-query"][data-id="'+source+'"][data-status="'+status+'"]'));
  await task.tap();
  const form=page.locator('#cash-query-form'),results=page.locator('#cash-results');
  await results.waitFor();
  assert.equal(await form.locator('select[name="source"]').inputValue(),source);
  assert.equal(await form.locator('select[name="status"]').inputValue(),status);
  assert.doesNotMatch(await results.innerText(),/Conta cancelada|Compra já quitada/);
  return results;
 }
 const page=await open(sample);
 await layout(page,'.day-plan');
 const plan=page.locator('.day-plan');
 assert.match(await plan.innerText(),/100,11/);
 assert.match(await plan.innerText(),/44,05/);
 assert.doesNotMatch(await plan.innerText(),/999,00|500,00|175,12/);
 const overdue=await query(page,'payable','overdue');
 assert.match(await overdue.innerText(),/Manutenção da bomba de água/);
 assert.match(await overdue.innerText(),/100,11/);
 assert.doesNotMatch(await overdue.innerText(),/Limpeza do reservatório/);
 await layout(page,'#cash-results');
 const item=overdue.locator('[data-action="finance-entry"]');
 assert.equal(await item.count(),1);
 await item.tap();
 const dialog=page.locator('#modal-root [role="dialog"]');
 assert.match(await dialog.innerText(),/Manutenção da bomba de água/);
 assert.match(await dialog.innerText(),/100,11/);
 assert.match(await dialog.innerText(),/75,01/);
 await back(page);
 await back(page);
 const due=await query(page,'payable','today');
 assert.match(await due.innerText(),/Limpeza do reservatório/);
 assert.match(await due.innerText(),/44,05/);
 assert.doesNotMatch(await due.innerText(),/Manutenção da bomba de água/);
 await page.locator('.query-filters summary').tap();
 await page.locator('#cash-query-form [name="status"]').selectOption('overdue');
 assert.match(await due.innerText(),/100,11/);
 await page.locator('.query-back').tap();
 await page.locator('.day-plan').waitFor();
 const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('pontal_da_serra_demo_v031')));
 assert.deepEqual(stored.finance_entries,sample.finance_entries);
 assert.deepEqual(stored.finance_settlements,sample.finance_settlements);
 await page.locator('[data-action="toggle"]').first().evaluate(el=>el.click());
 await page.locator('.resident-shell').waitFor();
 assert.equal(await page.locator('.day-plan,[data-action="dashboard-query"]').count(),0);
 await page.close();
 console.log('Prioridades do dia · vencida parcial, hoje, exclusões, consulta sem baixa e visão do morador OK');
 // Há quatro tarefas. As três primeiras ficam abertas e o restante é recuperável no mesmo painel.
 const crowded=await open({...sample,
  finance_entries:[...sample.finance_entries,entry('amanha','Reembolso de fornecedor','2027-03-17',8.03,'receivable')],
  invoices:[{id:'fatura',owner_id:owner,period_id:'2027-02',current_amount:83.45,due_date:'2027-03-11',
   items:[{label:'Taxa de teste',amount:83.45,code:'fee'}],snapshot:{owner_name:'Pessoa de teste',lot_numbers:['9-A']}}]});
 assert.equal(await crowded.locator('.day-plan button.day-task').count(),3);
 const more=crowded.locator('.day-more');
 assert.equal(await more.locator('.day-task:visible').count(),0);
 await more.locator('summary').tap();
 await more.locator('.day-task:visible').waitFor();
 assert.match(await more.innerText(),/8,03/);
 const owners=await query(crowded,'owners','overdue');
 assert.match(await owners.innerText(),/Pessoa de teste/);
 assert.match(await owners.innerText(),/83,45/);
 assert.equal(await owners.locator('[data-action="finance-entry"]').count(),0);
 await crowded.close();
 const week=await open({...sample,finance_entries:[
  entry('limite','Receita do sétimo dia','2027-03-23',87.09,'receivable'),
  entry('fora','Receita do oitavo dia','2027-03-24',65.08,'receivable')],finance_settlements:[]});
 const upcoming=await query(week,'receivable','next7');
 assert.match(await upcoming.innerText(),/Receita do sétimo dia/);
 assert.doesNotMatch(await upcoming.innerText(),/Receita do oitavo dia/);
 await week.close();
 const draft=await open({...sample,periods:[{...period,status:'draft'}],finance_entries:[],finance_settlements:[],
  meter_readings:[{id:'leitura',owner_id:owner,period_id:month,water_prev:11,water_curr:12,energy_prev:10,energy_curr:null}]});
 const fix=draft.locator('.day-plan [data-action="fix-reading"]');
 await fix.tap();
 const target=draft.locator('#readings-form [data-owner="'+owner+'"][data-col="energy_curr"]');
 await target.waitFor();
 assert.ok(await target.evaluate(el=>document.activeElement===el),'O foco deve ir ao medidor que falta preencher');
 assert.equal(await target.inputValue(),'');
 await draft.close();
 // O balancete continua acessível no mês escolhido mesmo após usar os filtros da Central.
 const screen=await open(sample);
 await screen.locator('button[data-id="relatorios"]:visible').first().tap();
 await screen.locator('.report-center').waitFor();
 for(const [tab,action] of [['solar','solar-phone'],['debts','debt-image'],['cash','finance-report']]){
  await screen.locator('.report-topics label:has(input[value="'+tab+'"])').tap();
  await screen.locator('.report-center [data-action="'+action+'"]').waitFor();
  assert.equal(await screen.locator('.report-group:visible:not([data-topic="'+tab+'"])').count(),0);
 }
 await screen.locator('[data-action="finance-report"]').tap();
 assert.equal(await screen.locator('#finance-report-form [name="from"]').inputValue(),'2027-03-01');
 assert.equal(await screen.locator('#finance-report-form [name="to"]').inputValue(),today);
 await screen.close();
 assert.deepEqual(errors,[]);
 console.log('Próximos sete dias e leitura pendente · seis larguras e três tamanhos de texto no painel e na consulta OK');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
