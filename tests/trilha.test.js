import test from 'node:test';
import assert from 'node:assert/strict';
import {acceptFix,metres,trackLength,segments,chart} from '../trilha-mapa.js';
import {navigationForm} from '../navegacao.js';
const point=(t,x,s=0)=>[t,0,x,5,s];

test('199 · distância, precisão, posição antiga, teletransporte e oscilação parado',()=>{
 const first=point(100000,0);
 const measure=(t,x,accuracy=5,now=t)=>acceptFix({timestamp:t,coords:{latitude:0,longitude:x,accuracy}},[first],false,now);
 assert.ok(Math.abs(metres(first,point(110000,.001))-111.195)<.01);
 assert.equal(measure(101000,0).point,undefined);
 assert.ok(measure(102000,.1).error);
 assert.ok(measure(102000,0,41).error);
 assert.ok(measure(102000,.0001,5,140000).error);
 assert.ok(measure(102000,NaN).error);
 assert.equal(measure(150000,.002).point[4],1);
 assert.equal(measure(150000,.002).delta,0);
 assert.ok(measure(104000,.0001).delta>10);
});
test('199 · a volta inverte a ordem dentro de cada trecho sem criar atalhos',()=>{
 const a=point(1000,0),b=point(9000,.001),c=point(14000,.008,1),d=point(18000,.009,1),e=point(74000,.011,1);
 const pts=[a,b,c,d,e];
 assert.deepEqual(segments(pts,true),[[e],[d,c],[b,a]]);
 assert.ok(Math.abs(trackLength(pts)-222.39)<.02);
 assert.deepEqual(pts,[a,b,c,d,e]);
 const svg=chart({points:pts,turn:4});
 assert.match(svg,/rotate\(180\)/);
 assert.doesNotMatch(svg,/NaN|Infinity|https?:/);
 assert.match(chart({reference:pts,pin:d}),/--pin/);
 assert.doesNotMatch(chart({reference:pts}),/NaN|Infinity/);
});
test('199 · GPS e compartilhamento começam desligados mesmo com destinatários disponíveis',()=>{
 const form=navigationForm([{name:'Exemplo',id:'abc'}],{h:s=>s});
 assert.match(form,/name="gps" type="checkbox">/);
 assert.match(form,/data-gps-options hidden/);
 assert.match(form,/name="gpsMode">\s*<option value="private">Somente eu/);
 assert.doesNotMatch(form,/checked|selected/);
});
