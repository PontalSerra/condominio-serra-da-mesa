// Resumo do investimento para envio individual da imagem. Nenhum dado pessoal no arquivo.
export function drawSolar(c,entries,stamp,logo){
 const rows=entries.slice().sort((a,b)=>parseInt(a.lot[0])-parseInt(b.lot[0])||a.lot.join().localeCompare(b.lot.join()));
 if(!rows.length||rows.some(x=>!x.lot.length||!Number.isSafeInteger(x.due)||!Number.isSafeInteger(x.paid)))throw Error('Confira os dados da energia solar.');
 const sum=f=>rows.reduce((s,r)=>s+f(r),0),paid=sum(r=>r.paid),due=sum(r=>r.due),credit=sum(r=>Math.max(0,r.paid-r.due)),pending=due-paid+credit;
 const settled=rows.filter(x=>x.paid>=x.due).length,partial=rows.filter(x=>x.paid>0&&x.paid<x.due).length;
 const cash=v=>(v/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
 const ink='#123447',teal='#006955',gold='#ffdb87',white='#ffffff',rust='#90410d';
 const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 const txt=(s,x,y,size,col=ink,align='left',bold=false,max=1040)=>{c.font=(bold?'700 ':'400 ')+size+'px Arial, sans-serif';c.fillStyle=col;c.textAlign=align;c.fillText(String(s),x,y,max)};
 const rowH=46,foot=350+rows.length*rowH;
 c.canvas.width=1080;c.canvas.height=foot+144;
 rect(0,0,1080,foot+144,white);rect(0,0,1080,237,ink);rect(0,0,1080,9,gold);
 if(logo)c.drawImage(logo,36,12,242,58);
 else txt('PONTAL DA SERRA',40,55,31,gold,'left',true);
 txt(stamp+'  •  Brasília',1040,55,29,white,'right');
 txt('Energia solar',38,126,65,white,'left',true,432);
 txt(rows.length+' cotas   •   R$ '+cash(due),1040,122,35,white,'right',true,422);
 txt('Recebido',40,199,34,white);txt('R$ '+cash(paid),521,199,37,gold,'right',true);
 txt('A receber',573,199,34,white);txt('R$ '+cash(pending),1040,199,37,gold,'right',true);
 rect(0,237,1080,60,'#e1f2ed');
 txt(settled+' quitadas     •     '+partial+' parciais     •     '+(rows.length-settled-partial)+' sem pagamento',540,278,33,teal,'center',true);
 rect(0,297,1080,53,'#dfe8ed');
 for(const [s,x,a] of [['LOTE',40,'left'],['COTA',419,'right'],['PAGO',704,'right'],['FALTA',1038,'right']])txt(s,x,334,30,ink,a,true);
 rows.forEach((r,i)=>{
 const y=350+i*rowH,b=r.due-r.paid;
 if(i%2===0)rect(0,y,1080,rowH,'#f1f6f8');
 rect(0,y,10,rowH-1,b<=0?teal:r.paid?'#e5a340':'#b36745');
 txt(r.lot.join(' / '),40,y+35,34,ink,'left',true,190);
 txt(cash(r.due),419,y+35,34,ink,'right');
 txt(cash(r.paid),704,y+35,34,ink,'right',true);
 txt(b>0?cash(b):b<0?'Crédito '+cash(-b):'Quitada',1038,y+35,34,b>0?rust:teal,'right',true,310);
 });
 rect(0,foot,1080,66,teal);
 for(const [s,x,a] of [['TOTAL',40,'left'],[cash(due),419,'right'],[cash(paid),704,'right'],[cash(pending),1038,'right']])txt(s,x,foot+45,35,white,a,true);
 txt('Valores em R$   •   Crédito de R$ '+cash(credit)+' incluído no recebido.',540,foot+103,28,ink,'center');
 txt('Lote de referência de cada cota. Sujeito à conferência da administração.',540,foot+134,25,ink,'center');
 return {paid,due,pending,credit,settled,partial};
}

export function solarRows(data){
 if(!Array.isArray(data)||!data.length)throw Error('Nenhuma cota encontrada.');
 const cents=n=>{
  if(n==null||String(n).trim()===''||!Number.isFinite(Number(n)))throw Error('Confira os valores das cotas.');
  return Math.round(Number(n)*100);
 };
 return data.map(({lots,due,paid})=>{
  if(!Array.isArray(lots)||!lots.length||lots.some(x=>!/^\d{1,3}(-[A-Z])?$/i.test(String(x))))throw Error('Confira o lote vinculado à cota.');
  return {lot:lots.map(String),due:cents(due),paid:cents(paid)};
 });
}

export async function solarPicture(data,now=new Date()){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 if(!ctx)throw Error('Este aparelho não conseguiu gerar a imagem.');
 const stamp=now.toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}).replace(',','');
 const logo=new Image();
 logo.src='assets/identidade/principal-negativa.svg';
 await logo.decode();
 drawSolar(ctx,solarRows(data),stamp,logo);
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
 if(!blob)throw Error('Tente gerar a imagem novamente.');
 return {blob,name:'Pontal_Solar_'+stamp.slice(0,10).replaceAll('/','-')+'.png'};
}

export function mountSolarPicture(host,{blob,name}){
 const url=URL.createObjectURL(blob);
 const img=host.querySelector('img'),save=host.querySelector('a'),share=host.querySelector('button');
 img.src=url;save.href=url;save.download=name;
 const cleanup=new MutationObserver(()=>{
  if(!host.isConnected){URL.revokeObjectURL(url);cleanup.disconnect();}
 });
 cleanup.observe(document.getElementById('modal-root'),{childList:true,subtree:true});
 if(typeof File==='undefined'||!navigator.share||!navigator.canShare)return;
 const files=[new File([blob],name,{type:'image/png'})];
 try{if(!navigator.canShare({files}))return;}catch{return;}
 share.hidden=false;share.style.display='';
 share.onclick=async()=>{
  try{await navigator.share({files});}
  catch(e){if(e.name!=='AbortError')host.querySelector('[role=status]').textContent='Use Salvar imagem e anexe o arquivo no WhatsApp.';}
 };
}
