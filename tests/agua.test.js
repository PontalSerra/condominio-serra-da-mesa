import test from 'node:test';
import assert from 'node:assert/strict';
import {consumoAgua,leituraAgua,metrosCubicos,detalheLeitura} from '../agua.js';

test('visor e volume usam o divisor do mês e distinguem zero, ausência e escala pendente',()=>{
 assert.equal(leituraAgua(12350,1000),'12.350 (12,35 m³)');
 assert.equal(leituraAgua('0',1),'0 (0 m³)');
 assert.equal(leituraAgua(null,1000),'—');
 assert.equal(leituraAgua(50,null),'50 (m³ a confirmar)');
 assert.equal(metrosCubicos(0.001,1000),0.000001);
 assert.equal(detalheLeitura({code:'water',detail:'2.35 m³; 10000 → 12350; divisor 1000'}),'2.35 m³; 10.000 (10 m³) → 12.350 (12,35 m³); divisor 1000');
});

test('consumo informa litros calculados pelo divisor confirmado, sem confundir o visor com litros',()=>{
 assert.equal(consumoAgua(4314,1000),'4.314 litros (4,314 m³)');
 assert.equal(consumoAgua(4.314,1),'4.314 litros (4,314 m³)');
 assert.equal(consumoAgua(1,1000),'1 litro (0,001 m³)');
 assert.equal(consumoAgua(0,1000),'0 litros (0 m³)');
 assert.equal(consumoAgua(31,null),'31 unidades do visor (conversão a confirmar)');
 assert.equal(consumoAgua(null,1000),'—');
});
