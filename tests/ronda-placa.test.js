import test from 'node:test';
import assert from 'node:assert/strict';
import {meterSetup} from '../ronda.js';
import {seriesDaPlaca} from '../ronda-reconhecer.js';

test('Preparação da ronda segue a ordem dos lotes, separa água e energia e exige um geral ativo',()=>{
 const feed={lots:[{id:'x',number:'18-B'},{id:'y',number:'9-A'}],meters:[]};
 const setup=()=>meterSetup(feed);
 assert.equal(setup().total,8);
 assert.equal(setup().missing[0].label,'Lote 9-A · Hidrômetro');
 feed.meters.push({kind:'water',lot_id:'y',status:'retired'});
 assert.equal(setup().missing.length,8);
 feed.meters.push({kind:'water',lot_id:'y',status:'absent'});
 assert.equal(setup().missing[0].kind,'energy');
 for(const p of setup().missing)feed.meters.push({kind:p.kind,lot_id:p.lot?.id,status:'absent'});
 assert.deepEqual(setup().missing.map(m=>m.kind),['general']);
 feed.meters.push({kind:'general',status:'active'});
 assert.deepEqual(setup().missing,[]);
});

test('Placa com série, código alfanumérico e consumo separados. Valor isolado nunca identifica o lote',()=>{
 const targets=[{serial_number:'AZ00-2345'},{serial_number:'012345'}];
 assert.deepEqual(seriesDaPlaca('Nº 012345\n00120 kWh'),['012345']);
 assert.deepEqual(seriesDaPlaca('SÉRIE: AZ00-2345\n012345 m³',targets),['AZ00-2345']);
 assert.deepEqual(seriesDaPlaca('012345\n012345 kWh\n012345 m³',targets),[]);
 assert.deepEqual(seriesDaPlaca('S/N 000040\nSERIAL 000041'),['000040','000041']);
 assert.deepEqual(seriesDaPlaca('AZ00-2345',targets),['AZ00-2345']);
 assert.deepEqual(seriesDaPlaca('AZ00-234S',targets),[]);
 assert.deepEqual(seriesDaPlaca('Nº 12345 kWh\nSERIE 12345 m³'),[]);
});
