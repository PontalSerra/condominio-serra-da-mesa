const {chromium}=require('playwright-core');const assert=require('node:assert/strict');const {createServer}=require('http');const fs=require('fs');const path=require('path');
const root=path.join(__dirname,'..');
(async()=>{
 const server=createServer((req,res)=>{const file=path.join(root,req.url==='/'?'tests/fixtures/vida-pontal.html':req.url.split('?')[0]);if(!file.startsWith(root)||!fs.existsSync(file)||fs.statSync(file).isDirectory()){res.writeHead(404);return res.end();}res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(file));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN||process.env.PONTAL_CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  for(const width of [320,360,390,430,768,1366]){
   const page=await browser.newPage({viewport:{width,height:844}});page.on('dialog',d=>d.accept());const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>typeof window.mount==='function');
   await page.getByRole('button',{name:'Novo aviso'}).click();await page.locator('[name=title]').fill('Prancha de teste');
   await page.locator('[name=category]').selectOption('Perdido');await page.locator('[name=details]').fill('Perto da área de banho.');
   const file=page.locator('[name=objeto]'),save=page.getByRole('button',{name:'Salvar',exact:true});
   const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('pontal_comunidade_exemplo_042')||'[]'));
   const fits=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
   assert.ok(await file.evaluate(input=>input.required&&input.validity.valueMissing));
   assert.ok(await page.getByText('Foto do objeto (obrigatória)').isVisible());assert.ok(await fits());
   await save.click();assert.equal(await file.evaluate(input=>input===document.activeElement),true);
   await file.evaluate(input=>{input.required=false;});await save.click();
   await page.getByText('Adicione uma foto do objeto para salvar o aviso.').waitFor();
   assert.deepEqual(await stored(),[]);assert.equal(await page.locator('[name=title]').inputValue(),'Prancha de teste');
   await file.setInputFiles({name:'vazia.jpg',mimeType:'image/jpeg',buffer:Buffer.alloc(0)});await save.click();
   await page.getByText('A foto está vazia. Escolha outra imagem.').waitFor();
   await file.setInputFiles({name:'ilegivel.jpg',mimeType:'image/jpeg',buffer:Buffer.from('inválida')});await save.click();
   await page.getByText('Não foi possível abrir essa foto. Escolha outra imagem.').waitFor();assert.deepEqual(await stored(),[]);
   const picture=async(color)=>{const data=await page.evaluate(color=>{const canvas=document.createElement('canvas');canvas.width=800;canvas.height=600;const c=canvas.getContext('2d');c.fillStyle=color;c.fillRect(0,0,800,600);return canvas.toDataURL('image/png').split(',')[1];},color);return {name:'prancha.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')};};
   await page.locator('[name=objeto]').setInputFiles(await picture('yellow'));await page.getByRole('button',{name:'Salvar',exact:true}).click();
   const photo=page.locator('.lost-photo img');await photo.waitFor();const first=await photo.getAttribute('src');assert.ok(first.startsWith('data:image/jpeg;base64,'));assert.ok(first.length<=200023);
   await page.getByRole('button',{name:'Ampliar a foto de Prancha de teste'}).click();assert.ok(await page.locator('dialog[open]').isVisible());await page.getByRole('button',{name:'Fechar foto'}).click();
   await page.evaluate(()=>window.mount('B'));await photo.waitFor();assert.equal(await page.getByRole('button',{name:'Editar aviso'}).count(),0);assert.equal(await page.getByRole('button',{name:'Excluir aviso'}).count(),0);
   await page.locator('summary').click();await page.locator('[name=body]').fill('Vi perto do lago.');await page.getByRole('button',{name:'Comentar',exact:true}).click();await page.getByText('Vi perto do lago.').waitFor();
   await page.evaluate(()=>window.mount('A'));await page.getByRole('button',{name:'Editar aviso'}).click();assert.ok(await page.locator('.lost-current').isVisible());
   assert.equal(await file.evaluate(input=>input.required),false);
   assert.equal(await page.locator('[name=remove_photo]').count(),0);assert.ok(await fits());
   await file.setInputFiles({name:'vazia.jpg',mimeType:'image/jpeg',buffer:Buffer.alloc(0)});await save.click();
   await page.getByText('A foto está vazia. Escolha outra imagem.').waitFor();assert.equal((await stored())[0].images[0].jpeg,first);
   await file.setInputFiles(await picture('blue'));await page.getByRole('button',{name:'Salvar',exact:true}).click();await photo.waitFor();assert.notEqual(await photo.getAttribute('src'),first);
   await page.locator('summary').click();await page.getByText('Vi perto do lago.').waitFor();assert.equal(await page.getByRole('button',{name:'Excluir comentário'}).count(),0);
   await page.getByRole('button',{name:'Editar aviso'}).click();await page.locator('[name=state]').selectOption('encerrado');await page.getByRole('button',{name:'Salvar',exact:true}).click();await page.getByText(/Devolvido \/ resolvido/).waitFor();
   assert.equal((await stored())[0].images.length,1);assert.notEqual(await photo.getAttribute('src'),first);
   await page.evaluate(()=>window.mount('ADMIN','achado',true));await page.getByRole('button',{name:'Editar aviso'}).click();
   await page.locator('[name=details]').fill('Aviso revisto pela administração.');await save.click();await photo.waitFor();
   assert.equal((await stored())[0].author_id,'A');
   await page.evaluate(()=>window.mount('A'));await page.getByRole('button',{name:'Editar aviso'}).waitFor();
   // Increase text, ensure controls still fit.
   await page.evaluate(()=>document.documentElement.dataset.texto='maior');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.getByRole('button',{name:'Excluir aviso'}).click();await page.getByText('Nenhum registro para esta consulta.').waitFor();assert.equal(await page.locator('.vida-comments').count(),0);
   assert.deepEqual(await stored(),[]);assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('pontal_vida_comentarios_demo_116'))),[]);
   await page.evaluate(()=>{
    localStorage.setItem('pontal_comunidade_exemplo_042',JSON.stringify([{kind:'achado',id:'antigo',title:'Aviso antigo',starts_on:'2026-12-20',ends_on:'2026-12-20',state:'aberto',category:'Encontrado',author_name:'Autora original',author_id:'A',version:2}]));
    window.mount('A');
   });
   await page.getByText('Aviso antigo').waitFor();await page.getByRole('button',{name:'Editar aviso'}).click();
   assert.ok(await file.evaluate(input=>input.required));await save.click();assert.equal((await stored())[0].version,2);
   await file.setInputFiles(await picture('red'));await save.click();await photo.waitFor();
   assert.equal((await stored())[0].author_name,'Autora original');assert.equal((await stored())[0].version,3);
   await page.evaluate(()=>window.mount('B','profissionais'));await page.locator('summary').click();await page.locator('[name=body]').fill('Recomendo o profissional.');await page.getByRole('button',{name:'Comentar',exact:true}).click();await page.getByText('Recomendo o profissional.').waitFor();
   await page.evaluate(()=>window.mount('A','profissionais'));await page.locator('summary').click();await page.getByText('Recomendo o profissional.').waitFor();assert.equal(await page.getByRole('button',{name:'Excluir comentário'}).count(),0);
   await page.evaluate(()=>window.mount('ADMIN','profissionais',true));await page.locator('summary').click();await page.getByRole('button',{name:'Excluir comentário'}).click();await page.getByText('Ainda não há comentários.').waitFor();
   assert.deepEqual(errors,[]);console.log('Aprovado:',width+'px');await page.close();
  }
 }finally{server.close();await browser?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
