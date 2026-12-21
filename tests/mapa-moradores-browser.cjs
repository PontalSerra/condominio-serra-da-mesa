const {chromium}=require('playwright');const assert=require('node:assert/strict');const fs=require('fs');const path=require('path');const {createServer}=require('http');
const root=path.join(__dirname,'..');
(async()=>{
 const server=createServer((req,res)=>{const file=path.join(root,req.url==='/'?'tests/fixtures/mapa-moradores.html':req.url.split('?')[0]);if(!file.startsWith(root)||!fs.existsSync(file)||fs.statSync(file).isDirectory()){res.writeHead(404);return res.end();}res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(file));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.PONTAL_CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  for(const [width,height] of [[320,568],[360,640],[390,844],[430,932],[768,1024],[1366,768]]){
   const page=await browser.newPage({viewport:{width,height}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:'+server.address().port);
   await page.locator('.parcel-drawing').waitFor();
   assert.equal(await page.locator('[data-action="nav"][data-id="mapalotes"]').count(),1);
   await page.locator('[data-lot-pick]').selectOption('9');await page.getByRole('heading',{name:'Lote 9-A / 9-B'}).waitFor();
   await page.getByRole('button',{name:/Ampliar foto de Nome fictício/}).click();
   const dialog=page.locator('dialog.lot-person-viewer[open]');await dialog.waitFor();
   assert.ok(await dialog.getByText('Rancho de teste',{exact:true}).isVisible());assert.ok(await dialog.getByText('Lote 9-A',{exact:true}).isVisible());
   assert.equal(await dialog.locator('svg polygon[fill="#df3036"]').count(),1);
   assert.equal(await dialog.locator('svg polygon[fill="#991b1b"]').count(),1);
   const sizes=await dialog.evaluate(d=>{const r=d.getBoundingClientRect(),i=d.querySelector('img').getBoundingClientRect(),m=d.querySelector('svg').getBoundingClientRect();return {dialog:r.width,height:r.height,img:i.height,mini:m.height,scroll:d.scrollWidth,client:d.clientWidth,miniY:m.y,visibleBottom:r.bottom};});
   if(width<=760){assert.ok(sizes.dialog>=width-1);assert.ok(sizes.height>=height-1);}
   assert.ok(sizes.img>130);assert.ok(sizes.mini>=65&&sizes.mini<=115);assert.ok(sizes.scroll<=sizes.client+1);assert.ok(sizes.miniY<sizes.visibleBottom);
   if(width===390&&process.env.PONTAL_SCREENSHOT)await page.screenshot({path:process.env.PONTAL_SCREENSHOT});
   await dialog.getByRole('button',{name:'Voltar ao lote'}).click();await dialog.waitFor({state:'detached'});
   await page.getByRole('button',{name:'Ampliar foto de Segunda pessoa'}).click();await dialog.waitFor();assert.ok(await dialog.getByText('Lote 9-B',{exact:true}).isVisible());assert.ok(await dialog.getByText('Outro rancho',{exact:true}).isVisible());
   await page.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
   await page.locator('#close-lot').click();
   const joined=page.locator('[data-map-lot="4"]');
   assert.equal(await joined.locator('polygon').count(),1);
   assert.equal(await joined.locator('text').textContent(),'4 e 5');
   assert.equal(await page.locator('[data-map-lot="5"]').count(),0);
   await page.locator('[data-lot-pick]').selectOption('4');
   await page.getByRole('heading',{name:'Lotes 4 e 5'}).waitFor();
   assert.equal(await page.getByText('Titular de dois lotes',{exact:true}).count(),1);
   assert.equal(await joined.locator('polygon').evaluate(p=>getComputedStyle(p).fill),'rgb(223, 48, 54)');
   await page.getByRole('button',{name:/Ampliar foto de Titular de dois lotes/}).click();
   await dialog.waitFor();assert.ok(await dialog.getByText('Lotes 4 e 5',{exact:true}).isVisible());
   assert.equal(await dialog.locator('svg polygon[fill="#df3036"]').count(),1);
   await dialog.getByRole('button',{name:'Voltar ao lote'}).click();await dialog.waitFor({state:'detached'});
   await page.locator('#close-lot').click();
   if(width===390&&process.env.PONTAL_GROUP_SCREENSHOT)await page.screenshot({path:process.env.PONTAL_GROUP_SCREENSHOT});
   const separate=page.locator('[data-map-lot="1"]');
   assert.equal(await separate.locator('polygon').count(),2);
   // Clicar no segundo contorno abre a mesma ficha e colore ambos.
   await separate.locator('polygon').nth(1).click();
   await page.getByRole('heading',{name:'Lotes 1 e 3'}).waitFor();
   assert.deepEqual(await separate.locator('polygon').evaluateAll(ps=>ps.map(p=>getComputedStyle(p).fill)),['rgb(223, 48, 54)','rgb(223, 48, 54)']);
   await page.locator('#close-lot').click();
   await page.getByRole('button',{name:'Ampliar planta'}).click();assert.equal(await page.locator('.plan-zoom output').textContent(),'150%');
   await page.locator('[data-lot-pick]').selectOption('10');await page.getByText('Pessoa sem foto').waitFor();
   assert.equal(await page.locator('#modal-root [data-map-photo]').count(),0);
   await page.locator('#close-lot').click();
   await page.evaluate(()=>{document.documentElement.dataset.texto='maior';document.documentElement.dataset.theme='dark';return window.runMap(true);});
   await page.locator('[data-lot-pick]').selectOption('4');
   await page.getByRole('heading',{name:'Lotes 4 e 5'}).waitFor();
   assert.equal(await page.getByText('Titular de dois lotes',{exact:true}).count(),1);
   assert.equal(await page.locator('[data-map-lot="4"] polygon').evaluate(p=>getComputedStyle(p).fill),'rgb(223, 48, 54)');
   await page.locator('#close-lot').click();
   await page.locator('[data-lot-pick]').selectOption('9');await page.getByRole('button',{name:/Ampliar foto de Nome fictício/}).click();
   await dialog.waitFor();assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1));assert.notEqual(await dialog.evaluate(d=>getComputedStyle(d).backgroundColor),'rgb(255, 255, 255)');assert.deepEqual(errors,[]);
   console.log('Aprovado:',width+' × '+height+' px; morador e administrador, letra maior');await page.close();
  }
 }finally{if(browser)await browser.close();server.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
