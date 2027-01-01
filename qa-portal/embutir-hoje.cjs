// O Pages serve os dois blocos prontos. A política permite somente os hashes
// exatos do painel e dos controles públicos. A sessão continua sob demanda.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const esbuild=require('esbuild');
if(esbuild.version!=='0.25.8')throw Error('Use esbuild 0.25.8.');
const dir=path.resolve(__dirname,'../portal');
const file=path.join(dir,'index.html'),original=fs.readFileSync(file,'utf8');
let pronto=original;
const hashes=[];
for(const [id,entrada] of [['painel-dia','hoje.js'],['portal-publico','portal.js']]){
 const code=esbuild.buildSync({absWorkingDir:dir,entryPoints:[entrada],bundle:true,write:false,
  external:['../config.js','../vendor/supabase.js'],
  format:'iife',target:['safari14','chrome88'],charset:'utf8',minify:true,legalComments:'none'}).outputFiles[0].text.trim();
 if(/<\/script/i.test(code))throw Error('Conteúdo inesperado em '+entrada);
 const sha=crypto.createHash('sha256').update(code).digest('base64');
 hashes.push("'sha256-"+sha+"'");
 const bloco=new RegExp('<script id="'+id+'">[\\s\\S]*?</script>');
 if(!bloco.test(pronto))throw Error('Bloco ausente em index.html · '+id);
 pronto=pronto.replace(bloco,()=>'<script id="'+id+'">'+code+'</script>');
}
const regra=/script-src 'self'(?: 'sha256-[a-zA-Z0-9+/=]+')*"/;
if(!regra.test(pronto))throw Error('Política de scripts ausente.');
pronto=pronto.replace(regra,()=>"script-src 'self' "+hashes.join(' ')+'"');
if(process.argv.includes('--verificar')){
 if(pronto!==original)throw Error('Atualize os blocos embutidos antes de publicar.');
}else if(pronto!==original)fs.writeFileSync(file,pronto);
