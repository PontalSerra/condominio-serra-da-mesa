import test from 'node:test';
import assert from 'node:assert/strict';
import {homeFeatures,manageFeatures} from '../destaques.js';

const records=['vida','consumo'].map((destination,i)=>({id:'demo'+i,destination,starts_on:'2020-01-01',ends_on:'2099-12-31',version:1,message:'Teste '+i}));
const options={labels:{vida:'Vida no Pontal',consumo:'Consumo'},h:String,fmtDate:String,
 sb:{rpc:async(name,args)=>({data:{can_manage:true,records}})}};
const click=(host,feature,value='')=>host.onclick({target:{closest:()=>({dataset:{feature},value})}});

test('137 · abrir com destaques cadastrados, editar, cancelar e iniciar outro',async()=>{
 const host={isConnected:true};
 await manageFeatures(host,options);
 assert.match(host.innerHTML,/Novo destaque/);
 assert.equal((host.innerHTML.match(/data-feature="edit"/g)||[]).length,2);
 assert.doesNotMatch(host.innerHTML,/Onde encontrar depois|Carregando/);
 await click(host,'edit','demo1');
 assert.match(host.innerHTML,/value="consumo" selected/);
 assert.match(host.innerHTML,/data-id="demo1"/);
 await click(host,'cancel');
 await click(host,'new');
 assert.match(host.innerHTML,/value="vida" selected/);
 assert.doesNotMatch(host.innerHTML,/Teste 1/);
});

test('137 · erro de leitura permite tentar novamente sem alterar os destaques',async()=>{
 const host={isConnected:true};let reads=0;
 await manageFeatures(host,{...options,sb:{rpc:async(name,args)=>{
  assert.equal(name,'pontal_features');assert.equal(args.p_manage,true);
  return ++reads===1?{error:{message:'Conexão interrompida'}}:{data:{can_manage:true,records}};
 }}});
 assert.match(host.innerHTML,/Tentar novamente/);
 await click(host,'retry');
 assert.match(host.innerHTML,/Teste 1/);
 assert.equal(reads,2);
});
test('137 · instrução de localização no início do morador, sem botão administrativo',async()=>{
 const host={isConnected:true};
 await homeFeatures(host,{...options,available:['vida'],owner:true,canShowManager:false});
 assert.match(host.innerHTML,/Onde encontrar depois/);
 assert.doesNotMatch(host.innerHTML,/manage-features|Teste 1/);
});

import {whatsappBanner} from '../destaques.js';
import {readFile} from 'node:fs/promises';
test('138 · banner disponível por dois meses, inclusive o último dia',()=>{
 assert.equal(whatsappBanner('2026-12-12'),'');
 for(const day of ['2026-12-13','2027-01-01','2027-02-13']){
  assert.match(whatsappBanner(day),/WhatsApp oficial/);
 }
 assert.equal(whatsappBanner('2027-02-14'),'');
});
test('138 · número visível, conversa e vCard identificam a mesma Administração',async()=>{
 const html=whatsappBanner('2027-01-12');
 const number=html.match(/<strong dir="ltr">([^<]+)/)[1].replace(/\D/g,'');
 assert.equal(number,'15559174910');
 assert.ok(html.includes('href="https://wa.me/'+number+'"'));
 assert.doesNotMatch(html,/\?text=|data-action=|autorizo/i);
 const path=html.match(/href="([^"]+\.vcf)" download=/)[1];
 const vcf=await readFile(new URL('../'+path,import.meta.url),'utf8');
 assert.ok(vcf.includes('TEL;TYPE=CELL,VOICE:+'+number+'\r\n'));
 assert.ok(vcf.includes('FN:Pontal da Serra - Administração\r\n'));
 assert.ok(vcf.endsWith('END:VCARD\r\n'));
});
test('138 · pausa oculta o banner e mantém os demais destaques',async t=>{
 t.mock.timers.enable({apis:['Date'],now:Date.parse('2027-01-12T12:00:00Z')});
 const host={isConnected:true},sb={rpc:async()=>({error:{message:'offline'}})};
 await assert.rejects(homeFeatures(host,{...options,sb}),/offline/);
 assert.equal(host.innerHTML,'');
 await homeFeatures(host,{...options,available:['vida'],owner:true,canShowManager:true});
 assert.match(host.innerHTML,/Teste 0/);
 assert.match(host.innerHTML,/manage-features/);
 assert.doesNotMatch(host.innerHTML,/WhatsApp oficial|Salvar contato|wa[.]me/);
});

test('180 · mapa selecionável e editável no gerenciador',async()=>{
 const map={...records[0],id:'mapa',destination:'mapalotes'};
 const opts={...options,labels:{...options.labels,mapalotes:'Mapa dos lotes'},sb:{rpc:async()=>({data:{can_manage:true,records:[map]}})}};
 const host={isConnected:true};
 await manageFeatures(host,opts);
 await click(host,'new');
 assert.match(host.innerHTML,/value="mapalotes"\s*>Mapa dos lotes<\/option>/);
 await click(host,'edit','mapa');
 assert.match(host.innerHTML,/value="mapalotes" selected>Mapa dos lotes<\/option>/);
});
test('180 · atalho direto para o mapa e caminho permanente para morador e convidado',async()=>{
 const map={...records[0],id:'mapa',destination:'mapalotes'};
 const opts={...options,labels:{...options.labels,mapalotes:'Mapa dos lotes'},sb:{rpc:async()=>({data:{can_manage:false,records:[map]}})}};
 const host={isConnected:true};
 await homeFeatures(host,{...opts,available:['mapalotes'],owner:true,canShowManager:false});
 assert.match(host.innerHTML,/data-action="nav" data-id="mapalotes">Abrir Mapa dos lotes/);
 assert.match(host.innerHTML,/Mais › Vida no Pontal › Mapa dos lotes/);
 assert.doesNotMatch(host.innerHTML,/manage-features/);
 await homeFeatures(host,{...opts,available:['vida'],owner:true,canShowManager:false});
 assert.equal(host.innerHTML,'');
});
test('180 · rota comunitária existente e destino aceito pelo banco',async()=>{
 const migration=await readFile(new URL('../supabase/migrations/20261221230000_destaque_mapa_lotes.sql',import.meta.url),'utf8');
 const app=await readFile(new URL('../app.js',import.meta.url),'utf8');
 const experience=await readFile(new URL('../experiencia.js',import.meta.url),'utf8');
 assert.match(migration,/CHECK \(destination IN \([^;]*'mapalotes'\)\)/);
 assert.match(experience,/mapalotes:'Mapa dos lotes'/);
 assert.match(app,/case 'mapalotes':return /);
 assert.match(app,/if\(mapHost&&active==='mapalotes'\)mapHost\.mapReady=showCommunityLotMap\(mapHost\)/);
 assert.match(app,/navItems\(\)\.map\(\(\[id\]\)=>id\)\.filter\(id=>!restricted\(id\)\)/);
});
