import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {mountCommunity} from '../comunidade.js';

test('Achados e perdidos · o formulário exige a foto ausente e mantém a anterior sem reenviá-la',async t=>{
 const jpeg='data:image/jpeg;base64,'+(await readFile(new URL('../assets/identidade/pontal-canoa.jpg',import.meta.url))).toString('base64');
 const old={id:'antigo',kind:'achado',title:'Chave',author_id:'A',author_name:'Autora',state:'aberto',version:1,starts_on:'2026-12-20',ends_on:'2026-12-20',audience:'moradores'};
 const rows=[old,{...old,id:'atual',title:'Carteira'}],writes=[];
 const sb={
  from(table){
   return {select(){return this;},order(){return this;},eq(){return this;},
    range(){assert.equal(table,'pontal_community_records');return {data:rows};},
    in(){assert.equal(table,'pontal_community_images');return {data:[{record_id:'atual',phase:'objeto',jpeg}]};}};
  },
  async rpc(name,args){assert.equal(name,'pontal_community_save');writes.push(args);return {};}
 };
 const status={},host={isConnected:true,querySelector:()=>status,querySelectorAll:()=>[]};
 const click=(community,value)=>host.onclick({target:{closest:()=>({dataset:{community},value})}});
 const original=globalThis.FormData;
 t.after(()=>{globalThis.FormData=original;});
 globalThis.FormData=class{constructor(form){return form.entries;}};
 const submit=(file=new File([],''))=>host.onsubmit({preventDefault(){},stopPropagation(){},
  target:{matches:()=>true,dataset:{},querySelectorAll:()=>[],entries:[['title','Aviso'],['objeto',file]]}});
 mountCommunity(host,{sb,user:'A',admin:false,h:x=>String(x??''),fmtDate:x=>x,initial:'achado'});
 await new Promise(resolve=>setImmediate(resolve));
 assert.match(host.innerHTML,/Ampliar a foto de Carteira/);
 for(const [action,id] of [['new',''],['edit','antigo']]){
  await click(action,id);
  assert.match(host.innerHTML,/Foto do objeto \(obrigatória\)/);
  assert.match(host.innerHTML,/name="objeto"[^>]+required/);
  await submit();assert.match(status.textContent,/Adicione uma foto/);
  await submit(new File([],'vazia.jpg'));assert.match(status.textContent,/vazia/);
  assert.equal(writes.length,0);
  await click('cancel');
 }
 await click('edit','atual');
 assert.match(host.innerHTML,/Substituir foto/);assert.doesNotMatch(host.innerHTML,/remove_photo|name="objeto"[^>]+required/);
 await submit(new File(['texto'],'arquivo.txt',{type:'text/plain'}));
 assert.match(status.textContent,/Escolha outra imagem/);assert.equal(writes.length,0);
 await submit();
 assert.deepEqual(writes,[{p_id:'atual',p_version:1,p_data:{kind:'achado',state:'aberto',title:'Aviso'}}]);
});
