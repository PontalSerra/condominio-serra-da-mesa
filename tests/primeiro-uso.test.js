import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {matches,lotQuery,labels} from '../experiencia.js';
import {lotGroups,findMapGroups} from '../mapa-lotes.js';
import {selectedPayment} from '../cobrancas-individuais.js';
import {identityForm} from '../cadastro-pessoal.js';
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
test('gravar os dados não antecipa a conclusão',()=>{
 assert.doesNotMatch(app,/Cadastro concluído|Concluir cadastro|para concluir\.'/i);
 assert.match(app,/ranchRequired\?'Gravar':'Salvar'/);
 assert.match(identityForm('Gravar'),/>Gravar<\/button>/);
 assert.match(app,/data-action="finish-setup">Concluir/);
});
test('frases, números e palavras inteiras na busca compartilhada',()=>{
 for(const [id,term] of [['mapalotes','onde fica o lote?'],['mapalotes','lote 4'],['documentos','ata'],['achado','perdi a chave'],['instalar','instalar'],['faturas','pagar duas faturas'],['consumo','conta de luz'],['pagamentos','já paguei']]){
  assert.ok(matches(id,labels[id]||id,term),term);
 }
 assert.equal(matches('aniversarios',labels.aniversarios,'ata'),false);
 assert.equal(lotQuery('Lote 9-A'),'9A');
 assert.equal(lotQuery('lote 18 b'),'18B');
 assert.equal(matches('adminpix','Faturas e Pix','pix',{admin:true}),true);
});
test('busca respeita unificação e subdivisão e não vasculha dados internos',()=>{
 const lots=[{number:'4',map_group:'a',people:[{ranch:'Rancho Azul',name:'João',cpf:'privado'}]},{number:'5',map_group:'a'},{number:'9-A',map_group:'b'},{number:'9-B',map_group:'c'},{number:'14'}];
 const groups=lotGroups(lots,{4:[],5:[],9:[],14:[]});
 const find=q=>findMapGroups(groups,l=>l.people||[],q).map(g=>g.key);
 for(const query of ['4','5','azul','Joao'])assert.deepEqual(find(query),['4']);
 assert.deepEqual(find('9B'),['9']);assert.deepEqual(find('9-A'),['9']);assert.deepEqual(find('9C'),[]);
 assert.deepEqual(find('privado'),[]);assert.deepEqual(find('21'),[]);
});
test('somar saldos, retirar um mês e recusar uma fatura liquidada',()=>{
 const rows=[{id:'a',remaining:246},{id:'b',remaining:286},{id:'c',remaining:0}];
 assert.equal(selectedPayment(rows,['a','b']).amount,532);
 assert.equal(selectedPayment(rows,['b']).amount,286);
 assert.throws(()=>selectedPayment(rows,['c']));
 assert.doesNotMatch(app,/Copiar \/ enviar Pix|Gerar Pix somente desta fatura/);
});
