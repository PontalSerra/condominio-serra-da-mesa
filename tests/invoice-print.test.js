import test from 'node:test';
import assert from 'node:assert/strict';
import {invoicePrintScale} from '../invoice-print.js';

test('a fatura curta mantém o tamanho normal',()=>{
 assert.equal(invoicePrintScale(700,450,701,1027),1);
});
test('uma escala única preserva proporções e cabe nos dois eixos',()=>{
 assert.equal(invoicePrintScale(700,2054,701,1027),0.5);
 assert.equal(invoicePrintScale(1402,900,701,1027),0.5);
});
test('rejeita medidas ausentes em vez de emitir um documento vazio',()=>{
 assert.equal(invoicePrintScale(700,0,701,1027),null);
 assert.equal(invoicePrintScale(700,Infinity,701,1027),null);
});
