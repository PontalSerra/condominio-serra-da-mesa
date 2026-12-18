import test from 'node:test';
import assert from 'node:assert/strict';
import {archiveRow,archivePanel,openOriginal} from '../arquivo-lotes.js';
import {ownerLedger} from '../saldos.js';
const ui={h:String,labelMonth:String,fmtDate:String,brl:n=>'R$ '+n};
const row={lots:['90','91'],month:4,amount:2000,total:2500,paid:null,status:'Sem confirmação',detail:'',statement_no:1};
test('Consulta do lote preserva a linha conjunta e não gera pagamento, fatura ativa ou Pix',()=>{
 const html=archivePanel()+archiveRow(row,ui);
 assert.match(html,/sem efeito financeiro/);assert.match(html,/90 e 91/);
 assert.match(html,/Sem confirmação/);assert.match(html,/R\$ 20/);assert.match(html,/R\$ 25/);
 assert.doesNotMatch(html,/data-original|data-action|<form|checkbox|Gerar Pix/);
 assert.match(archiveRow(row,{...ui,admin:true}),/Abrir extrato integral/);
 assert.match(archiveRow({...row,receipt_no:9,statement_no:null},ui),/Abrir comprovante integral/);
});
test('O arquivo externo ao razão não altera débitos, créditos ou baixas',()=>{
 const data={owners:[{id:'a',opening_balance:15}],invoices:[],payments:[]};
 assert.deepEqual(ownerLedger(data,'a','2027-01-01'),ownerLedger({...data,lot_archive_2025:[row]},'a','2027-01-01'));
});
test('Extrato restrito não fornece arquivo e troca de perfil interrompe abertura',async()=>{
 assert.equal(await openOriginal({rpc:async()=>({data:{excerpt:true}})},{},ui,()=>true),false);
 assert.equal(await openOriginal({rpc:async()=>({data:{}})},{},ui,()=>false),true);
 await assert.rejects(openOriginal({rpc:async()=>({data:{mime:'image/jpeg',file:'YWJj',sha:'x'}})},{},ui,()=>true),/verificação/);
});
import {mountArchive} from '../arquivo-lotes.js';
test('Filtro por lote, carga sob demanda e resposta anterior descartada',async()=>{
 const select={value:'91'},box={},shared={closest:()=>({})};
 const area={querySelector:key=>({'select':select,'[data-records]':box,'[data-shared]':shared})[key]};
 const host={isConnected:true,open:true,querySelector:()=>area};
 const calls=[],requests=[];
 const sb={from:t=>{assert.equal(t,'lot_archive_2025');return {select:()=>({contains:(k,[v])=>{calls.push(v);return {order:()=>new Promise(resolve=>requests.push(resolve))}}})}}};
 mountArchive(host,sb,{...ui,lots:[{number:'91'},{number:'92'}],valid:()=>true});
 assert.equal(calls.length,0);
 host.ontoggle();select.value='92';
 const next=select.onchange();
 requests[1]({data:[{...row,lots:['92']}]});await next;
 requests[0]({data:[{...row,lots:['91']}]});await new Promise(r=>setTimeout(r,0));
 assert.deepEqual(calls,['91','92']);assert.match(box.innerHTML,/Lote 92/);assert.doesNotMatch(box.innerHTML,/Lote 91/);
});
