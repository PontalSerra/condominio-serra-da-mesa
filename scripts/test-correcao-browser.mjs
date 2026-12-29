import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
const root=new URL('../',import.meta.url);
const types={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',webmanifest:'application/manifest+json',svg:'image/svg+xml',png:'image/png',webp:'image/webp',jpg:'image/jpeg',woff:'font/woff',woff2:'font/woff2',mp4:'video/mp4'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/config.js'){res.setHeader('content-type','text/javascript');res.end('window.PONTAL_CONFIG={supabaseUrl:"https://example.invalid",supabaseAnonKey:"fixture"};');return;}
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
 // Apenas a cópia da aplicação entregue ao navegador de teste recebe estas contas fictícias.
 const page=await context.newPage(),errors=[];
 page.setDefaultTimeout(5000);
 page.on('dialog',d=>d.accept());page.on('pageerror',e=>errors.push(e.message));
 await context.route('**/*',async route=>{
  const url=route.request().url();
  if(!url.startsWith(origin+'/'))return route.abort();
  if(url!==origin+'/app.js')return route.continue();
  const src=await readFile(new URL('../app.js',import.meta.url),'utf8');
  const setup=()=> {
   const card={id:'u',revision:'r',full_name:'Morador de Teste com Nome Extenso',updated_at:'hoje',document:{front:'f',back:'b'},portrait:'p'};
   const data={total:1,waiting:0,card};
   window.uploaded=[];
   const canvas=document.createElement('canvas');canvas.width=90;canvas.height=100;
   sb={auth:{getSession:async()=>({data:{session:null}})},storage:{from:()=>({
    download:()=>new Promise(resolve=>canvas.toBlob(data=>resolve({data}))),
    createSignedUrl:async()=>({data:{}}),createSignedUrls:async()=>({data:[]}),
    upload:async path=>{window.uploaded.push(path);return {};},remove:async()=>{}
   })},rpc:async(fn,args)=>{
    if(fn==='pontal_conferir_cadastros')return {data};
    if(fn==='pontal_pedir_correcao'){window.asked=args;data.waiting=1;return {data:{total:1,waiting:1}};}
    if(fn==='pontal_owner_profile')return {data:card};
    if(fn==='pontal_identity_documents')return {data:card.document};
    if(fn==='pontal_ficha_conferencia')return {data:{request_revision:'ok:r',updated_at:'hoje',waiting:false}};
    if(fn==='pontal_enviar_correcao'){window.sent=args;return {};}
    return {data:null};
   }};
   window.admin=async byFile=>{
    registrationGate=null;role='admin';remoteUser={id:'a'};workingProfile=null;accountIsAdmin=true;
    document.querySelector('#app').innerHTML='<div class="shell"><div id="registration-notice"></div></div><div id="modal-root"></div>';
    await mountRegistrationReview(document.querySelector('#registration-notice'));
    if(byFile)await showOwnerProfile('o','u');
   };
   window.resident=fields=>{
    role='owner';remoteUser={id:'u'};accountIsAdmin=false;
    registrationGate={item:'q',reason:'Envie fotos nítidas. <teste>',fields,values:{}};
    render();
   };
  };
  await route.fulfill({contentType:'text/javascript',body:src.replace('\nboot();','\n('+setup.toString()+')();')});
 });
 await page.goto(origin+'/');
 await page.waitForFunction(()=>window.admin!==undefined);
 const check=async selector=>{
  for(const width of [320,360,390,430,768,1280]){
   await page.setViewportSize({width,height:850});
   for(const size of [16,19,22]){
    const overflow=await page.evaluate(({selector,size})=>{
     document.documentElement.style.fontSize=size+'px';
     const box=document.querySelector(selector);
     return [box,...box.querySelectorAll('fieldset,button,.fix-choice')].filter(el=>el.scrollWidth>el.clientWidth+3).map(el=>[el.tagName,el.className,el.scrollWidth-el.clientWidth]);
    },{selector,size});
    assert.deepEqual(overflow,[],selector+' '+width+' '+size+' '+JSON.stringify(overflow));
   }
  }
  await page.setViewportSize({width:390,height:844});await page.evaluate(()=>document.documentElement.style.fontSize='16px');
 };
 await page.evaluate(()=>window.admin(false));
 await page.getByText('Conferir cadastros (1)').click();await page.locator('#review-sides img').first().waitFor();
 await page.locator('#review-ask').click();await check('#ask-correction');
 if(process.env.PREVIEW)await page.screenshot({path:'../conferencia.png'});
 await page.locator('[data-cancel]').click();await page.locator('#review-ask').waitFor();
 await page.evaluate(()=>window.admin(true));
 await page.locator('[data-profile-ask]').click();
 for(const key of ['selfie','front','back'])await page.locator('[value='+key+']').check();
 await page.fill('textarea[name=reason]','Envie fotos legíveis.');
 await page.locator('#ask-correction [type=submit]').click();
 await page.getByText('Aguardando correção (1)').waitFor();
 assert.equal(await page.evaluate(()=>window.asked.p_rev),'ok:r');
 await page.evaluate(()=>window.resident(window.asked.p_fields));
 await check('#send-correction');
 if(process.env.PREVIEW)await page.screenshot({path:'../reenviar.png',fullPage:true});
 assert.equal(await page.locator('#send-correction input[type=date]').count(),0);
 await page.locator('#send-correction [type=submit]').click();
 assert.match(await page.locator('#send-correction [role=alert]').innerText(),/Falta/);
 for(const key of ['selfie','front','back']){
  const box=page.locator('[data-picture='+key+']');
  const photo=await box.screenshot();
  await box.locator('[data-file=camera]').setInputFiles({name:key+'.png',mimeType:'image/png',buffer:photo});
  await box.locator('img').waitFor();
 }
 await page.locator('#send-correction [type=submit]').click();
 await page.waitForFunction(()=>!!window.sent);
 assert.deepEqual(await page.evaluate(()=>window.sent.p_data),{});
 assert.equal(await page.evaluate(()=>window.uploaded.length),3);
 await page.evaluate(()=>window.resident(['phone','address','ranch','other']));
 assert.equal(await page.locator('#send-correction input[type=date]').count(),0);
 await check('#send-correction');
 assert.deepEqual(errors,[]);
 console.log('Conferência, ficha aprovada, pedido, reenvio e outros campos em 6 larguras e 3 tamanhos de texto.');
}finally{await browser?.close();server.close();}
