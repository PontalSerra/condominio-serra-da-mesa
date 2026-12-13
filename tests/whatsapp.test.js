import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {graphClient,handle,prepare,processOne} from '../supabase/functions/whatsapp-batch/service.js';
import {draftDueDate,nextInvoiceDue} from '../cobrancas-individuais.js';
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
 assert.deepEqual(args(j),['Exemplo','R$ 100,00','AMANHÃ (20/12/2026). Saldos anteriores: out/2026 — R$ 60,00. Total em aberto até esta fatura: R$ 160,00']);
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

test('WhatsApp · aceita recusa em linguagem livre e separa dúvidas e outras operações',async()=>{
 const {wantsToStop,ingest}=await import('../supabase/functions/whatsapp-batch/service.js');
 for(const msg of ['Não quero mais!','Não quero mais receber','Não quero mais receber estes avisos.','Por favor, me retire da lista','pare de me mandar mensagens','Quero sair','SAIR','Não me enviem mais avisos','Cancelar avisos','Não quero receber mais esses avisos']){
  assert.equal(wantsToStop(msg),true,msg);
 }
 for(const msg of ['Não quero sair','Não quero cancelar','Como faço para sair?','Quero cancelar um pagamento','Não quero mais pagar por Pix','Já paguei',null])assert.equal(wantsToStop(msg),false,msg);
 const calls=[];
 await ingest({object:'whatsapp_business_account',entry:[{id:'2',changes:[{field:'messages',value:{metadata:{phone_number_id:'1'},messages:[{from:phone,id:'a',timestamp:'1',text:{body:'não quero mais receber'}}]}}]}]},config,async(op,arg)=>calls.push(arg));
 assert.equal(calls[0].stop,true);
});
test('WhatsApp · transição só com seis versões aprovadas e com orientação no primeiro aviso',async()=>{
 const {templates}=await import('../supabase/functions/whatsapp-batch/service.js');
 const data=Object.values(templates).filter(n=>n.startsWith('pontal_')).flatMap(n=>['inicial','regular'].map(stage=>({name:n.replace('_v1','_'+stage+'_v2'),status:'APPROVED',category:'UTILITY',language:'pt_BR',components:[{type:'BODY',text:stage==='inicial'?'Se não quiser mais receber estes avisos, é só nos avisar por aqui.':'Comunicado'}]})));
 const check=()=>graphClient(config,async()=>Response.json({data})).useVariants();
 assert.equal(await check(),true);
 data[0].status='PENDING';assert.equal(await check(),false);
 data[0].status='APPROVED';data[4].category='MARKETING';assert.equal(await check(),false);
 for(const [first,ok,ending] of [[true,true,'inicial_v2'],[false,true,'regular_v2'],[true,false,'v1']]){
  const j={...item(),first_notice:first};let name,date;
  const state=await processOne('reminder:test',{rpc:async op=>op==='source'?j:op==='reserve'?{id:'x',phone}:true,useVariants:async()=>ok,check:async()=>true,send:async b=>{name=b.template.name;date=b.template.components[0].parameters[2].text;return Response.json({messages:[{id:'fake'}]})}});
  assert.equal(date.replace(/\s/g,' '),args(j)[2]);assert.match(date,/Saldos anteriores/);
  assert.equal(state,'accepted');assert.equal(name,'pontal_lembrete_vencimento_'+ending);
 }
});

test('Faturas · segunda-feira apenas para o dia 20 de novas competências',()=>{
 const draft={id:'2027-01',status:'draft'};
 assert.equal(nextInvoiceDue('2026-11'),'2026-12-20');
 assert.equal(nextInvoiceDue('2026-12'),'2027-01-20');
 assert.equal(nextInvoiceDue('2027-01'),'2027-02-22');
 assert.equal(nextInvoiceDue('2027-05'),'2027-06-21');
 assert.equal(draftDueDate(draft,'2027-02-20'),'2027-02-22');
 assert.equal(draftDueDate(draft,'2027-02-21'),'2027-02-21');
 assert.equal(draftDueDate({...draft,revision_open:true},'2027-02-20'),'2027-02-20');
 assert.equal(draftDueDate({...draft,status:'closed'},'2027-02-20'),'2027-02-20');
});
test('WhatsApp · AMANHÃ apenas na véspera real, incluindo domingo para a segunda 21 ou 22',()=>{
 for(const [month,day] of [['01',20],['02',22],['06',21]]){
  const j=item(),prefix='2027-'+month+'-';
  j.data.invoices[0].current_amount=0;
  j.data.invoices[1].due_date=prefix+day;
  for(let d=18;d<=day;d++){
   j.today=prefix+d;
   if(d===day-1)assert.equal(args(j)[2],'AMANHÃ ('+day+'/'+month+'/2027)');
   else assert.equal(prepare(j),null);
  }
 }
 const j=item();j.today='2027-02-19';j.data.invoices[1].due_date='2027-02-20';
 assert.equal(prepare(j),null);
 j.today='2027-01-20';j.data.invoices[1].due_date='2027-01-21';
 assert.equal(prepare(j),null);
});

test('Preferência pessoal · sem escolha automática, um botão para cancelar ou voltar',async()=>{
 const {preferenceText}=await import('../whatsapp-pontal.js');
 const screen=state=>preferenceText({state,paused:true,last4:'0034'},true);
 assert.match(screen('ask'),/Sim, quero receber/);
 assert.match(screen('ask'),/Agora não/);
 assert.doesNotMatch(screen('ask'),/checked|autofocus|selected/);
 assert.match(screen('yes'),/Cancelar avisos/);
 assert.doesNotMatch(screen('yes'),/data-choice="yes"/);
 assert.doesNotMatch(screen('no'),/data-choice="no"/);
 assert.match(screen('no'),/data-choice="yes"/);
 assert.match(screen('yes'),/desligados/);
 assert.doesNotMatch(preferenceText({last4:'<script>',state:'ask'}),/<script>/);
});

test('120 · dois meses, parcial, estorno, saldos e total no mesmo lembrete',async()=>{
 const j=item();
 j.today='2027-02-21'; j.period_id='2027-01';
 j.data.invoices=[
  {id:'old',owner_id:'a',period_id:'2026-11',current_amount:100,due_date:'2026-12-20'},
  {id:'recent',owner_id:'a',period_id:'2026-12',current_amount:90,due_date:'2027-01-20'},
  {id:'i',owner_id:'a',period_id:j.period_id,current_amount:150,due_date:'2027-02-22'},
  {id:'other',owner_id:'b',period_id:'2026-11',current_amount:333,due_date:'2026-12-20'},
  {id:'future',owner_id:'a',period_id:'2027-02',current_amount:700,due_date:'2027-03-22'}];
 j.data.payments=[{id:'p',owner_id:'a',amount:40,paid_at:'2027-01-01',debt_targets:['old']}];
 j.data.payment_adjustments=[];
 assert.deepEqual(args(j),['Exemplo','R$ 150,00','AMANHÃ (22/02/2027). Saldos anteriores: nov/2026 — R$ 60,00 • dez/2026 — R$ 90,00. Subtotal anterior: R$ 150,00. Total em aberto até esta fatura: R$ 300,00']);
 const messages=[];
 await processOne('reminder:test',{rpc:async op=>op==='source'?j:op==='reserve'?{id:'slot',phone}:true,check:async()=>true,send:async body=>{messages.push(body);return Response.json({messages:[{id:'simulado'}]});}});
 assert.equal(messages.length,1);assert.equal(messages[0].to,phone);
 assert.equal(messages[0].template.components[0].parameters.length,3);
 j.data.payment_adjustments=[{payment_id:'p',effective_on:'2027-01-02',amount:10.01}];
 assert.match(args(j)[2],/nov\/2026 — R\$ 70,01.+R\$ 310,01$/);
 j.data.payments.push({id:'p2',owner_id:'a',paid_at:j.today,amount:150,debt_targets:['i']});
 assert.equal(prepare(j),null);
});
test('120 · sem histórico em aberto mantém mensagem curta, revisão não entra na soma',()=>{
 const j=item();
 j.data.invoices[0].under_review=true;
 assert.equal(args(j)[2],'AMANHÃ (20/12/2026). Valores em revisão fora da soma');
 j.data.invoices[0].under_review=false;
 j.data.payments.push({id:'oldpaid',owner_id:'a',amount:60,paid_at:j.today,debt_targets:['old']});
 assert.equal(args(j)[2],'AMANHÃ (20/12/2026)');
 j.data.invoices[1].under_review=true;
 assert.equal(prepare(j),null);
});
test('120 · fatura importada e emitida uma vez só, saldo inicial sem competência, saldo em conferência',()=>{
 const j=item();
 j.data.invoices[0].snapshot={imported_debt_id:'imp'};
 j.data.historical_invoices=[{id:'imp',owner_id:'a',period_id:'2026-10',original_amount:60,remaining_amount:12.25}];
 assert.match(args(j)[2],/out\/2026 — R\$ 12,25\. Total em aberto até esta fatura: R\$ 112,25$/);
 j.data.owners[0].opening_balance=15;
 assert.equal(prepare(j),null);
 j.data.owners[0].opening_balance_source='Histórico consolidado';
 assert.match(args(j)[2],/saldo sem mês detalhado — R\$ 15,00.+R\$ 127,25$/);
 j.data.owners[0].opening_breakdown=[{period:'2026-09',amount:15}];
 assert.match(args(j)[2],/set\/2026 — R\$ 15,00.+out\/2026.+127,25$/);
});
test('120 · sem excesso de texto e sem perder centavos em históricos extensos',()=>{
 const j=item();
 j.data.historical_invoices=Array.from({length:60},(_,i)=>({id:String(i),owner_id:'a',period_id:(2020+Math.floor(i/12))+'-'+String(i%12+1).padStart(2,'0'),original_amount:100,remaining_amount:0.01}));
 const msg=args(j)[2];
 assert.equal(msg,'AMANHÃ (20/12/2026). Saldos anteriores: R$ 60,60 (detalhes em Faturas). Total em aberto até esta fatura: R$ 160,60');
 assert.doesNotMatch(prepare(j).components[0].parameters[2].text,/[\r\n\t]/);
});

test('121 · só modelos aprovados, canal institucional e saída na primeira mensagem',async()=>{
 const {readFile}=await import('node:fs/promises');
 const models=JSON.parse(await readFile(new URL('../supabase/modelos_whatsapp_121.json',import.meta.url),'utf8'));
 const client=status=>graphClient(config,async()=>Response.json({data:models.map(m=>({...m,status}))}));
 for(const kind of ['invoice','reminder'])for(const first of [true,false]){
  assert.equal(await client('PENDING').proofModel(kind,first),null);
  assert.ok((await client('APPROVED').proofModel(kind,first)).endsWith(first?'_inicial_v3':'_regular_v3'));
 }
 const t=prepare({kind:'personal',today:'2027-02-10',title:'Revisar  o\ncadastro',phone,body:'Segredo'});
 assert.equal(t.name,models.at(-1).name);
 assert.deepEqual(t.components[0].parameters.map(p=>p.text),['10/02/2027','Revisar o cadastro']);
});
