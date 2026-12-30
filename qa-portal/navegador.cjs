// Node 24, Playwright, Chromium e FFmpeg. Rode da raiz do repositório.
// A página usa o script da função do portal. Os dados, as sessões, a rede e o
// armazenamento são simulados. Nunca há um envio à instância real do condomínio.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fs=require('node:fs');
const base='https://local.test/portal/',supabase=fs.readFileSync('config.js','utf8').match(/https:\/\/[a-z]+\.supabase\.co/)[0];
const pID=crypto.randomUUID();
let execFuncao;
global.Deno={env:{get:k=>k==='SUPABASE_URL'?supabase:'local'},serve:f=>{execFuncao=f}};
const registros=[],arquivos=new Map(),enviados=[],erros=[];
const resp=x=>Response.json(x);
const video=require('node:child_process').execFileSync('ffmpeg',[
 '-loglevel','error','-f','lavfi','-i','testsrc=size=240x150:rate=15','-t','1','-c:v','libx264',
 '-pix_fmt','yuv420p','-an','-movflags','frag_keyframe+empty_moov','-f','mp4','pipe:1'
]);
const dados={
 tempo:{valor:{horas:Array.from({length:48},(_,i)=>({
  hora:new Date(Date.parse('2026-12-30T03:00Z')+3600000*i).toISOString(),c:25,mm:null,vento:5
 }))},consulta:'2026-12-30T14:58:00Z'},
 lua:{valor:{dia:'2026-12-30',angulo:90,nasce:null,poente:'2026-12-31T00:05-03:00'}}
};
let semDados=false,falhar=false,tentativas=0,autorizacoes=[];
global.fetch=async(url,opt)=>{
 assert.ok(url.startsWith(supabase+'/'));
 const u=new URL(url),nome=u.pathname.split('/').at(-1),q=u.searchParams;
 const auth=opt.headers.Authorization.slice(7);
 // Autorização verificada pela função, com os vínculos da conta fictícia.
 if(nome==='portal_web_perfil')return resp({id:pID,morador:['tecnico','morador'].includes(auth),admin:auth==='tecnico'});
 if(nome==='portal_web_limitar')return resp(true);
 if(nome==='portal_web_destaque')return resp(null);
 if(['portal_web_festas','portal_web_aniversarios','portal_web_votos'].includes(nome))return resp([]);
 if(nome==='portal_web_publicacoes'){
  if(opt.method==='POST'){
   const r=JSON.parse(opt.body);
   const row={...r,criado:new Date().toISOString(),estado:'pendente'};
   registros.push(row);
   return resp([row]);
  }
  if(opt.method==='PATCH'){
   const r=registros.find(x=>'eq.'+x.id===q.get('id'));
   assert.ok(r&&r.estado==='pendente');Object.assign(r,JSON.parse(opt.body));return resp([{id:r.id}]);
  }
  let rows=registros.filter(x=>'eq.'+x.estado===q.get('estado'));
  if(q.get('publico'))rows=rows.filter(x=>'eq.'+x.publico===q.get('publico'));
  if(q.get('publicar_em'))rows=rows.filter(x=>Date.parse(x.publicar_em)<=Date.now());
  if(q.get('categoria'))rows=rows.filter(x=>'eq.'+x.categoria===q.get('categoria'));
  if(q.get('arquivo'))rows=rows.filter(x=>x.arquivo);
  return resp(rows.map(r=>Object.fromEntries(q.get('select').split(',').map(k=>[k,r[k]]))));
 }
 if(u.pathname.startsWith('/storage/v1/object/sign/'))return resp(JSON.parse(opt.body).paths.map(path=>({path,signedURL:'/object/sign/'+path+'?token=local'})));
 if(u.pathname.startsWith('/storage/v1/object/pontal-portal/')){
  arquivos.set(nome,Buffer.from(opt.body));return resp({ok:true});
 }
 throw Error('Rota não prevista '+nome);
};
async function test(){
 await import('../supabase/functions/portal-pontal/index.ts');
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
 const p=await b.newPage({viewport:{width:390,height:805},isMobile:true,hasTouch:true,timezoneId:'America/Sao_Paulo',locale:'pt-BR',reducedMotion:'reduce'});
 p.setDefaultTimeout(10000);
 await p.clock.setFixedTime(new Date('2026-12-30T15:10:00Z'));
 p.on('pageerror',e=>erros.push(e.message));
 p.on('console',e=>{if(e.type()==='error'&&!/status of 503/.test(e.text()))erros.push(e.text())});
 p.on('dialog',d=>d.accept());
 await p.route('**/*',async r=>{
  const req=r.request(),url=new URL(req.url());
  if(url.host==='local.test'){
   let name=url.pathname.slice(1);if(name.endsWith('/'))name+='index.html';
   if(name==='vendor/supabase.js')return r.fulfill({contentType:'application/javascript',body:'export function createClient(){return {auth:{onAuthStateChange(){},getSession:async()=>({data:{session:window.perfil?{access_token:window.perfil}:null}})}}}'});
   assert.ok(!name.includes('..'));
   assert.match(name,/^(portal\/|assets\/|mapa-[a-z-]+\.js$|config\.js$|temas\.js$)/);
   return r.fulfill({path:name});
  }
  assert.equal(url.origin,supabase);
  const hdrs={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type,apikey','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
  if(req.method()==='OPTIONS')return r.fulfill({status:204,headers:hdrs});
  if(url.pathname.startsWith('/storage/v1/object/sign/'))return r.fulfill({body:arquivos.get(url.pathname.split('/').at(-1)),contentType:'image/jpeg',headers:hdrs});
  const ac=url.searchParams.get('acao');
  if(ac==='hoje')return r.fulfill({json:semDados?{}:dados,headers:hdrs});
  if(ac==='enviar'){
   ++tentativas;autorizacoes.push(req.headers().authorization||'');
   if(falhar)return r.fulfill({status:503,headers:hdrs,json:{erro:'Falha de teste. Tente novamente.'}});
  }
  const body=req.postDataBuffer();
  const consulta=new Request(supabase+'/functions/v1/portal-pontal'+url.search,{body:body||undefined,headers:req.headers(),method:req.method()});
  if(ac==='enviar')enviados.push(await consulta.clone().formData());
  const res=await execFuncao(consulta);const json=await res.json();
  if(res.status>=400)console.log('resposta',res.status,ac,json);
  return r.fulfill({status:res.status,json,headers:hdrs});
 });
 const click=s=>p.locator(s).first().click(),val=s=>p.locator(s).inputValue(),aguarda=s=>p.locator(s).first().waitFor({state:'visible'}),foto='#envio input[name=arquivo]',submit='#envio [type=submit]',cons='#envio [name=consentimento]',publico='#envio [name=publico]',capa='#envio [name=capa]';
 const nome='#envio input[name=assinatura]',relato='#envio textarea';
 const anexa=f=>p.setInputFiles(foto,f);
 const ir=async papel=>{
  await p.goto(base,{waitUntil:'networkidle'});await p.evaluate(x=>window.perfil=x,papel);
  if(papel)await click('footer .moradores');
 };
 await ir('');
 await aguarda('#prever-horas tr');
 await click('#passear');await aguarda('#cenario canvas');await click('#passeio .sair');
 await click('[data-foto="1"]');await click('#foto [data-dir]');assert.equal(await p.innerText('#legenda'),'Noite de luar');await click('#foto .sair');
 await click('footer .moradores');await aguarda('#painel a');assert.equal(await p.locator('#painel form').count(),0);await click('#privado .sair');
 for(let i of [0,1,2,3]){
  await click('[data-especie="'+i+'"]');
  await aguarda('#retrato');assert.ok((await p.getAttribute('#referencia','href')).startsWith('https://'));
  await click('#proxima-ficha');await p.keyboard.press('ArrowLeft');
  assert.equal(await p.innerText('#numero-ficha'),'CERRADO · '+(i+1)+' DE 4');
  if(i<3)await click('#ficha .sair');
 }
 await click('#registrar');assert.equal(await val('#envio [name=categoria]'),'memoria');assert.equal(await val(publico),'moradores');
 const texto='Relato fictício feito só no teste do navegador.';
 await p.fill(nome,'Teste local');await p.fill(relato,texto);
 await anexa({name:'teste.png',mimeType:'image/png',buffer:Buffer.from('inválido')});
 await aguarda('[aria-invalid="true"]');assert.ok(await p.isDisabled(submit));await click('#remover');
 assert.equal(await val(relato),texto);assert.ok(await p.isEnabled(submit));
 await anexa({name:'local.mp4',mimeType:'video/mp4',buffer:Buffer.from('0000ftypisomcom.apple.quicktime.location')});
 await aguarda('[aria-invalid="true"]');assert.match(await p.innerText('#tipo-midia'),/localização/);
 await anexa('portal/img/pontal-1.webp');await aguarda('#amostra img');
 assert.equal(tentativas,0);assert.ok(!await p.isVisible(capa));
 await p.check(cons);await p.selectOption(publico,'todos');assert.ok(!await p.isChecked(cons));await p.check(capa);
 await p.check(cons);await anexa('portal/img/cerrado.webp');await aguarda('#amostra img');assert.ok(!await p.isChecked(cons));assert.ok(!await p.isChecked(capa));
 await p.check(capa);await p.selectOption(publico,'moradores');assert.ok(!await p.isChecked(capa));
 await p.check(cons);
 await p.locator('#amostra').scrollIntoViewIfNeeded();

 falhar=true;await click(submit);await aguarda('#envio .aviso');await p.getByText('Falha de teste. Tente novamente.').waitFor();
 assert.equal(await val(relato),texto);assert.ok(await p.isVisible('#amostra img'));assert.ok(await p.isEnabled(submit));
 falhar=false;
 await p.evaluate(()=>{const f=document.getElementById('envio');f.requestSubmit();f.requestSubmit()});
 await aguarda('#mensagem[open]');
 assert.equal(tentativas,2);assert.equal(registros.length,1);assert.equal(registros[0].estado,'pendente');assert.equal(registros[0].autor_id,null);
 assert.equal(registros[0].publico,'moradores');assert.equal(registros[0].capa,false);
 assert.equal(enviados[0].get('arquivo').type,'image/jpeg');
 const jpeg=arquivos.get(registros[0].arquivo);
 assert.equal(jpeg[0],255);assert.equal(jpeg[1],216);assert.ok(!jpeg.includes('Exif'));
 assert.equal(enviados[0].get('arquivo').name,'foto.jpg');
 assert.equal(await val(nome),'');assert.equal(await val(foto),'');
 await click('#mensagem .sair');await ir('morador');
 await aguarda('#painel .vazio');assert.equal(await p.locator('#painel .post').count(),0);
 assert.equal(await p.getByText(/Revisar publicações/).count(),0);
 await click('#painel > button.botao');await p.fill(nome,'Morador teste');await p.fill(relato,'Outro teste local.');
 await anexa({name:'teste.mp4',mimeType:'video/mp4',buffer:video});await aguarda('#amostra video');assert.equal(await p.isVisible(capa),false);
 await p.check(cons);await click(submit);await aguarda('#mensagem[open]');
 assert.ok(arquivos.get(registros[1].arquivo).equals(video));
 assert.equal(registros[1].autor_id,pID);assert.equal(autorizacoes[2],'Bearer morador');
 await ir('tecnico');await aguarda('#painel .post');
 assert.equal(await p.locator('#painel .post').count(),2);
 await p.getByRole('button',{name:'Aprovar',exact:true}).first().click();
 await p.waitForFunction(()=>document.querySelectorAll('#painel .post').length===2&&document.querySelector('#painel details summary').innerText.includes('1 na fila'));
 assert.equal(registros[0].estado,'aprovado');
 await ir('morador');await aguarda('#painel .post img');assert.ok((await p.innerText('#painel .post')).includes(texto));
 assert.equal(await p.locator('#painel .post').count(),1);
 await ir('');assert.equal(await p.locator('#publico .post').count(),0);
 await click('.escrever');await p.fill(nome,'Teste');await p.fill(relato,'Lembrança pública de teste.');
 await p.selectOption(publico,'todos');await anexa('portal/img/pontal-0.webp');await aguarda('#amostra img');await p.check(capa);await p.check(cons);await click(submit);await aguarda('#mensagem[open]');
 assert.equal(registros[2].capa,true);assert.equal(registros[2].estado,'pendente');await ir('');assert.equal(await p.locator('#publico .post').count(),0);
 await ir('tecnico');await aguarda('#painel .post img');
 await p.getByRole('button',{name:'Aprovar',exact:true}).nth(1).click();await aguarda('#publico .post');await ir('');
 assert.equal(await p.locator('#publico .post').count(),1);assert.match(await p.innerText('#publico .post'),/pública de teste/);
 await click('[data-dia="1"]');await p.selectOption('#a-partir',{label:'23:00'});
 assert.equal(await p.locator('#prever-horas tr').count(),1);
 await click('#detalhes summary');await click('#atualizar');
 await p.waitForFunction(()=>!document.querySelector('#atualizar').disabled);
 assert.equal(await p.locator('#prever-horas tr').count(),1);
 semDados=true;await click('#atualizar');await p.waitForFunction(()=>document.getElementById('tabela-horas').hidden);
 assert.match(await p.innerText('#graus'),/pendente/);
 assert.ok(!await p.isVisible('.disco'));assert.match(await p.innerText('#janela'),/indisponível/);
 assert.deepEqual(erros,[]);
 console.log('Fluxos de visitante, morador e administração verificados em memória.');
 }finally{await b.close()}
}
test().catch(err=>{console.error(err);process.exitCode=1})
