import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {assunto,resposta} from '../supabase/functions/whatsapp-batch/atendimento.js';
import {handle} from '../supabase/functions/whatsapp-batch/service.js';

const config={accountId:'2',phoneId:'1482369851636079',appSecret:'ficticio',token:'simulado'};
const phone='5561900001111';
const message=(body,id='demo')=>({from:phone,id,type:'text',timestamp:String(Math.floor(Date.now()/1000)),text:{body}});
const call=async(value,rpc,send,sign=true)=>{
 const raw=JSON.stringify({object:'whatsapp_business_account',entry:[{id:'2',changes:[{field:'messages',value:{metadata:{phone_number_id:config.phoneId},...value}}]}]});
 const signature='sha256='+createHmac('sha256',config.appSecret).update(raw).digest('hex');
 return handle(new Request('https://example.invalid',{method:'POST',body:raw,headers:{'x-hub-signature-256':sign?signature:'x'}}),{config,rpc,client:()=>({send})});
};
test('139 · opções do perfil, frases simples e pedidos de conferência',()=>{
 const examples={
  menu:['Oi','Boa noite','menu','ajuda','Me ajuda','0'],
  acesso:['Como faço meu primeiro acesso ao aplicativo do Pontal?','4','Olá! Gostaria de receber orientações da Administração sobre o primeiro acesso ao aplicativo do Condomínio Pontal da Serra.'],
  pix:['Onde vejo minha fatura e o Pix para pagar?','1','pix','quero pagar','Como faço para pagar?'],
  comprovante_recibo:['Como envio o comprovante e vejo meu recibo?'],
  comprovante:['Já paguei','2','pra onde mando o comprovante?'],
  recibo:['3','Meu recibo','Onde vejo meu recibo?'],
  mapa:['Como compartilho a localização do Pontal com uma visita?','5','localização','como chegar'],
  senha:['esqueci minha senha'],convite:['convite','preciso de um convite'],
  sindico:['6','quero falar com o síndico','Atendente'],
  pessoal:['Paguei duas vezes','Meu Pix deu errado','Já paguei e ainda consta em aberto','Quanto deve o lote 20?','esqueci a senha e apareceu um erro','Não consigo entrar','o convite não funciona']
 };
 for(const [topic,phrases] of Object.entries(examples))for(const s of phrases){
  assert.equal(assunto(message(s)),topic,s);assert.ok(resposta(topic).length<500);
 }
 assert.match(resposta('mapa'),/-14\.2993753%2C-48\.2711598/);assert.doesNotMatch(resposta('mapa'),/saddr|Rancho/);
 assert.match(resposta('recibo'),/Pagamentos e recibos/);assert.match(resposta('anexo'),/confer/);
 assert.doesNotMatch(resposta('pessoal'),/lote 20/);
});
test('139 · ignorar grupo, número diferente, assinatura inválida, status, saída, autorização e mensagem antiga',async()=>{
 let calls=[];
 const deps=[async(op,arg)=>{calls.push([op,arg]);return false},async()=>assert.fail('não enviar')];
 assert.equal((await call({messages:[message('oi')]},...deps,false)).status,403);
 await call({messages:[{...message('oi'),group_id:'g'}]},...deps);
 await call({metadata:{phone_number_id:'3'},messages:[message('oi')]},...deps);
 assert.equal(calls.length,0);
 await call({messages:[message('Sair'),message('Autorizo Pontal'),message('não quero mais receber'),{...message('pix'),timestamp:'100'}]},...deps);
 assert.deepEqual(calls.map(c=>c[0]),Array(4).fill('inbound'));assert.equal(calls[0][1].stop,true);
 await call({statuses:[{id:'id',recipient_id:phone,status:'read'}]},...deps);
 assert.equal(calls.at(-1)[0],'status');
});
test('139 · conversa assinada, sem rede, duplicatas, entrega e encaminhamento no banco isolado',async t=>{
 const db=new PGlite();
 t.after(()=>db.close());
 await db.exec('create role anon;create role authenticated;create role service_role;create schema auth; create function auth.uid() returns uuid language sql as $$select null::uuid$$; create schema pontal_wa;');
 await db.exec(process.env.PONTAL_TEST_FIXTURE?await readFile(process.env.PONTAL_TEST_FIXTURE,'utf8'):String.raw`create table pontal_wa.inbox(event_id text primary key,phone text,body text,media_id text,media_type text,review_phone text,payment_id uuid,handled_at timestamptz);
 create table pontal_wa.choices(event_id text primary key);
 create function pontal_wa.run(op text,arg jsonb) returns jsonb language plpgsql as $$
 begin
  if arg->>'phone'='5561900003333' then return 'false';end if;
  insert into pontal_wa.inbox(event_id,phone,body,media_id,review_phone) values(arg->>'id',arg->>'phone',arg->>'body',arg->>'media',arg->>'phone') on conflict do nothing;
  return 'true';
 end$$;`);
 await db.exec(await readFile(new URL('../supabase/migrations/20261213134636_atendimento_139.sql',import.meta.url),'utf8'));
 await db.exec(await readFile(new URL('../supabase/migrations/20261213140725_diagnostico_atendimento_139.sql',import.meta.url),'utf8'));
 const query=async(sql,params=[])=>(await db.query(sql,params)).rows[0];
 const rpc=async(op,arg)=>(await query('select public.pontal_wa_support($1,$2::jsonb) as answer',[op,JSON.stringify(arg)])).answer;
 const admin=async sql=>{await db.exec('reset role');try{return await query(sql)}finally{await db.exec('set role service_role')}};
 await db.exec('set role authenticated');await assert.rejects(rpc('support_receive',{}));await db.exec('reset role;set role service_role');
 let sent=[];
 const send=async msg=>{sent.push(msg);return Response.json({messages:[{id:'out'+sent.length}]})};
 const go=async(msg,client=send)=>assert.equal((await call({messages:[msg]},rpc,client)).status,200);
 await go(message('menu','off'));assert.equal(sent.length,0);
 await admin("update pontal_wa.support_config set enabled=true,enabled_at=now()-interval '5 seconds'");
 const fresh=message('pix','q1');await go(fresh);await go(fresh);
 assert.equal(sent.length,1);assert.equal(sent[0].to,phone);assert.equal(sent[0].type,'text');
 const closed=async id=>(await admin("select handled_at is not null as closed from pontal_wa.inbox where event_id='"+id+"'")).closed;
 const status=async(i,kind,peer=phone,billable=false)=>{
  const res=await call({statuses:[{id:'out'+i,status:kind,recipient_id:peer,biz_opaque_callback_data:sent[i-1].biz_opaque_callback_data,pricing:{billable}}]},rpc,send);
  assert.equal(res.status,200);
 };
 assert.equal(await closed('q1'),false);await status(1,'sent');await status(1,'delivered','5561900002222');assert.equal(await closed('q1'),false);
 await status(1,'delivered');assert.equal(await closed('q1'),true);
 await go(message('Falar com o síndico','q2'));await status(2,'delivered');assert.equal(await closed('q2'),false);
 await go(message('Meu lote é o 22','q3'));assert.equal(sent.length,2);assert.equal(await closed('q3'),false);
 await go(message('4','lote'));assert.equal(sent.length,2);assert.equal(await closed('lote'),false);
 await go({...message('','q4'),type:'image',image:{mime_type:'image/jpeg',id:'42'}});await status(3,'read');assert.equal(await closed('q4'),false);
 assert.equal((await admin("select media_id from pontal_wa.inbox where event_id='q4'")).media_id,'42');
 await go(message('recibo','q5'),async()=>{throw Error('sem rede')});await go(message('recibo','q5'));assert.equal(sent.length,3);assert.equal(await closed('q5'),false);
 await go({...message('convite','q6'),from:'5561900003333'});assert.equal(sent.length,4);assert.equal(await closed('q6'),false);
 await go(message('ajuda','q7'));await status(5,'failed');assert.equal(await closed('q7'),false);
 await go(message('menu','q8'));await status(6,'delivered');
 await go(message('3','q8b'));assert.equal(sent.length,7);await status(7,'read');
 await go({...message('','pdf'),from:'556190001111',type:'document',document:{mime_type:'application/pdf',id:'94'}});
 assert.equal(sent[7].to,'556190001111');await status(8,'delivered','556190001111');assert.equal(await closed('pdf'),false);
 await go(message('oi','negada'),async()=>Response.json({error:{code:131037,message:'dado privado',error_subcode:123}},{status:400}));
 assert.deepEqual(await admin("select state,provider,http_status,error_code,error_subcode from pontal_wa.support_replies where event_id='negada'"),
   {state:'failed',provider:null,http_status:400,error_code:'meta_131037',error_subcode:123});
 assert.equal(await closed('negada'),false);await go(message('oi','negada'));assert.equal(sent.length,8);
 await go(message('menu','last'));await status(9,'delivered',phone,true);
 await go(message('oi','q9'));assert.equal(sent.length,9);
});
test('139 · registrar a recusa sem guardar dados da conversa ou da conta no diagnóstico',async()=>{
 const {enviarResposta}=await import('../supabase/functions/whatsapp-batch/atendimento.js');
 let seen;
 await enviarResposta(phone,'menu','test',(op,arg)=>{assert.equal(op,'support_result');seen=arg},
  async()=>Response.json({error:{code:131037,message:'dado privado',error_subcode:123}},{status:400}));
 assert.deepEqual(seen,{key:'test',provider:null,http:400,error:'meta_131037',subcode:123});
});
