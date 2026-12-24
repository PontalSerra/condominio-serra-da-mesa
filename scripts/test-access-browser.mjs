// Exercita páginas reais com autenticação substituída por dados fictícios. Sem Supabase/WhatsApp real.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
const root=new URL('../',import.meta.url);
const types={html:'text/html',js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',webmanifest:'application/manifest+json',svg:'image/svg+xml',png:'image/png',webp:'image/webp',woff:'font/woff',woff2:'font/woff2'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/config.js'){res.setHeader('content-type','text/javascript');res.end('window.PONTAL_CONFIG={supabaseUrl:"https://example.invalid",supabaseAnonKey:"ficticio"};');return;}
  if(path==='/vendor/supabase.js'){
   res.setHeader('content-type','text/javascript');res.end(`
    export function createClient(){
     window.__authCalls=[];
     return {auth:{
      getSession:async()=>({data:{session:location.hash.includes('type=recovery')?{user:{id:'test',email:'pessoa@example.invalid'}}:null}}),
      signUp:async args=>{window.__authCalls.push(['signup',args]);return window.__rejectPassword?{error:{code:'weak_password',message:'Password should be at least 6 characters.'}}:{data:{user:{id:'fake',email:args.email,identities:[{}]},session:null}};},
      signInWithPassword:async args=>{window.__authCalls.push(['login',args]);return {error:{code:'invalid_credentials'}};},
      updateUser:async args=>{window.__authCalls.push(['reset',args]);return {data:{}};},
      resetPasswordForEmail:async()=>({data:{}}),signOut:async()=>({}),onAuthStateChange:()=>({})
     }};
    }
   `);return;
  }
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
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const code='a'.repeat(64);
 await page.goto(origin+'/convite.html#convite='+code);
 const list=page.locator('#registration-preparation li');
 await list.first().waitFor();
 const checklist=await list.allTextContents();
 assert.equal(checklist.length,5);
 assert.match(checklist.join(' '),/CPF.*Documento de identidade/);
 for(const width of [320,360,390,430,768,1280]){
  await page.setViewportSize({width,height:844});
  assert.equal(await page.locator('#create-invite-account').isVisible(),true);
  const dimensions=await page.locator('body').evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth}));
  assert(dimensions.scroll<=dimensions.width+3,'Convite excede a largura '+width);
 }
 await page.setViewportSize({width:390,height:844});
 await page.locator('#create-invite-account').click();
 const form=page.locator('#signup-form');
 await form.locator('[name=email]').waitFor();
 assert.deepEqual(await form.locator('.registration-preparation li').allTextContents(),checklist);
 assert.equal(await form.locator('[name=invite]').inputValue(),code);
 await form.locator('[name=email]').fill('pessoa@example.invalid');
 await form.locator('[type=submit]').click();
 const pass=form.locator('[name=password]'),confirm=form.locator('[name=confirmation]');
 await pass.waitFor();
 assert.equal(await pass.getAttribute('minlength'),null);
 for(const width of [320,360,390,430,768,1280]){
  await page.setViewportSize({width,height:844});
  assert.equal(await form.locator('[type=submit]').isVisible(),true);
  const dimensions=await form.evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth}));
  assert(dimensions.scroll<=dimensions.width+3,'Senha excede a largura '+width);
 }
 await page.setViewportSize({width:390,height:844});
 await pass.fill('123456');await confirm.fill('12345');
 await form.locator('[type=submit]').click();
 assert.match(await form.locator('[data-step-error]').innerText(),/diferente/);
 assert.equal(await page.evaluate(()=>window.__authCalls.length),0);
 await page.evaluate(()=>{window.__rejectPassword=true;});
 await confirm.fill('123456');
 await form.locator('[type=submit]').click();
 await form.getByText(/6 caracteres/).waitFor();
 await page.evaluate(()=>{window.__rejectPassword=false;});
 await form.locator('[type=submit]').click();
 await page.locator('#confirmed-email').waitFor();
 assert.equal(await page.evaluate(()=>window.__authCalls.at(-1)[1].password),'123456');
 await page.locator('#confirmed-email').click();
 await page.locator('#return-password').waitFor();
 assert.equal(await page.locator('#return-email').inputValue(),'pessoa@example.invalid');
 assert.equal(await page.locator('#return-email').isVisible(),false);
 assert.match(await page.locator('#login-form').innerText(),/p•••@example.invalid/);
 await page.locator('#return-password').fill('123456');
 await page.locator('#login-form [type=submit]').click();
 await page.getByText('Confira o e-mail e a senha que você criou para o Pontal.').waitFor();
 assert.equal(await page.evaluate(()=>window.__authCalls.at(-1)[1].email),'pessoa@example.invalid');
 const collector=await context.newPage();
 collector.on('pageerror',e=>errors.push(e.message));
 await collector.goto(origin+'/index.html#cadastro-leituras');
 const ronda=collector.locator('#ronda-signup-form');
 await ronda.locator('[name=email]').fill('caseiro@example.invalid');
 await ronda.locator('[name=password]').fill('abcdef');await ronda.locator('[name=confirmation]').fill('abcdef');
 assert.equal(await ronda.locator('[name=password]').getAttribute('minlength'),null);
 await ronda.locator('[type=submit]').click();
 await collector.getByRole('heading',{name:'Confira seu e-mail'}).waitFor();
 assert.equal(await collector.evaluate(()=>window.__authCalls.at(-1)[1].password),'abcdef');
 const recovery=await context.newPage();
 recovery.on('pageerror',e=>errors.push(e.message));
 await recovery.goto(origin+'/recuperar-acesso.html#type=recovery');
 await recovery.locator('#password').fill('abcdef');await recovery.locator('#confirm').fill('abcdef');
 assert.equal(await recovery.locator('#password').getAttribute('minlength'),null);
 await recovery.locator('#save').click();
 await recovery.getByText(/Senha alterada com sucesso/).waitFor();
 assert.equal(await recovery.evaluate(()=>window.__authCalls.at(-1)[1].password),'abcdef');
 assert.equal(await recovery.getByRole('link',{name:'Voltar ao Pontal'}).isVisible(),true);
 const guide=await context.newPage();
 guide.on('pageerror',e=>errors.push(e.message));
 await guide.goto(origin+'/instalar.html');
 await guide.locator('#registration-preparation li').first().waitFor();
 assert.deepEqual(await guide.locator('#registration-preparation li').allTextContents(),checklist);
 if(process.env.GUIDE_PDF)await guide.pdf({path:process.env.GUIDE_PDF,printBackground:true,preferCSSPageSize:true});
 assert.deepEqual(errors,[]);
 console.log('Convite, cadastro, confirmação, retorno, conta de leitura, recuperação e guia validados com autenticação fictícia.');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
