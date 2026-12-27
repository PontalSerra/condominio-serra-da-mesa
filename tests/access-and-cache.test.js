import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import fs from 'node:fs/promises';import vm from 'node:vm';import {newInvite,inviteHash,normalizeInvite,signupErrors} from '../acesso.js';
test('pacote contém todos os arquivos que a instalação PWA e os ícones anunciam',async()=>{
 const script=await fs.readFile(new URL('../sw.js',import.meta.url),'utf8'),paths=JSON.parse(script.match(/const STATIC=(\[[^\]]+\])/)[1].replaceAll("'",'"'));
 for(const path of paths)assert.ok((await fs.stat(new URL('../'+(path==='./'?'index.html':path),import.meta.url))).isFile(),path);
 const manifest=JSON.parse(await fs.readFile(new URL('../manifest.webmanifest',import.meta.url),'utf8'));
 for(const icon of manifest.icons){const png=await fs.readFile(new URL('../'+icon.src,import.meta.url));assert.equal(png.subarray(1,4).toString(),'PNG');assert.equal(png.readUInt32BE(16)+'x'+png.readUInt32BE(20),icon.sizes);}
 const ico=await fs.readFile(new URL('../assets/Pontal_da_Serra.ico',import.meta.url));assert.equal(ico.readUInt16LE(2),1);assert.ok(ico.readUInt16LE(4)>=3);
});
test('convite do navegador usa o mesmo hash validado pelo banco',async()=>{const code=newInvite();assert.match(code,/^[a-f0-9]{64}$/);const formatted=code.toUpperCase().match(/.{1,8}/g).join('-');assert.equal(normalizeInvite(formatted),code);assert.equal(await inviteHash(formatted),createHash('sha256').update(code).digest('hex'));assert.ok(signupErrors('invalido','curta','outra',code).length);assert.deepEqual(signupErrors('exemplo@example.invalid','Senha de exemplo123','Senha de exemplo123',code),[]);});
test('cache entrega a mesma versão, ignora dados e só ativa atualização por mensagem',async()=>{
 const callbacks={},deleted=[],network=[];let claimed=0,skipped=0;const cached={version:'0.3.2'},cache={addAll:async()=>{},match:async request=>request.url.endsWith('app.js')?cached:undefined};
 const context={URL,self:{registration:{scope:'https://example.invalid/pontal/'},clients:{claim:async()=>claimed++},skipWaiting:async()=>skipped++,addEventListener:(type,fn)=>callbacks[type]=fn},caches:{open:async()=>cache,keys:async()=>['pontal-serra-app-v01','outro-aplicativo'],delete:async key=>deleted.push(key)},fetch:async r=>{network.push(r.url);return{ok:true};}};
 vm.runInNewContext(await fs.readFile(new URL('../sw.js',import.meta.url),'utf8'),context);let result;
 for(const url of ['dados-privados.json','https://example.invalid/api']){callbacks.fetch({request:{method:'GET',url:url.startsWith('https')?url:'https://example.invalid/pontal/'+url},respondWith:value=>result=value});assert.equal(result,undefined);}
 callbacks.fetch({request:{method:'GET',url:'https://example.invalid/pontal/app.js'},respondWith:value=>result=value});assert.equal(await result,cached);assert.equal(network.length,0);
 let activation;callbacks.activate({waitUntil:value=>activation=value});await activation;assert.deepEqual(deleted,['pontal-serra-app-v01']);assert.equal(claimed,1);assert.equal(skipped,0);
 callbacks.message({data:{type:'OUTRO'},waitUntil:()=>assert.fail()});callbacks.message({data:{type:'ACTIVATE_UPDATE'},waitUntil:v=>activation=v});await activation;assert.equal(skipped,1);
});

test('service worker não ativa pacote novo com script antigo no cache HTTP',async()=>{
 const script=await fs.readFile(new URL('../sw.js',import.meta.url),'utf8');
 const scope='https://example.invalid/pontal/', handlers={}, commits=new Map(), requests=[];
 let stale='app.js';
 const context={URL,Uint8Array,crypto:globalThis.crypto,self:{registration:{scope},addEventListener:(key,fn)=>handlers[key]=fn},
  caches:{open:async()=>({put:async(k,v)=>commits.set(k,await v.text())})},
  fetch:async(url,opt)=>{
   const path=url.pathname.slice(new URL(scope).pathname.length)||'index.html';
   requests.push([url.searchParams.get('pontal-release'),opt.cache]);
   if(stale===path)return new Response('Arquivo de uma versão anterior');
   return new Response(await fs.readFile(new URL('../'+path,import.meta.url)));
  }
 };
 vm.runInNewContext(script,context);
 let pending; const event={waitUntil:p=>pending=p};
 handlers.install(event); await assert.rejects(pending,/versão anterior de .\/app\.js/);assert.equal(commits.size,0);
 stale='report-pdf.js';handlers.install(event);await assert.rejects(pending,/versão anterior de .\/report-pdf\.js/);assert.equal(commits.size,0);
 stale='style.css';handlers.install(event);await assert.rejects(pending,/versão anterior de .\/style\.css/);assert.equal(commits.size,0);
 for(const path of ['experiencia.js','temas.js','iluminacao.css','futuro.css','assets/futuro/pontal-2150.webp','importacao-leituras.js','ronda.js','gestao-acessos.js']){
  stale=path;handlers.install(event);await assert.rejects(pending,/versão anterior/);assert.equal(commits.size,0);
 }
 stale=null;handlers.install(event);await pending;
 assert.ok(commits.has(scope+'iluminacao.css'));
 assert.ok(commits.has(scope+'assets/futuro/pontal-2150.webp'));
 const {version}=JSON.parse(await fs.readFile(new URL('../package.json',import.meta.url),'utf8'));
 assert.ok(commits.get(scope+'app.js').includes(`const VERSION='${version}'`));
 const cacheVersion='v'+version.replaceAll('.','');
 assert.ok(commits.has(scope+'pdf-acoes.js'));
 assert.ok(commits.has(scope+'invoice-print.js'));
 assert.match(commits.get(scope+'report-pdf.js'),/drawLogo\(left,/);
 assert.ok(requests.every(([release,policy])=>release?.endsWith(cacheVersion)&&policy==='reload'));
 assert.ok([...commits.keys()].every(k=>!k.includes('?')));
});

test('atalhos antigos e atuais usam cópias idênticas dos sete ícones',async()=>{
 const script=await fs.readFile(new URL('../sw.js',import.meta.url),'utf8');
 const paths=JSON.parse(script.match(/const STATIC=(\[[^\]]+\])/)[1].replaceAll("'",'"'));
 const aliases=paths.filter(path=>path.includes('-v0399.'));
 assert.equal(aliases.length,7);
 for(const path of aliases){
  const name=path.replace('-v0399.','.');
  assert.ok(paths.includes(name));
  assert.deepEqual(await fs.readFile(new URL('../'+path,import.meta.url)),await fs.readFile(new URL('../'+name,import.meta.url)));
 }
});

test('senha livre no Pontal: sem tamanho ou combinação extra, somente preenchimento e confirmação',async()=>{
 const {passwordErrors,passwordServiceMessage}=await import('../acesso.js');
 const code=newInvite(),email='exemplo@example.invalid';
 for(const pass of ['abc','abcdef','123456','øáîüêç','!@#$%^','minha senha','A']){
  assert.deepEqual(passwordErrors(pass,pass),[]);
  assert.deepEqual(signupErrors(email,pass,pass,code),[]);
 }
 assert.notEqual(passwordErrors('','').length,0);
 assert.notEqual(passwordErrors('abc','abd').length,0);
 assert.match(passwordServiceMessage({code:'weak_password',message:'Password should be at least 6 characters.'}),/6 caracteres/);
 assert.match(passwordServiceMessage({code:'weak_password',reasons:['characters']}),/tipos de caracteres/);
 assert.equal(passwordServiceMessage({message:'Network error'}),'');
 for(const f of ['acesso.js','app.js','recuperar-acesso.html','gestao-acessos.js','instalar.html']){
  const source=await fs.readFile(new URL('../'+f,import.meta.url),'utf8');
  assert.doesNotMatch(source,/minlength="12"|senha com pelo menos 12 caracteres|pass(?:word)?\.length\s*<\s*12|mínimo de 12 caracteres/i,f);
 }
});

test('convite e primeiro acesso compartilham a mesma lista de preparação, sem expor dados pessoais',async()=>{
 const {registrationChecklist,registrationPreparationHtml,registrationPreparationText}=await import('../convite-link.js');
 const {signupHtml,maskEmail}=await import('../acesso.js');
 const {invitationText}=await import('../gestao-acessos.js');
 const html=signupHtml(),invite=invitationText('Fictício','Pessoa','https://example.invalid/index.html','https://example.invalid/instalar.html','a'.repeat(64));
 assert.ok(html.includes(registrationPreparationHtml()));assert.ok(invite.includes(registrationPreparationText()));
 for(const item of registrationChecklist){assert.ok(html.includes(item));assert.ok(invite.includes(item));}
 assert.equal(maskEmail('exemplo@example.invalid'),'e•••@example.invalid');
 assert.match(invite,/#convite=a{64}/);
 assert.match(invite,/vale por 30 dias/);
 for(const f of ['convite.html','instalar.html']){
  const source=await fs.readFile(new URL('../'+f,import.meta.url),'utf8');assert.match(source,/registrationPreparationHtml/);
 }
});

test('a instalação termina de ler todos os arquivos antes de abrir o cache, inclusive os sem hash',async()=>{
 const script=await fs.readFile(new URL('../sw.js',import.meta.url),'utf8');
 const scope='https://example.invalid/pontal/',handlers={},unread=new Set(),stored=new Set();
 const context={URL,Uint8Array,crypto:globalThis.crypto,self:{registration:{scope},addEventListener:(key,fn)=>handlers[key]=fn},
  caches:{open:async()=>{
   assert.deepEqual([...unread],[],'Transferências ainda abertas ao tentar gravar o pacote');
   return {put:async(k,v)=>{assert.ok(!v.bodyUsed);stored.add(k);}};
  }},
  fetch:async url=>{
   const path=url.pathname.slice(new URL(scope).pathname.length)||'index.html';
   unread.add(path);
   const response=new Response(await fs.readFile(new URL('../'+path,import.meta.url)));
   const clone=response.clone.bind(response);
   response.clone=()=>{
    const copy=clone(),read=copy.arrayBuffer.bind(copy);
    copy.arrayBuffer=async()=>{const data=await read();unread.delete(path);return data;};
    return copy;
   };
   return response;
  }
 };
 vm.runInNewContext(script,context);
 let pending;
 handlers.install({waitUntil:p=>pending=p});
 await pending;
 assert.ok(stored.has(scope+'config.js'));
 assert.equal(stored.size,vm.runInNewContext('STATIC.length',context));
});
