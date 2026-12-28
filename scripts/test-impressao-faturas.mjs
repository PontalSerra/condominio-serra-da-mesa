// Fluxo administrativo em demonstração. Intercepta a impressão e o compartilhamento localmente.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

export async function checkAssistedBills({browser,origin,seed,owner,invoice,period}){
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',acceptDownloads:true});
 await context.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 const months=['2026-07','2026-08','2026-09','2026-10','2026-11','2026-12'];
 const data={...seed,owners:[{...seed.owners[0],name:'DEMONSTRAÇÃO · NÃO PAGAR',opening_balance:9},
   {id:'other',name:'SEGUNDO TITULAR',active:true,opening_balance:0}],
  periods:months.map(id=>({...period(id),revision_open:id==='2026-12'})),
  invoices:[invoice('paid','2026-07',88),invoice('aug','2026-08',100.99),invoice('sep','2026-09',104.80),
   invoice('oct','2026-10',93.15),invoice('zero','2026-11',0),invoice('review','2026-12',705)]
   .map((row,i)=>({...row,due_date:(months[i+1]||'2027-01')+'-20'})),
  payments:[{id:'p1',owner_id:owner,paid_at:'2026-07-25',amount:88,debt_targets:['paid']},
   {id:'p2',owner_id:owner,paid_at:'2026-08-22',amount:50.99,debt_targets:['aug']}],
  historical_invoices:[{id:'may',period_id:'2026-05',owner_id:owner,original_amount:20,remaining_amount:0},
   {id:'jun',period_id:'2026-06',owner_id:owner,original_amount:90,remaining_amount:62.10,due_date:'2026-07-20'}],
  payment_config:[{id:1,pix_enabled:true,pix_name:'DEMONSTRACAO',pix_key:'exemplo@example.invalid',pix_city:'TESTE'}]};
 await context.addInitScript(d=>{
  localStorage.setItem('pontal_da_serra_demo_v031',JSON.stringify(d));
  Object.defineProperty(navigator,'canShare',{value:()=>true});
  Object.defineProperty(navigator,'share',{value:async({files})=>{window.shared=files[0];}});
 },data);
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
 const modal=page.locator('#modal-root [role="dialog"]'),option=page.locator('#assist-owner');
 const open=async()=>{
  await page.locator('.task-shortcuts [data-action=admin-bills]').click();
  await option.selectOption(owner);
 };
 const back=()=>modal.locator('header button').first().click();
 const list=page.locator('[name=assist-id]');
 const prepare=async(mode,all=true)=>{
  if(all)for(const box of await list.all())await box.check();
  await page.locator('#assist-format').selectOption(mode);
  await page.locator('[data-action=assist-prepare]').click();
  await modal.locator('.pdf-actions').waitFor();
 };
 const fits=async()=>{
  for(const size of ['','grande','maior']){
   await page.evaluate(s=>document.documentElement.dataset.texto=s,size);
   for(const width of [320,360,390,430,768,1280]){
    await page.setViewportSize({width,height:844});
    assert.ok(await modal.evaluate(el=>[el,...el.querySelectorAll('.btn,fieldset,.open-invoice')].every(n=>n.scrollWidth<=n.clientWidth+3)),
     'Janela de faturas cortada em '+width+' '+size);
   }
  }
  await page.evaluate(()=>document.documentElement.dataset.texto='');
  await page.setViewportSize({width:390,height:844});
 };
 const print=async()=>{
  const link=modal.getByRole('link',{name:'Imprimir fatura consolidada',exact:true});
  await link.evaluate(a=>a.addEventListener('click',e=>e.preventDefault(),{once:true}));
  await link.click();
  return link.evaluate(async a=>(await fetch(a.href)).text());
 };
 const snapshot=()=>page.evaluate(()=>localStorage.getItem('pontal_da_serra_demo_v031'));
 const before=await snapshot();
 await open();
 assert.deepEqual(await list.evaluateAll(nodes=>nodes.map(n=>n.value)),['oct','sep','aug','history:jun']);
 assert.match(await modal.innerText(),/Pagamento parcial[\s\S]*50,00/);
 await fits();
 await option.selectOption('other');
 assert.match(await modal.innerText(),/Nenhuma fatura em aberto/);
 assert.equal(await modal.locator('[name=assist-id],[data-action=assist-prepare]').count(),0);
 await option.selectOption(owner);
 await prepare('both');
 await modal.locator('summary').click();
 await fits();
 const code=await modal.locator('.pixtext').innerText();
 assert.ok(code.includes('5406310.05'));
 const single=await print();
 assert.match(single,/\/Count 1 /);
 assert.ok(single.includes(Buffer.from('Fatura consolidada').toString('hex')));
 assert.equal(await print(),single);
 const downloading=page.waitForEvent('download');
 await modal.getByRole('link',{name:'Baixar PDF',exact:true}).click();
 const file=await readFile(await (await downloading).path(),'utf8');
 assert.match(file,/\/Count 5 /);
 await modal.getByRole('button',{name:'Enviar PDF pelo WhatsApp'}).click();
 assert.equal(await page.evaluate(()=>window.shared.text()),file);
 await back();await prepare('invoice');
 const withoutPix=await print();
 assert.match(withoutPix,/\/Count 1 /);
 assert.ok(!withoutPix.includes(Buffer.from('Pagamento por Pix').toString('hex')));
 await back();await prepare('pix');
 assert.equal(await modal.getByText('Imprimir fatura consolidada').count(),0);
 await back();
 for(const box of (await list.all()).slice(1))await box.uncheck();
 await prepare('both',false);
 assert.equal(await modal.getByRole('link',{name:'Abrir PDF para imprimir'}).count(),1);
 assert.equal(await snapshot(),before);
 assert.deepEqual(errors,[]);
 await context.close();
 console.log('189 · Apenas faturas em aberto, saldo parcial, impressão consolidada, Pix, download e compartilhamento OK');
}
