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
