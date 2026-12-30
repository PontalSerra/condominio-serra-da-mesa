import {dia,region} from './regiao.js';

const root=Deno.env.get('SUPABASE_URL')!;
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const anon=Deno.env.get('SUPABASE_ANON_KEY')!;
const prefix='portal_web_',book=prefix+'publicacoes',bucket='pontal-portal';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'GET, POST, OPTIONS','X-Content-Type-Options':'nosniff','Cache-Control':'private,no-store'};
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:cors});
class Aviso extends Error{constructor(message:string,public status=400){super(message)}}
function exigido(ok:unknown,msg='Confira os dados enviados.',status=400){if(!ok)throw new Aviso(msg,status)}
const auth=(jwt='')=>({apikey:jwt?anon:key,Authorization:'Bearer '+(jwt||key)});
const uuid=(s:string)=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s);
const rpc=(name:string)=>'rpc/'+prefix+name;
const mes=()=>dia().slice(0,7)+'-01';
async function db(path:string,method='GET',value?:unknown,jwt='',prefer='return=representation'){
 const r=await fetch(root+'/rest/v1/'+path,{method,headers:{...auth(jwt),'Content-Type':'application/json',Prefer:prefer},body:value===undefined?undefined:JSON.stringify(value)});
 if(!r.ok){
  if(jwt)throw new Aviso('Entre novamente pela Área do condômino.',401);
  console.error('portal / banco',path.split('?')[0],r.status);
  throw Error('banco');
 }
 const text=await r.text();return text?JSON.parse(text):null;
}
async function profile(req:Request){
 const token=req.headers.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1];
 exigido(token,'Entre pela Área do condômino e volte ao portal.',401);
 const p=await db(rpc('perfil'),'POST',{},token);
 exigido(p?.id&&uuid(p.id)&&(p.morador===true||p.admin===true),'É necessário ter vínculo ativo com o Pontal.',403);
 return p;
}
async function storage(path:string,method:string,body:BodyInit,type:string){
 const r=await fetch(root+'/storage/v1/object/'+path,{method,headers:{...auth(),'Content-Type':type},body});
 if(!r.ok){console.error('portal / arquivo',r.status);throw Error('arquivo');}
 return await r.json();
}
async function attach(rows:any[]){
 const names=rows.map(x=>x.arquivo).filter(Boolean);
 if(!names.length)return rows;
 const signed=await storage('sign/'+bucket,'POST',JSON.stringify({expiresIn:600,paths:names}),'application/json');
 return rows.map(row=>{
  const u=signed.find((v:any)=>v.path===row.arquivo)?.signedURL;
  return {...row,url:u?root+'/storage/v1'+u:null};
 });
}
const fields='id,assinatura,relato,categoria,epoca,publico,arquivo,capa,criado,publicar_em,estado';
const released=()=>'&estado=eq.aprovado&publicar_em=lte.'+new Date().toISOString();
const publicOnly=()=>released()+'&publico=eq.todos';
const per=12;
async function feed(url:URL,mode:string,p:any,jwt:string){
 const pg=Number(url.searchParams.get('pagina')||0);
 exigido(Number.isInteger(pg)&&pg>=0&&pg<10000);
 const out:any={};
 let cond=publicOnly(),order='publicar_em.desc,id';
 if(mode==='interno'){
  cond=released();
  if(p.morador){
   const [bday,choice,enabled]=await Promise.all([db(rpc('festas'),'POST',{},jwt),db(prefix+'votos?select=foto&eleitor=eq.'+p.id+'&periodo=eq.'+mes()),db(prefix+'aniversarios?select=aceito_em&participante=eq.'+p.id)]);
   Object.assign(out,{festas:bday,voto:choice[0]?.foto||null,aniversario:!!enabled.length});
  }
  out.admin=p.admin;out.morador=p.morador;
  if(p.admin){
   const queue=await db(book+'?select=id&estado=eq.pendente&limit=101');
   out.pendentes=queue.length;
  }
 }else if(mode==='revisar'){
  exigido(p.admin,'Somente a administração pode revisar.',403);
  const filter=url.searchParams.get('estado')||'pendente';
  exigido(['pendente','aprovado','arquivado'].includes(filter));
  cond='&estado=eq.'+filter;order=filter==='pendente'?'criado.asc,id':'revisao_em.desc,id';
 }else if(!pg){
  const id=await db(rpc('destaque'),'POST',{});
  if(id&&uuid(id)){
   const rows=await db(book+'?select='+fields+'&id=eq.'+id+publicOnly()+'&capa=is.true');
   if(rows.length)out.destaque=(await attach(rows))[0];
  }
 }
 if(mode!=='revisar'){
  const cat=url.searchParams.get('categoria');
  if(cat==='memoria')order='ano_memoria.asc.nullslast,publicar_em.asc,id';
  if(cat){exigido(['receita','memoria','visita','foto','capa'].includes(cat));cond+=cat==='foto'?'&arquivo=not.is.null':cat==='capa'?'&capa=is.true':'&categoria=eq.'+cat;}
 }
 const rows=await db(book+'?select='+fields+cond+'&order='+order+'&offset='+pg*per+'&limit='+(per+1));
 return {...out,itens:await attach(rows.slice(0,per)),mais:rows.length>per};
}
function text(value:unknown,max:number,min=0){
 exigido(typeof value==='string');
 const s=String(value).trim().normalize('NFC');
 exigido(s.length>=min&&s.length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(s));return s;
}
async function enviar(req:Request){
 const len=Number(req.headers.get('content-length'));
 exigido(len>=0&&len<8500000,'O envio deve ter até 8 MB.',413);
 const p=req.headers.has('Authorization')?await profile(req):null;
 const ip=req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()||'visitante';
 const origin=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key+'|'+dia()+'|'+(p?.id||ip))))].map(i=>i.toString(16).padStart(2,'0')).join('');
 exigido(await db(rpc('limitar'),'POST',{origem:origin}),'Limite de envios por hora atingido. Tente mais tarde.',429);
 const type=req.headers.get('Content-Type')||'';
 exigido(/^multipart\/form-data;/i.test(type)&&req.body,'Use o formulário do portal.');
 const reader=req.body!.getReader(),chunks:Uint8Array[]=[];
 let total=0;
 while(true){
  const {value,done}=await reader.read();
  if(done)break;
  total+=value.length;
  if(total>8500000){await reader.cancel();throw new Aviso('O envio deve ter até 8 MB.',413)}
  chunks.push(value);
 }
 const form=await new Response(new Blob(chunks),{headers:{'Content-Type':type}}).formData();
 const field=(k:string,max:number,min=0)=>text(form.get(k)??'',max,min);
 const assinatura=field('assinatura',48,2),relato=field('relato',2500,3),categoria=field('categoria',10,1),epoca=field('epoca',40);
 const publico=field('publico',10,1),capa=form.get('capa')==='sim';
 exigido(!field('site',0)&&form.get('consentimento')==='portal-v1','Confirme a autorização para compartilhar.');
 exigido(['todos','moradores'].includes(publico)&&['visita','memoria','receita'].includes(categoria));
 const id=crypto.randomUUID();
 const file=form.get('arquivo');
 let arquivo=null;
 if(file instanceof File&&file.size){
  exigido(file.size<=8388608,'O arquivo deve ter até 8 MB.');
  const bytes=new Uint8Array(await file.arrayBuffer());
  const jpg=file.type==='image/jpeg'&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes.at(-2)===255&&bytes.at(-1)===217;
  const mp4=file.type==='video/mp4'&&String.fromCharCode(...bytes.slice(4,8))==='ftyp';
  exigido(jpg||mp4,'Use uma foto ou um vídeo MP4.');
  const scan=new TextDecoder('latin1').decode(bytes);
  exigido(!/Exif\x00\x00|com\.apple\.quicktime\.location|©xyz|location\.ISO6709/i.test(scan),'Remova a localização do arquivo antes de enviar.');
  arquivo=id+(jpg?'.jpg':'.mp4');
  exigido(!capa||(jpg&&publico==='todos'));
  await storage(bucket+'/'+arquivo,'POST',bytes,file.type);
 }else exigido(!capa);
 try{
  await db(book,'POST',{id,autor_id:p?.id||null,assinatura,relato,categoria,epoca,publico,arquivo,capa,consentimento:'portal-v1'});
 }catch(e){
  if(arquivo)await storage(bucket,'DELETE',JSON.stringify({prefixes:[arquivo]}),'application/json');
  throw e;
 }
 return {recebido:true};
}
async function change(name:string,p:any,body:any){
 const now=new Date().toISOString();
 if(name==='aniversario'){
  exigido(p.morador&&typeof body.aceito==='boolean');
  if(body.aceito)await db(prefix+'aniversarios','POST',{participante:p.id},'','resolution=ignore-duplicates,return=minimal');
  else await db(prefix+'aniversarios?participante=eq.'+p.id,'DELETE');
 }else if(name==='votar'){
  exigido(p.morador&&uuid(body.id));
  const ok=await db(book+'?select=id&id=eq.'+body.id+publicOnly()+'&capa=is.true');
  exigido(ok.length===1,'Essa foto não está em votação.');
  await db(prefix+'votos','POST',{eleitor:p.id,periodo:mes(),foto:body.id,alterado:now},'','resolution=merge-duplicates,return=minimal');
 }else{
  exigido(p.admin,'Área exclusiva da administração.',403);
  if(name==='chuva'){
   const {mm,inicio,fim}=body;
   exigido(Number.isFinite(mm)&&mm>=0&&mm<=1500&&Date.parse(fim)>Date.parse(inicio)&&Date.parse(fim)<=Date.now()&&Date.parse(fim)-Date.parse(inicio)<=31*86400000,'Confira o período e a quantidade de chuva.');
   await db(prefix+'dados?nome=eq.chuva','PATCH',{dados:{mm,inicio:new Date(inicio).toISOString(),fim:new Date(fim).toISOString()},coletado:now});
  }else{
   exigido(name==='decidir'&&uuid(body.id)&&['aprovado','arquivado'].includes(body.estado));
   const liberar=body.estado==='aprovado';
   const quando=liberar&&body.quando?new Date(body.quando).toISOString():now;
   const old=liberar?'pendente':'in.(pendente,aprovado)';
   const rows=await db(book+'?select=id&id=eq.'+body.id+'&estado='+(liberar?'eq.':'')+old,'PATCH',
    {estado:body.estado,revisao_em:now,revisado_por:p.id,publicar_em:liberar?quando:null});
   exigido(rows.length===1,'A fila mudou. Atualize para conferir.',409);
  }
 }
 return {ok:true};
}
Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response(null,{headers:cors,status:204});
 try{
  const url=new URL(req.url),name=url.searchParams.get('acao')||'livro';
  if(req.method==='GET'){
   if(name==='hoje')return reply(await region(db));
   exigido(['livro','interno','revisar'].includes(name));
   return reply(await feed(url,name,name==='livro'?null:await profile(req),req.headers.get('Authorization')?.slice(7)||''));
  }
  exigido(req.method==='POST','Método indisponível.',405);
  if(name==='enviar')return reply(await enviar(req),201);
  const p=await profile(req);
  exigido(Number(req.headers.get('content-length'))<4096);
  return reply(await change(name,p,await req.json()));
 }catch(e){
  if(e instanceof Aviso)return reply({erro:e.message},e.status);
  console.error('portal / falha',e instanceof Error?e.name:'geral');
  return reply({erro:'O serviço está indisponível. Tente novamente em alguns minutos.'},503);
 }
});
