import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {paymentNet,receiptNet,creditBadge,ownerLedger} from '../saldos.js';
import {archiveOptions} from '../arquivo-lotes.js';
import {matches,noticeConfirmation} from '../experiencia.js';
import {inviteSummary,representativeSummary} from '../gestao-acessos.js';

const owner={id:'a',name:'Titular de teste',login_user_id:'principal'};
const owners=[owner,{id:'b',name:'Outro cadastro'}];
const lotsFor=id=>id==='a'?[{number:'9-A'},{number:'18-B'}]:[];

test('Aviso mostra o público real, o nome e os lotes escolhidos sem prometer envio por WhatsApp',()=>{
 const confirm=(scope,ids=[])=>noticeConfirmation('Reunião',scope,ids,owners,lotsFor);
 assert.match(confirm('all'),/Reunião.*TODOS os condôminos/);
 const only=confirm('selected',['a']);
 assert.match(only,/Titular de teste.*9-A.*18-B/);
 assert.match(only,/não enviará.*WhatsApp/);
 assert.doesNotMatch(only,/Outro cadastro|TODOS/);
 const group=confirm('selected',['a','b']);
 assert.match(group,/2 destinatários/);assert.match(group,/Outro cadastro/);
 assert.throws(()=>confirm('selected'),/Escolha/);
 assert.throws(()=>confirm('selected',['ausente']),/destinatários/);
 assert.throws(()=>confirm('inválido'),/Escolha/);
});

test('Busca por tarefa distingue documentos, consumo, atendimento, avisos e envio de faturas',()=>{
 const destinations=['consumo','documentos','ocorrencia','gestao','mensagens','envios','financeiro','pagamentos','adminpix'];
 const search=(q,admin)=>destinations.filter(id=>matches(id,'',q,{admin}));
 for(const q of ['Conta de luz','Baixar a fatura de energia do condomínio?']){
  assert.deepEqual(search(q,false),['consumo']);
  assert.deepEqual(search(q,true),['documentos']);
 }
 for(const admin of [true,false]){
  for(const q of ['Falar com o síndico','Falar com a administração','Pedir ajuda','Reclamar!','Ocorrências'])
   assert.deepEqual(search(q,admin),['ocorrencia']);
  assert.deepEqual(search('já paguei',admin),[admin?'financeiro':'pagamentos']);
 }
 assert.deepEqual(search('Novo aviso',true),['mensagens']);
 assert.deepEqual(search('Enviar faturas',true),['envios']);
});

test('Representantes mostram só mudanças válidas, inclusive retorno ao responsável padrão',()=>{
 const info={owner_id:'a',can_manage:true,billing_user_id:null,voting_user_id:'outro',
  users:[{user_id:'principal',full_name:'Pessoa principal'},{user_id:'outro',full_name:'Pessoa vinculada'}]};
 const before={billing_user_id:'',voting_user_id:'outro'};
 const review=(fields,scope=info)=>representativeSummary(owner,scope,fields,['9-A']);
 assert.equal(review(before),'');
 const billing=review({...before,billing_user_id:'outro'});
 assert.match(billing,/9-A/);assert.match(billing,/Cobrança.*Pessoa principal.*Pessoa vinculada/);
 assert.doesNotMatch(billing,/Votação —/);
 assert.match(review({...before,voting_user_id:''}),/Votação.*Pessoa vinculada.*Padrão.*Pessoa principal/);
 for(const scope of [{...info,can_manage:false},{...info,owner_id:'b'}])assert.throws(()=>review(before,scope));
 for(const bad of ['pending','outra-conta',undefined])assert.throws(()=>review({...before,billing_user_id:bad}));
});

test('Convite destaca o vínculo e só alerta para convites ainda válidos da mesma pessoa',()=>{
 const item={recipient_label:'  MARIA    DE TESTE  ',expires_at:'2099-01-01T00:00:00Z'};
 const fields={owner,name:'Maria de Teste',label:'Familiar',phone:'61000000000',lots:['18-B']};
 const text=inviteSummary({...fields,invites:[item]});
 assert.match(text,/Familiar.*61000000000/);assert.match(text,/Titular de teste.*18-B/);
 assert.match(text,/não muda o contato de cobrança/);assert.match(text,/Já há um convite válido/);
 for(const edit of [{revoked:true},{redeemed_at:'2025-01-01'},{expires_at:'2001-01-01'},{recipient_label:'Outra pessoa'}])
  assert.doesNotMatch(inviteSummary({...fields,invites:[{...item,...edit}]}),/Já há um convite válido/);
 assert.throws(()=>inviteSummary({...fields,name:'  '}),/nome/);
});

// Execute as funções da interface sem inicializar login, rede ou armazenamento.
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
function run(name,next,context){
 const start=app.indexOf('function '+name+'('),end=app.indexOf('function '+next+'(',start);
 assert(start>=0&&end>start,'Trecho ausente para '+name);
 return vm.runInNewContext(app.slice(start,end)+'\n'+name+'()',context);
}

test('Atalhos financeiros e de avisos são administrativos e não oferecem lançamentos no arquivo histórico',()=>{
 const render=(admin,collectorScreen,archivePeriodId)=>run('adminInvoiceShortcut','mountDocumentaryInvoices',{
  adminAllowed:()=>admin,collectorScreen,archivePeriodId,residentNavIcons:{faturas:'',pagamentos:'',avisos:'',send:'',relatorios:''}});
 assert.equal(render(false,false,null),'');assert.equal(render(true,true,null),'');
 const current=render(true,false,null),history=render(true,false,'2026-03');
 for(const action of ['paymentnew','noticenew','envios']){
  assert.equal(current.split('"'+action+'"').length-1,1);
  assert.ok(!history.includes('"'+action+'"'));
 }
 assert.match(current,/admin-bills/);assert.match(current,/relatorios/);
});

test('Faturas para exportação respeitam o histórico em vez de trocar silenciosamente a competência',()=>{
 const month=(archivePeriodId,periodId,months)=>run('invoiceDefaultMonth','invoiceExportCandidates',{
  archivePeriodId,periodId,invoiceExportMonths:()=>months});
 const months=['2026-11','2026-09','2026-03'];
 assert.equal(month('2026-03','2026-09',months),'2026-03');
 assert.equal(month(null,'2026-09',months),'2026-09');
 assert.equal(month(null,'2026-12',months),'2026-11');
 assert.equal(month(null,'2026-12',[]),'');
});

const account={id:'conta-publicada',period_id:'2026-09',document_kind:'conta_energia',document_path:'nao-expor.pdf',
 context:'condominio',published:true,title:'Conta do condomínio'};
const reading={owner_id:'a',period_id:account.period_id,energy_prev:30,energy_curr:53,water_prev:8,water_curr:11};
const documents=[account,{...account,id:'rascunho',published:false},{...account,id:'solar',context:'solar'},
 {...account,id:'sem-arquivo',document_path:null},{...account,id:'bomba',document_kind:'leitura_bomba'}];
function consumption(readings,items,currentOwnerId='a'){
 return run('portalConsumption','portalPayments',{currentOwnerId,DEMO:false,
  store:{meter_readings:readings,community_items:items},
  h:value=>String(value).replaceAll('<','&lt;').replaceAll('>','&gt;'),labelMonth:String,fmtDate:String,
  isNum:Number.isFinite,num:Number,nf:String,round:Number,divisorAgua:()=>1,consumoAgua:String,leituraAgua:String,
  allOwnerInvoices:id=>{assert.equal(id,'a');return [{id:'minha-fatura',period_id:account.period_id}]}
 });
}
test('Consumo exibe a fatura individual e apenas anexos publicados da conta geral, uma vez por documento',()=>{
 const html=consumption([reading,{...reading,owner_id:'b',energy_curr:999}],documents);
 assert.match(html,/23 kWh/);assert.doesNotMatch(html,/999|969 kWh/);
 assert.match(html,/data-id="minha-fatura"/);
 assert.equal(html.split('data-id="conta-publicada"').length-1,1);
 assert.doesNotMatch(html,/data-id="(?:rascunho|solar|sem-arquivo|bomba)"|nao-expor\.pdf/);
 assert.doesNotMatch(consumption([reading],documents,null),/data-action="(?:invoice|communitydocument)"/);
});
test('Conta geral publicada permanece disponível sem leitura pessoal e quando só outro mês tem leitura',()=>{
 for(const rows of [[],[{...reading,owner_id:'b'}],[{...reading,period_id:'2026-08'}]]){
  const html=consumption(rows,documents);
  assert.match(html,/data-id="conta-publicada"/);
  assert.doesNotMatch(html,/data-id="(?:rascunho|solar|sem-arquivo|bomba)"|nao-expor\.pdf/);
 }
});

test('WhatsApp assistido, tabela e CSV usam o telefone do representante de cobrança',()=>{
 const group={owner_id:owner.id,billing_user_id:'rep',users:[{user_id:'rep',full_name:'Representante',phone:'(55) 90000-0000'}]};
 const account={...owner,whatsapp:'61000000000'};
 const ui={DEMO:false,ownerships:[group],archivePeriodId:null,periodId:'2025-10',orderedOwners:()=>[account],
  ownLots:lotsFor,ownerBalance:()=>12,referenceName:(o,id,name)=>name||o.name,
  store:{},openDebts:()=>[],h:String,brl:String,labelMonth:String,round:Number,invoiceExportRows:()=>'',
  saveCSV:(name,rows)=>{ui.rows=rows}};
 const part=(a,b)=>app.slice(app.indexOf('function '+a+'('),app.indexOf('function '+b+'(',app.indexOf('function '+a+'(')));
 const logic=part('paymentMessage','saveCSV')+part('invoiceDeliveryView','solarPhoneButton')+part('downloadWhatsappQueue','copyText').replace(/async\s*$/,'');
 const render=()=>vm.runInNewContext(logic+'\ndownloadWhatsappQueue();invoiceDeliveryView()',ui);
 assert.match(render(),/Representante<br>\(55\) 90000-0000/);
 assert.equal(ui.rows[1][2],'Representante');assert.equal(ui.rows[1][3],group.users[0].phone);
 assert.match(ui.rows[1].at(-1),/^https:\/\/wa.me\/5555900000000\?/);
 assert.doesNotMatch(ui.rows[1].join('|'),/61000000000/);
 group.users[0].phone='';assert.match(render(),/disabled>Preparar mensagem/);assert.equal(ui.rows[1].at(-1),'');
 group.users=[];assert.match(render(),/Confira o representante/);assert.equal(ui.rows[1][3],'');
 ui.ownerships=[];assert.match(render(),/disabled>Preparar mensagem/);assert.equal(ui.rows[1].at(-1),'');
});

test('Relatórios mostra o valor líquido na data de pagamento e exclui o recibo anulado',()=>{
 const store={owners,payments:['inteiro','parcial','anulado'].map(id=>({id,paid_at:'2026-10-10',amount:'100',owner_id:'a'})),
 payment_adjustments:[
  {payment_id:'inteiro',effective_on:'2027-01-01',amount:1,kind:'refund'},
  {payment_id:'parcial',effective_on:'2026-10-30',amount:40,kind:'refund'},
  {payment_id:'anulado',effective_on:'2026-10-11',amount:100,kind:'cancel'}]};
 const ctx={store,paymentNet,receiptNet,creditBadge,ownerLedger,todayISO:()=>'2026-12-15',receiptMonth:'2026-10',brl:String,labelMonth:String,h:String,fmtDate:String};
 const html=run('receiptButtons','reportsView',ctx);
 assert.match(html,/2026-10 por data de pagamento/);
 assert.match(html,/data-id="parcial"[^<]+ · 60</);assert.match(html,/data-id="inteiro"[^<]+ · 100</);
 assert.doesNotMatch(html,/anulado/);
 ctx.receiptMonth='2026-11';assert.equal(run('receiptButtons','reportsView',ctx),'');
});

test('Arquivo de consulta e fatura de 2025 com o mesmo mês permanecem separados ao filtrar lote',()=>{
 const options=archiveOptions({h:String,labelMonth:String});
 assert.match(options,/value="arquivo:2025-04"/);assert.doesNotMatch(options,/value="2025-04"/);
 const elements={'#invoice-export-month':{value:'2025-04'},'#invoice-export-group':{value:'4'},
  '#invoice-export-results':{querySelector:()=>({})},'#invoice-receipts':{style:{}},'#invoice-export-help':{}};
 let opened;
 const ctx={DEMO:false,$:id=>elements[id],store:{lots:[{number:'4'},{number:'5'}]},archivePanel:()=>'consulta',
  mountDocumentaryInvoices:(_,lots,opts)=>{opened=[lots[0].number,lots.length,opts.month]},
  invoiceExportRows:(month,group)=>month+' lote '+group};
 const render=()=>run('refreshInvoiceLookup','openAdminBills',ctx);
 render();assert.equal(elements['#invoice-export-results'].innerHTML,'2025-04 lote 4');assert.equal(opened,undefined);
 elements['#invoice-export-month'].value='arquivo:2025-04';render();
 assert.deepEqual(opened,['4',1,'2025-04']);assert.equal(elements['#invoice-export-results'].innerHTML,'consulta');
});

test('Troca de perfil, tela ou vínculo descarta resposta tardia de um documento',async()=>{
 const fragment=app.slice(app.indexOf('function currentScreen()'),app.indexOf('async function signOutCurrent()'));
 for(const field of ['role','currentOwnerId','active','shell','registrationGate','remoteUser','document','none']){
  const shell={isConnected:true},item={id:'1',document_path:'exemplo',published:true};
  const ui={remoteUser:{id:'a'},role:'admin',currentOwnerId:'a',active:'documentos',collectorScreen:false,
   registrationGate:null,$:()=>shell,adminAllowed:()=>ui.role==='admin',DEMO:false,store:{community_items:[item]},h:String,
   sb:{storage:{from:()=>({createSignedUrl:async()=>({data:{signedUrl:'teste'}})})}},showModal:()=>{ui.open=true}};
  const result=vm.runInNewContext(fragment+"\nopenCommunityDocument('1')",ui);
  if(field==='shell')shell.isConnected=false;
  else if(field==='document')ui.store.community_items=[];
  else if(field!=='none')ui[field]=field==='remoteUser'?{id:'b'}:'outra';
  await result;assert.equal(!!ui.open,field==='none',field);
 }
});
