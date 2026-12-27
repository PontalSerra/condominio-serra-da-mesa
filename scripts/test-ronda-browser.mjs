// Somente servidor local, câmera sintética e dados fictícios.
import {readFile} from 'node:fs/promises';
import http from 'node:http';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import QRCode from 'qrcode';
const code='R-TESTE-999';
const qr=await QRCode.toDataURL(code,{width:400,margin:4,color:{dark:'#111111',light:'#efefef'}});
const root=new URL('../',import.meta.url);
const server=http.createServer(async(req,res)=>{
 try {
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(pathname==='/ronda-reconhecer.js'){
   res.setHeader('Content-Type','text/javascript');
   return res.end('export function prepararLeitor(){window.prepared=true;return true} export async function detectarSeries(blob,targets){return targets.length&&blob.size?window.scanCodes:[];}');
  }
  if(pathname==='/'){res.setHeader('Content-Type','text/html');return res.end('<meta charset="utf-8"><link rel="stylesheet" href="/style.css"><main></main>');}
  const file=new URL(pathname.slice(1),root);
  if(!file.href.startsWith(root.href)||!/[.](js|css|woff2)$/.test(pathname))throw Error();
  res.setHeader('Content-Type',pathname.endsWith('.css')?'text/css':pathname.endsWith('.js')?'text/javascript':'font/woff2');
  const body=await readFile(file);
  res.write(body);
  if(pathname==='/style.css'&&process.env.RONDA_EXTRA_CSS)res.write(await readFile(process.env.RONDA_EXTRA_CSS));
  res.end();
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port;
const b=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox']});
try {
 const ctx=await b.newContext({viewport:{width:390,height:844},timezoneId:'America/Sao_Paulo',serviceWorkers:'block'});
 await ctx.route('**/*',r=>r.request().url().startsWith(url+'/')?r.continue():r.abort());
 const p=await ctx.newPage(),errors=[];
 p.setDefaultTimeout(7000);p.on('pageerror',e=>errors.push(e.message));const dialogs=[];let rejectNext=false;p.on('dialog',d=>{dialogs.push(d.message());if(rejectNext){rejectNext=false;return d.dismiss();}return d.accept();});
 await p.goto(url);
 await p.evaluate(async({qr,code})=>{
  const r=await import('/ronda.js');
  const db=await import('/ronda-local.js');
  const img=new Image();img.src=qr;await img.decode();
  const canvas=document.createElement('canvas');canvas.width=720;canvas.height=540;
  const g=canvas.getContext('2d');
  g.fillStyle='#ddd';g.fillRect(0,0,720,540);
  setInterval(()=>{
   if(!window.noTag)return g.drawImage(img,160,70,400,400);
   g.fillStyle='#ddd';g.fillRect(0,0,720,540);g.fillStyle='#111';g.font='bold 50px Arial';
   g.fillText('MEDIDOR DE ENERGIA',90,155);
   g.font='bold 76px monospace';g.fillText('000000 kWh',100,290);
   g.font='bold 52px Arial';g.fillText('SÉRIE ABC-0009',110,390);
   for(let x=130;x<580;x+=13)g.fillRect(x,200,4,12);
  },80);
  navigator.mediaDevices.getUserMedia=async()=>canvas.captureStream(12);
  const user='caseiro-ficticio',period='2027-01';
  const target={meter_id:'a',lot_number:'999',kind:'water',label:'Lote 999 · Água',code};
  const other={meter_id:'e',lot_number:'9-A',kind:'energy',label:'Lote 9-A · Energia',code:'ETIQ-029',photo:{received_at:new Date().toISOString()}};
  const calls={checks:0,uploads:0,confirms:0,feeds:0,learn:0};
  let learned='';
  let same=true,failOnce=true;
  const sb={
   auth:{getUser:async()=>({data:{user:{id:same?user:'outra-conta'}}})},
   rpc:async(fn,args)=>{
    if(!navigator.onLine)throw Error('RPC sem internet');
    if(fn==='pontal_ronda_collection_feed'||fn==='pontal_ronda_feed'){
     calls.feeds++;
     return {data:{period,round:true,targets:[{...target},{...other}]}};
    }
    if(fn==='pontal_ronda_meter_ids')return {data:[{meter_id:'a',serial_number:learned},{meter_id:'e',serial_number:'EEE-029'}]};
    if(fn==='pontal_ronda_learn_meter'){
     calls.learn++;
     if(!target.photo?.received_at||!args.p_photo||args.p_meter!=='a'||args.p_serial!=='ABC-123'||args.p_period!==period)throw Error('Cadastro inesperado');
     if(calls.learn===1)return {error:{message:'Falha temporária'}};
     learned=args.p_serial;
     return {data:{meter_id:'a',serial_number:learned}};
    }
    if(fn==='pontal_ronda_receive'){
     if(args.p_meter!==target.meter_id||args.p_period!==period)throw Error('Medidor incorreto');
     if(args.p_confirm){
      calls.confirms++;
      target.photo={received_at:new Date().toISOString()};
      if(failOnce){failOnce=false;return {error:{message:'Resposta perdida depois de confirmar'}};}
     }else calls.checks++;
     return {data:{received:!!target.photo,path:args.p_id}};
    }
    throw Error('RPC não permitida');
   },
   storage:{from:bucket=>({upload:async(path,data,options)=>{
     if(!navigator.onLine||bucket!=='ronda-medidores'||options.upsert!==false||data.type!=='image/jpeg'||data.size<1000)throw Error('Upload inválido');
     calls.uploads++;return {};
   }})}
  };
  const mount=async(offline=null)=>{
   document.body.innerHTML='<main></main>';
   await r.mountCollector(document.querySelector('main'),{sb,user,access:{},offline,onLogout:()=>{}});
  };
  window.fixture={calls,setUser:v=>same=v,queue:()=>db.queueGet(user,period),restore:async()=>mount(await r.currentOfflineRoute())};
  await mount();
 },{qr,code});
 await p.waitForFunction(()=>window.fixture.calls.feeds===2&&window.prepared);
 await p.getByText(/Leitor de séries preparado/).waitFor();
 await p.locator('.round-settings summary').click();
 for(const [i,width] of [320,360,390,430,768,1366].entries()){
  await p.setViewportSize({width,height:844});
  for(const size of ['normal','grande','maior']){
   await p.evaluate(([size,i])=>{
    document.documentElement.dataset.texto=size;
    document.documentElement.dataset.theme=['sun','dark','light','garden'][i%4];
   },[size,i]);
   const fits=await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&
    [...document.querySelectorAll('button,select,summary')].filter(el=>el.getClientRects().length).every(el=>{
     const r=el.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1&&r.height>=43;
    }));
   assert.ok(fits,'Ronda em '+width+' com texto '+size);
  }
 }
 await p.setViewportSize({width:390,height:844});
 await p.evaluate(()=>{document.documentElement.dataset.texto='normal';document.documentElement.dataset.theme='sun';});
 await p.locator('.round-settings summary').click();
 await ctx.setOffline(true);
 await p.getByText('Sem internet',{exact:true}).waitFor();
 if(process.env.RONDA_SHOT)await p.screenshot({path:process.env.RONDA_SHOT});
 // O QR aponta para água no lote 999. A série pertence à energia de outro lote.
 await p.evaluate(()=>window.scanCodes=['EEE-029']);
 await p.locator('[data-ronda=camera]').click();
 await p.locator('.ronda-shot:not([disabled])').click();
 await p.getByText(/indicam medidores diferentes/).waitFor();
 assert.equal(await p.locator('[data-match] form').count(),0);
 await p.locator('[data-ronda=discardphoto]').click();
 await p.evaluate(()=>window.scanCodes=['ABC-123']);
 await p.locator('[data-ronda=camera]').click();
 await p.locator('.ronda-shot:not([disabled])').click();
 const series=p.locator('input[name=serial]');await series.waitFor();
 assert.equal(await series.inputValue(),'ABC-123');
 await p.getByText('Lote 999 · Hidrômetro',{exact:true}).waitFor();
 if(process.env.SERIE_SHOT)await p.screenshot({path:process.env.SERIE_SHOT,fullPage:true});
 for(const width of [320,360,390,430,768,1366]){
  await p.setViewportSize({width,height:844});
  for(const size of ['normal','grande','maior']){
   await p.evaluate(value=>document.documentElement.dataset.texto=value,size);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&
     [...document.querySelectorAll('button,input')].every(el=>el.getBoundingClientRect().right<=innerWidth+1)),'Prévia da série '+width+' '+size);
  }
 }
 await p.setViewportSize({width:390,height:844});
 await p.evaluate(()=>document.documentElement.dataset.texto='normal');
 await series.fill('EEE-029');
 await p.getByRole('button',{name:'Confirmar foto e série'}).click();
 await p.getByText(/já pertence a outro medidor/).waitFor();
 await series.fill('abc-123');
 await p.getByRole('button',{name:'Confirmar foto e série'}).click();
 await p.getByText('Envio pendente',{exact:true}).waitFor();
 assert.equal(await p.evaluate(async()=>(await fixture.queue())[0].learnSeries),'ABC-123');
 assert.equal(await p.evaluate(async()=>(await fixture.queue()).length),1);
 assert.equal(await p.evaluate(()=>fixture.calls.uploads),0);
 await p.evaluate(()=>fixture.restore());
 await p.getByText('Envio pendente',{exact:true}).waitFor();
 assert.equal(await p.locator('[data-ronda=camera]').count(),0);
 await p.evaluate(()=>fixture.setUser(false));await ctx.setOffline(false);
 await p.getByText(/mesma conta/).waitFor();
 assert.equal(await p.evaluate(()=>fixture.calls.uploads),0);
 await ctx.setOffline(true);await p.getByText('Sem internet',{exact:true}).waitFor();
 await p.evaluate(()=>fixture.setUser(true));await ctx.setOffline(false);
 await p.getByText('Resposta perdida depois de confirmar').waitFor();
 assert.equal(await p.evaluate(async()=>(await fixture.queue()).length),1);
 await p.getByRole('button',{name:'Tentar enviar de novo'}).click();
 await p.getByRole('button',{name:'Tentar salvar a série'}).waitFor();
 assert.deepEqual(await p.evaluate(async()=>{const [q]=await fixture.queue();return [q.learnOnly,!!q.blob,fixture.calls.learn];}),[true,false,1]);
 await p.getByRole('button',{name:'Tentar salvar a série'}).click();
 await p.getByText('Ronda enviada',{exact:true}).waitFor();
 assert.equal(await p.evaluate(()=>fixture.calls.learn),2);
 assert.equal(await p.evaluate(async()=>(await (await import('/ronda.js')).currentOfflineRoute()).targets[0].serial_number),'ABC-123');
 const state=await p.evaluate(async()=>[fixture.calls.uploads,fixture.calls.confirms,(await fixture.queue()).length]);
 assert.deepEqual(state,[1,1,0]);
 // Uma nova rota fictícia, com a mesma câmera, para o caso de etiqueta ilegível.
 await ctx.setOffline(true);
 await p.evaluate(async()=>{
  const {mountCollector}=await import('/ronda.js');
  const user='outro-caseiro-ficticio',period='2027-02';
  window.scanCodes=[];
  document.body.innerHTML='<main></main>';
  await mountCollector(document.querySelector('main'),{sb:{},user,offline:{user,period,
    targets:[{meter_id:'b',kind:'energy',label:'Lote 999 · Energia',lot_number:'999',code:'E-999',serial_number:''}]}});
 });
 await p.locator('[data-ronda=unidentified]').click();
 await p.locator('.ronda-shot:not([disabled])').click();
 await p.locator('[data-first-meter]').waitFor();
 await p.getByRole('button',{name:'Identificar depois'}).click();
 await p.locator('[data-ronda=identify]').click();
 await p.locator('.round-tag-entry summary').click();
 await p.locator('[name=code]').fill('inexistente');
 await p.getByRole('button',{name:'Conferir etiqueta'}).click();
 await p.getByText(/Código desconhecido/).waitFor();
 await p.locator('[name=code]').fill('E-999');
 await p.evaluate(()=>window.dispatchEvent(new Event('offline')));
 assert.equal(await p.locator('[name=code]').inputValue(),'E-999');
 await p.getByRole('button',{name:'Conferir etiqueta'}).click();
 await p.getByRole('button',{name:'Usar só a etiqueta'}).click();
 await p.getByText('Envio pendente',{exact:true}).waitFor();
 assert.equal(await p.evaluate(async()=>{
  const {queueGet}=await import('/ronda-local.js');
  const queue=await queueGet('outro-caseiro-ficticio','2027-02');
  return queue.length===1&&!queue[0].unknown&&queue[0].meter==='b';
 }),true);
 // Uma foto sem QR no mês seguinte sugere o lote, mas só vincula após a confirmação.
 await p.evaluate(async()=>{
  const {mountCollector}=await import('/ronda.js');
  const user='caseiro-ficticio',period='2027-02';
  window.scanCodes=['abc-123'];
  document.body.innerHTML='<main></main>';
  await mountCollector(document.querySelector('main'),{sb:{},user,offline:{user,period,
    targets:[{meter_id:'a',kind:'water',label:'Lote 999 · Água',lot_number:'999',code:'R-TESTE-999',serial_number:'ABC-123'}]}});
 });
 await p.locator('[data-ronda=unidentified]').click();
 await p.locator('.ronda-shot:not([disabled])').click();
 await p.getByText(/reconhecido pela série/).waitFor();
 const getNext=()=>p.evaluate(async()=>{
  const {queueGet}=await import('/ronda-local.js');
  const [q]=await queueGet('caseiro-ficticio','2027-02');return [q.unknown,q.meter];
 });
 assert.deepEqual(await getNext(),[true,null]);
 await p.getByRole('button',{name:'Confirmar medidor'}).click();
 await p.getByText('Envio pendente',{exact:true}).waitFor();
 assert.deepEqual(await getNext(),[false,'a']);
 // Primeiro cadastro sem QR. Não misturar medidor comum, ausente, recebido, com série ou sem autorização.
 await p.evaluate(async()=>{
  const {mountCollector}=await import('/ronda.js');
  const user='caseiro-primeira-foto',period='2027-03';
  window.noTag=true;
  window.scanCodes=[];
  document.body.innerHTML='<main></main>';
  const meter={kind:'energy',label:'Energia',lot_number:'9-B',code:'Q-009B',serial_number:'',meter_id:'e9'};
  const targets=[meter,{...meter,kind:'water',code:'Q-009H',meter_id:'w9',label:'Água'},
   {...meter,lot_number:'4',code:'Q-004',meter_id:'antigo',serial_number:'EX-8888'},
   {...meter,lot_number:'5',code:'Q-005',meter_id:'fora',serial_number:undefined},
   {...meter,lot_number:'6',code:'Q-006',meter_id:'ausente',absence_reason:'sem relógio'},
   {...meter,lot_number:'7',code:'Q-007',meter_id:'feito',photo:{received_at:'hoje'}},
   {kind:'general',code:'geral',meter_id:'g',label:'Relógio geral',serial_number:''}];
  await mountCollector(document.querySelector('main'),{sb:{},user,offline:{user,period,targets}});
 });
 const firstQueue=()=>p.evaluate(async()=>{
  const {queueGet}=await import('/ronda-local.js');
  const rows=await queueGet('caseiro-primeira-foto','2027-03');
  return rows.map(q=>[q.unknown,q.meter,q.learnSeries||'']);
 });
 await p.locator('[data-ronda=unidentified]').click();
 await p.locator('.ronda-shot:not([disabled])').click();
 await p.getByText('Digitar série já cadastrada',{exact:true}).waitFor();
 assert.doesNotMatch(await p.locator('[data-match]').innerHTML(),/EX-8888/);
 const first=p.locator('[data-first-meter]');
 await first.waitFor();
 const select=first.locator('[name=meter]'),input=first.locator('[name=serial]');
 assert.deepEqual(await select.locator('option').allTextContents(),['Escolha o lote e o tipo','Lote 9-B · Água','Lote 9-B · Energia']);
 assert.equal(await select.inputValue(),'');
 assert.equal(await p.locator('[value=skip]').count(),0);
 assert.equal(await first.evaluate(form=>form.checkValidity()),false);
 await select.selectOption('e9');
 assert.equal(await first.evaluate(form=>form.checkValidity()),false);
 const submitFirst=first.getByRole('button',{name:'Conferir lote e série'});
 await input.fill('EX-8888');await submitFirst.click();
 await p.getByText(/já pertence a outro medidor/).waitFor();
 assert.deepEqual(await firstQueue(),[[true,null,'']]);
 await input.fill('abc-0009');
 assert.equal(await p.locator('[data-ronda-error]').innerText(),'');
 rejectNext=true;await submitFirst.click();
 assert.match(dialogs.at(-1),/Lote 9-B · Energia[\s\S]*Série ABC-0009/);
 assert.deepEqual(await firstQueue(),[[true,null,'']]);
 await p.setViewportSize({width:320,height:690});
 await p.evaluate(()=>document.documentElement.dataset.texto='maior');
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Seleção de lote sem QR em 320px');
 await p.evaluate(()=>document.documentElement.dataset.texto='normal');
 if(process.env.PRIMEIRA_SHOT)await p.screenshot({path:process.env.PRIMEIRA_SHOT,fullPage:true});
 await submitFirst.click();
 await p.getByText('Faltam 4 medidores',{exact:true}).waitFor();
 assert.deepEqual(await firstQueue(),[[false,'e9','ABC-0009']]);

 // A leitura falhou em uma rota já cadastrada. Não expor opções de séries
 // nem deixar uma série repetida parecer única pela foto já recebida.
 await p.evaluate(async()=>{
  const {mountCollector}=await import('/ronda.js');
  const {queueGet}=await import('/ronda-local.js');
  const user='caseiro-serie-cadastrada',period='2027-04';
  const meter={kind:'energy',label:'Energia',lot_number:'9-B',code:'Q-009B',serial_number:'ABC-0009',meter_id:'e9'};
  const targets=[meter,{...meter,kind:'water',code:'Q-009H',meter_id:'w9',label:'Água',serial_number:'H-0099'},
   {...meter,lot_number:'4',code:'Q-004',meter_id:'dup1',serial_number:'EX-8888'},
   {...meter,lot_number:'5',code:'Q-005',meter_id:'dup2',serial_number:'EX-8888',photo:{received_at:'hoje'}}];
  window.routeFixture={user,period,targets};
  window.readQueue=async()=>(await queueGet(user,period)).map(q=>[q.id,q.blob.size,q.unknown,q.meter,q.learnSeries||'']);
  window.scanCodes=[];
  document.body.innerHTML='<main></main>';
  await mountCollector(document.querySelector('main'),{sb:{},user,offline:window.routeFixture});
 });
 await p.locator('[data-ronda=unidentified]').click();
 await p.locator('.ronda-shot:not([disabled])').click();
 const registered=p.locator('[data-by-serial]'),typed=registered.locator('input');
 await registered.waitFor();
 assert.equal(await p.locator('[data-first-meter], [data-by-serial] select, datalist').count(),0);
 assert.doesNotMatch(await p.locator('[data-match]').innerHTML(),/ABC-0009|H-0099|EX-8888/);
 const [[id,bytes,unknown,meter]]=await p.evaluate(()=>readQueue());
 assert.ok(bytes>1000&&unknown&&meter===null);
 const unchanged=async()=>assert.deepEqual(await p.evaluate(()=>readQueue()),[[id,bytes,true,null,'']]);
 const check=registered.getByRole('button',{name:'Conferir série'});
 for(const [value,error] of [['ABC-009',/não encontrada/],['Q-009B',/não encontrada/],['EX-8888',/mais de um medidor/]]){
  await typed.fill(value);await check.click();
  await p.getByText(error).waitFor();
  await unchanged();
 }
 await typed.fill('abc-0009');
 assert.equal(await p.locator('[data-serial-error]').innerText(),'');
 const layout=async()=>{
  for(const width of [320,360,390,430,768,1366]){
   await p.setViewportSize({width,height:844});
   for(const size of ['normal','grande','maior']){
    const fits=await p.evaluate(size=>{
     document.documentElement.dataset.texto=size;
     return document.documentElement.scrollWidth<=innerWidth+1&&
      [...document.querySelectorAll('.round-identify :is(button,input,summary,strong)')].filter(el=>el.getClientRects().length)
       .every(el=>el.getBoundingClientRect().right<=innerWidth+1&&el.scrollWidth<=el.clientWidth+2);
    },size);
    assert.ok(fits,'Digitação e confirmação da série em '+width+' px com letra '+size);
   }
  }
  await p.setViewportSize({width:390,height:844});
  await p.evaluate(()=>document.documentElement.dataset.texto='normal');
 };
 await layout();
 await check.click();
 await p.getByText('Lote 9-B · Medidor de energia',{exact:true}).waitFor();
 await p.getByText('Série cadastrada · ABC-0009',{exact:true}).waitFor();
 assert.doesNotMatch(await p.locator('[data-match]').innerHTML(),/H-0099|EX-8888/);
 await unchanged();
 await layout();
 await p.getByRole('button',{name:'Corrigir série'}).click();
 assert.equal(await typed.inputValue(),'abc-0009');
 await check.click();
 await p.getByRole('button',{name:'Identificar depois'}).click();
 await unchanged();
 await p.locator('[data-ronda=identify]').click();
 await typed.fill('ABC-0009');await check.click();
 const confirmMeter=p.getByRole('button',{name:'Confirmar medidor'});
 await p.evaluate(()=>routeFixture.expires='2000-01-01T00:00:00Z');
 await confirmMeter.click();
 await p.getByText(/autorização para a ronda expirou/).waitFor();
 await unchanged();
 await p.evaluate(()=>{routeFixture.expires=null;routeFixture.targets[0].serial_number='OUTRA-109';});
 await confirmMeter.click();
 await p.getByText(/medidor mudou/).waitFor();
 await unchanged();
 await p.evaluate(()=>routeFixture.targets[0].serial_number='ABC-0009');
 await p.getByRole('button',{name:'Identificar depois'}).click();
 await p.locator('[data-ronda=identify]').click();
 await typed.fill('ABC-0009');await check.click();await confirmMeter.click();
 await p.locator('.round-home').waitFor();
 assert.deepEqual(await p.evaluate(()=>readQueue()),[[id,bytes,false,'e9','']]);
 assert.deepEqual(errors,[]);
 console.log('Ronda · 6 larguras, 3 fontes, primeiro vínculo manual e por QR, série existente digitada sem internet, ambiguidades e mudança de rota, IndexedDB, retorno da conexão e confirmação sem duplicação.');
}finally{await b.close();server.close();}
