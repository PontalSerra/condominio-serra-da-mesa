const CACHE='pontal-serra-app-v0341-leituras';
const STATIC=['./','./agua.js','./botoes.js','./index.html','./style.css','./app.js','./instalacao-facil.js','./pontal-conecta.js','./otimizar-imagens.js','./invoice-print.js','./invoice-export.js','./report-pdf.js','./invoice-email.js','./temas.js','./ronda.js','./ronda-local.js','./ronda-camera.js','./ronda-arquivo.js','./vendor/jsqr.js','./finance.js','./financeiro-admin.js','./visao-debitos.js','./visao-debitos.css','./fechamento-celular.css','./fechamento-celular.js','./fechamento-individual.js','./painel-vencimentos.js','./painel-solar.js','./painel-solar.css','./boas-vindas.js','./boas-vindas.css','./assets/boas-vindas/lago.webp','./assets/boas-vindas/tuca.webp','./manual.js','./operacao-0318.js','./caseiro.js','./navegacao.js','./saldos.js','./recebimentos.js','./endereco-pontal.js','./carteirinha.js','./cobrancas-individuais.js','./ordenacao.js','./endereco.js','./verificar-carteirinha.html','./verificar-carteirinha.js','./rateios.js','./admin-config.js','./acesso.js','./convite-link.js','./dados-importacao.js','./transparencia.js','./relatorios.js','./atualizacoes.js','./gestao-acessos.js','./melhorias.js','./seguranca.js','./fechamento.js','./vida-pontal.js','./diretorio-moradores.js','./governanca.js','./conselho-inicial.js','./eleicoes-piloto.html','./eleicoes.html','./eleicoes-oficiais.js','./eleicoes-oficiais-acesso.js','./conferencia-conselho.js','./conferencia-totais.js','./estatuto-texto.js','./cadastro-pessoal.js','./instalar.html','./convite.html','./guia.css','./recuperar-acesso.html','./config.js','./manifest.webmanifest','./vendor/qrcode.min.js','./vendor/xlsx.full.min.js','./vendor/supabase.js','./assets/icon.svg','./assets/fonts/manrope-latin.woff2','./assets/favicon-16.png','./assets/favicon-16-v0314.png','./assets/favicon-32.png','./assets/favicon-32-v0314.png','./assets/icon-maskable-512.png','./assets/icon-maskable-512-v0314.png','./assets/identidade/pontal-lago.webp','./assets/identidade/pontal-canoa.webp','./assets/Pontal_da_Serra.ico','./assets/Pontal_da_Serra-v0314.ico','./assets/icon-192.png','./assets/icon-192-v0314.png','./assets/icon-512.png','./assets/icon-512-v0314.png','./assets/apple-touch-icon.png','./assets/apple-touch-icon-v0314.png','./assets/condominio.webp','./assets/Estatuto_Pontal_da_Serra.pdf'];
const staticURLs=new Set(STATIC.map(path=>new URL(path,self.registration.scope).href));
// A versão nova não pode receber do cache HTTP os arquivos da versão antiga.
const releaseDigests={"./botoes.js":"06a0a78b9acd8f971245d3fe5b6936ff7500cd1cedfed2ed14aa0474248e3132","./agua.js":"1647bbb0d47de9e6f475e93ddd7ffaced93b55fc6bf6eff000293cbe5ac45e25","./eleicoes.html":"48a826e57ceee124b196d891f036bd3a49a937c4ad15624f85e5ed3854496066","./eleicoes-oficiais.js":"bcabe3841f89af5e8af8a30294e8b0b5e9589396370a3485982ab05a616840eb","./":"6c53edd22153373dfc57c6cb7f6715b8432c3463dd1743e33d6cda71d96db535","./index.html":"6c53edd22153373dfc57c6cb7f6715b8432c3463dd1743e33d6cda71d96db535","./app.js":"9551924f8798b21d96bfa6aca4fc4cba0d5ae34ced6f78e3a762586b9960a413","./style.css":"6f6a5c7dca9b8d49b30bbc82064d409c75a90a354fb80af88f3490669f0f1f58","./atualizacoes.js":"b4de7a466013c5ecf156112a3f78519df51a31262d38e3f732c39e31899fdd7d","./invoice-print.js":"efb0a88ef9bc352c7cb3a93c45152059af1231d3944c56833011e2e509116cfa","./invoice-export.js":"86453c68a931537b3c6e1106d3267eac7ee360154265b0529dc5014e505fae57","./invoice-email.js":"e76885e691dcab98aa871bdc106e4132fa796d2df51d17acc99ada4df98f1c46","./pontal-conecta.js":"2fe18963c36f554705b947bb7ed89cebf7cea0b26413b078ef69ddd63b3e813f","./otimizar-imagens.js":"4f34f63c3e71622937319691fa36d38370f6b7d4d6df7ef0be00ef3135efd845","./saldos.js":"979ef410cddd345373efe1bada20f80cf17269230e9e7e1485c5a4af9f46efe8","./relatorios.js":"aa9bb71f6f7f647b2e511996df54e52bb86ad6bb33dab295a718a4edacbf617f","./fechamento-celular.js":"dfddaaf018e3e643225b295d65d938011d48f58ccef066c76e3721ce3195539a","./fechamento-individual.js":"b29f6e57c685c63548b325c0779944ce50fe029401d93323bb7083787a69d2c7","./report-pdf.js":"11d771a3dc079df42b3ad7b7f919faab0fa6a593d604ccce764fb1b585c8c84f","./melhorias.js":"3265377697526b316b623230b34f5bba0d0a054f877d783b804cc0ac0c819509","./convite.html":"fd6f5e7c7e05494ca3e447cdd917142da9fd133ab8486b4d31a2922cae7c4eb0","./instalacao-facil.js":"96239cd606fa7c9f119f5cf9d3d0d59b4ca32c233241bdbb08a40c9f7ee0abf8","./gestao-acessos.js":"a74d8d08fa911ae9d2e2ad24036b885c10dd6c160c70ce738641bc70c730a3f6","./eleicoes-oficiais-acesso.js":"e58aa7f2e91f584938b58c58937024d4ed0f10d853311fa6e0566c492fca1b79"};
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
