import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

test('126 · a tela inicial separa o trabalho da administração dos pedidos aos moradores',async()=>{
 const source=await readFile(new URL('../app.js',import.meta.url),'utf8');
 const fn=source.slice(source.indexOf('async function mountRegistrationReview'),source.indexOf('function profileAddressText'));
 const node=()=>({isConnected:true,children:[],replaceChildren(){this.children=[];},append(child){this.children.push(child);}});
 const host=node(),data={total:11,waiting:11,missing:5,corrected:0};
 const mount=vm.runInNewContext(fn+';mountRegistrationReview',{adminAllowed:()=>true,workingProfile:null,DEMO:false,remoteUser:{id:'admin'},assertAdmin(){},document:{createElement:node},sb:{rpc:async()=>({data})}});
 const lines=()=>host.children.map(row=>row.children[0].textContent);
 await mount(host);
 assert.deepEqual(lines(),['Nenhum cadastro para conferir agora.','Aguardando correção (11)','5 cadastros sem identidade anexada.']);
 Object.assign(data,{waiting:10,corrected:1});
 await mount(host);
 assert.deepEqual(lines().slice(0,3),['Conferir cadastros (1)','1 correção recebida.','Aguardando correção (10)']);
 Object.assign(data,{total:10,corrected:0});
 await mount(host);
 assert.ok(!lines().some(label=>label.startsWith('Conferir cadastros')));
 Object.assign(data,{total:0,waiting:0,missing:0});
 await mount(host);
 assert.equal(host.hidden,true);
 assert.deepEqual(lines(),[]);
});
