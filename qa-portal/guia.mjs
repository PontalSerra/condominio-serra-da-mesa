// Node 24. O teste não usa relógio da máquina, conta real nem acesso à rede.
import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {janela,naPiracema,disco} from '../portal/guia.js';
import {dia,hora,valor,horarioLua} from '../portal/dados.js';
import {verificarArquivo} from '../portal/midia.js';
const agora=Date.parse('2026-12-31T12:18:00-03:00');
const serie=Array.from({length:48},(_,i)=>({
 hora:new Date(Date.parse('2026-12-31T00:00:00-03:00')+i*3600000).toISOString(),vento:1,c:20,mm:null
}));
test('Hoje em Goiás exclui leituras vencidas e mostra a hora em curso',()=>{
 const {linhas,opcoes}=janela(serie,agora);
 assert.equal(opcoes.length,12);assert.equal(linhas.length,6);
 assert.equal(hora(linhas[0].t),'12:00');assert.equal(hora(linhas.at(-1).t),'17:00');
 const ultima=janela(serie,agora,false,String(opcoes.at(-1)));
 assert.equal(ultima.linhas.length,1);assert.equal(hora(ultima.atual),'23:00');
 assert.equal(janela(serie,agora,false,serie[3].hora).atual,opcoes[0]);
});
test('Amanhã muda de ano na meia-noite de Brasília e começa na hora do nascer do sol',()=>{
 const amanha=janela(serie,agora,true);
 assert.equal(amanha.diaAlvo,'2027-01-01');assert.equal(amanha.opcoes.length,24);
 assert.equal(hora(amanha.atual).slice(0,2),hora(amanha.sol.sunrise).slice(0,2));
 const antes=janela(serie,Date.parse('2027-01-01T02:59:59Z'));
 assert.equal(antes.diaAlvo,'2026-12-31');assert.equal(antes.linhas.length,1);
 const depois=janela(serie,Date.parse('2027-01-01T03:00:00Z'));
 assert.equal(depois.diaAlvo,'2027-01-01');assert.equal(hora(depois.atual),'00:00');
 assert.ok(depois.linhas.every(x=>dia(x.t)==='2027-01-01'));
});
test('Lacunas, duplicatas, hora inválida e zero real permanecem distintos',()=>{
 const incompleta=[serie[17],serie[12],serie[12],{hora:'inválida',c:28},{...serie[13],c:null}];
 const recorte=janela(incompleta,agora);
 assert.equal(recorte.opcoes.length,2);
 assert.equal(recorte.linhas[1].medida,undefined);
 assert.equal(hora(recorte.linhas[5].t),'17:00');
 assert.equal(valor(recorte.linhas[0].medida.mm,' mm'),'—');
 assert.equal(valor(0,' mm'),'0 mm');assert.equal(valor(undefined,' km/h'),'—');
 assert.deepEqual(janela([],agora).linhas,[]);assert.deepEqual(janela(incompleta,agora,true).opcoes,[]);
});
test('Fase ilustrativa, horário lunar no dia seguinte e horário nulo',()=>{
 assert.equal(disco(NaN),'');assert.equal(disco(0),'');assert.equal(disco(360),'');
 assert.notEqual(disco(90),disco(270));assert.match(disco(180),/45\.000/);
 assert.equal(horarioLua('2027-01-01T02:45Z','2026-12-31'),'23:45');
 assert.equal(horarioLua('2027-01-01T03:12Z','2026-12-31'),'00:12 de 01/01');
 assert.equal(horarioLua(null,'2026-12-31'),'sem horário');
});
test('Aviso sazonal encerra sem reuso em outra temporada',()=>{
 assert.equal(naPiracema('2026-10-31'),false);
 for(const d of ['2026-11-01','2026-12-31','2027-01-01','2027-02-28'])assert.ok(naPiracema(d));
 for(const d of ['2027-03-01','2027-11-01','2028-01-15'])assert.equal(naPiracema(d),false);
});
test('Prévia limita imagens e MP4 antes do envio',()=>{
 const MB=1024*1024;
 for(const type of ['image/jpeg','image/png','image/heic','image/heif','image/webp']){
  assert.doesNotThrow(()=>verificarArquivo({type,size:24*MB}));
  assert.throws(()=>verificarArquivo({type,size:24*MB+1}),/24 MB/);
 }
 assert.doesNotThrow(()=>verificarArquivo({type:'video/mp4',size:8*MB}));
 assert.throws(()=>verificarArquivo({type:'video/mp4',size:8*MB+1}),/8 MB/);
 assert.throws(()=>verificarArquivo({type:'video/quicktime',size:100}),/MP4/);
 assert.throws(()=>verificarArquivo({type:'image/jpeg',size:0}),/vazio/);
});
