// Exercita páginas reais com autenticação substituída por dados fictícios. Sem Supabase/WhatsApp real.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
const root=new URL('../',import.meta.url);
const types={mp4:'video/mp4',html:'text/html',js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',webmanifest:'application/manifest+json',svg:'image/svg+xml',png:'image/png',webp:'image/webp',woff:'font/woff',woff2:'font/woff2'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/config.js'){res.setHeader('content-type','text/javascript');res.end('window.PONTAL_CONFIG={supabaseUrl:"https://example.invalid",supabaseAnonKey:"ficticio"};');return;}
  if(path==='/vendor/supabase.js'){
   res.setHeader('content-type','text/javascript');res.end(`
    export function createClient(){
     if(window.__offlineRonda)return window.__offlineRonda;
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
 // Autenticador virtual local. Não usa chaves, contas ou serviços de moradores.
 const virtual=await browser.newContext({serviceWorkers:'block'});
 try{
  const here=origin.replace('127.0.0.1','localhost');
  await virtual.route('**/*',r=>r.request().url().startsWith(here+'/')?r.continue():r.abort());
  const page=await virtual.newPage();
  const cdp=await virtual.newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  const {authenticatorId}=await cdp.send('WebAuthn.addVirtualAuthenticator',{options:{
   protocol:'ctap2',transport:'internal',hasResidentKey:true,hasUserVerification:true,
   isUserVerified:true,automaticPresenceSimulation:true
  }});
  await page.goto(here+'/convite.html');
  const result=await page.evaluate(async()=>{
   const auth=await import('/seguranca.js');
   const challenge=()=>crypto.getRandomValues(new Uint8Array(32));
   const testUser={name:'teste@example.invalid',displayName:'Conta de teste',id:challenge()};
   let registered,signal;
   const client={auth:{
    registerPasskey:async()=>{
     try{
      const credential=await navigator.credentials.create({signal,publicKey:{challenge:challenge(),rp:{name:'Teste local do Pontal'},user:testUser,
       pubKeyCredParams:[{type:'public-key',alg:-7}],timeout:12000,authenticatorSelection:{userVerification:'required'}}});
      registered=credential;return {data:{id:credential.id}};
     }catch(error){return {error};}
    },
    signInWithPasskey:async()=>{
     const credential=await navigator.credentials.get({publicKey:{challenge:challenge(),timeout:12000,userVerification:'required',allowCredentials:[{id:registered.rawId,type:'public-key'}]}});
     return {data:credential?.id===registered.id?{session:{test:true},user:{name:testUser.name}}:null};
    },
    passkey:{list:async()=>({data:registered?[{id:registered.id}]:[]}),delete:async({passkeyId})=>{if(registered?.id===passkeyId)registered=null;return {};}}
   }};
   const created=await auth.registerPasskey(client);
   const connected=(await auth.signInPasskey(client)).session.test;
   signal=AbortSignal.abort();
   let canceled='';
   try{await auth.registerPasskey(client);}catch(e){canceled=e.message;}
   await auth.removePasskey(client,created.id);
   return {supported:auth.supportsPasskeys(),connected,canceled,count:(await auth.listPasskeys(client)).length};
  });
  assert.equal(result.supported,true);assert.equal(result.connected,true);
  assert.match(result.canceled,/cancelada.*senha/);assert.equal(result.count,0);
  await cdp.send('WebAuthn.removeVirtualAuthenticator',{authenticatorId});
  console.log('03.2 · chave virtual do Chromium, entrada, cancelamento e remoção na conta simulada.');
 }finally{await virtual.close();}
 // Cache/PWA e IndexedDB reais em uma sessão separada. A fila só usa um serviço fictício.
 const cold=await browser.newContext({serviceWorkers:'allow',viewport:{width:360,height:800}});
 try{
  await cold.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  const setup=await cold.newPage();
  await setup.goto(origin+'/convite.html');
  await setup.evaluate(async()=>{
   const reg=await navigator.serviceWorker.register('/sw.js');
   await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('Cache da ronda não instalado · '+reg.installing?.state)),20000))]);
   const {routeSave,queueSave}=await import('/ronda-local.js');
   const user='coleta-132',period='2027-02';
   const target={meter_id:'agua',kind:'water',code:'teste',lot_number:'999',label:'Água · Lote 999'};
   // O marcador da ronda por si só não autoriza a retomada. Simular também
   // a sessão que o cliente mantém para esta conta na origem example.invalid.
   localStorage.setItem('sb-example-auth-token',JSON.stringify({user:{id:user}}));
   localStorage.setItem('pontal_ronda_offline_account',user);
   await routeSave({user,period,targets:[target]});
   const canvas=document.createElement('canvas');
   const blob=await new Promise(r=>canvas.toBlob(r,'image/jpeg'));
   await queueSave({user,period,id:'foto-132',meter:'agua',captured:new Date().toISOString(),offset:180,blob});
  });
  await setup.close();
  await cold.addInitScript(()=>{
   // Em alguns Chromiums novos a janela nasce com onLine=true mesmo quando
   // o contexto já corta a rede. Use o sinal controlado e teste a rede à parte.
   window.semRede=true;
   Object.defineProperty(navigator,'onLine',{get:()=>!window.semRede,configurable:true});
   window.transfers={uploads:0,confirms:0};
   window.__offlineRonda={
    auth:{getSession:async()=>({data:{session:JSON.parse(localStorage.getItem('sb-example-auth-token'))}}),getUser:async()=>({data:{user:{id:'coleta-132'}}}),onAuthStateChange:()=>({})},
    rpc:async(name,params)=>{
     if(!navigator.onLine)throw Error('Sem internet');
     if(name==='pontal_ronda_receive'){
      if(params.p_id!=='foto-132'||params.p_meter!=='agua')throw Error('Item inesperado');
      if(params.p_confirm)window.transfers.confirms++;
      return {data:{received:!!window.transfers.confirms,path:'teste.jpg'}};
     }
     if(name==='pontal_ronda_feed')return {data:{period:'2027-02',round:true,targets:[{meter_id:'agua',kind:'water',lot_number:'999',label:'Água',photo:{received_at:new Date().toISOString()}}]}};
     if(name==='pontal_ronda_meter_ids')return {data:[]};
     throw Error('Chamada não prevista '+name);
    },
    storage:{from:()=>({upload:async(path,blob)=>{
     if(!navigator.onLine||!blob?.size||path!=='teste.jpg')throw Error('Upload inesperado');
     window.transfers.uploads++;return {};
    }})}
   };
  });
  const revisit=await cold.newPage();
  await cold.setOffline(true);
  revisit.setDefaultTimeout(10000);
  revisit.on('pageerror',e=>console.error('Retorno da ronda',e.message));
  await revisit.goto(origin+'/?atalho=leituras#ronda',{waitUntil:'domcontentloaded'});
  await revisit.getByText('Envio pendente',{exact:true}).waitFor();
  assert.equal(await revisit.evaluate(()=>navigator.onLine),false);
  await revisit.locator('[data-offline-state="ready"]').waitFor();
  assert.deepEqual(await revisit.evaluate(()=>window.transfers),{uploads:0,confirms:0});
  assert.equal(await revisit.evaluate(()=>fetch('/convite.html',{method:'HEAD',cache:'no-store'}).then(()=>true,()=>false)),false);
  await cold.setOffline(false);
  await revisit.evaluate(()=>{window.semRede=false;window.dispatchEvent(new Event('online'));});
  await revisit.getByText('Ronda enviada',{exact:true}).waitFor();
  assert.equal(await revisit.evaluate(async()=> (await (await import('/ronda-local.js')).queueGet('coleta-132','2027-02')).length),0);
  assert.deepEqual(await revisit.evaluate(()=>window.transfers),{uploads:1,confirms:1});
  await revisit.evaluate(()=>localStorage.removeItem('sb-example-auth-token'));
  await cold.setOffline(true);
  await revisit.reload({waitUntil:'domcontentloaded'});
  await revisit.locator('#retry-app,#login-form').first().waitFor();
  assert.equal(await revisit.locator('#ronda-collector').count(),0);
  console.log('24.5 · PWA reaberto sem rede após fechar a página, uma foto confirmada e fila vazia após reconexão.');
 }finally{await cold.close();}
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
 // Acesso isolado: exercitar os mesmos controles sem criar uma conta nem acessar o banco.
 const mobile=await context.newPage();
 mobile.on('pageerror',e=>errors.push(e.message));
 mobile.setDefaultTimeout(5500);
 await mobile.addInitScript(()=>Object.defineProperty(navigator,'userAgent',{value:'iPhone Safari/605.1'}));
 await mobile.route('**/app.js',async route=>{
  const body=await readFile(new URL('app.js',root),'utf8');
  await route.fulfill({contentType:'text/javascript',body:body+`
   window.invitationMenu=(profile,compact)=>{
    const admin=profile==='admin';
    role=admin?'admin':'owner';workingProfile=profile==='family'?'family':null;
    release0316=profile!=='legacy';
    ownerships=[{owner_id:currentOwnerId,can_manage:profile!=='readonly'}];
    const host=document.querySelector('#app');
    host.innerHTML='<div class="shell '+(admin?'':'resident-shell')+'"><aside class="sidebar"></aside><main class="main">'+residentMenu(navItems(),compact)+'</main></div>';
    setupSearch(host);
   };
   window.startFixture=()=>{
    role='owner';currentOwnerId='o';remoteUser={id:'fake'};active='inicio';
    store=freshDemo();for(const key of TABLES)store[key]??=[];
    currentOwnerId=store.owners[0].id;
    document.querySelector('#app').innerHTML='<div class="shell resident-shell resident-home"><main class="main">'+portalHome()+'</main></div><div id="modal-root"></div>';
    setupSearch(document.querySelector('#app'));
    installAfterSignup();
   };
  `});
 });
 await mobile.goto(origin+'/index.html');
 await mobile.locator('#login-form').waitFor();
 // Prévia da ronda sem conta, câmera ou leitura real. Usar os mesmos cabeçalhos do aplicativo.
 const initial=await mobile.evaluate(()=>({...document.documentElement.dataset}));
 for(const selector of ['.login-box','.round-heading']){
  if(selector==='.round-heading')await mobile.evaluate(async()=>{
   const {collectorHome}=await import('./ronda.js');
   document.querySelector('#app').innerHTML=collectorHome({ready:false,demo:true});
  });
  for(const width of [320,360,390,430,768,1366]){
   await mobile.setViewportSize({width,height:844});
   for(const lighting of ['day','night']){
    const fits=await mobile.locator(selector).evaluate((el,lighting)=>{
     Object.assign(document.documentElement.dataset,{theme:'future',lighting});
     const panorama=getComputedStyle(el,'::before');
     return panorama.backgroundImage.includes('/assets/futuro/pontal-2150.webp')&&
      parseFloat(panorama.height)>0&&parseFloat(panorama.width)<=el.clientWidth+1&&
      document.documentElement.scrollWidth<=innerWidth+1;
    },lighting);
    assert.ok(fits,'Capa em '+selector+' '+width+' '+lighting);
   }
  }
 }
 await mobile.setViewportSize({width:390,height:844});
 await mobile.evaluate(initial=>Object.assign(document.documentElement.dataset,initial),initial);
 console.log('24 verificações da pescaria na entrada e na ronda, de dia e à noite.');
 await mobile.evaluate(()=>window.startFixture());
 const setup=mobile.locator('.phone-setup');
 assert.equal(await setup.locator('[data-action=finish-setup]').count(),0);
 for(const theme of ['light','sun','garden','dark']){
  const contrast=await setup.evaluate((host,theme)=>{
   document.documentElement.dataset.theme=theme;
   const primary=getComputedStyle(host.querySelector('[data-action=installapp]'));
   const secondary=getComputedStyle(host.querySelector('[data-action=closemodal]'));
   const luminance=color=>color.match(/\d+/g).slice(0,3).reduce((sum,n,i)=>{
    const x=Number(n)/255;
    return sum+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
   },0);
   const ratio=style=>{
    const a=luminance(style.color),b=luminance(style.backgroundColor);
    return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
   };
   return [ratio(primary),ratio(secondary),primary.backgroundColor!==secondary.backgroundColor];
  },theme);
  assert(contrast[0]>=4.5&&contrast[1]>=4.5&&contrast[2],theme+': '+contrast.join(', '));
 }
 await setup.locator('[data-action=installapp]').click();
 assert.match(await setup.innerText(),/Adicionar à Tela de Início/);
 await setup.getByText('Fazer depois').click();
 await mobile.locator('[data-resume-install]').click();
 await setup.getByText('Já tenho o ícone').click();
 await setup.getByText('Concluir').click();
 assert.equal(await mobile.locator('[data-resume-install]').isVisible(),false);
 await mobile.evaluate(()=>{window.startFixture();window.dispatchEvent(new Event('appinstalled'));});
 await setup.getByText('Concluir').click();
 await mobile.evaluate(async()=>{
  const {mountLotMap}=await import('./mapa-lotes.js');
  const host=document.createElement('div');document.querySelector('#app').replaceChildren(host);
  const plan={road:[[0,0],[100,0],[100,5],[0,5]],lakeSide:[[0,60],[50,60],[100,60]],
   parcels:{4:[[0,5],[50,5],[50,60],[0,60]],5:[[50,5],[100,5],[100,60],[50,60]]}};
  const lots=['4','5'].map(number=>({number,map_group:'a',people:[{name:'João',ranch:'Rancho Azul'}]}));
  await mountLotMap(host,{plan,lots,mine:['4'],target:'5',people:l=>l.people,photo:()=>null,h:String,renewPhotos:async()=>{},showModal:()=>{}});
 });
 const chosen=mobile.locator('[data-map-lot].selected');
 assert.equal(await chosen.count(),1);
 await mobile.locator('[data-map-find]').fill('azul');
 assert.equal(await chosen.count(),1);
 await mobile.locator('[data-map-find]').fill('14');
 assert.equal(await chosen.count(),0);
 await mobile.locator('[data-map-mine]').click();
 assert.equal(await chosen.count(),1);
 // Critério 04.3. Usar os menus da sessão fictícia sem acionar a emissão.
 for(const width of [320,360,390,430,768,1280]){
  await mobile.setViewportSize({width,height:844});
  await mobile.evaluate(()=>{
   for(const profile of ['owner','admin','family','readonly','legacy']){
    const expected=profile==='owner'?'pessoal':profile==='admin'?'cadastros':null;
    for(const compact of [true,false]){
     window.invitationMenu(profile,compact);
     const host=document.querySelector('#app'),input=host.querySelector('#resident-search');
     for(const size of ['normal','grande','maior']){
      document.documentElement.dataset.texto=size;
      for(const term of ['adicionar familiar','incluir um dependente','cadastrar coproprietária','convite']){
       input.value=term;
       input.dispatchEvent(new Event('input',{bubbles:true}));
       const hits=host.querySelectorAll('[data-entry]:not([hidden])');
       const info=[profile,compact?'Início':'Mais',innerWidth,size,term].join(' · ');
       if(!expected){
        if(hits.length||host.querySelector('#search-status').hidden)throw Error('Opção sem permissão · '+info);
        continue;
       }
       const item=hits[0];
       if(hits.length!==1||item.dataset.id!==expected||!item.getClientRects().length)throw Error('Destino incorreto · '+info);
       if(expected==='pessoal'&&(!item.textContent.includes('Convidar pessoa')||item.dataset.action!=='personalprofile'))throw Error('Ação incorreta · '+info);
       if(expected==='cadastros'&&item.dataset.action!=='nav')throw Error('Ação administrativa incorreta · '+info);
       if(item.scrollWidth>item.clientWidth+2||item.getBoundingClientRect().right>innerWidth+2)throw Error('Corte do convite · '+info);
      }
      host.querySelector('[data-clear-search]').click();
      if(input.value||host.querySelector('[data-id=pessoal]')?.textContent.includes('Convidar pessoa'))throw Error('Limpeza da busca');
     }
    }
   }
  });
 }
 console.log('04.3 · 720 buscas no Início e em Mais com perfis fictícios, seis larguras e três tamanhos de letra.');
 await mobile.close();
 const demo=await context.newPage();
 demo.on('pageerror',e=>console.error('Demonstração:',e.message));
 demo.on('pageerror',e=>errors.push(e.message));
 demo.setDefaultTimeout(8500);
 await demo.route('**/config.js',r=>r.fulfill({contentType:'text/javascript',body:'window.PONTAL_CONFIG={};'}));
 await demo.addInitScript(()=>{
  const amounts=[246,286,90],months=['2026-09','2026-10','2026-11'];
  const seed={owners:[{id:'o',name:'Pessoa Teste',opening_balance:0,opening_balance_reviewed:true,active:true}],lots:[{id:'lot',owner_id:'o',number:'4',built:true}],
   periods:months.map(id=>({id,status:'closed',due_date:id+'-20',water_unit_confirmed:true,water_divisor:1})),
   invoices:months.map((period_id,i)=>({id:'a'+i,owner_id:'o',period_id,current_amount:amounts[i],items:[{amount:amounts[i],label:'Teste',code:'fee'}],due_date:period_id+'-20',snapshot:{owner_name:'Teste',lot_numbers:['4']}})),
   payments:[{id:'p',owner_id:'o',amount:90,paid_at:'2026-11-22',method:'pix',debt_targets:['a2']}],
   payment_config:[{id:1,pix_enabled:true,pix_key:'teste@example.invalid',pix_name:'TESTE',pix_city:'TESTE'}]};
  localStorage.setItem('pontal_da_serra_demo_v031',JSON.stringify(seed));
 });
 // Partir da rota inicial da sessão, sem passar pela alternância de demonstração.
 await demo.route('**/app.js',async route=>{
  const body=await readFile(new URL('app.js',root),'utf8');
  await route.fulfill({contentType:'text/javascript',body:body+`
   window.checkAdmin=async task=>{
    hideModal();role='admin';store.finance_suppliers||=[];
    if(task==='supplier')return openFinancialAction('finance-new','payable');
    if(task==='notes'){
     store.improvement_notes=[1,2].map(n=>({id:'t'+n,user_id:'DEMO',title:'Teste '+n,note_number:n+100,problem:'Exemplo',status:n===1?'pending':'in_progress',created_at:'2026-12-24'}));
     return showNotes();
    }
    if(task==='directory'){
     store.professionalReferrals=Array.from({length:51},(_,i)=>({id:'u'+i,name:'Serviço '+i,trade:i===50?'Elétrica':'Pintura',area:'Goiás',phone:'00000000000'}));
     showModal('Teste','<div id="professional-directory"></div>');return loadDirectory();
    }
    if(task==='profile'){
     const {profileForm,bindPortrait}=await import('./cadastro-pessoal.js');
     const dialog=showModal('Cadastro',profileForm({},{h,lots:['4','5'],principal:true,demo:true}));
     bindPortrait(dialog.querySelector('form'));
    }
   };
   window.firstResident=(cancel=false)=>{
    role='owner';currentOwnerId=store.owners[0].id;active='dashboard';
    store.payment_adjustments=cancel?[{id:'aj',owner_id:'o',payment_id:'p',kind:'cancel',effective_on:'2026-11-22',amount:90}]:[];
    render();
   };
  `});
 });
 await demo.goto(origin+'/');
 await demo.locator('.task-shortcuts').waitFor();
 await demo.evaluate(()=>window.firstResident(true));
 assert.equal(await demo.locator('.resident-home').count(),1,'A primeira entrada deve abrir o Início completo');
 assert.equal(await demo.locator('.size-control:visible').count(),1);
 assert.equal(await demo.locator('.home-search [data-entry]:visible').count(),0);
 assert.equal(await demo.locator('.resident-stack > [data-id=pagamentos]').count(),0,'O único pagamento foi anulado');
 await demo.evaluate(()=>window.firstResident());
 assert.equal(await demo.locator('.resident-stack > [data-id=pagamentos]').count(),1);
 await demo.locator('#resident-search').fill('Pedir ajuda');
 await demo.locator('.home-search [data-id=ocorrencia]').click();
 const contact=demo.locator('#community-services');
 await contact.getByRole('button',{name:'Nova ocorrência'}).click();
 await contact.locator('[name=title]').fill('Iluminação');
 await contact.getByRole('button',{name:'Enviar à administração'}).click();
 await contact.getByRole('button',{name:'Acompanhar ocorrência'}).waitFor();
 await demo.locator('.nav.mobile [data-id=inicio]').click();
 for(let i=0;i<2;i++)await demo.locator('[data-action=toggle]').first().evaluate(el=>el.click());
 const search=demo.locator('#resident-search');
 await search.fill('lote 4');
 await demo.locator('.home-search [data-id=mapalotes]').click();
 await demo.locator('.plan-page [data-pontal-back]').click();
 assert.equal(await search.inputValue(),'lote 4');
 await demo.locator('[data-clear-search]').click();
 await search.fill('ata');
 assert.equal(await demo.locator('.home-search [data-entry]:visible').count(),1);
 await search.fill('Pix');
 await demo.locator('.home-search [data-id=faturas]').click();
 const selection=demo.locator('#select-payment-form');
 await selection.locator('[value=a0]').check();await selection.locator('[value=a1]').check();
 assert.match(await selection.locator('output').innerText(),/2 faturas.*532,00/);
 await selection.locator('[value=a0]').uncheck();
 assert.match(await selection.locator('output').innerText(),/286,00/);
 await selection.locator('[type=submit]').click();
 const pix=demo.locator('.payment-selection');
 await pix.locator('summary').click();
 await pix.locator('[data-check-balance]').click();
 await pix.getByText(/Não repita o pagamento/).waitFor();
 assert.equal(await demo.locator('.payment-selection').count(),1);
 for(const width of [320,360,390,430,768,1280]){
  await demo.setViewportSize({width,height:844});
  for(const size of ['normal','grande','maior']){
   await demo.evaluate(s=>document.documentElement.dataset.texto=s,size);
   assert(await pix.evaluate(el=>el.scrollWidth<=el.clientWidth+3),'Pix excede a tela '+width+' '+size);
  }
 }
 await demo.locator('#modal-root [data-pontal-back]').click();
 assert.equal(await selection.locator('[value=a1]').isChecked(),true);
 await demo.locator('[data-action=invoice][data-id=a0]').click();
 assert.equal(await demo.locator('#modal-root [data-action=paydebt]').count(),1);
 await demo.locator('#modal-root [data-pontal-back]').click();
 await demo.locator('[data-action=invoice][data-id=a2]').click();
 assert.equal(await demo.locator('#modal-root [data-action=paydebt]').count(),0);
 assert.equal(await demo.locator('.invoice-action [data-action=paymentreceipt]').count(),1);
 await demo.locator('#modal-root [data-pontal-back]').click();
 await demo.locator('[data-action=invoice][data-id=a1]').click();
 const summary=demo.locator('#modal-root [data-action=bill-breakdown]');
 await summary.locator('xpath=ancestor::details[1]/summary').click();
 await summary.click();
 assert.equal(await demo.locator('#modal-root [data-bill-details]').evaluate(el=>el.open),true);
 await demo.locator('#modal-root [data-action=understand-bill]').click();
 assert.equal(await demo.locator('#explanation-period').inputValue(),'2026-10');
 const compare=demo.locator('[data-invoice-explanation] [data-action=bill-breakdown]');
 await compare.locator('xpath=ancestor::details[1]/summary').click();
 await compare.click();
 assert.equal(await demo.evaluate(()=>document.activeElement.hasAttribute('data-bill-details')),true);
 await demo.evaluate(()=>window.checkAdmin('supplier'));
 const account=demo.locator('#finance-entry-form');
 await account.locator('[name=description]').fill('Reparo de teste');
 await account.locator('[name=amount]').fill('74.28');
 await account.locator('[data-action=finance-inline-supplier]').click();
 await demo.locator('#finance-supplier-form [name=name]').fill('Fornecedor fictício');
 await demo.locator('#finance-supplier-form [type=submit]').click();
 await account.waitFor();
 assert.equal(await account.locator('[name=description]').inputValue(),'Reparo de teste');
 assert.equal(await account.locator('[name=amount]').inputValue(),'74.28');
 assert.equal(await account.locator('[name=supplier_id] option:checked').textContent(),'Fornecedor fictício');
 await demo.evaluate(()=>window.checkAdmin('directory'));
 const directory=demo.locator('#professional-directory');
 await directory.locator('[name=trade]').fill('eletrica');
 await directory.locator('[name=area]').fill('goias');
 await directory.locator('[data-directory-more]').click();
 await directory.getByText('Serviço 50',{exact:true}).waitFor();
 assert.equal(await directory.locator('article:visible').count(),1);
 await directory.getByRole('button',{name:'Limpar busca'}).click();
 await demo.waitForFunction(()=>document.querySelectorAll('[data-directory-items]>article:not([hidden])').length===51);
 await demo.evaluate(()=>window.checkAdmin('notes'));
 await demo.locator('[data-note-id=t2] [data-prioritize]').click();
 await demo.locator('[data-note-priority]').selectOption('high');
 assert.match(await demo.locator('[data-note-list]').innerText(),/Nº 102/);
 assert.doesNotMatch(await demo.locator('[data-note-list]').innerText(),/Nº 101/);
 await demo.evaluate(()=>window.checkAdmin('notes'));
 assert.equal(await demo.locator('[data-note-id]').first().getAttribute('data-note-id'),'t2');
 await demo.locator('[data-note-filter]').selectOption('pending');
 assert.equal(await demo.locator('[data-note-id]:visible').count(),1);
 await demo.evaluate(()=>window.checkAdmin('profile'));
 await demo.locator('#profile-phone').fill('00000000000');
 await demo.locator('[name=address_street]').fill('Rua Exemplo');
 await demo.locator('[name=address_number]').fill('12');
 await demo.locator('[data-review-edit=phone]').click();
 assert.equal(await demo.evaluate(()=>document.activeElement.id),'profile-phone');
 assert.match(await demo.locator('.profile-review').innerText(),/Rua Exemplo, 12/);
 assert.match(await demo.locator('.profile-review').innerText(),/4, 5/);
 for(const width of [320,360,390,430,768,1366]){
  await demo.setViewportSize({width,height:844});
  for(const size of ['normal','grande','maior']){
   await demo.evaluate(s=>document.documentElement.dataset.texto=s,size);
   assert(await demo.locator('.profile-review').evaluate(el=>el.scrollWidth<=el.clientWidth+3),'Revisão excede a tela '+width+' '+size);
  }
 }
 console.log('0.3.132 · retorno do Pix, fornecedor, indicações anteriores, prioridade e revisão do cadastro validados.');
 // Vídeo real do Pontal. A verificação do som nos alto-falantes é de campo.
 await demo.emulateMedia({reducedMotion:'reduce'});
 await demo.evaluate(async()=>{
  document.querySelector('#modal-root').replaceChildren();
  const {showTucunare}=await import('./tucunare.js');
  window.film=showTucunare('entrada');
 });
 await demo.locator('.film-welcome').click();
 await demo.waitForFunction(()=>{const v=document.querySelector('.tucunare-film video');return v&&!v.paused&&v.currentTime>0&&!v.muted;});
 await demo.locator('.film-sound').click();
 assert.equal(await demo.locator('.tucunare-film video').evaluate(v=>v.muted),true);
 await demo.locator('.film-skip').click();
 await demo.locator('dialog.tucunare-film').waitFor({state:'detached'});
 await demo.close();
 // Cadastro unificado: só dados locais da demonstração, inclusive na reabertura.
 const registrySession=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}});
 try{
  await registrySession.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  const registry=await registrySession.newPage();
  registry.on('pageerror',e=>errors.push(e.message));
  registry.setDefaultTimeout(8500);
  await registry.addInitScript(()=>{
   const key='pontal_da_serra_demo_v031';
   if(localStorage.getItem(key))return;
   const owners=['a','b'].map(id=>({id,name:'Titular de teste '+id,active:true,opening_balance:0,opening_balance_reviewed:true}));
   const lots=['4','5','14'].map(number=>({id:'l'+number,owner_id:number==='14'?'b':'a',number,built:number==='4',solar_opt_in:false}));
   const periods=[{id:'2026-11',status:'closed',due_date:'2026-12-20',water_unit_confirmed:true,water_divisor:1},
    {id:'2026-12',status:'draft',due_date:'2027-01-20',energy_rate:1,general_prev:0,general_curr:10,general_invoice:10,
     pump_prev:0,pump_curr:0,pump_invoice:0,pump_inside_general:true,water_unit_confirmed:true,water_divisor:1,caretaker:0,extra_amount:0,solar_per_lot:0}];
   const meter_readings=[{id:'m',owner_id:'a',period_id:'2026-12',energy_prev:0,energy_curr:10,water_prev:0,water_curr:0}];
   const invoices=[{id:'f',owner_id:'a',period_id:'2026-11',current_amount:110,due_date:'2026-12-20',
    items:[{code:'fee',label:'Taxa de condomínio',amount:110}],snapshot:{owner_name:owners[0].name,lot_numbers:['4','5']}}];
   localStorage.setItem(key,JSON.stringify({owners,lots,periods,meter_readings,invoices}));
  });
  const peopleTab=registry.locator('.nav.mobile [data-id=cadastros]');
  const search=registry.locator('#person-search'),hits=registry.locator('.registry-list [data-action=members]:visible');
  const modal=registry.locator('#modal-root .modal'),back=modal.locator(':scope > header [data-pontal-back]');
  const person=modal.locator('.person-file[data-owner=a]'),lotTitle=modal.getByRole('heading',{level:2,name:'Lote 5',exact:true});
  const lotEdit=modal.locator('[data-action=lotedit]'),fee=modal.locator('#lot-form [name=monthly_fee]');
  async function checkWidths(label){
   for(const width of [320,390]){
    await registry.setViewportSize({width,height:844});
    const dimensions=await modal.evaluate(el=>({scroll:el.scrollWidth,client:el.clientWidth,right:el.getBoundingClientRect().right}));
    assert.ok(dimensions.scroll<=dimensions.client+2&&dimensions.right<=width+2,label+' · '+width+' px · '+JSON.stringify(dimensions));
   }
  }
  await registry.goto(origin+'/demonstracao.html');
  await peopleTab.click();
  await search.fill('4');
  assert.equal(await hits.count(),1,'A busca 4 não deve listar o lote 14');
  assert.equal(await hits.getAttribute('data-id'),'a');
  await hits.click();
  await person.waitFor();
  assert.equal(await person.locator('[data-action=cadastro-lote]').count(),2);
  await checkWidths('Ficha da pessoa');
  await person.locator('[data-action=cadastro-extrato]').click();
  const statement=modal.locator('[data-cadastro-resumo=a]');
  await statement.waitFor();
  assert.equal(await statement.locator('[data-action=invoice][data-id=f]').count(),1);
  await statement.getByText('Leituras e consumo',{exact:true}).click();
  assert.match(await statement.innerText(),/10 kWh/);
  await checkWidths('Resumo financeiro e consumo');
  await back.click();
  await person.locator('[data-action=cadastro-lote][data-id=l5]').click();
  await lotTitle.waitFor();
  await checkWidths('Ficha do lote');
  // O caminho de volta ao mesmo titular reaproveita a ficha que já estava aberta.
  await modal.locator('[data-action=members][data-id=a]').click();
  await person.waitFor();
  await person.locator('[data-action=cadastro-lote][data-id=l5]').click();
  await lotTitle.waitFor();
  await lotEdit.click();
  assert.equal(await modal.locator('#lot-form [name=number]').inputValue(),'5');
  await fee.fill('41.25');
  let cancelPreview='';
  registry.once('dialog',async dialog=>{cancelPreview=dialog.message();await dialog.dismiss();});
  await modal.locator('#lot-form [type=submit]').click();
  assert.match(cancelPreview,/41,25/);
  assert.equal(Number(await fee.inputValue()),41.25);
  const cancelled=await registry.evaluate(()=>JSON.parse(localStorage.getItem('pontal_da_serra_demo_v031')));
  assert.equal(cancelled.lots.find(l=>l.number==='5').monthly_fee??null,null,'Cancelar a prévia não grava a taxa');
  assert.equal(cancelled.invoices[0].current_amount,110);
  await fee.fill('42.50');
  let preview='';
  registry.once('dialog',async dialog=>{preview=dialog.message();await dialog.accept();});
  await modal.locator('#lot-form [type=submit]').click();
  await lotTitle.waitFor();
  assert.match(preview,/Lote 5/);
  assert.match(preview,/42,50/);
  assert.match(await modal.innerText(),/42,50/);
  await back.click();
  await person.waitFor();
  await back.click();
  await modal.waitFor({state:'detached'});
  assert.equal(await search.inputValue(),'4');
  assert.equal(await hits.count(),1);
  await registry.reload();
  await peopleTab.click();
  await registry.locator('[data-action=registry-section][data-id=lots]').click();
  await registry.locator('[data-action=cadastro-lote][data-id=l5]').click();
  await lotTitle.waitFor();
  await lotEdit.click();
  assert.equal(Number(await fee.inputValue()),42.5);
  const saved=await registry.evaluate(()=>JSON.parse(localStorage.getItem('pontal_da_serra_demo_v031')));
  assert.equal(saved.invoices[0].current_amount,110,'Fatura fechada preservada');
  assert.equal(saved.lots.find(l=>l.number==='4').monthly_fee??null,null,'Lote vizinho da mesma ficha preservado');
  await back.click();
  await lotTitle.waitFor();
  await back.click();
  await modal.waitFor({state:'detached'});
  await registry.locator('.nav.mobile [data-id=mais]').click();
  await registry.locator('.resident-directory [data-action=nav][data-id=leituras]').click();
  const readings=registry.locator('#readings-form[data-period="2026-12"]');
  const energy=readings.locator('[data-owner=a][data-col=energy_curr]');
  assert.equal(Number(await energy.inputValue()),10);
  await energy.fill('13');
  const notes=readings.locator('textarea[name=notes]');
  await notes.evaluate(el=>{for(let p=el.parentElement;p;p=p.parentElement)if(p.matches('details'))p.open=true;});
  await notes.fill('Texto pendente');
  await readings.locator('[data-action=members][data-id=a]').click();
  await person.locator('[data-action=owneredit]').click();
  const whatsapp='00900000000';
  await modal.locator('#owner-form [name=whatsapp]').fill(whatsapp);
  await modal.locator('#owner-form [type=submit]').click();
  await person.waitFor();
  await back.click();
  await modal.waitFor({state:'detached'});
  assert.equal(await notes.inputValue(),'Texto pendente','Rascunho das observações mantido');
  assert.equal(Number(await energy.inputValue()),13,'A leitura pendente deve continuar em tela');
  const updated=await registry.evaluate(()=>JSON.parse(localStorage.getItem('pontal_da_serra_demo_v031')));
  assert.equal(updated.meter_readings.find(m=>m.owner_id==='a'&&m.period_id==='2026-12').energy_curr,10,'Salvar o contato não salva a leitura');
  assert.equal(updated.owners.find(o=>o.id==='a').whatsapp,whatsapp);
  assert.equal(updated.lots.find(l=>l.number==='5').monthly_fee,42.5);
  console.log('Cadastro unificado · lote exato, duas entradas, resumo, edição, leitura pendente e retorno em 320 e 390 px.');
 }finally{await registrySession.close();}
 // Uma sessão separada abre a URL do QR com verificador inteiramente fictício.
 const scanner=await browser.newContext({serviceWorkers:'block'});
 try{
  await scanner.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  const check=await scanner.newPage();check.setDefaultTimeout(7500);
  await check.route('**/vendor/supabase.js',r=>r.fulfill({contentType:'text/javascript',body:`
   export function createClient(){
    return {rpc:async(name,args)=>{
     if(name!=='pontal_verify_member_card'||args.p_token!=='00000000-0000-4000-8000-000000000132')throw Error('Código inesperado');
     window.checks=(window.checks||0)+1;
     return {data:{valid:true,message:'Consulta de teste',issued_on:'2026-12-27',number:'P-132'}};
    }};
   }`}));
  await check.goto(origin+'/verificar-carteirinha.html#invalido');
  await check.getByText(/Abra esta página pelo QR/).waitFor();
  const link=origin+'/verificar-carteirinha.html#00000000-0000-4000-8000-000000000132';
  await check.goto(origin+'/convite.html');
  await check.goto(link);
  await check.getByText('REGISTRO ATIVO').waitFor();
  assert.equal(await check.evaluate(()=>location.hash),'');
  await scanner.setOffline(true);
  await check.getByText(/Sem conexão/).waitFor();
  assert.equal(await check.getByText('REGISTRO ATIVO').count(),0);
  await scanner.setOffline(false);
  await check.getByText('REGISTRO ATIVO').waitFor();
  assert.ok(await check.evaluate(()=>window.checks>=2));
  console.log('0.3.132 · Pular e silenciar com redução de movimento, QR inválido e consulta renovada em sessão isolada.');
 }finally{await scanner.close();}
 assert.deepEqual(errors,[]);
 console.log('Convite, cadastro, confirmação, retorno, conta de leitura, recuperação e guia validados com autenticação fictícia.');
}finally{await browser?.close();await new Promise(r=>server.close(r));}

// Na validação contínua, testar também a apresentação do Início e do A+ nos dois perfis.
if(process.env.CI){
 await import('./test-iluminacao-browser.mjs');
 await import('./test-ronda-browser.mjs');
}
