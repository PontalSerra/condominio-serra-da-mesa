import test from 'node:test';
import assert from 'node:assert/strict';
import {leituraAgua,metrosCubicos,detalheLeitura} from '../agua.js';

test('visor e volume usam o divisor do mês e distinguem zero, ausência e escala pendente',()=>{
 assert.equal(leituraAgua(12350,1000),'12.350 (12,35 m³)');
 assert.equal(leituraAgua('0',1),'0 (0 m³)');
 assert.equal(leituraAgua(null,1000),'—');
 assert.equal(leituraAgua(50,null),'50 (m³ a confirmar)');
 assert.equal(metrosCubicos(0.001,1000),0.000001);
 assert.equal(detalheLeitura({code:'water',detail:'2.35 m³; 10000 → 12350; divisor 1000'}),'2.35 m³; 10.000 (10 m³) → 12.350 (12,35 m³); divisor 1000');
});
