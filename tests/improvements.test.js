import test from 'node:test';import assert from 'node:assert/strict';import {noteErrors,noteText,notesHtml} from '../melhorias.js';
test('melhoria exige problema, resultado e versão para conclusão',()=>{const n={title:'Ajustar tela',problem:'Texto fictício',status:'pending'};assert.deepEqual(noteErrors(n),[]);assert.ok(noteErrors({...n,status:'done'}).length);assert.deepEqual(noteErrors({...n,status:'done',resolution:'Conferida',resolved_version:'0.3.7'}),[]);assert.ok(noteErrors({...n,status:'not_possible'}).length);assert.match(noteText(n),/Pendente/);const escaped=notesHtml([{...n,title:'<script>',id:'n'}],{h:s=>String(s??'').replace(/</g,'&lt;'),fmtDate:s=>s});assert.doesNotMatch(escaped,/<script>/);assert.match(escaped,/&lt;script>/);});

test('cópia lista somente pendências e a versão atualiza somente o registro correspondente',async()=>{
 const {pendingNotesText,noteReleaseUpdates}=await import('../melhorias.js');
 const original={id:'abc',note_number:1,status:'pending',app_version:'0.3.15',context:'Energia solar',title:'Faturas pagas',problem:'Exemplo'};
 const done={...original,id:'def',title:'Já resolvida',status:'done'};
 const other={...original,id:'ghi',context:'Avisos'};
 const text=pendingNotesText([original,done,other]);
 assert.match(text,/Número da melhoria: 1\nID da melhoria: abc/);
 assert.doesNotMatch(text,/Já resolvida/);
 const results=noteReleaseUpdates([original,done,other]);
 assert.deepEqual(results.map(row=>row.note.id),['abc']);
 assert.equal(results[0].changes.resolved_version,'0.3.16');
 assert.equal(noteReleaseUpdates([{...original,...results[0].changes}]).length,0);
});

test('a janela publica as entregas da versão mesmo sem anotações pessoais',()=>{
 const html=notesHtml([],{h:s=>String(s??''),fmtDate:d=>d});
 assert.match(html,/Entregas da versão 0\.3\.16/);
 assert.match(html,/Cadastro de convidados e limite de convites/);
});
