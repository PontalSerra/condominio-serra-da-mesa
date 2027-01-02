import test from 'node:test';
import assert from 'node:assert/strict';
import {aim,compassOf,courseOf,heightOf,inMap,label,project,recent,ridge,sites} from '../proa-relevo.js';

test('205 · projeção das quatro vistas, direção e limite do recorte do lago',()=>{
 const geo=[[-14.29584392,-48.2772462],[-14.29024438,-48.27731362],[-14.28279587,-48.28157127],[-14.29478128,-48.26336497]];
 geo.forEach((p,i)=>{
  const [x,y]=project(...p);
  assert.ok(Math.hypot(x-sites[i][0],y-sites[i][1])<1);
  assert.ok(inMap([x,y]));
  assert.equal(label(aim(sites[i],ridge)),['277° O','224° SO','183° S','268° O'][i]);
 });
 for(const site of [[3501,0],[0,-1401],[0,4001],[-3501,0],project(0,0),[NaN,NaN]])assert.ok(!inMap(site));
 assert.equal(label(359.9),'0° N');
 assert.equal(heightOf(0),440);
 assert.equal(heightOf(188),563);
});
test('205 · o movimento, a bússola absoluta e a direção escolhida têm fontes diferentes',()=>{
 for(const heading of [null,NaN,Infinity,-1,360])assert.equal(courseOf({speed:4,heading}),null);
 assert.equal(courseOf({heading:0,speed:0}),null);
 assert.equal(courseOf({heading:0,speed:4}),0);
 assert.equal(compassOf({alpha:50,absolute:false}),null);
 assert.equal(compassOf({webkitCompassHeading:120,webkitCompassAccuracy:-1}),null);
 assert.equal(compassOf({webkitCompassHeading:120,webkitCompassAccuracy:30}),null);
 assert.equal(compassOf({webkitCompassHeading:120,webkitCompassAccuracy:5,beta:83}),null);
 assert.equal(Math.round(compassOf({webkitCompassHeading:300,webkitCompassAccuracy:4})),278);
 assert.equal(Math.round(compassOf({alpha:60,absolute:true})),278);
 const t=Date.now();
 for(const p of [[t-22000,0,0,5],[t+5000,0,0,5],[t,0,0,41],[t,NaN,1,2],null])assert.ok(!recent(p,t));
 assert.ok(recent([t,-14.3,-48.27,8],t));
});
