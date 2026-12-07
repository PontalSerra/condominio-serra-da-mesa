const CACHE='pontal-serra-app-v0330-conecta-piloto';
const STATIC=['./','./index.html','./style.css','./app.js','./invoice-print.js','./invoice-export.js','./invoice-email.js','./temas.js','./ronda.js','./ronda-local.js','./ronda-camera.js','./ronda-arquivo.js','./vendor/jsqr.js','./finance.js','./financeiro-admin.js','./visao-debitos.js','./visao-debitos.css','./fechamento-celular.css','./fechamento-celular.js','./fechamento-individual.js','./painel-vencimentos.js','./painel-solar.js','./painel-solar.css','./boas-vindas.js','./boas-vindas.css','./assets/boas-vindas/lago.webp','./assets/boas-vindas/tuca.webp','./manual.js','./operacao-0318.js','./caseiro.js','./navegacao.js','./saldos.js','./recebimentos.js','./endereco-pontal.js','./carteirinha.js','./cobrancas-individuais.js','./ordenacao.js','./endereco.js','./verificar-carteirinha.html','./verificar-carteirinha.js','./rateios.js','./admin-config.js','./acesso.js','./convite-link.js','./dados-importacao.js','./transparencia.js','./relatorios.js','./atualizacoes.js','./gestao-acessos.js','./melhorias.js','./seguranca.js','./fechamento.js','./vida-pontal.js','./pontal-conecta.js','./otimizar-imagens.js','./diretorio-moradores.js','./governanca.js','./conselho-inicial.js','./eleicoes-piloto.html','./eleicoes.html','./eleicoes-oficiais.js','./eleicoes-oficiais-acesso.js','./conferencia-conselho.js','./conferencia-totais.js','./estatuto-texto.js','./cadastro-pessoal.js','./instalar.html','./convite.html','./guia.css','./recuperar-acesso.html','./config.js','./manifest.webmanifest','./vendor/qrcode.min.js','./vendor/xlsx.full.min.js','./vendor/supabase.js','./assets/icon.svg','./assets/fonts/manrope-latin.woff2','./assets/favicon-16.png','./assets/favicon-16-v0314.png','./assets/favicon-32.png','./assets/favicon-32-v0314.png','./assets/icon-maskable-512.png','./assets/icon-maskable-512-v0314.png','./assets/identidade/pontal-lago.webp','./assets/identidade/pontal-canoa.webp','./assets/Pontal_da_Serra.ico','./assets/Pontal_da_Serra-v0314.ico','./assets/icon-192.png','./assets/icon-192-v0314.png','./assets/icon-512.png','./assets/icon-512-v0314.png','./assets/apple-touch-icon.png','./assets/apple-touch-icon-v0314.png','./assets/condominio.webp','./assets/Estatuto_Pontal_da_Serra.pdf'];
const staticURLs=new Set(STATIC.map(path=>new URL(path,self.registration.scope).href));
// A versão nova não pode receber do cache HTTP os arquivos da versão antiga.
const releaseDigests={"./":"6c53edd22153373dfc57c6cb7f6715b8432c3463dd1743e33d6cda71d96db535","./index.html":"6c53edd22153373dfc57c6cb7f6715b8432c3463dd1743e33d6cda71d96db535","./app.js":"467e10c7a284e6334d51e7c37a4f50cb2cc71303064a657de566f5d7ec9de43e","./style.css":"b8b72891491d84be54bca517300040d2b5d0ef73ebe6e09125ad9c86080d524a","./atualizacoes.js":"b4de7a466013c5ecf156112a3f78519df51a31262d38e3f732c39e31899fdd7d","./invoice-print.js":"efb0a88ef9bc352c7cb3a93c45152059af1231d3944c56833011e2e509116cfa","./invoice-export.js":"86453c68a931537b3c6e1106d3267eac7ee360154265b0529dc5014e505fae57","./invoice-email.js":"e76885e691dcab98aa871bdc106e4132fa796d2df51d17acc99ada4df98f1c46","./vida-pontal.js":"13e285d548584e4acd5fdd28ffea2aa5ce1d6a428dc67c8e186f5426d3ae2295","./pontal-conecta.js":"8910aa2fb77c42a16c4932ff22d4e26c84f1c0aed75f8290ac58ae5f56ea3cb2","./otimizar-imagens.js":"4f34f63c3e71622937319691fa36d38370f6b7d4d6df7ef0be00ef3135efd845"};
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
