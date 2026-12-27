import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {auditSummary} from '../conferencia-conselho.js';
import {governanceForm,reviewDecisionContext,reviewDecisionPrompt,bindReviewDecision} from '../governanca.js';
import {reviewQueue,reviewBoard} from '../roteiro.js';
import {roundArchiveName,roundPhotoState,roundAudience,rondaApplicationPreview,mountRondaAdmin} from '../ronda.js';

const review={id:'atual',period_id:'2026-12',created_at:'2027-01-02',current:true,can_review:true,can_audit:true,required:2,
 decisions:[{seat:1,decision:'approve'},{seat:2,decision:'return',note:'Conferir a bomba'}]};
const previous={...review,id:'antiga',created_at:'2027-01-01',can_review:false,current:false};
const reviews=[previous,{...review,period_id:'2026-11',id:'outro'},review];
const displayed={reviewId:'atual',period:'2026-12',version:'2'};
const h=value=>String(value??'').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const clean={issues:0,exceptions:0};

test('decisão usa a mesma versão e a mesma conferência do painel, inclusive divergências numéricas',()=>{
 const summary=auditSummary({compared:{issues:[],values:[{subject:'Total'}]},inputs:[],referenceOnly:[],owners:[{differences:1}],allocations:[{}]});
 assert.deepEqual(summary,{issues:1,exceptions:2});
 const audits=new Map([['antiga',clean],['atual',summary]]);
 const subject=reviewDecisionContext(reviews,audits,'atual');
 const form=governanceForm('govreviewdecision',subject,{h});
 const board=reviewBoard(reviewQueue(reviews,audits),{h,fmtDate:String});
 assert.match(board,/12\/2026[\s\S]*Versão 2/);
 assert.match(form,/Competência 12\/2026 · Versão 2/);
 assert.match(form,/Aprovações: 1 de 3 · Devoluções: 1/);
 assert.match(form,/name="entry" value="atual"/);
 assert.match(form,/Pontos a conferir[^:]+: 1.*regra geral: 2/);
 assert.match(form,/Para devolver, informe o item/);
 assert.match(form,/não fecha o mês nem emite faturas/);
 const prompt=reviewDecisionPrompt(subject,{entry:'atual',decision:'approve'},displayed);
 assert.match(prompt,/Aprovar a planilha\?\nCompetência 12\/2026 · Versão 2/);
 assert.ok(prompt.includes(subject.pending));
});

test('conferência não realizada, limpa ou restrita são situações distintas e não herdam outra versão',()=>{
 const audits=new Map([['antiga',clean]]);
 assert.match(reviewDecisionContext(reviews,audits,'atual').pending,/ainda não verificadas/);
 audits.set('atual',clean);
 assert.match(reviewDecisionContext(reviews,audits,'atual').pending,/não identificou pendências/);
 const restricted=[{...review,can_audit:false}];
 assert.match(reviewDecisionContext(restricted,audits,'atual').pending,/indisponível para esta conta/);
 assert.equal(reviewQueue(restricted,audits)[0].audit,undefined);
});

test('sem permissão, planilha antiga, fechada, substituída ou com identificação trocada não permite decidir',()=>{
 for(const patch of [{can_review:false},{current:false},{closed:true}]){
  assert.throws(()=>reviewDecisionContext([{...review,...patch}],new Map(),'atual'),/indisponível/);
 }
 assert.throws(()=>reviewDecisionContext([...reviews,{...review,id:'nova',created_at:'2027-01-03'}],new Map(),'atual'),/indisponível/);
 const subject=reviewDecisionContext(reviews,new Map(),'atual');
 const approval={entry:'atual',decision:'approve'};
 for(const data of [{...displayed,reviewId:'antiga'},{...displayed,period:'2026-11'},{...displayed,version:'1'}]){
  assert.throws(()=>reviewDecisionPrompt(subject,approval,data),/versão/);
 }
 assert.throws(()=>reviewDecisionPrompt(subject,{...approval,entry:'antiga'},displayed),/versão/);
 assert.throws(()=>reviewDecisionPrompt(subject,{...approval,decision:''},displayed),/Escolha/);
});

test('devolver exige ajuste claro e permite corrigir a justificativa ou trocar a decisão',()=>{
 const subject=reviewDecisionContext(reviews,new Map(),'atual');
 const listeners={},label={},submit={};
 const decision={value:'return',addEventListener:(event,fn)=>listeners[event]=fn};
 const note={...decision,value:'   ',setCustomValidity:message=>note.error=message};
 bindReviewDecision({elements:{decision,note},querySelector:s=>s==='[data-review-note]'?label:submit});
 assert.equal(note.required,true);
 assert.match(note.error,/ajuste/);
 assert.match(label.textContent,/obrigatório/);
 assert.match(submit.textContent,/Devolver/);
 const fields=()=>({entry:'atual',decision:decision.value,note:note.value});
 assert.throws(()=>reviewDecisionPrompt(subject,fields(),displayed),/ajuste/);
 note.value='Conferir a leitura da bomba';listeners.input();
 assert.equal(note.error,'');
 assert.match(reviewDecisionPrompt(subject,fields(),displayed),/Devolver a planilha para ajuste/);
 decision.value='approve';listeners.change();
 assert.equal(note.required,false);
 assert.equal(note.value,'Conferir a leitura da bomba');
 assert.match(submit.textContent,/Aprovar/);
});

test('cancelar no salvamento real conserva o formulário e a confirmação envia só a decisão da versão exibida',async()=>{
 const source=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 const body=source.slice(source.indexOf('async function saveGovernance('),source.indexOf('function accessibleOwners('));
 const calls=[],prompts=[];
 let accept=false;
 const scope={governance:{available:true},councilReviews:reviews,councilAudits:new Map(),DEMO:false,
  reviewDecisionContext,reviewDecisionPrompt,getForm:form=>({...form.fields}),
  confirm:prompt=>{prompts.push(prompt);return accept;},
  sb:{rpc:async(name,args)=>{calls.push({name,args});return {data:{}};}},
  reloadCouncilReviews:async()=>{},render:()=>{},message:()=>{},hideModal:()=>calls.push('closed')};
 const save=new Function(...Object.keys(scope),body+';return saveGovernance;')(...Object.values(scope));
 const form={dataset:{operation:'review',...displayed},fields:{entry:'atual',decision:'return',note:'  '}};
 await assert.rejects(save(form),/ajuste/);
 assert.equal(prompts.length,0);
 form.fields.note='  Rever a leitura da bomba.  ';
 await save(form);
 assert.equal(calls.length,0);
 assert.match(prompts[0],/Devolver.*\?\nCompetência 12\/2026 · Versão 2/);
 assert.equal(form.fields.note,'  Rever a leitura da bomba.  ');
 accept=true;
 await save(form);
 assert.deepEqual(calls,[{name:'pontal_council_review_decision',args:{p_id:'atual',p_decision:'return',p_note:'Rever a leitura da bomba.'}},
  {name:'pontal_governance_read',args:undefined},'closed']);
});

const snapshot={common:[{kind:'pump',label:'Bomba',previous:2,current:3,old_previous:2,old_current:4}],
 individual:[{owner:'Pessoa <teste>',kind:'energy',complete:true,previous:5,current:6},
 {owner:'Outro',kind:'water',complete:false,previous:91,current:93,old_current:94}]};
test('prévia conta somente os destinos aplicáveis, separa leitura manual e destaca substituições',()=>{
 const copy=structuredClone(snapshot);
 const {html,submitLabel}=rondaApplicationPreview(snapshot,'2026-12',1);
 assert.equal(submitLabel,'Aplicar 2 leituras em 12/2026');
 assert.match(html,/Competência 12\/2026 · 2 leituras/);
 assert.match(html,/conferência manual: 1/);
 assert.match(html,/Substituição/);
 assert.match(html,/já lançados: 1/);
 assert.match(html,/type="checkbox" required/);
 assert.match(html,/não emite faturas nem publica fotos/);
 assert.match(html,/Pessoa &lt;teste&gt;/);
 assert.doesNotMatch(html,/91 → 93/);
 assert.deepEqual(snapshot,copy);
 const single=rondaApplicationPreview({common:[],individual:snapshot.individual},'2026-12',1);
 assert.equal(single.submitLabel,'Aplicar 1 leitura em 12/2026');
 assert.doesNotMatch(single.html,/checkbox/);
 const empty=rondaApplicationPreview({common:[],individual:[snapshot.individual[1]]},'2026-12',1);
 assert.match(empty.submitLabel,/sem aplicar leituras/);
 assert.doesNotMatch(empty.html,/checkbox/);
});

test('ronda envia a prévia integral uma única vez, mantendo a publicação para outra ação',async t=>{
 const button={},message={},form={querySelector:()=>button},box={querySelector:()=>form};
 const host={isConnected:true,contains:()=>true,querySelector:selector=>selector==='[data-ronda-content]'?box:message};
 const click=ronda=>host.onclick({target:{closest:()=>({dataset:{ronda}})}});
 const event={preventDefault(){},stopPropagation(){}};
 const feed={period:'2026-12',round:{},lots:[],targets:[],meters:[]},called=[];
 const sb={rpc:async(name,args)=>{
  if(name==='pontal_ronda_feed')return {data:structuredClone(feed)};
  assert.equal(name,'pontal_ronda_transfer');
  called.push(args);
  if(args.p_operation==='preview')return {data:snapshot};
  if(args.p_operation==='apply')feed.round.applied_at='2026-12-31';
  if(args.p_operation==='publish')feed.round.published_at='2026-12-31';
  return {data:{ok:true}};
 }};
 t.mock.method(globalThis,'FormData',function(){return [];});
 await mountRondaAdmin(host,{sb,period:'2026-12'});
 assert.doesNotMatch(host.innerHTML,/data-ronda="publish"/);
 await click('preview');
 assert.match(box.innerHTML,/Aplicar 2 leituras em 12\/2026/);
 await click('cancel');
 assert.deepEqual(called.map(c=>c.p_operation),['preview']);
 await click('preview');
 await Promise.all([form.onsubmit(event),form.onsubmit(event)]);
 assert.equal(message.textContent,'');
 assert.deepEqual(called.map(c=>c.p_operation),['preview','preview','apply']);
 assert.deepEqual(called.at(-1),{p_period:'2026-12',p_operation:'apply',p_expected:snapshot});
 assert.match(host.innerHTML,/data-ronda="publish"/);
 assert.doesNotMatch(host.innerHTML,/data-ronda="preview"/);
 await click('publish');
 assert.equal(called.length,3);
 assert.match(box.innerHTML,/12\/2026[\s\S]*30 dias/);
 assert.match(box.innerHTML,/Cancelar/);
 await click('cancel');
 assert.equal(called.length,3);
 await click('publish');
 await Promise.all([form.onsubmit(event),form.onsubmit(event)]);
 assert.equal(called.length,4);
 assert.deepEqual(called.at(-1),{p_period:'2026-12',p_operation:'publish',p_expected:null});
});

test('18.5, 25.3 e 25.5 · arquivo datado, fotos por situação e público da publicação',()=>{
 const data={period:'2026-12',round:{}};
 assert.match(roundArchiveName(data),/antes_da_publicacao/);
 data.round.published_at='2026-12-28T01:50:00.000Z';
 assert.match(roundArchiveName(data),/publicada_2026-12-27/);
 const base={meter_id:'m',kind:'water',lot_number:'4'},received_at='2026-12-27',reviewed_at=received_at;
 const items=[base,{...base,lot_number:'7',photo:{received_at}},{...base,absence_reason:'Sem acesso'},
  {...base,photo:{received_at,reviewed_at}},{...base,lot_number:null,label:'Geral',photo:{received_at,reviewed_at}}];
 assert.deepEqual(items.map(roundPhotoState),['missing','unchecked','excused','checked','checked']);
 const html=roundAudience(items);
 assert.match(html,/Lote 4/);assert.doesNotMatch(html,/Lote 7/);
 assert.match(html,/Somente administração · Geral/);
});
