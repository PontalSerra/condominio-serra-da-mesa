const CACHE='pontal-serra-app-v0328-faturas-pdf';
const STATIC=['./','./index.html','./style.css','./app.js','./invoice-print.js','./invoice-export.js','./temas.js','./ronda.js','./ronda-local.js','./ronda-camera.js','./ronda-arquivo.js','./vendor/jsqr.js','./finance.js','./financeiro-admin.js','./visao-debitos.js','./visao-debitos.css','./fechamento-celular.css','./fechamento-celular.js','./fechamento-individual.js','./painel-vencimentos.js','./painel-solar.js','./painel-solar.css','./boas-vindas.js','./boas-vindas.css','./assets/boas-vindas/lago.webp','./assets/boas-vindas/tuca.webp','./manual.js','./operacao-0318.js','./caseiro.js','./navegacao.js','./saldos.js','./recebimentos.js','./endereco-pontal.js','./carteirinha.js','./cobrancas-individuais.js','./ordenacao.js','./endereco.js','./verificar-carteirinha.html','./verificar-carteirinha.js','./rateios.js','./admin-config.js','./acesso.js','./convite-link.js','./dados-importacao.js','./transparencia.js','./relatorios.js','./atualizacoes.js','./gestao-acessos.js','./melhorias.js','./seguranca.js','./fechamento.js','./vida-pontal.js','./diretorio-moradores.js','./governanca.js','./conselho-inicial.js','./eleicoes-piloto.html','./eleicoes.html','./eleicoes-oficiais.js','./eleicoes-oficiais-acesso.js','./conferencia-conselho.js','./conferencia-totais.js','./estatuto-texto.js','./cadastro-pessoal.js','./instalar.html','./convite.html','./guia.css','./recuperar-acesso.html','./config.js','./manifest.webmanifest','./vendor/qrcode.min.js','./vendor/xlsx.full.min.js','./vendor/supabase.js','./assets/icon.svg','./assets/fonts/manrope-latin.woff2','./assets/favicon-16.png','./assets/favicon-16-v0314.png','./assets/favicon-32.png','./assets/favicon-32-v0314.png','./assets/icon-maskable-512.png','./assets/icon-maskable-512-v0314.png','./assets/identidade/pontal-lago.webp','./assets/identidade/pontal-canoa.webp','./assets/Pontal_da_Serra.ico','./assets/Pontal_da_Serra-v0314.ico','./assets/icon-192.png','./assets/icon-192-v0314.png','./assets/icon-512.png','./assets/icon-512-v0314.png','./assets/apple-touch-icon.png','./assets/apple-touch-icon-v0314.png','./assets/condominio.webp','./assets/Estatuto_Pontal_da_Serra.pdf'];
const staticURLs=new Set(STATIC.map(path=>new URL(path,self.registration.scope).href));
// A versão nova não pode receber do cache HTTP os arquivos da versão antiga.
const releaseDigests={"./":"6c53edd22153373dfc57c6cb7f6715b8432c3463dd1743e33d6cda71d96db535","./index.html":"6c53edd22153373dfc57c6cb7f6715b8432c3463dd1743e33d6cda71d96db535","./app.js":"a6dae0b0ce23e0c5007419ff11824045c737bf1dad2efe84d3e9fc60cee91657","./style.css":"b8b72891491d84be54bca517300040d2b5d0ef73ebe6e09125ad9c86080d524a","./atualizacoes.js":"b4de7a466013c5ecf156112a3f78519df51a31262d38e3f732c39e31899fdd7d","./invoice-print.js":"efb0a88ef9bc352c7cb3a93c45152059af1231d3944c56833011e2e509116cfa","./invoice-export.js":"97d781c427381a7011f0f042784f19531ef2a9eb0f9570ecd7003dddd8348376"};
async function installRelease(){
 const files=await Promise.all(STATIC.map(async path=>{
  const canonical=new URL(path,self.registration.scope);
  const networkURL=new URL(canonical);
  networkURL.searchParams.set('pontal-release',CACHE);
  const response=await fetch(networkURL,{cache:'reload'});
  if(!response.ok)throw Error('Não foi possível carregar '+path);
  const digest=releaseDigests[path];
  if(digest){
   const bytes=await response.clone().arrayBuffer();
   const scanned=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
   if(scanned!==digest)throw Error('O site ainda está distribuindo a versão anterior de '+path);
  }
  return [canonical.href,response];
 }));
 const cache=await caches.open(CACHE);
 await Promise.all(files.map(([url,response])=>cache.put(url,response)));
}
self.addEventListener('install',event=>event.waitUntil(installRelease()));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('pontal-serra-app-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('message',event=>{if(event.data?.type==='ACTIVATE_UPDATE')event.waitUntil(self.skipWaiting());});
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||!staticURLs.has(event.request.url))return;
 // Somente arquivos públicos da interface. Dados financeiros e APIs nunca entram neste cache.
 // Uma janela usa todos os arquivos da mesma versão. A nova aguarda o botão Atualizar.
 event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(event.request,{ignoreSearch:false}))||fetch(event.request)));
});
