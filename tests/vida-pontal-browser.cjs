const {chromium}=require('playwright');const assert=require('node:assert/strict');const {createServer}=require('http');const fs=require('fs');const path=require('path');
const root=path.join(__dirname,'..');
(async()=>{
 const server=createServer((req,res)=>{const file=path.join(root,req.url==='/'?'tests/fixtures/vida-pontal.html':req.url.split('?')[0]);if(!file.startsWith(root)||!fs.existsSync(file)||fs.statSync(file).isDirectory()){res.writeHead(404);return res.end();}res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(file));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.PONTAL_CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
  for(const width of [320,360,390,430,768,1366]){
   const page=await browser.newPage({viewport:{width,height:844}});page.on('dialog',d=>d.accept());const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>typeof window.mount==='function');
   await page.getByRole('button',{name:'Novo aviso'}).click();await page.locator('[name=title]').fill('Prancha de teste');
   await page.locator('[name=category]').selectOption('Perdido');await page.locator('[name=details]').fill('Perto da área de banho.');
   const picture=async(color)=>{const data=await page.evaluate(color=>{const canvas=document.createElement('canvas');canvas.width=800;canvas.height=600;const c=canvas.getContext('2d');c.fillStyle=color;c.fillRect(0,0,800,600);return canvas.toDataURL('image/png').split(',')[1];},color);return {name:'prancha.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')};};
   await page.locator('[name=objeto]').setInputFiles(await picture('yellow'));await page.getByRole('button',{name:'Salvar',exact:true}).click();
   const photo=page.locator('.lost-photo img');await photo.waitFor();const first=await photo.getAttribute('src');assert.ok(first.startsWith('data:image/jpeg;base64,'));assert.ok(first.length<=200023);
   await page.getByRole('button',{name:'Ampliar a foto de Prancha de teste'}).click();assert.ok(await page.locator('dialog[open]').isVisible());await page.getByRole('button',{name:'Fechar foto'}).click();
   await page.evaluate(()=>window.mount('B'));await photo.waitFor();assert.equal(await page.getByRole('button',{name:'Editar aviso'}).count(),0);assert.equal(await page.getByRole('button',{name:'Excluir aviso'}).count(),0);
   await page.locator('summary').click();await page.locator('[name=body]').fill('Vi perto do lago.');await page.getByRole('button',{name:'Comentar',exact:true}).click();await page.getByText('Vi perto do lago.').waitFor();
   await page.evaluate(()=>window.mount('A'));await page.getByRole('button',{name:'Editar aviso'}).click();assert.ok(await page.locator('.lost-current').isVisible());
   await page.locator('[name=objeto]').setInputFiles(await picture('blue'));await page.getByRole('button',{name:'Salvar',exact:true}).click();await photo.waitFor();assert.notEqual(await photo.getAttribute('src'),first);
   await page.locator('summary').click();await page.getByText('Vi perto do lago.').waitFor();assert.equal(await page.getByRole('button',{name:'Excluir comentário'}).count(),0);
   await page.getByRole('button',{name:'Editar aviso'}).click();await page.locator('[name=state]').selectOption('encerrado');await page.getByRole('button',{name:'Salvar',exact:true}).click();await page.getByText(/Devolvido \/ resolvido/).waitFor();
   await page.getByRole('button',{name:'Editar aviso'}).click();await page.locator('[name=remove_photo]').check();await page.getByRole('button',{name:'Salvar',exact:true}).click();await page.getByRole('button',{name:'Editar aviso'}).waitFor();assert.equal(await photo.count(),0);
   // Increase text, ensure controls still fit.
   await page.evaluate(()=>document.documentElement.dataset.texto='maior');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.getByRole('button',{name:'Excluir aviso'}).click();await page.getByText('Nenhum registro para esta consulta.').waitFor();assert.equal(await page.locator('.vida-comments').count(),0);
   await page.evaluate(()=>window.mount('B','profissionais'));await page.locator('summary').click();await page.locator('[name=body]').fill('Recomendo o profissional.');await page.getByRole('button',{name:'Comentar',exact:true}).click();await page.getByText('Recomendo o profissional.').waitFor();
   await page.evaluate(()=>window.mount('A','profissionais'));await page.locator('summary').click();await page.getByText('Recomendo o profissional.').waitFor();assert.equal(await page.getByRole('button',{name:'Excluir comentário'}).count(),0);
   await page.evaluate(()=>window.mount('ADMIN','profissionais',true));await page.locator('summary').click();await page.getByRole('button',{name:'Excluir comentário'}).click();await page.getByText('Ainda não há comentários.').waitFor();
   assert.deepEqual(errors,[]);console.log('Aprovado:',width+'px');await page.close();
  }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
