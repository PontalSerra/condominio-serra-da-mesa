import test from 'node:test';
import assert from 'node:assert/strict';
import {matches,labels,menu,life,reserve,restricted,services,residentTabs} from '../experiencia.js';
test('178 · quatro abas fixas e mapa comunitário para o morador',()=>{
 assert.deepEqual(residentTabs,['inicio','faturas','avisos','mais']);
 assert.deepEqual(Object.keys(life),['achado','profissionais','aniversarios','barco','mapalotes']);
 assert.ok(!restricted('ocorrencia')&&services.includes('ocorrencia'));
 assert.equal(restricted('mapalotes'),false);
 assert.ok(Object.keys(reserve).every(restricted));
 const items=Object.entries(labels).map(([k,v])=>[k,'',v]);
 for(const tech of [false,true]){
  const html=menu(items,{owner:!tech,online:true,tech,person:!tech,prefs:''});
  assert.equal(html.includes('data-id="guardados"'),tech);
  assert.equal(html.includes('data-id="lembretes"'),tech);
  for(const id of Object.keys(reserve))assert.equal(html.includes('data-id="'+id+'"'),false);
  assert.ok(html.includes('data-id="ocorrencia"'));
 }
});
test('132 · pesquisa em linguagem cotidiana, inclusive com acentos',()=>{
 for(const [key,term] of [['faturas','PAGAR'],['faturas','pix'],['faturas','2ª via'],['pagamentos','comprovante'],['pagamentos','meu recibo'],['letras','aumentar letra'],['pessoal','meu cadastro'],['pessoal','alterar meus dados'],['barco','barco'],['achado','perdi'],['mapalotes','mapa'],['mapalotes','quem é quem'],['consumo','ÁGUA'],['ocorrencia','ajuda']]){
  assert.equal(matches(key,labels[key]||key,term),true,term);
 }
 assert.equal(matches('faturas','Faturas','carona'),false);
});
test('04.3 · convite leva ao cadastro certo e respeita o acesso do perfil',()=>{
 for(const term of ['convite','CONVITES','quero convidar uma pessoa','gerar um convite']){
  assert.equal(matches('pessoal','Meu cadastro',term,{canInvite:true}),true);
  assert.equal(matches('pessoal','Meu cadastro',term),false);
  assert.equal(matches('cadastros','Pessoas',term,{admin:true}),true);
  assert.equal(matches('cadastros','Pessoas',term,{canInvite:true}),false);
 }
 const opts={owner:true,person:true,online:true,canInvite:true,prefs:''};
 assert.match(menu([],opts),/data-can-invite="true"/);
 for(const key of ['owner','person','online','canInvite'])assert.match(menu([],{...opts,[key]:false}),/data-can-invite="false"/);
 for(const term of ['iluminação','modo noturno','automática','diurna','robôs','futurista','futurístico'])assert.ok(matches('tema','Tema do aplicativo',term));
});
