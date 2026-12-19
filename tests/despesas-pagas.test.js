import test from 'node:test';
import assert from 'node:assert/strict';
import {filterPaid,paidCard,mountPaid} from '../despesas-pagas.js';
import {menu,matches} from '../experiencia.js';
import {financialOverview,paidExpenseForm,financialSettlementForm} from '../financeiro-admin.js';
const h=s=>String(s).replaceAll('<','&lt;').replaceAll('>','&gt;');
const row={payment:'abc',paid_on:'2026-10-01',description:'Serviço <x>',category:'Manutenção',amount:10.10,proof:'abc.jpg',files:[{kind:'Nota fiscal',path:'abc.pdf',id:'test'}]};
const ui={h,brl:String,fmtDate:String,today:'2026-12-18'};
test('Histórico por pagamento, sem somar anexo duas vezes',()=>{
 const rows=[row,{...row,amount:0.2,paid_on:'2026-11-30'}];
 assert.equal(filterPaid(rows).total,1030);
 assert.equal(filterPaid(rows,'2026-10','manutencao fiscal').total,1010);
 assert.equal(filterPaid(rows,'2026-11','SERVICO').total,20);
 assert.equal(filterPaid(rows,'2026-12').total,0);
});
test('Morador vê os documentos sem edição ou HTML não confiável',()=>{
 const html=paidCard(row,0,ui);
 assert.match(html,/Abrir comprovante/);assert.match(html,/Abrir nota fiscal/);
 assert.doesNotMatch(html,/data-withdraw|data-extra|<x>|abc.jpg|abc.pdf/);
 assert.match(paidCard({...row,proof:null,files:[]},0,ui),/Sem documento/);
 assert.match(paidCard(row,0,{...ui,admin:true}),/data-extra/);
 assert.match(menu([['despesaspagas','','Despesas pagas']],{owner:true}),/data-id="despesaspagas"/);
 assert.ok(matches('despesaspagas','Despesas pagas','nota fiscal'));
});
test('Cadastro avisa a quem o documento será mostrado',()=>{
 assert.match(paidExpenseForm(ui),/moradores verão/);
 assert.match(financialSettlementForm({direction:'payable',balance:120},ui),/moradores verão/);
 assert.doesNotMatch(financialSettlementForm({direction:'receivable',balance:120},ui),/moradores verão/);
});
test('Abertura de janeiro não desconta novamente o histórico nem os estornos',()=>{
 const data={finance_openings:[{id:'opening',balance:500}],finance_entries:[{id:'e',direction:'payable',description:'Teste',category:'Obras',amount:300,due_on:'2026-10-01'}],
 finance_settlements:[['2026-10-01',80],['2026-12-31',60],['2027-01-01',40],['2027-01-02',50,true]].map(([settled_on,amount,reversed_at])=>({entry_id:'e',amount,settled_on,reversed_at}))};
 const view=(from,to)=>financialOverview(data,{from,to},'2027-02-10');
 assert.equal(view('2026-10-01','2026-12-31').outgoing,14000);
 assert.deepEqual(view('2027-01-01','2027-01-31').bank,{initial:50000,closing:46000,incoming:0,outgoing:4000});
 assert.equal(view('2027-02-01','2027-02-10').bank.initial,46000);
});
test('Não exibe dados se houve mudança de perfil durante a consulta',async()=>{
 const host={isConnected:true};await mountPaid(host,{rpc:async()=>({data:[row]})},{valid:()=>false});
 assert.doesNotMatch(host.innerHTML,/Serviço/);
});

import {archivedMarkup,archiveLabel} from '../despesas-pagas.js';
test('Arquivo histórico validado e solicitado somente ao abrir',()=>{
 const f={id:'test',path:'acervo/test.webp',kind:'Outro documento'};
 assert.equal(archiveLabel(f),'fatura original');
 assert.equal(archiveLabel({...f,kind:'Comprovante'}),'comprovante');
 assert.match(paidCard({...row,files:[f]},0,ui),/Abrir fatura original/);
 assert.throws(()=>archivedMarkup(row,null,ui));
 assert.throws(()=>archivedMarkup(row,{clip:'<x>'},ui));
 const text=archivedMarkup(row,{clip:'YWJj',note:'Exemplo <teste>'},ui);
 assert.match(text,/data:image\/webp;base64,YWJj/);assert.doesNotMatch(text,/<teste>/);
});

import {financialEntryDetails} from '../financeiro-admin.js';
test('157 · A textura segue cada pagamento de 2025, inclusive em consultas com anos misturados',()=>{
 for(const admin of [false,true]){
  for(let m=1;m<=12;m++){
   const card=paidCard({...row,paid_on:'2025-'+String(m).padStart(2,'0')+'-10'},0,{...ui,admin});
   assert.match(card,/paper-2025/);
   assert.match(card,/Abrir comprovante/);
   assert.equal(card.includes('data-extra='),admin);
   assert.doesNotMatch(card,/abc.jpg|abc.pdf|<x>/);
  }
  for(const paid_on of ['2024-12-31','2026-01-01','2027-01-01']){
   assert.doesNotMatch(paidCard({...row,paid_on},0,{...ui,admin}),/paper-2025/);
  }
 }
 const entry={...row,payments:[],direction:'payable',due_on:'2025-06-30',balance:0};
 assert.match(financialEntryDetails(entry,ui),/paper-2025/);
 assert.doesNotMatch(financialEntryDetails({...entry,direction:'receivable'},ui),/paper-2025/);
 assert.doesNotMatch(financialEntryDetails({...entry,due_on:'2026-01-01'},ui),/paper-2025/);
});
