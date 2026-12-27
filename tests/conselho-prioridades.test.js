import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewQueue,reviewBoard,reviewHome,refreshCouncilActions} from '../roteiro.js';
import {governanceView} from '../governanca.js';

const ui={h:x=>String(x??'').replaceAll('<','&lt;').replaceAll('"','&quot;'),fmtDate:String,labelMonth:String,today:'2027-02-01',brl:String};
const vote=(seat,decision='approve',note='')=>({seat,name:'Pessoa '+seat,decision,note,date:'2027-01-23'});
const current={id:'a',period_id:'2026-12',created_at:'2027-01-20',can_review:true,current:true,can_audit:true,decisions:[vote(2)]};
const prior={...current,id:'old',created_at:'2027-01-02',current:false,decisions:[vote(1,'return','<teste>')]};
const optional={...current,id:'b',period_id:'2027-01',decisions:[vote(1),vote(3)]};
const page=groups=>governanceView('gestao',{available:true},{...ui,board:reviewBoard(groups,ui),councilFirst:groups[0]?.canDecide});

test('Conselho · início e painel priorizam a mesma versão que ainda precisa de decisão',()=>{
 const list=[optional,current,prior],copy=structuredClone(list);
 const queue=reviewQueue(list,new Map([['b',{issues:3,exceptions:1}]]));
 const home=reviewHome(queue,ui),html=page(queue);
 assert.deepEqual(list,copy);
 assert.ok(html.indexOf('id="council-board"')<html.indexOf('id="management-team"'));
 assert.equal((html.match(/id="council-board"/g)||[]).length,1);
 assert.match(home,/2026-12 · Versão 2/);
 assert.match(home,/data-id="gestao">Revisar e decidir/);
 assert.match(html,/12\/2026 · Versão 2[\s\S]*Aguarda sua decisão[\s\S]*1 aprovação/);
 assert.match(html,/Pessoa 2<\/strong> · Aprovou em 2027-01-23/);
 assert.match(html,/btn primary" data-action="govaudit" data-id="a"/);
 assert.doesNotMatch(html,/data-action="govreviewdecision" data-id="old"|<teste>/);
 assert.match(html,/Versões anteriores[\s\S]*Devolveu para ajuste[\s\S]*&lt;teste>/);
});

test('Conselho · duas aprovações tornam a terceira manifestação opcional, sem suprimi-la',()=>{
 const queue=reviewQueue([optional],new Map());
 assert.match(reviewHome(queue,ui),/decisão é opcional/);
 assert.match(reviewBoard(queue,ui),/decisão é opcional[\s\S]*Fechamento liberado[\s\S]*govreviewdecision/);
 assert.doesNotMatch(reviewBoard(queue,ui),/Aguarda sua decisão/);
 const repeated={...current,decisions:[vote(1),vote(1)]};
 assert.match(reviewBoard(reviewQueue([repeated],new Map()),ui),/Aguarda sua decisão/);
});

test('Conselho · conta sem voto, versão antiga ou fechada ficam só para consulta',()=>{
 for(const patch of [{can_review:false},{closed:true},{current:false}]){
  const queue=reviewQueue([{...current,...patch}],new Map());
  assert.equal(reviewHome(queue,ui),'');
  const html=page(queue);
  assert.ok(html.indexOf('id="management-team"')<html.indexOf('id="council-board"'));
  assert.match(html,/Consultar planilha/);
  assert.doesNotMatch(html,/govreviewdecision|Aguarda sua decisão|Você já votou/);
 }
 const restricted=reviewQueue([{...current,can_audit:false}],new Map([['a',{issues:9,exceptions:3}]]));
 assert.doesNotMatch(reviewBoard(restricted,ui),/govaudit|Pontos a conferir|council-scan/);
 assert.match(reviewBoard(restricted,ui),/btn primary" data-action="govreview" data-id="a"/);
 assert.match(reviewBoard([],ui),/Nenhuma planilha/);
});

test('Conselho · conferência altera apenas o destaque da versão consultada e mantém o acesso à decisão',()=>{
 const panel={dataset:{currentReview:'a'},innerHTML:'anterior',querySelector:()=>null};
 const board={querySelectorAll:()=>[panel]};
 const queue=issues=>reviewQueue([current,prior],new Map([['a',{issues,exceptions:0}]]));
 refreshCouncilActions(board,queue(2),'old',ui.h);
 assert.equal(panel.innerHTML,'anterior');
 refreshCouncilActions(board,queue(2),'a',ui.h);
 assert.match(panel.innerHTML,/btn primary" data-action="govaudit"[\s\S]*govreviewdecision/);
 refreshCouncilActions(board,queue(0),'a',ui.h);
 assert.match(panel.innerHTML,/btn primary" data-action="govreviewdecision"/);
});
