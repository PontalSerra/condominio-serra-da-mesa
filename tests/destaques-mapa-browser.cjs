const {chromium}=require('playwright'); const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const {createServer}=require('node:http');
const root=path.join(__dirname,'..');
(async()=>{
 const server=createServer((req,res)=>{const file=path.join(root,req.url==='/'?'tests/fixtures/destaques-mapa.html':req.url.split('?')[0]);if(!file.startsWith(root)||!fs.existsSync(file)||fs.statSync(file).isDirectory()){res.writeHead(404);return res.end();}res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(file));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try {
 browser=await chromium.launch({executablePath:process.env.PONTAL_CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 for(const width of [320,360,390,430,768,1366]){
  const page=await browser.newPage({viewport:{width,height:844}}); const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.getByRole('button',{name:'Gerenciar destaques da tela inicial'}).click();
  await page.getByRole('button',{name:'Novo destaque'}).click();
  await page.getByLabel('Funcionalidade').selectOption('mapalotes');
  await page.getByLabel('Mensagem opcional').fill('Conheça os ranchos do Pontal');
  await page.getByRole('button',{name:'Salvar destaque'}).click();
  await page.getByRole('button',{name:'Editar'}).click();
  assert.equal(await page.getByLabel('Funcionalidade').inputValue(),'mapalotes');
  await page.getByRole('button',{name:'Cancelar'}).click();
  for(const profile of ['admin','owner','guest']){
   await page.evaluate(p=>window.showProfile(p),profile);
   const link=page.getByRole('button',{name:'Abrir Mapa dos lotes'});
   await link.waitFor();assert.ok(await link.isVisible());
   if(profile!=='admin'){assert.equal(await page.getByText('Onde encontrar depois · Mais › Vida no Pontal › Mapa dos lotes').count(),1);assert.equal(await page.getByRole('button',{name:'Gerenciar destaques da tela inicial'}).count(),0);}
   assert.ok(await page.locator('.promoted-feature').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
   await link.click();await page.locator('.parcel-drawing').waitFor();await page.getByRole('button',{name:'Voltar',exact:true}).click();
  }
  await page.evaluate(()=>{document.documentElement.dataset.texto='maior';return window.showProfile('guest');});assert.ok(await page.getByRole('button',{name:'Abrir Mapa dos lotes'}).isVisible());assert.ok(await page.locator('.promoted-feature').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
  await page.evaluate(()=>window.showProfile('external'));assert.equal(await page.getByRole('button',{name:'Abrir Mapa dos lotes'}).count(),0);
  assert.deepEqual(errors,[]);await page.close();console.log('Aprovado:',width+' px; administração, morador, convidado e externo');
 }
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
