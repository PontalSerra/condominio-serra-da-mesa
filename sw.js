const CACHE='pontal-serra-app-v0314';
const STATIC=['./','./index.html','./style.css','./app.js','./finance.js','./saldos.js','./carteirinha.js','./cobrancas-individuais.js','./ordenacao.js','./endereco.js','./verificar-carteirinha.html','./verificar-carteirinha.js','./rateios.js','./admin-config.js','./acesso.js','./dados-importacao.js','./transparencia.js','./relatorios.js','./atualizacoes.js','./gestao-acessos.js','./melhorias.js','./seguranca.js','./fechamento.js','./vida-pontal.js','./governanca.js','./conferencia-conselho.js','./conferencia-totais.js','./estatuto-texto.js','./cadastro-pessoal.js','./instalar.html','./convite.html','./guia.css','./recuperar-acesso.html','./config.js','./manifest.webmanifest','./vendor/qrcode.min.js','./vendor/xlsx.full.min.js','./vendor/supabase.js','./assets/icon.svg','./assets/favicon-16.png','./assets/favicon-16-v0314.png','./assets/favicon-32.png','./assets/favicon-32-v0314.png','./assets/icon-maskable-512.png','./assets/icon-maskable-512-v0314.png','./assets/identidade/pontal-lago.webp','./assets/identidade/pontal-canoa.webp','./assets/Pontal_da_Serra.ico','./assets/Pontal_da_Serra-v0314.ico','./assets/icon-192.png','./assets/icon-192-v0314.png','./assets/icon-512.png','./assets/icon-512-v0314.png','./assets/apple-touch-icon.png','./assets/apple-touch-icon-v0314.png','./assets/condominio.webp','./assets/Estatuto_Pontal_da_Serra.pdf'];
const staticURLs=new Set(STATIC.map(path=>new URL(path,self.registration.scope).href));
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(STATIC))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('pontal-serra-app-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('message',event=>{if(event.data?.type==='ACTIVATE_UPDATE')event.waitUntil(self.skipWaiting());});
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||!staticURLs.has(event.request.url))return;
 // Somente arquivos públicos da interface. Dados financeiros e APIs nunca entram neste cache.
 // Uma janela usa todos os arquivos da mesma versão. A nova aguarda o botão Atualizar.
 event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(event.request,{ignoreSearch:false}))||fetch(event.request)));
});
