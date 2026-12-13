import {atender} from './atendimento.js';
import {reminderDueTomorrow} from '../../../cobrancas-individuais.js';
import {ownerLedger} from '../../../saldos.js';

export const templates=Object.freeze({
 invoice:'pontal_fatura_disponivel_v1',
 reminder:'pontal_lembrete_vencimento_v1',
 payment:'pontal_pagamento_registrado_v1',
 pilot:'hello_world'
});
const financial=['invoice','reminder','payment'];
const variant=(kind,first)=>templates[kind].replace(/_v1$/,first?'_inicial_v2':'_regular_v2');
const variants=financial.flatMap(kind=>[variant(kind,true),variant(kind,false)]);
const instruction='Se não quiser mais receber estes avisos, é só nos avisar por aqui.';
export function wantsToStop(body){
 const text=String(body??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  .replace(/[^a-z0-9]+/g,' ').trim()
  .replace(/^(?:(?:oi|ola|bom dia|boa tarde|boa noite|por favor|por gentileza) )+/,'')
  .replace(/ (?:por favor|por gentileza|obrigad[oa]|obrigad[oa] pela atencao)$/,'');
 return /^(?:sair|pare|stop|cancelar|descadastrar|(?:eu )?(?:quero|gostaria de|desejo) (?:sair|me descadastrar|parar de receber|cancelar os avisos)(?: (?:da lista|do whatsapp))?|(?:me (?:retire|remova|tire)|retire me|remova me|tire me)(?: (?:da lista|do grupo de avisos))?|(?:eu )?nao (?:quero|desejo) mais)$/.test(text)
  || /^(?:(?:eu )?nao (?:quero|desejo)(?: mais)? receber(?: mais)?|(?:eu )?quero parar de receber|parem? de (?:me )?(?:mandar|enviar)|nao (?:me )?(?:mande|mandem|envie|enviem)(?: mais)?|cancele(?:m)?|cancelar|suspender)(?: (?:mais|os|as|esses|estes|essas|estas|seus|suas))* (?:avisos|mensagens|notificacoes|lembretes|comunicados)(?: (?:do pontal|financeiros|pelo whatsapp|no whatsapp|por aqui|aqui))*$/.test(text)
  || /^(?:eu )?nao (?:quero|desejo) mais receber$/.test(text);
}
const currency=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const formatDate=d=>d.split('-').reverse().join('/');
const isDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
// O mesmo razão da tela de Faturas já descontou baixas e aplicou estornos.
// As três variáveis do lembrete são nome, saldo desta fatura e vencimento com
// o resumo financeiro. Cada parâmetro de texto permanece em uma linha.
const monthKey=/^\d{4}-(0[1-9]|1[0-2])$/;
const shortMonths=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const inCents=amount=>Math.round((amount+Number.EPSILON)*100);
function reminderText(ledger,inv,data){
 if(!monthKey.test(inv.period))return null;
 const due='AMANHÃ ('+formatDate(inv.due_date)+')';
 const suspended=new Set(data.invoices.filter(i=>i.under_review).map(i=>i.id));
 if(suspended.has(inv.id))return null;
 const months=new Map();
 let prior=0,review=false;
 for(const row of ledger.rows){
  if(row.id===inv.id||row.remaining<=0)continue;
  if(row.period!=null&&!monthKey.test(row.period))return null;
  if(row.period>=inv.period)continue;
  if(!row.period&&!row.opening)return null;
  if(suspended.has(row.id)){review=true;continue;}
  const amount=inCents(row.remaining);
  if(!Number.isSafeInteger(amount))return null;
  prior+=amount;
  const key=row.period||'';
  months.set(key,(months.get(key)||0)+amount);
 }
 const notes=(review?'. Valores em revisão fora da soma':'')+
  (ledger.credit>0?'. Crédito não aplicado: '+currency.format(ledger.credit):'');
 if(!prior)return due+notes;
 const total=prior+inCents(inv.remaining);
 if(!Number.isSafeInteger(total))return null;
 const money=c=>currency.format(c/100);
 const parts=Array.from(months,([key,amount])=>{
  const label=key?shortMonths[Number(key.slice(5))-1]+'/'+key.slice(0,4):'saldo sem mês detalhado';
  return label+' — '+money(amount);
 });
 const prefix=due+'. Saldos anteriores: ';
 const suffix='. Total em aberto até esta fatura: '+money(total)+notes;
 const details=parts.join(' • ')+(parts.length>1?'. Subtotal anterior: '+money(prior):'');
 // Históricos extensos ficam detalhados em Faturas, sem cortar valores nem dividir o envio.
 return prefix+(details.length<=300?details:money(prior)+' (detalhes em Faturas)')+suffix;
}

export function prepare(j){
 if(j?.kind==='personal'){
  if(!isDate(j.today)||!/^55[1-9]\d9\d{8}$/.test(j.phone))return null;
  const title=String(j.title||'').replace(/\s+/g,' ').trim();
  if(!title||title.length>120)return null;
  return {name:'pontal_lembrete_pessoal_v1',language:{code:'pt_BR'},
   components:[{type:'body',parameters:[formatDate(j.today),title].map(text=>({type:'text',text}))}]};
 }
 if(!j||!Object.hasOwn(templates,j.kind))return null;
 const template={name:templates[j.kind],language:{code:j.kind==='pilot'?'en_US':'pt_BR'}};
 if(j.kind==='pilot')return template;
 if(!isDate(j.today)||!/^55[1-9]\d9\d{8}$/.test(j.phone))return null;
 const name=String(j.full_name||'').trim().split(/\s+/)[0];
 if(!name||name.length>50)return null;
 const data=j.data;
 let args;
 if(j.kind==='payment'){
  const p=data.payments.find(x=>x.id===j.source_id&&x.owner_id===j.owner_id);
  if(!p||!isDate(p.paid_at)||p.paid_at>j.today||!(Number(p.amount)>0)||!Number.isFinite(+p.amount)
    ||data.payment_adjustments.some(x=>x.payment_id===p.id)
    ||data.historical_payment_links.some(x=>x.payment_id===p.id))return null;
  args=[name,currency.format(p.amount),formatDate(p.paid_at)];
 }else{
  const ledger=ownerLedger(data,j.owner_id,j.today);
  const inv=ledger.rows.find(x=>x.id===j.source_id&&x.period===j.period_id);
  if(!inv||ledger.pending||!(inv.remaining>0)||!Number.isFinite(inv.remaining)||!isDate(inv.due_date)||inv.due_date<j.today)return null;
  if(j.kind==='reminder'){
   if(!reminderDueTomorrow(j.today,inv.due_date))return null;
   const summary=reminderText(ledger,inv,data);
   if(!summary)return null;
   args=[name,currency.format(inv.remaining),summary];
  }else{
   if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(j.period_id))return null;
   const period=new Intl.DateTimeFormat('pt-BR',{year:'numeric',month:'long',timeZone:'UTC'}).format(new Date(j.period_id+'-01T00:00:00Z'));
   args=[name,period,currency.format(inv.original),formatDate(inv.due_date)];
  }
 }
 return {...template,components:[{type:'body',parameters:args.map(text=>({type:'text',text}))}]};
}

export async function processOne(key,{rpc,check,send,actor,testPhone,useVariants,proofModel}){
 const pilot=key==='pilot:1';
 const j=pilot?{kind:'pilot'}:await rpc('source',{key});
 const template=prepare(j);
 if(!template)return 'skipped';
 if((j.kind==='invoice'||j.kind==='reminder')&&proofModel){
  template.name=await proofModel(j.kind,j.first_notice!==false);
  if(!template.name)return 'blocked';
 }else if(financial.includes(j.kind)&&typeof j.first_notice==='boolean'&&await useVariants?.())template.name=variant(j.kind,j.first_notice);
 if(!await check(template))return 'blocked';
 const slot=await rpc('reserve',pilot?{key,actor,phone:testPhone}:{key,version:j.version});
 if(slot.skip)return slot.skip;
 if(!slot.id||slot.phone!==(pilot?testPhone:j.phone))throw Error('Destinatário não confere');
 let result={state:'uncertain'};
 try{
  const response=await send({messaging_product:'whatsapp',recipient_type:'individual',to:slot.phone,
    type:'template',template,biz_opaque_callback_data:slot.id});
  const body=await response.json();
  const provider=body.messages?.[0]?.id;
  if(response.ok&&provider)result={state:'accepted',provider};
  else if(response.status>=400&&response.status<500&&body.error?.code)
    result={state:'failed',code:String(body.error.code)};
 }catch{
  // Uma resposta perdida pode conter uma aceitação. Não reenviar.
 }
 if(!await rpc('status',{id:slot.id,...result}))throw Error('Registro pendente de conciliação');
 return result.state;
}

export async function validSignature(bytes,signature,secret){
 if(!secret||!/^sha256=[0-9a-f]{64}$/.test(signature||''))return false;
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 const sig=Uint8Array.from(signature.slice(7).match(/../g),s=>parseInt(s,16));
 return crypto.subtle.verify('HMAC',key,sig,bytes);
}
export async function ingest(event,config,rpc,client=graphClient){
 if(event.object!=='whatsapp_business_account')return;
 for(const entry of event.entry||[]){
  if(entry.id!==config.accountId)continue;
  for(const {field,value:v} of entry.changes||[]){
   if(field!=='messages'||v?.metadata?.phone_number_id!==config.phoneId)continue;
   for(const m of v.messages||[]){
    const file=m.type==='image'?m.image:m.type==='document'?m.document:null;
    const body=m.text?.body??m.button?.text??m.interactive?.button_reply?.title??null;
    if(!m.from||!m.id||!m.timestamp||m.group_id||v.group_id)continue;
    const input={phone:m.from,id:m.id,time:m.timestamp,
     body,stop:wantsToStop(body??file?.caption),media:file?.id,mime:file?.mime_type,caption:file?.caption};
    if(config.phoneId==='1482369851636079'&&config.token&&!input.stop){
     await atender(m,input,rpc,msg=>client(config).send(msg));
    }else await rpc('inbound',input);
   }
   for(const s of v.statuses||[]){
    if(!s.id||!s.recipient_id||!['sent','delivered','read','failed'].includes(s.status))continue;
    if(s.biz_opaque_callback_data?.startsWith('p139:')){
     await rpc('support_status',{key:s.biz_opaque_callback_data.slice(5),provider:s.id,phone:s.recipient_id,state:s.status,billable:s.pricing?.billable,code:s.errors?.[0]?.code});
     continue;
    }
    await rpc('status',{id:s.biz_opaque_callback_data,provider:s.id,phone:s.recipient_id,state:s.status,
       billable:s.pricing?.billable,category:s.pricing?.category,code:s.errors?.[0]?.code});
   }
  }
 }
}

const signatures={'image/png':[137,80,78,71,13,10,26,10],'image/jpeg':[255,216,255],'application/pdf':[37,80,68,70,45]};
const maxMedia=5*1024*1024;
export function graphClient(config,request=fetch){
 const {graph,token,phoneId,accountId}=config;
 if(!/^v[0-9]{2}\.0$/.test(graph)||!token||!/^\d+$/.test(phoneId)||!/^\d+$/.test(accountId))throw Error('Credenciais ausentes');
 const api=(path,body)=>request('https://graph.facebook.com/'+graph+'/'+path,{
   method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(8500),
   headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
   body:body?JSON.stringify(body):undefined
 });
 const validated=new Set();
 let useNew,models;
 const catalog=async()=>{
  if(models)return models;
  const res=await api(accountId+'/message_templates?fields=name,status,language,category,components&limit=100');
  if(!res.ok)return [];
  models=(await res.json()).data||[];
  return models;
 };
 return {
  async proofModel(kind,first){
   const n=variant(kind,first).replace(/_v2$/,'_v3');
   const row=(await catalog()).find(t=>t.name===n&&t.status==='APPROVED'&&t.language==='pt_BR'&&t.category==='UTILITY');
   const body=row?.components?.find(c=>c.type==='BODY')?.text;
   if(!body?.includes('exclusivamente por aqui, no WhatsApp institucional do Pontal da Serra')||
      body.includes(instruction)!==first||/\bSAIR\b/i.test(body))return null;
   validated.add(n);return n;
  },
  async useVariants(){
   if(useNew!==undefined)return useNew;
   const rows=await catalog();
   useNew=variants.every(n=>rows.some(t=>{
    if(t.name!==n||t.status!=='APPROVED'||t.language!=='pt_BR'||t.category!=='UTILITY')return false;
    const body=t.components?.find(c=>c.type==='BODY')?.text;
    return !!body&&!/\bSAIR\b/i.test(body)&&body.includes(instruction)===n.endsWith('_inicial_v2');
   }));
   if(useNew)for(const n of variants)validated.add(n);
   return useNew;
  },
  async attachment({media,mime}){
   if(!/^\d{1,32}$/.test(media)||!Object.hasOwn(signatures,mime))return null;
   const meta=await api(media+'?phone_number_id='+phoneId);
   if(!meta.ok)return null;
   const info=await meta.json();
   if(info.id!==media||info.mime_type!==mime||!(info.file_size>0&&info.file_size<=maxMedia))return null;
   const url=new URL(info.url);
   if(url.origin!=='https://lookaside.fbsbx.com'||url.username||url.password||!url.pathname.startsWith('/whatsapp_business/'))return null;
   const res=await request(url,{redirect:'error',signal:AbortSignal.timeout(12000),headers:{Authorization:'Bearer '+token}});
   if(!res.ok||!res.body||Number(res.headers.get('content-length'))>maxMedia)return null;
   const reader=res.body.getReader(),bytes=new Uint8Array(Number(info.file_size));
   let pos=0;
   for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    if(pos+value.length>bytes.length){await reader.cancel();return null;}
    bytes.set(value,pos);pos+=value.length;
   }
   if(pos!==bytes.length||!signatures[mime].every((b,i)=>b===bytes[i]))return null;
   if(info.sha256){
    const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
    if(info.sha256!==btoa(String.fromCharCode(...hash))&&info.sha256!==Array.from(hash,v=>v.toString(16).padStart(2,'0')).join(''))return null;
   }
   return bytes;
  },
  async check(t){
   const name=t.name;
   if(validated.has(name))return true;
   if(name!=='pontal_lembrete_pessoal_v1'&&!Object.values(templates).includes(name))return false;
   const r=await api(accountId+'/message_templates?fields=name,status,language,category&name='+encodeURIComponent(name));
   if(!r.ok)return false;
   const ok=(await r.json()).data?.some(x=>x.name===name&&x.language===t.language.code&&x.status==='APPROVED'&&x.category==='UTILITY');
   if(ok)validated.add(name);
   return !!ok;
  },
  send:body=>api(phoneId+'/messages',body)
 };
}

const cors={'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info',
 'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST,OPTIONS','Cache-Control':'no-store'};
const reply=(obj,status=200)=>Response.json(obj,{status,headers:cors});
export async function handle(req,{config:c,rpc,getUser,client=graphClient}){
 try{
  const url=new URL(req.url);
  if(req.method==='OPTIONS')return new Response(null,{headers:cors});
  if(req.method==='GET'){
   if(!c.verify||url.searchParams.get('hub.mode')!=='subscribe'||url.searchParams.get('hub.verify_token')!==c.verify)return reply({},403);
   return new Response(url.searchParams.get('hub.challenge'),{headers:{'Content-Type':'text/plain'}});
  }
  if(req.method!=='POST')return reply({},405);
  if(req.headers.has('x-hub-signature-256')){
   const bytes=await req.arrayBuffer();
   if(bytes.byteLength>3000000||!await validSignature(bytes,req.headers.get('x-hub-signature-256'),c.appSecret))return reply({},403);
   if(!c.accountId||!c.phoneId)return reply({},503);
   await ingest(JSON.parse(new TextDecoder().decode(bytes)),c,rpc,client);
   return reply({ok:true});
  }
  const cron=c.cron&&req.headers.get('x-cron-secret')===c.cron;
  const actor=cron?null:await getUser(req.headers.get('authorization'));
  if(!cron&&!actor)return reply({},401);
  const role=cron?{}:await rpc('roles',{actor});
  if(!cron&&!role.admin)return reply({},403);
  const ready=!!(c.appSecret&&c.verify&&c.accountId&&c.phoneId&&c.graph&&c.token);
  if(cron){
   if(c.mode!=='live'||!ready)return reply({error:'Automação desligada'},403);
   const stats={};
   const api=client(c);
   const keys=await rpc('jobs',{});
   const started=Date.now();
   for(const key of keys){
    if(Date.now()-started>70000)break;
    const state=await processOne(key,{rpc,...api});
    stats[state]=(stats[state]||0)+1;
    if(['uncertain','failed','budget','paused'].includes(state))break;
   }
   return reply(stats);
  }
  const body=await req.json();
  if(body.action==='media'&&typeof body.id==='string'){
   const file=await rpc('media',{actor,id:body.id});
   if(!file||!ready)return reply({},404);
   const bytes=await client(c).attachment(file);
   if(!bytes)return reply({},410);
   return new Response(bytes,{headers:{...cors,'Content-Type':'application/octet-stream',
    'X-Content-Type-Options':'nosniff','Content-Disposition':'attachment','Content-Security-Policy':"default-src 'none'"}});
  }
  if(body.action==='summary'){
   const summary=await rpc('summary',{month:body.month});
   return reply({...summary,enabled:ready&&!!c.cron&&c.mode==='live'&&summary.enabled,
      canPilot:!!(role.technical&&ready&&c.mode==='pilot'&&c.testPhone&&!summary.paused&&!summary.pilot)});
  }
  if(body.action==='ack'&&typeof body.id==='string')return reply({ok:await rpc('ack',{actor,id:body.id,decision:body.decision})});
  if(body.action==='stop'&&body.confirm===true){
   const target=typeof body.id==='string'?{id:body.id}:{phone:body.phone};
   return reply({ok:await rpc('stop',{actor,...target})});
  }
  if(body.action!=='pilot'||!role.technical||!ready||c.mode!=='pilot'||!c.testPhone||body.confirm!==true)return reply({},403);
  return reply({state:await processOne('pilot:1',{actor,testPhone:c.testPhone,rpc,...client(c)})});
 }catch{
  // Não expor token, respostas do provedor ou dados pessoais.
  return reply({error:'Operação não concluída. Verifique o histórico antes de tentar novamente.'},503);
 }
}
