import {build} from 'esbuild';import fs from 'node:fs/promises';
const built=await build({entryPoints:['app.js'],bundle:true,minify:true,format:'iife',platform:'browser',target:'es2020',write:false,legalComments:'eof'});
let js=built.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
// A prévia única continua funcionando sem arquivos de imagem ao lado dela.
for(const [path,mime] of [...['selo','principal','principal-negativa','assinatura'].map(s=>['assets/identidade/'+s+'.svg','image/svg+xml']),['assets/icon-192-v0314.png','image/png'],['assets/icon-192-v0399.png','image/png'],['assets/icon-192.png','image/png'],['assets/identidade/pontal-lago.webp','image/webp'],['assets/identidade/pontal-canoa.webp','image/webp']]){
 const data='data:'+mime+';base64,'+(await fs.readFile(path)).toString('base64');js=js.replaceAll(path,data);
}
const qr=(await fs.readFile('vendor/qrcode.min.js','utf8')).replace(/<\/script/gi,'<\\/script'),xlsx=(await fs.readFile('vendor/xlsx.full.min.js','utf8')).replace(/<\/script/gi,'<\\/script'),baseCss=await fs.readFile('style.css','utf8');
let retro=await fs.readFile('retro.css','utf8');
for(const file of [...new Set(retro.match(/assets\/retro\/[a-z.-]+(?:webp|woff2)/g)||[])]){
 const mime=file.endsWith('.webp')?'image/webp':'font/woff2';
 retro=retro.replaceAll(file,'data:'+mime+';base64,'+(await fs.readFile(file)).toString('base64'));
}
let futuro=await fs.readFile('futuro.css','utf8');
for(const file of [...new Set(futuro.match(/assets\/futuro\/[a-z.-]+\.svg/g)||[])]){
 futuro=futuro.replaceAll(file,'data:image/svg+xml;base64,'+(await fs.readFile(file)).toString('base64'));
}
const css=baseCss+'\n'+retro+'\n'+await fs.readFile('iluminacao.css','utf8')+'\n'+futuro;
await fs.writeFile('PREVIA_OFFLINE.html',`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Pontal da Serra - demonstração com dados fictícios</title><style>${css}</style></head><body><div id="app">Abrindo demonstração...</div><script>window.PONTAL_CONFIG={};</script><script>${qr}</script><script>${xlsx}</script><script>${js}</script></body></html>`);
