import test from 'node:test';
import assert from 'node:assert/strict';
import {leaveHint} from '../saida.js';

test('a orientação de saída usa o gesto ou controle adequado ao aparelho',()=>{
 for(const [ua,touch] of [['iPhone',5],['iPad',5],['Macintosh',5]]){
  assert.match(leaveHint(ua,touch,true),/borda inferior/);
 }
 assert.match(leaveHint('Android',5,true),/Início/);
 assert.match(leaveHint('Macintosh',0,false),/aba/);
 assert.match(leaveHint('Windows',0,true),/janela/);
});
