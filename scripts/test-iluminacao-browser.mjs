// Fluxo real do Pontal (modo de demonstração, dados fictícios, sem rede de produção).
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
const root=new URL('../',import.meta.url);
const types={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',webmanifest:'application/manifest+json',svg:'image/svg+xml',png:'image/png',webp:'image/webp',jpg:'image/jpeg',woff:'font/woff',woff2:'font/woff2',mp4:'video/mp4'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/config.js'){res.setHeader('content-type','text/javascript');res.end('window.PONTAL_CONFIG={};');return;}
  const file=new URL(path==='/'?'index.html':path.slice(1),root);
  if(!file.href.startsWith(root.href)){res.writeHead(403).end();return;}
  const body=await readFile(file);res.setHeader('content-type',types[path.split('.').at(-1)]||(path==='/'?types.html:'application/octet-stream'));res.end(body);
 }catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',timezoneId:'America/Sao_Paulo',serviceWorkers:'block'});
 const origin='http://127.0.0.1:'+server.address().port;
 const localOnly=route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort();
 await context.route('**/*',localOnly);
 const today='2027-03-16',month='2027-03',owner='10000000-0000-4000-8000-000000000099';
 const period={id:month,status:'closed',due_date:'2027-04-20',energy_rate:1,general_prev:0,general_curr:10,general_invoice:10,pump_prev:0,pump_curr:0,pump_invoice:0,pump_inside_general:true,water_unit_confirmed:true,water_divisor:1,caretaker:0,lighting:0,provision:0,extra_amount:0,extra_scope:'built',solar_per_lot:0};
 const seed={
  owners:[{id:owner,name:'Pessoa de teste',opening_balance:0,opening_balance_reviewed:true,active:true}],
  lots:[{id:'a',owner_id:owner,number:'9-A',built:true},{id:'b',owner_id:owner,number:'9-B',built:false}],
  periods:[period],payment_config:[{id:1,pix_enabled:false}],
  invoices:[{id:'fatura',owner_id:owner,period_id:month,current_amount:1234.56,due_date:period.due_date,
   items:[{label:'Taxa de teste',amount:1234.56,code:'fee'}],snapshot:{owner_name:'Pessoa de teste',lot_numbers:['9-A','9-B']}}],
  finance_entries:[{id:'conta',description:'Bomba de água',due_on:today,amount:120,direction:'payable',issued_on:'2027-03-01',category:'Teste'}]
 };
 const page=await context.newPage(),errors=[];
 page.setDefaultTimeout(7000);
 page.on('pageerror',error=>errors.push(error.message));
 page.on('response',res=>{if(/\/assets\/(retro|futuro)\//.test(res.url())&&!res.ok())errors.push(res.status()+' '+res.url());});
 await page.clock.setFixedTime(new Date(today+'T15:00:00Z'));
 const setup=data=>localStorage.setItem('pontal_da_serra_demo_v031',JSON.stringify(data));
 await page.addInitScript(setup,seed);
 await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
 // Testar o Retrô por último para conferir a persistência dele ao recarregar.
 const themes=['light','dark','sun','garden','future','retro'];
 const widths=[320,360,390,430,768,1366],sizes=['normal','grande','maior'];
 const admin=page.locator('.admin-home .main>.top'),resident=page.locator('.resident-cover');
 const lakeVisible=()=>resident.evaluate(el=>
  getComputedStyle(el,'::before').backgroundImage.includes('/assets/futuro/pontal-2150.webp'));
 const dialog=page.locator('#modal-root [role=dialog]');
 const theme=dialog.locator('[data-theme-select]'),light=dialog.locator('[data-lighting-select]');
 const more=page.locator('.settings-compact');
 const nav=id=>page.locator('.nav [data-id="'+id+'"]:visible').first().tap();
 const appearance=()=>page.evaluate(()=>{
  const {theme,lighting}=document.documentElement.dataset;
  return [theme,lighting];
 });
 const saved=()=>page.evaluate(()=>['pontal_theme','pontal_lighting'].map(k=>localStorage.getItem(k)));
 async function resume(hour){
  await page.clock.setFixedTime(new Date(today+'T'+hour+':00:00Z'));
  await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
 }
 await admin.waitFor();
 assert.deepEqual(await appearance(),['sun','day']);
 await nav('mais');
 assert.equal(await more.locator('[data-theme-select]').inputValue(),'sun');
 assert.equal(await more.locator('[data-theme-select] option[value="future"]').innerText(),'Futurístico');
 assert.equal(await more.locator('[data-lighting-select]').inputValue(),'auto');
 for(const id of themes){
  await more.locator('[data-theme-select]').selectOption(id);
  await resume('23');
  assert.deepEqual(await appearance(),[id,'night'],'Voltar à noite, mantendo '+id);
  await resume('15');
  assert.deepEqual(await appearance(),[id,'day'],'Voltar de dia, mantendo '+id);
  assert.equal(await more.locator('[data-lighting-select]').inputValue(),'auto');
 }
 await more.locator('[data-lighting-select]').selectOption('night');
 await page.reload({waitUntil:'domcontentloaded'});
 await admin.waitFor();
 assert.deepEqual(await appearance(),['retro','night'],'Manter a escolha fixa depois de recarregar de dia');
 assert.deepEqual(await saved(),['retro','night']);

 // Mede áreas de texto sobre fundos sólidos. Imagens e gradientes exigem inspeção visual.
 function inspect(root,{size,measureColors}){
  document.documentElement.dataset.texto=size;
  const issues=[],canvas=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  const colors=[];
  function rgb(color){
   canvas.clearRect(0,0,1,1);canvas.fillStyle=color;canvas.fillRect(0,0,1,1);
   return Array.from(canvas.getImageData(0,0,1,1).data);
  }
  function luminance(c){
   const [r,g,b]=c.map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);
   return .2126*r+.7152*g+.0722*b;
  }
  function contrast(el){
   const fg=rgb(getComputedStyle(el).color);
   if(fg[3]!==255)return;
   for(let parent=el;parent;parent=parent.parentElement){
    const styles=getComputedStyle(parent);
    if(styles.backgroundImage!=='none')return;
    const bg=rgb(styles.backgroundColor);
    if(bg[3]===0)continue;
    if(bg[3]!==255)return;
    const a=luminance(fg),b=luminance(bg);
    const ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
    colors.push(ratio);
    if(ratio<4.5)issues.push('Contraste '+ratio.toFixed(2)+' em '+(el.className||el.tagName)+' '+el.innerText.slice(0,22)+' '+fg.slice(0,3)+' / '+bg.slice(0,3));
    return;
   }
  }
  if(document.documentElement.scrollWidth>innerWidth+1)issues.push('Página com rolagem horizontal');
  if(document.documentElement.dataset.theme==='future'){
   const cover=root.querySelector('.resident-cover,.admin-home .main>.top,.theme-preferences');
   if(!cover)issues.push('Capa da pescaria ausente');
   else{
    const css=getComputedStyle(cover,'::before'),w=parseFloat(css.width),h=parseFloat(css.height);
    if(!css.backgroundImage.includes('/assets/futuro/pontal-2150.webp')||!(w>0&&h>0))issues.push('Panorama sem imagem ou tamanho');
    else{
     // Converta o recorte CSS em coordenadas do WebP original (duas vistas de 1536 x 512).
     const zoom=css.backgroundSize.startsWith('auto ')?h*parseFloat(css.backgroundSize.split(' ')[1])/100/1024:w/1536;
     const dx=(1536-w/zoom)*parseFloat(css.backgroundPositionX)/100;
     const dy=(1024-h/zoom)*parseFloat(css.backgroundPositionY)/100;
     const start=document.documentElement.dataset.lighting==='day'?0:512;
     if(dy<start-1||dy+h/zoom>start+513)issues.push('Mistura das duas iluminações');
     if(dx>468||dx+w/zoom<1250||dy>start+205||dy+h/zoom<start+435)issues.push('Corte na pescaria');
     const change=cover.querySelector('.size-control');
     if(change&&change.getBoundingClientRect().top<cover.getBoundingClientRect().top+h-1)issues.push('A+ sobre a capa');
    }
   }
  }
  const items=root.querySelectorAll('button,select,input,summary,label,h1,h2,h3,.resident-amount,.theme-preferences,.theme-cycle,.task-shortcuts,.day-label,.day-copy b,.day-copy small');
  for(const item of [root,...items]){
   if(!item.checkVisibility()||!item.getClientRects().length)continue;
   const box=item.getBoundingClientRect();
   if(box.left< -1||box.right>innerWidth+1||item.scrollWidth>item.clientWidth+2||
     (item.matches('button,summary')&&item.scrollHeight>item.clientHeight+2)){
    issues.push('Corte em '+(item.className||item.tagName)+' '+item.innerText.slice(0,28));
   }
   if(item.matches('select:not([multiple])')){
    const css=getComputedStyle(item),label=item.selectedOptions[0]?.label||'';
    canvas.font=css.fontWeight+' '+css.fontSize+' '+css.fontFamily;
    if(canvas.measureText(label).width>item.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight)-16)issues.push('Opção cortada '+label);
   }
   if(measureColors&&item.matches('.nav button,.main>.top h1,.size-control,.task-shortcuts button,.day-plan h2,.day-label,.day-copy b,.day-copy small,.resident-cover h1,.resident-invoice h2,.resident-amount,.resident-invoice button,.modal h2,.modal .primary,.modal select,.theme-menu,.theme-menu select,.theme-cycle'))contrast(item);
  }
  return {issues,colors};
 }
 let count=0,minimum=Infinity,measurements=0;
 const failures=new Map();
 async function checkLayout(host,view){
  // Força o carregamento das fontes depois da troca de tema, antes de medir o texto.
  await host.evaluate(async el=>{el.getBoundingClientRect();await document.fonts.ready;});
  for(const width of widths){
   await page.setViewportSize({width,height:844});
   for(const size of sizes){
    const measureColors=size==='normal'&&(width===390||width===1366);
    const {issues,colors}=await host.evaluate(inspect,{size,measureColors});
    for(const issue of issues)if(!failures.has(issue))failures.set(issue,view+' '+width+' '+size);
    if(measureColors)assert.ok(colors.length>=2,'Amostras de contraste insuficientes em '+view);
    minimum=Math.min(minimum,...colors);
    measurements+=colors.length;
    count++;
   }
  }
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(()=>{document.documentElement.dataset.texto='normal';});
 }
 const palettes=new Set(),printColors=new Set();
 for(const profile of ['admin','morador']){
  if(profile==='morador'){
   await page.locator('[data-action="toggle"]').first().evaluate(el=>el.click());
   await resident.waitFor();
   assert.match(await page.locator('.resident-amount').innerText(),/1\.234,56/);
  }
  const home=profile==='admin'?admin:resident;
  for(const id of themes){
   for(const mode of ['day','night']){
    const view=[profile,id,mode].join(' ');
    await home.locator('.size-control').tap();
    await theme.selectOption(id);
    await light.selectOption(mode);
    assert.deepEqual(await appearance(),[id,mode],view);
    assert.deepEqual(await saved(),[id,mode],view);
    assert.equal(await theme.inputValue(),id);
    assert.equal(await light.inputValue(),mode);
    assert.equal(await dialog.locator('[data-lighting-cycle]').isVisible(),false);
    await checkLayout(dialog,view+' A+');
    // A opção automática tem o rótulo mais longo e exibe uma explicação adicional.
    await resume(mode==='night'?'23':'15');
    await light.selectOption('auto');
    assert.deepEqual(await appearance(),[id,mode]);
    const cycle=dialog.locator('[data-lighting-cycle]');
    assert.ok(await cycle.isVisible());
    assert.match(await cycle.innerText(),mode==='night'?/noturna/i:/diurna/i);
    await checkLayout(dialog,view+' A+ automática');
    await light.selectOption(mode);
    await resume(mode==='night'?'15':'23');
    assert.deepEqual(await appearance(),[id,mode],'Iluminação fixa após a mudança de horário');
    await resume('15');
    await dialog.locator('[data-action="closemodal"].primary').tap();
    await dialog.waitFor({state:'detached'});
    await checkLayout(page.locator('.shell'),view);
    if(profile==='admin'){
     const palette=await page.evaluate(()=>{
      const css=getComputedStyle(document.body);
      return [css.backgroundColor,css.color,css.getPropertyValue('--surface'),css.getPropertyValue('--dark')].join('/');
     });
     assert.ok(!palettes.has(palette),'Paleta repetida em '+view);
     palettes.add(palette);
     await page.emulateMedia({media:'print'});
     printColors.add(await page.evaluate(()=>[getComputedStyle(document.body).color,getComputedStyle(document.body).backgroundColor].join('/')));
     await page.emulateMedia({media:'screen'});
    }else{
     assert.equal(await lakeVisible(),id==='future','Pescaria exclusiva da capa futurística em '+view);
     if(id==='future'){
      await page.evaluate(async()=>{
       const image=new Image();
       image.src='assets/futuro/pontal-2150.webp';
       await image.decode();
       if(image.naturalWidth!==1536||image.naturalHeight!==1024)throw Error('Dimensões incorretas na cena da pescaria');
      });
      await page.emulateMedia({media:'print'});
      assert.equal(await lakeVisible(),false,'Retirar a pescaria da impressão em '+view);
      await page.emulateMedia({media:'screen'});
      assert.equal(await lakeVisible(),true,'Restaurar a pescaria após imprimir em '+view);
     }
    }
   }
  }
  await nav('mais');
  assert.equal(await more.locator('[data-theme-select]').inputValue(),'retro');
  assert.equal(await more.locator('[data-lighting-select]').inputValue(),'night');
  await more.locator('[data-lighting-select]').selectOption('auto');
  await resume('23');
  assert.deepEqual(await appearance(),['retro','night']);
  await resume('15');
  assert.deepEqual(await appearance(),['retro','day']);
  await nav(profile==='admin'?'dashboard':'inicio');
 }
 await page.reload({waitUntil:'domcontentloaded'});
 await page.locator('.shell').waitFor();
 assert.deepEqual(await saved(),['retro','auto']);
 assert.deepEqual(await appearance(),['retro','day']);
 assert.equal(palettes.size,12,'Seis temas distintos com versões diurnas e noturnas');
 assert.equal(printColors.size,1,'A impressão independe do tema e da iluminação');
 // O relógio atravessa o pôr e o nascer do sol sem reabrir o app, mesmo em outro fuso.
 const remote=await browser.newContext({timezoneId:'Asia/Tokyo',serviceWorkers:'block'});
 await remote.route('**/*',localOnly);
 const clockPage=await remote.newPage();
 clockPage.on('pageerror',error=>errors.push(error.message));
 await clockPage.clock.install({time:new Date(today+'T15:00:00Z')});
 await clockPage.addInitScript(setup,seed);
 await clockPage.addInitScript(()=>localStorage.setItem('pontal_theme','garden'));
 await clockPage.goto(origin+'/',{waitUntil:'domcontentloaded'});
 await clockPage.locator('.admin-home').waitFor({timeout:7000});
 for(const [index,state] of ['day','night','day'].entries()){
  const html=clockPage.locator('html');
  assert.equal(await html.getAttribute('data-theme'),'garden');
  assert.equal(await html.getAttribute('data-lighting'),state,'Troca automática com o aplicativo aberto');
  if(index<2)await clockPage.clock.fastForward(12*3600000);
 }
 await remote.close();
 assert.deepEqual(errors,[]);
 assert.deepEqual([...failures],[]);
 console.log(count+' verificações de tela entre Início/Painel e A+ em dois perfis, '+palettes.size+' paletas, 6 larguras e 3 tamanhos. '+measurements+' medições em fundos sólidos, contraste mínimo '+minimum.toFixed(2)+'.');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
