// Node 24 e esbuild 0.25.8. O Pages serve o HTML pronto, sem dependências de build no navegador.
// A política autoriza somente o conteúdo exato deste trecho, sem unsafe-inline.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const esbuild=require('esbuild');
if(esbuild.version!=='0.25.8')throw Error('Use esbuild 0.25.8.');
const dir=path.resolve(__dirname,'../portal');
const file=path.join(dir,'index.html'),original=fs.readFileSync(file,'utf8');
const code=esbuild.buildSync({absWorkingDir:dir,entryPoints:['hoje.js'],bundle:true,write:false,
 format:'iife',target:['safari14','chrome88'],charset:'utf8',minify:true,legalComments:'none'}).outputFiles[0].text.trim();
if(/<\/script/i.test(code))throw Error('Conteúdo inesperado no painel.');
const sha=crypto.createHash('sha256').update(code).digest('base64');
const bloco=/<script id="painel-dia">[\s\S]*?<\/script>/;
const regra=/script-src 'self'(?: 'sha256-[a-zA-Z0-9+/=]+')?"/;
if(!regra.test(original)||!bloco.test(original))throw Error('Locais de integração ausentes.');
const pronto=original.replace(regra,()=>`script-src 'self' 'sha256-${sha}'"`).replace(bloco,()=>`<script id="painel-dia">${code}</script>`);
if(process.argv.includes('--verificar')){
 if(pronto!==original)throw Error('Atualize o painel embutido antes de publicar.');
}else if(pronto!==original)fs.writeFileSync(file,pronto);
