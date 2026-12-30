// Node 24, fora do navegador. Nenhuma chamada externa ou credencial.
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {result,reservoir,forecast,dia} from '../supabase/functions/portal-pontal/regiao.js';
import {faseLunar} from '../portal/dados.js';
let serve;
const root='https://example.invalid';
globalThis.Deno={env:{get:k=>k==='SUPABASE_URL'?root:'ficticio'},serve:handler=>serve=handler};
await import('../supabase/functions/portal-pontal/index.ts');
const uid=crypto.randomUUID(),id=crypto.randomUUID(),entries=[],calls=[];
const fake=(o,code=200)=>Response.json(o,{status:code});
globalThis.fetch=async (url,opts)=>{
 assert.ok(url.startsWith(root+'/'));
 const target=new URL(url),path=target.pathname.split('/').at(-1),q=target.searchParams;
 const profile=opts.headers.Authorization.slice(7);
 calls.push([path,q,opts.method,profile]);
 if(path==='portal_web_perfil')return fake({id:uid,admin:profile==='adm',morador:profile==='res'||profile==='adm'});
 if(path==='portal_web_limitar')return fake(true);
 if(path==='portal_web_festas'){assert.ok(['adm','res'].includes(profile));return fake([])}
 if(path==='portal_web_destaque')return fake(null);
 if(path==='portal_web_publicacoes'){
  if(opts.method==='POST'){entries.push(JSON.parse(opts.body));return fake(entries.slice(-1))}
  if(opts.method==='PATCH'){assert.ok(q.get('id')==='eq.'+id);return fake([{id}])}
  assert.ok(!q.get('select').includes('autor_id'));
  if(q.get('capa'))return fake([{id}]);
  return fake([]);
 }
 if(path==='portal_web_votos'||path==='portal_web_aniversarios')return fake([]);
 if(target.pathname.startsWith('/storage/v1/object/pontal-portal/'))return fake({ok:true});
 throw Error('Operação não simulada '+path);
};
async function call(n,user='',body){
 const headers={};if(user)headers.Authorization='Bearer '+user;
 let payload=body;
 if(body&&!(body instanceof FormData)){headers['Content-Type']='application/json';payload=JSON.stringify(body)}
 const req=new Request(root+'/?acao='+n,{method:body?'POST':'GET',headers,body:payload});
 return serve(req);
}
function submission(scope='moradores'){
 const fd=new FormData();
 for(const [k,v] of Object.entries({assinatura:'Teste local',relato:'Uma manhã no lago',categoria:'memoria',epoca:'Por volta de 2010',publico:scope,consentimento:'portal-v1'}))fd.append(k,v);
 return fd;
}
test('Somente textos públicos liberados até a consulta',async()=>{
 assert.equal((await call('livro')).status,200);
 const q=calls.at(-1)[1];assert.equal(q.get('publico'),'eq.todos');assert.equal(q.get('estado'),'eq.aprovado');
 assert.ok(q.get('publicar_em').startsWith('lte.'));
});
test('Fora da área privada',async()=>{
 for(const action of ['interno','revisar'])assert.equal((await call(action)).status,401);
 assert.equal((await call('interno','sem-vinculo')).status,403);
 assert.equal((await call('revisar','res')).status,403);
 assert.equal((await call('decidir','res',{id,estado:'aprovado'})).status,403);
});
test('Aprovação e agendamento exclusivos da revisão',async()=>{
 assert.equal((await call('revisar','adm')).status,200);
 assert.equal(calls.at(-1)[1].get('estado'),'eq.pendente');
 assert.equal((await call('decidir','adm',{id,estado:'aprovado',quando:'2031-01-12T09:00:00-03:00'})).status,200);
 assert.equal(calls.at(-1)[1].get('estado'),'eq.pendente');
 assert.equal((await call('decidir','adm',{id,estado:'arquivado'})).status,200);
});
test('Morador consulta área interna e só publica após revisão',async()=>{
 const res=await call('interno','res');assert.equal(res.status,200);assert.equal((await res.json()).admin,false);
 assert.equal(calls.at(-1)[1].get('estado'),'eq.aprovado');
 assert.equal((await call('enviar','res',submission())).status,201);
 assert.equal(entries.at(-1).autor_id,uid);
 assert.equal(entries.at(-1).estado,undefined);
 assert.equal(entries.at(-1).publico,'moradores');
});
test('Visitante sem conta, consentimento e proteção dos campos internos',async()=>{
 const fd=submission('todos');fd.delete('consentimento');assert.equal((await call('enviar','',fd)).status,400);
 fd.set('consentimento','portal-v1');fd.set('estado','aprovado');fd.set('autor_id',uid);
 assert.equal((await call('enviar','',fd)).status,201);
 const entry=entries.at(-1);assert.equal(entry.autor_id,null);assert.equal(entry.estado,undefined);assert.equal(entry.capa,false);
 fd.set('relato','   ');assert.equal((await call('enviar','',fd)).status,400);
});
test('Foto somente na capa com autorização pública e envio de mídia MP4',async()=>{
 const fd=submission();fd.set('capa','sim');assert.equal((await call('enviar','',fd)).status,400);
 const photo=new Blob([new Uint8Array([255,216,255,0,255,217])],{type:'image/jpeg'});
 fd.set('arquivo',photo,'foto.jpg');assert.equal((await call('enviar','',fd)).status,400);
 fd.set('publico','todos');assert.equal((await call('enviar','',fd)).status,201);
 assert.ok(entries.at(-1).arquivo.endsWith('.jpg'));
 fd.set('arquivo',new Blob(['0000ftypisom'],{type:'video/mp4'}),'filme.mp4');
 assert.equal((await call('enviar','',fd)).status,400);
 fd.delete('capa');assert.equal((await call('enviar','',fd)).status,201);
 fd.set('arquivo',new Blob(['texto'],{type:'image/jpeg'}),'imagem.jpg');
 assert.equal((await call('enviar','',fd)).status,400);
});
test('Voto e opção de aniversário exigem vínculo',async()=>{
 assert.equal((await call('votar','',{id})).status,401);assert.equal((await call('votar','res',{id})).status,200);
 assert.equal((await call('aniversario','res',{aceito:true})).status,200);
 assert.equal((await call('aniversario','res',{aceito:false})).status,200);
});
test('ONS escolhe reservatório, compara sete dias exatos e preserva falta de dados',async()=>{
 const csv=['din_instante;nom_ree;nom_reservatorio;val_nivelmontante;val_volumeutil','2022-02-01;GO;SERRA MESA;410,5;27','2022-02-07;GO;SERRA MESA;409,0;25','2022-02-08;GO;SERRA MESA;410,4;26,3','2022-02-09;GO;SERRA MESA;;','2022-02-09;GO;OUTRA;395,1;10'];
 const rows=await reservoir(new Blob([csv.join('\r\n')]).stream());
 assert.equal(rows.length,3);assert.equal(result(rows).variacao,-10);assert.equal(result(rows.slice(1)).variacao,null);
 assert.equal(result(rows).vol,26.3);
});
test('Tempo, Lua e virada de dia em Goiás',()=>{
 const row=t=>({time:t,data:{instant:{details:{air_temperature:19,wind_speed:0}}}});
 const out=forecast({properties:{timeseries:[row('2000-01-01T13:00Z'),row(new Date().toISOString())],meta:{updated_at:new Date().toISOString()}}});
 assert.equal(out.horas.length,1);assert.equal(out.horas[0].mm,null);assert.equal(out.horas[0].vento,0);
 assert.equal(dia(Date.parse('2026-01-01T02:59:59Z')),'2025-12-31');assert.equal(faseLunar(180),'Cheia');
});
test('Entradas públicas separadas do aplicativo',async()=>{
 const html=await readFile(new URL('../portal/index.html',import.meta.url),'utf8');
 assert.ok(html.includes('href="../"'));assert.ok(!html.includes('app.js'));
 assert.ok(!html.includes('service_role'));assert.ok(!html.includes('noindex'));
 const tour=await readFile(new URL('../portal/passeio.js',import.meta.url),'utf8');
 assert.ok(!tour.includes('mapa-lotes'));assert.ok(!tour.includes('fetch('));
});
