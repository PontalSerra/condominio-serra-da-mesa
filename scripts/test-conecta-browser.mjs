// Browser smoke test with synthetic images and no production access.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
const root=new URL('../',import.meta.url);
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><meta name="viewport" content="width=device-width"><div id="root"></div>');return;}
  if(path==='/eleicoes-oficiais-acesso.js'){
   res.setHeader('Content-Type','text/javascript');res.end('export async function electionClient(){return window.mockApi}');return;
  }
  if(!['/otimizar-imagens.js','/pontal-conecta.js'].includes(path)){res.writeHead(404).end();return;}
  res.setHeader('Content-Type','text/javascript');res.end(await readFile(new URL(path.slice(1),root)));
 }catch{res.writeHead(500).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:2,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+server.address().port);
 const image=await page.evaluate(async()=>{
  const {optimizeImage}=await import('/otimizar-imagens.js');
  const canvas=document.createElement('canvas');canvas.width=2800;canvas.height=2100;
  const ctx=canvas.getContext('2d'),data=ctx.createImageData(canvas.width,canvas.height);
  let seed=42;for(let i=0;i<data.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data.data[i]=seed&255;data.data[i+1]=(seed>>>8)&255;data.data[i+2]=(seed>>>16)&255;data.data[i+3]=255;}
  ctx.putImageData(data,0,0);
  const blob=await new Promise(r=>canvas.toBlob(r,'image/png')),original=new File([blob],'foto.png',{type:'image/png'});
  const small=await optimizeImage(original,{social:true});
  const img=await createImageBitmap(small);
  const evidence=await optimizeImage(original);const e=await createImageBitmap(evidence);
  return {original:original.size,small:small.size,type:small.type,w:img.width,h:img.height,ew:e.width,eh:e.height,evidence:evidence.size};
 });
 assert.ok(image.small<=150000);assert.equal(image.type,'image/jpeg');assert.ok(Math.max(image.w,image.h)<=1280);assert.ok(Math.abs(image.w/image.h-4/3)<.01);
 assert.equal(image.ew,2800);assert.equal(image.eh,2100);
 console.log('PASS: real canvas JPEG compression, dimensions, aspect ratio, evidence dimensions',image);
 await page.evaluate(async()=>{
  window.PONTAL_CONFIG={supabaseUrl:'https://mock.invalid'};
  const state={can_publish:true,mine:null,presence:[],posts:[]};
  window.mockCalls=[];const files=new Map(),photos=[];let seq=0;
  window.mockApi={storage:{from:()=>({upload:async(path,file)=>{window.mockCalls.push({name:'upload',size:file.size});files.set(path,file);return{error:null}},download:async path=>{window.mockCalls.push({name:'download',path});return{data:files.get(path),error:null}}})},rpc:async(name,args)=>{
   window.mockCalls.push({name,args});
   if(name==='pontal_conecta_read')return{data:state};
   if(name==='pontal_conecta_poll_read')return{data:[]};
   if(name==='pontal_conecta_media_list')return{data:{used_slots:photos.length,photos,expired:[]}};
   if(name==='pontal_conecta_action'&&args.p_op==='presence'){state.mine=args.p_kind;state.presence=args.p_kind==='none'?[]:[{status:args.p_kind,name:'Morador de teste',lots:['4','5'],updated_at:new Date().toISOString()}];return{data:null};}
   if(name==='pontal_conecta_publish'){const id='test'+(++seq);const paths=Array.from({length:args.p_count},(_,i)=>id+'/'+i+'.jpg');for(const path of paths)photos.push({post_id:id,path});state.posts.unshift({id,name:'Vizinho teste',kind:args.p_kind,body:args.p_text,created_at:new Date().toISOString(),can_delete:true,likes:0,comments:[]});return{data:{id,paths}};}
   return{data:null};
  }};
  await import('/pontal-conecta.js');
  document.querySelector('#root').append(document.createElement('pontal-conecta'));
 });
 await page.getByRole('button',{name:'🟢 Estou no Pontal'}).click();
 await page.getByText('Atualizado.',{exact:true}).waitFor();
 const groups=page.locator('.resident-count');
 await groups.nth(0).click();
 assert.match(await page.locator('.resident-names').innerText(),/Morador de teste/);
 await page.getByRole('button',{name:'🔵 Estou indo para o Pontal'}).click();
 await page.getByText('Atualizado.',{exact:true}).waitFor();
 assert.equal(await groups.nth(0).locator('strong').innerText(),'0');
 await groups.nth(1).click();
 assert.match(await page.locator('.resident-names').innerText(),/Morador de teste/);
 await groups.nth(2).click();
 assert.match(await page.locator('.resident-names').innerText(),/Ninguém/);
 await page.locator('pontal-conecta select').first().selectOption('ajuda');
 await page.getByPlaceholder('O que deseja compartilhar? (legenda opcional para fotos)').fill('Preciso de gelo');
 await page.getByRole('button',{name:'Publicar',exact:true}).click();
 await page.getByText('Preciso de gelo',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Posso ajudar',exact:true}).click();
 await page.getByText('Atualizado.',{exact:true}).waitFor();
 await page.getByPlaceholder('Escreva um comentário').fill('Comentário de teste');
 await page.getByRole('button',{name:'Enviar comentário'}).click();
 await page.getByText('Comentário enviado.',{exact:true}).waitFor();
 await page.locator('pontal-conecta select').first().selectOption('mural');
 await page.locator('pontal-conecta input[type=file]').setInputFiles({name:'test.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2xkAAAAASUVORK5CYII=','base64')});
 await page.getByRole('button',{name:'Publicar',exact:true}).click();
 await page.getByText('Publicação enviada com sucesso.',{exact:true}).waitFor();
 const photo=page.getByRole('button',{name:'Ampliar foto'});await page.locator('pontal-conecta article[data-kind=mural]').scrollIntoViewIfNeeded();await photo.waitFor();await photo.click();await page.getByAltText('Foto ampliada').waitFor();await page.getByRole('button',{name:'Fechar foto'}).click();
 const economy=page.getByRole('checkbox',{name:/Economia de internet/});await economy.check();await page.getByRole('button',{name:'Ver foto',exact:true}).waitFor();await page.getByRole('button',{name:'Ver foto',exact:true}).click();await photo.waitFor();
 const calls=await page.evaluate(()=>window.mockCalls);
 assert.ok(calls.some(c=>c.name==='pontal_conecta_action'&&c.args.p_kind==='here'));
 assert.ok(calls.some(c=>c.name==='pontal_conecta_publish'&&c.args.p_kind==='ajuda'));
 assert.ok(calls.some(c=>c.name==='pontal_conecta_action'&&c.args.p_op==='comment'&&c.args.p_text==='Posso ajudar.'));
 assert.ok(calls.some(c=>c.name==='pontal_conecta_action'&&c.args.p_text==='Comentário de teste'));assert.ok(calls.some(c=>c.name==='upload'&&c.size<=150000));assert.ok(calls.some(c=>c.name==='pontal_conecta_publish'&&c.args.p_text==='📷'&&c.args.p_count===1));
 assert.equal(calls.filter(c=>c.name==='download').length,1);assert.deepEqual(errors,[]);
 console.log('PASS: mobile-size Chromium UI presence, post, help action, no browser errors (mock RPC)');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
