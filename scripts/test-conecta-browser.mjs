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
  window.mockCalls=[];window.mockAllowed=true;window.mockUploads=[];const images=new Map();
  window.mockApi={rpc:async(name,args)=>{
   window.mockCalls.push({name,args});
   if(name==='pontal_conecta_pilot_enabled')return{data:window.mockAllowed};
   if(name==='pontal_conecta_read')return{data:state};
   if(name==='pontal_conecta_poll_read')return{data:[]};
   if(name==='pontal_conecta_media_list')return{data:{used_slots:images.size,photos:[...images].map(([path,x])=>({path,post_id:x.id})),expired:[]}};
   if(name==='pontal_conecta_action'&&args.p_op==='presence'){state.mine=args.p_kind;return{data:null};}
   if(name==='pontal_conecta_publish'){const id='test-'+state.posts.length;state.posts.unshift({id,name:'Vizinho teste',kind:args.p_kind,body:args.p_text,created_at:new Date().toISOString(),can_delete:true,likes:0,comments:[]});return{data:{id,paths:Array.from({length:args.p_count},(_,i)=>id+'/'+i+'.jpg')}};}
   if(name==='pontal_conecta_action'&&args.p_op==='comment'){state.posts.find(p=>p.id===args.p_id).comments.push({id:'c'+Date.now(),name:'Vizinho teste',body:args.p_text,can_delete:true});return{data:null};}
   return{data:null};
  },storage:{from:()=>({upload:async(path,blob)=>{window.mockUploads.push({size:blob.size,type:blob.type});images.set(path,{id:path.split('/')[0],url:URL.createObjectURL(blob)});return{error:null};},createSignedUrl:async path=>({data:{signedUrl:images.get(path).url}})})}};
  await import('/pontal-conecta.js');
  document.querySelector('#root').append(document.createElement('pontal-conecta'));
 });
 await page.getByRole('button',{name:'Atualizar situação'}).waitFor();
 await page.locator('pontal-conecta select').first().selectOption('here');
 await page.getByRole('button',{name:'Atualizar situação'}).click();
 await page.getByText('Atualizado.',{exact:true}).waitFor();
 await page.locator('pontal-conecta select').nth(1).selectOption('ajuda');
 await page.getByPlaceholder('O que deseja compartilhar?').fill('Preciso de gelo');
 await page.getByRole('button',{name:'Publicar',exact:true}).click();
 await page.getByText('Preciso de gelo',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Posso ajudar',exact:true}).click();
 await page.getByText('Atualizado.',{exact:true}).waitFor();
 await page.getByPlaceholder('Escreva um comentário').first().fill('Comentário digitado');
 await page.getByRole('button',{name:'Comentar',exact:true}).first().click();
 await page.getByText('Comentário digitado',{exact:true}).waitFor();
 await page.locator('pontal-conecta select').nth(1).selectOption('mural');
 await page.locator('input[type=file]').evaluate(async input=>{
  const c=document.createElement('canvas');c.width=1600;c.height=1000;const ctx=c.getContext('2d');ctx.fillStyle='#397a61';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='white';ctx.font='40px sans-serif';ctx.fillText('Foto de teste',50,90);
  const blob=await new Promise(r=>c.toBlob(r,'image/png'));const dt=new DataTransfer();dt.items.add(new File([blob],'foto.png',{type:'image/png'}));input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));
 });
 await page.getByRole('button',{name:'Publicar',exact:true}).click();
 await page.getByText('Foto compartilhada',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Ver foto',exact:true}).waitFor();
 await page.getByRole('button',{name:'Ver foto',exact:true}).click();
 await page.getByAltText('Foto da publicação').waitFor();
 const uploads=await page.evaluate(()=>window.mockUploads);assert.equal(uploads.length,1);assert.equal(uploads[0].type,'image/jpeg');assert.ok(uploads[0].size<=150000);
 const calls=await page.evaluate(()=>window.mockCalls);
 assert.ok(calls.some(c=>c.name==='pontal_conecta_action'&&c.args.p_kind==='here'));
 assert.ok(calls.some(c=>c.name==='pontal_conecta_publish'&&c.args.p_kind==='ajuda'));
 assert.ok(calls.some(c=>c.name==='pontal_conecta_action'&&c.args.p_op==='comment'&&c.args.p_text==='Posso ajudar.'));
 assert.ok(calls.some(c=>c.name==='pontal_conecta_action'&&c.args.p_text==='Comentário digitado'));
 await page.evaluate(()=>{window.mockAllowed=false;document.querySelector('pontal-conecta').remove();document.querySelector('#root').append(document.createElement('pontal-conecta'));});
 await page.waitForFunction(()=>window.mockCalls.filter(c=>c.name==='pontal_conecta_pilot_enabled').length===2);
 assert.equal(await page.locator('pontal-conecta').isVisible(),false);
 assert.deepEqual(errors,[]);
 console.log('PASS: mobile-size Chromium: presence, post, direct comment, photo-only upload and private gate (mock RPC)');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
