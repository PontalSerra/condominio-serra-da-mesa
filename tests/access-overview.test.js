import test from 'node:test';import assert from 'node:assert/strict';import {accountIds,accountBadge,inviteStatus,invitationText,householdInviteFields,householdInviteRelationship} from '../gestao-acessos.js';
import {codeFromInviteLink,inviteLink} from '../convite-link.js';
test('conta por convite aparece sem login principal e não é contada duas vezes',()=>{const o={id:'o',login_user_id:null},members=[{owner_id:'o',user_id:'filho'},{owner_id:'outro',user_id:'externo'}];assert.deepEqual(accountIds(o,members),['filho']);assert.match(accountBadge(o,members),/1 conta vinculada/);o.login_user_id='filho';assert.equal(accountIds(o,members).length,1);members.push({owner_id:'o',user_id:'pai'});assert.match(accountBadge(o,members),/2 contas vinculadas/);});
test('convites distinguem aguardando vínculo, concluído, revogado e expirado',()=>{const now=Date.parse('2026-11-24T12:00:00Z'),base={expires_at:'2026-12-24T12:00:00Z'};assert.equal(inviteStatus(base,now),'Aguardando vínculo');assert.equal(inviteStatus({...base,redeemed_at:'2026-11-24'},now),'Vínculo concluído');assert.equal(inviteStatus({...base,revoked:true},now),'Revogado');assert.equal(inviteStatus({...base,expires_at:'2026-11-01'},now),'Expirado');});
test('convite contém cadastro, instalação iPhone e Android e retorno sem reutilizar convite',()=>{const text=invitationText('Exemplo da casa','Familiar','https://example.invalid/','https://example.invalid/instalar.html','CODIGO');for(const item of ['Familiar','Safari','Compartilhar','Adicionar à Tela de Início','Android','Chrome','Vincular meu acesso','convite não é necessário a cada acesso','30 dias'])assert.ok(text.includes(item),item);assert.ok(text.includes('CODIGO'));});
test('link individual preenche o código pelo fragmento e mantém separado o endereço compartilhável',()=>{
 const base='https://example.invalid/pontal/',code='ABCDEF12-'.repeat(8).slice(0,-1),normalized=code.toLowerCase().replaceAll('-','');
 const msg=invitationText('Exemplo','Titular',base,base+'instalar.html',code);
 const link=new URL(msg.match(/https:\/\/\S+convite\.html#\S+/)[0]);
 assert.equal(link.pathname,'/pontal/convite.html');
 assert.equal(link.search,'');
 assert.equal(codeFromInviteLink(link.hash),normalized);
 assert.equal(inviteLink('index.html',base,normalized,'primeiro-acesso'),base+'index.html#primeiro-acesso&convite='+normalized);
 assert.equal(codeFromInviteLink('#convite=invalid'),'');
 assert.equal(inviteLink('convite.html',base,'invalid'),base+'convite.html');
 assert.match(msg,/entre pelo ícone ou pelo endereço https:\/\/example\.invalid\/pontal\//);
});
test('o convite do proprietário exige uma escolha e mantém os três vínculos distintos',()=>{
 const form=householdInviteFields();
 assert.equal([...form.matchAll(/type="radio" name="relationship" value="[^"]+" required/g)].length,3);
 assert.doesNotMatch(form,/\bchecked\b/);
 assert.throws(()=>householdInviteRelationship(undefined),/Selecione o vínculo/);
 assert.throws(()=>householdInviteRelationship('outro'),/Selecione o vínculo/);
 assert.throws(()=>householdInviteRelationship('family','  '),/parentesco/);
 assert.deepEqual(householdInviteRelationship('co_owner','Sobrinho'),{label:'Coproprietário',relationship:'co_owner',kinship:''});
 assert.deepEqual(householdInviteRelationship('family',' Sobrinho '),{label:'Familiar do titular',relationship:'authorized',kinship:'Sobrinho'});
 assert.deepEqual(householdInviteRelationship('authorized','Sobrinho'),{label:'Pessoa autorizada',relationship:'authorized',kinship:''});
});
