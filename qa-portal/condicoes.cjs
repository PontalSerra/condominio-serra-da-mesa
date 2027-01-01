// Node e Playwright. HTML da publicação em uma origem isolada, sem acessos externos.
// O teste corta os scripts externos antes do primeiro carregamento, inclusive config.js.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const engine=process.env.NAVEGADOR==='webkit'?webkit:chromium;
const executablePath=engine===webkit?process.env.WEBKIT_PATH:process.env.CHROMIUM_PATH;
const origem='http://127.0.0.1:38888';
const url=origem+'/portal/';
const html=fs.readFileSync('portal/index.html','utf8').replace(/data-origem="[^"]+"/,'data-origem="'+origem+'"');
const horas=Array.from({length:48},(_,i)=>({hora:new Date(Date.parse('2027-01-01T03:00Z')+3600000*i).toISOString(),c:27.5,vento:3,mm:0}));
const dados={tempo:{valor:{horas},consulta:'2027-01-01T14:00Z'},lago:{valor:{dia:'2026-12-31',m:430.2,vol:40,variacao:3}},lua:{valor:{dia:'2027-01-01',angulo:270,nasce:null,poente:'2027-01-01T16:00Z'}}};
async function teste(){
 const b=await engine.launch({executablePath});
 try{
 const p=await b.newPage({viewport:{width:430,height:932},isMobile:true,hasTouch:true,timezoneId:'America/Sao_Paulo',locale:'pt-BR',serviceWorkers:'block',reducedMotion:'reduce'});
 p.setDefaultTimeout(5000);
 const erros=[],bloqueados=new Set();
 p.on('pageerror',e=>erros.push(e.message));
 let modo='ok',chamadas=0,livro='ok';
 await p.clock.setFixedTime(new Date('2027-01-01T14:17:00Z'));
 await p.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  if(u.origin!==origem){erros.push('Origem externa');return route.abort()}
  if(u.pathname==='/portal/')return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
  if(u.pathname==='/functions/v1/portal-pontal'&&u.search==='?acao=hoje'){
   chamadas++;
   assert.equal(req.method(),'GET');assert.ok(!req.headers().authorization);
   if(modo==='lento')return;
   if(modo==='falha')return route.abort();
   if(modo==='uma-falha'){modo='ok';return route.abort()}
   if(modo==='invalido')return route.fulfill({json:{tempo:{valor:{horas:'erro'}}}});
   return route.fulfill({json:dados});
  }
  if(u.pathname==='/functions/v1/portal-pontal'&&u.searchParams.get('acao')==='livro'){
   assert.equal(req.method(),'GET');assert.ok(!req.headers().authorization);
   if(livro==='lento')return;
   return route.fulfill({json:livro==='ok'?{itens:[]}:{erro:'Resposta inválida'}});
  }
  if(u.pathname.endsWith('.js'))bloqueados.add(u.pathname);
  if(/^\/portal\/img\/[\w-]+\.webp$/.test(u.pathname))return route.fulfill({path:u.pathname.slice(1)});
  if(/^\/portal\/(portal|guia)\.css$/.test(u.pathname)||u.pathname==='/assets/fonts/manrope-latin.woff2')return route.fulfill({path:u.pathname.slice(1)});
  return route.abort();
 });
 let pagina=0;const ir=()=>p.goto(url+'?simulacao='+(++pagina)+'#hoje',{waitUntil:'domcontentloaded'});
 const previsao=async()=>{
  await p.locator('#prever-horas tr').first().waitFor();
  assert.equal(await p.locator('#prever-horas tr').count(),6);
  assert.equal(await p.innerText('#hora-sol'),'18:44');
  assert.equal(await p.innerText('#amanhecer'),'05:47');
  assert.equal(await p.innerText('#fase'),'Quarto minguante');
  assert.equal(await p.innerText('#graus'),'27,5 °C');
  assert.ok(!await p.isVisible('#nova-consulta'));
  assert.ok(!await p.isVisible('#abrir-condicoes'));
 };
 await ir();await previsao();
 assert.equal(chamadas,1);
 // Nenhum script externo é necessário para usar o site público, nem no passeio.
 await p.tap('#abre-menu');assert.equal(await p.getAttribute('#abre-menu','aria-expanded'),'true');
 await p.tap('#menu a[href="#paisagens"]');assert.equal(await p.getAttribute('#abre-menu','aria-expanded'),'false');
 await p.tap('.capa [data-dir="1"]');assert.equal(await p.innerText('#contador'),'02 / 06');
 await p.tap('[data-paisagem]');await p.tap('#foto [data-dir="1"]');
 assert.equal(await p.innerText('#legenda'),'Serra azul');await p.tap('#foto .sair');
 await p.tap('#passear');await p.locator('#cenario canvas').waitFor();await p.tap('#passeio .sair');
 await p.tap('[data-especie="0"]');await p.tap('#registrar');
 await p.locator('#redigir[open]').waitFor();await p.tap('#redigir .sair');
 await p.locator('#publico .vazio').waitFor();assert.equal(bloqueados.size,0);
 await p.tap('footer .moradores');await p.locator('#painel a').waitFor();
 assert.ok(bloqueados.has('/config.js')&&bloqueados.has('/vendor/supabase.js'));
 await p.tap('#privado .sair');await p.tap('.capa [data-dir="-1"]');
 assert.equal(await p.innerText('#contador'),'01 / 06');
 const repetir=p.getByRole('button',{name:'Tentar novamente',exact:true}).and(p.locator('#publico button'));
 livro='invalido';await p.tap('#publico [data-filter="visita"]');await repetir.waitFor();
 livro='ok';await repetir.click();await p.locator('#publico .vazio').waitFor();
 async function medir(estado){
  for(const width of [320,360,390,430,768,1024,1390]){
   await p.setViewportSize({width,height:932});
   for(const size of [16,20,24]){
    const cortes=await p.evaluate(async n=>{
     document.documentElement.style.fontSize=n+'px';
     await document.fonts.ready;
     return [...document.querySelectorAll('#hoje,#pesca,#hoje article,#hoje button,#pesca button,#tabela-horas,.prever,.luar')].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+2).map(el=>el.id||el.className||el.tagName);
    },size);
    assert.deepEqual(cortes,[],estado+' '+width+'px / '+size+'px '+cortes.join(', '));
    if(process.env.CAPTURAS&&width===430&&size===16)await p.locator('#hoje').screenshot({path:process.env.CAPTURAS+'/'+engine.name()+'-'+estado+'.png'});
   }
  }
  await p.setViewportSize({width:430,height:932});await p.evaluate(()=>document.documentElement.style.fontSize='16px');
 }
 await medir('sucesso');
 await p.click('[data-dia="1"]');await p.selectOption('#a-partir',{label:'23:00'});
 assert.equal(await p.locator('#prever-horas tr').count(),1);
 await p.click('[data-dia="0"]');
 modo='falha';await p.click('#detalhes summary');await p.click('#atualizar');
 await p.locator('#nova-consulta').waitFor();assert.match(await p.innerText('#previsao'),/pendente/i);
 modo='ok';await p.click('#nova-consulta button');await p.locator('#nova-consulta').waitFor({state:'hidden'});await previsao();
 modo='invalido';await ir();await p.locator('#repetir-horas').waitFor();
 assert.equal(await p.innerText('#hora-sol'),'18:44');assert.match(await p.innerText('#janela'),/indisponível/);
 await medir('falha');
 modo='uma-falha';const antes=chamadas;await ir();await previsao();assert.equal(chamadas-antes,2);
 modo='lento';livro='lento';await ir();assert.equal(await p.innerText('#hora-sol'),'18:44');
 await p.tap('.capa [data-dir="1"]');assert.equal(await p.innerText('#contador'),'02 / 06');
 await p.locator('#repetir-horas').waitFor({timeout:11000});
 assert.doesNotMatch(await p.innerText('#pesca'),/Consultando|Calculando/);
 assert.doesNotMatch(await p.innerText('#hoje'),/Consultando|Calculando/);
 modo='ok';await p.click('#repetir-horas');await previsao();
 await repetir.waitFor();livro='ok';await repetir.click();await p.locator('#publico .vazio').waitFor();
 assert.deepEqual(erros,[]);
 console.log(engine.name(),b.version(),'· scripts ausentes, leituras, falha, espera limitada, retomada e 42 combinações de tela passaram.');
 }finally{await b.close()}
}
teste().catch(e=>{console.error(e);process.exitCode=1});
