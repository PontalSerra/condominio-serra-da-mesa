import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {graphClient,handle,prepare,processOne} from '../supabase/functions/whatsapp-batch/service.js';
import {totals,waPanel} from '../whatsapp-pontal.js';

const phone='5561900001111';
const item=()=>({kind:'reminder',phone,full_name:'Exemplo Fictício',period_id:'2026-11',owner_id:'a',
 source_id:'i',today:'2026-12-19',version:'v',data:{
  owners:[{id:'a',opening_balance:0}],invoices:[
   {id:'old',owner_id:'a',current_amount:60,due_date:'2026-11-20',period_id:'2026-10'},
   {id:'i',owner_id:'a',current_amount:100,due_date:'2026-12-20',period_id:'2026-11'}],
  payments:[{id:'p',owner_id:'a',paid_at:'2026-12-18',amount:100,debt_targets:['i']}],
  historical_payment_links:[],payment_adjustments:[{payment_id:'p',effective_on:'2026-12-19',amount:100}]
 }});
const args=j=>prepare(j)?.components[0].parameters.map(v=>v.text.replace(/\s/g,' '));
test('WhatsApp · estorno total, parcial e quitação sem cobrar outra competência',()=>{
 const j=item();
 assert.deepEqual(args(j),['Exemplo','R$ 100,00','20/12/2026']);
 j.data.payment_adjustments[0].amount=15.42;
 assert.equal(args(j)[1],'R$ 15,42');
 j.data.payment_adjustments=[];
 assert.equal(prepare(j),null);
 j.data.payments[0].debt_targets=[];
 assert.equal(args(j)[1],'R$ 60,00');
 j.data.owners[0].opening_balance=-60;assert.equal(prepare(j),null);
});
test('WhatsApp · dia local, vencimento e competência exatos, sem misturar a fatura com saldo global',()=>{
 const j=item();j.today='2026-12-18';assert.equal(prepare(j),null);
 j.today='2026-12-19';j.data.invoices[1].due_date='2027-01-20';assert.equal(prepare(j),null);
 j.kind='invoice';assert.deepEqual(args(j),['Exemplo','novembro de 2026','R$ 100,00','20/01/2027']);
 j.source_id='outra';assert.equal(prepare(j),null);
});
test('WhatsApp · confirmação usa só o pagamento íntegro, nunca Pix gerado ou importação',()=>{
 const j=item();j.kind='payment';j.source_id='p';assert.equal(prepare(j),null);
 j.data.payment_adjustments=[];assert.deepEqual(args(j),['Exemplo','R$ 100,00','18/12/2026']);
 j.data.historical_payment_links=[{payment_id:'p'}];assert.equal(prepare(j),null);
 j.data.payments=[];assert.equal(prepare(j),null);
});
test('WhatsApp · dois pedidos simultâneos e retorno perdido produzem uma única tentativa',async()=>{
 let attempts=0,claims=0,stored;
 const deps={actor:'tech',testPhone:phone,check:async()=>true,
  rpc:async(op,b)=>{if(op==='reserve')return claims++?{skip:'duplicate'}:{id:'a',phone};stored=b;return true},
  send:async body=>{attempts++;assert.equal(body.template.name,'hello_world');throw Error('timeout')}};
 const out=await Promise.all([processOne('pilot:1',deps),processOne('pilot:1',deps)]);
 assert.equal(stored.state,'uncertain');assert.equal(attempts,1);assert.deepEqual(out,['uncertain','duplicate']);
});
const config={appSecret:'sample',verify:'test',graph:'v25.0',token:'fake',phoneId:'1',accountId:'2',mode:'pilot',testPhone:phone,cron:'private'};
const post=(value,headers={})=>new Request('https://example.invalid/',{method:'POST',headers,body:JSON.stringify(value)});
test('WhatsApp · o teste exige perfil técnico e confirmação e ignora telefone e modelo do cliente',async()=>{
 let tech=false,out;
 const deps={config,getUser:async()=>null,rpc:async op=>op==='roles'?{admin:true,technical:tech}:op==='reserve'?{phone,id:'a'}:true,
  client:()=>({check:async()=>true,send:async b=>{out=b;return Response.json({messages:[{id:'x'}]})}})};
 const request=()=>post({action:'pilot',confirm:true,phone:'outro',kind:'payment',template:'marketing'});
 assert.equal((await handle(request(),deps)).status,401);
 deps.getUser=async()=>'tech';assert.equal((await handle(request(),deps)).status,403);
 tech=true;assert.equal((await handle(post({action:'pilot'}),deps)).status,403);
 assert.equal((await handle(post({kind:'invoice'}),deps)).status,403);
 assert.equal((await handle(post({},{'x-cron-secret':'private'}),deps)).status,403);
 assert.equal(out,undefined);
 assert.equal((await (await handle(request(),deps)).json()).state,'accepted');
 assert.equal(out.to,phone);assert.equal(out.template.name,'hello_world');assert.equal(out.template.components,undefined);
});
test('WhatsApp · modelo reclassificado bloqueia o envio antes da reserva',async()=>{
 const template=prepare(item());
 const check=graphClient(config,async()=>Response.json({data:[{name:template.name,language:'pt_BR',status:'APPROVED',category:'MARKETING'}]})).check;
 assert.equal(await processOne('test',{rpc:async op=>{assert.equal(op,'source');return item()},check}),'blocked');
});
test('WhatsApp · valida desafio, assinatura, número e conta antes de processar SAIR e entrega',async()=>{
 const recorded=[],deps={config,rpc:async(...r)=>recorded.push(r)};
 const change={field:'messages',value:{metadata:{phone_number_id:'1'},messages:[{from:phone,id:'incoming',timestamp:'100',text:{body:'SAIR'}}],
 statuses:[{id:'msg',status:'read',recipient_id:phone,pricing:{category:'utility'}}]}};
 const event={object:'whatsapp_business_account',entry:[{id:'2',changes:[change]},{id:'3',changes:[change]}]};
 const signature='sha256='+createHmac('sha256',config.appSecret).update(JSON.stringify(event)).digest('hex');
 assert.equal((await handle(post({...event,x:1},{'x-hub-signature-256':signature}),deps)).status,403);
 assert.equal(recorded.length,0);
 assert.equal((await handle(post(event,{'x-hub-signature-256':signature}),deps)).status,200);
 assert.equal(recorded.length,2);assert.equal(recorded[0][1].body,'SAIR');assert.equal(recorded[1][1].state,'read');
 const verify=await handle(new Request('https://example.invalid/?hub.mode=subscribe&hub.verify_token=test&hub.challenge=123'),deps);
 assert.equal(await verify.text(),'123');
});
test('WhatsApp · relatório separa entregas e reservas, alerta em R$ 7 e bloqueia antes de R$ 10',()=>{
 assert.deepEqual(totals([{state:'failed',mills:3500},{state:'read',mills:3500}]),{warning:true,blocked:false,delivered:3500,reserved:7000});
 assert.ok(totals([{state:'accepted',mills:9975}]).blocked);
 const html=waPanel({month:'2026-12',stats:[],authorized:0,inbox:[{phone,body:'<img onerror=alert()>',event_id:'x'}],canPilot:true},{h:s=>s.replaceAll('<','&lt;'),brl:String,technical:false,entries:[]});
 assert.doesNotMatch(html,/wa-pilot|<img/);
});

test('WhatsApp · teste gratuito sem reembolso, anexos e pausa visíveis',()=>{
 const stats=[{kind:'pilot',state:'read',qty:1,mills:35,estimated_mills:0,free_qty:1}];
 const html=waPanel({month:'2026-12',stats,authorized:0,inbox:[{phone,body:'Anexo',event_id:'x',attachment:'application/pdf'}],pilot:'read'},{h:String,brl:String,entries:[]});
 assert.match(html,/1 sem cobrança/);assert.match(html,/Baixar PDF/);
 assert.doesNotMatch(html,/wa-expense|wa-pilot/);
 assert.equal(totals(stats).delivered,0);assert.equal(totals(stats).reserved,35);
});

test('WhatsApp · anexo restrito ao administrador, sem aceitar o identificador da Meta fornecido pelo cliente',async()=>{
 const deps={config,getUser:async()=>null,rpc:async()=>({admin:false})};
 const req=()=>post({action:'media',id:'event',media:'9999'});
 assert.equal((await handle(req(),deps)).status,401);
 deps.getUser=async()=>'a';
 assert.equal((await handle(req(),deps)).status,403);
 deps.rpc=async(op,arg)=>{if(op==='roles')return {admin:true};assert.deepEqual(arg,{actor:'a',id:'event'});return {media:'123',mime:'application/pdf'}};
 deps.client=()=>({attachment:async file=>{assert.equal(file.media,'123');return new TextEncoder().encode('%PDF-test')}});
 const r=await handle(req(),deps);assert.equal(await r.text(),'%PDF-test');assert.equal(r.headers.get('cache-control'),'no-store');
});

test('WhatsApp · origem, tipo e tamanho conferidos antes de entregar o arquivo',async()=>{
 const file={media:'123',mime:'application/pdf'},meta={id:'123',file_size:6,mime_type:file.mime,url:'https://lookaside.fbsbx.com/whatsapp_business/attachments/?mid=123'};
 let n=0,payload='%PDF-x';
 const client=graphClient(config,async(url,opts)=>{
  if(String(url).startsWith('https://graph.facebook.com/'))return Response.json(meta);
  n++;assert.equal(opts.redirect,'error');return new Response(payload);
 });
 assert.equal(new TextDecoder().decode(await client.attachment(file)),payload);
 payload='denied';assert.equal(await client.attachment(file),null);
 meta.file_size=9999999;assert.equal(await client.attachment(file),null);
 meta.file_size=6;meta.url='https://example.invalid/whatsapp_business/file';assert.equal(await client.attachment(file),null);
 assert.equal(n,2);
});
