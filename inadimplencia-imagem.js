// Relatório nominal administrativo. O razão existente é a única fonte de saldos.
import {ownerLedger,overdueDays} from './saldos.js';
import {comparePeople,compareLots} from './ordenacao.js';

const validMonth=v=>/^\d{4}-(0[1-9]|1[0-2])$/.test(v||'');
const cents=v=>Math.round(Number(v)*100);
const monthIndex=v=>Number(v.slice(0,4))*12+Number(v.slice(5,7))-1;
const monthFromIndex=i=>String(Math.floor(i/12)).padStart(4,'0')+'-'+String(i%12+1).padStart(2,'0');
const shortMonth=p=>['JAN','FEV','MAR','ABR','MAI','JUN','JUL','AGO','SET','OUT','NOV','DEZ'][Number(p.slice(5,7))-1]+'/'+p.slice(2,4);
const dateLabel=d=>d.split('-').reverse().join('/');
const empty=()=>({amount:0,days:0,months:0,undated:false});
const cash=v=>(v/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const add=(c,value,days,months,undated)=>{c.amount+=value;c.days=Math.max(c.days,days);c.months=Math.max(c.months,months);c.undated||=undated;};
const ageText=c=>c.days&&c.months?'máx. '+c.days+'d / ≥'+c.months+'m':c.months?'≥ '+c.months+' meses':c.days?'máx. '+c.days+' dias':c.undated?'idade não informada':'';
const sum=rows=>rows.reduce((n,r)=>n+r.amount,0);

export function delinquencyReport(data,today,{sortMode='lot',monthCount=4,lotLookup}={}){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(today)||typeof lotLookup!=='function')throw Error('Não foi possível consultar a data e os lotes.');
 if(![3,4].includes(monthCount))throw Error('Selecione três ou quatro competências.');
 const history=data.historical_invoices||[],periods=data.periods||[];
 const periodMap=new Map(periods.map(p=>[p.id,p]));
 const revisions=new Set(periods.filter(p=>p.revision_open).map(p=>p.id));
 const owners=(data.owners||[]).map(o=>({o,ledger:ownerLedger(data,o.id,today)}));
 // A janela termina na última competência fechada/importada efetivamente disponível.
 // Se não houver fechamento, uma cobrança emitida e vencida ainda precisa aparecer.
 const candidates=[...periods.filter(p=>p.status==='closed'&&!p.revision_open).map(p=>p.id),
  ...owners.flatMap(({ledger})=>ledger.rows.filter(r=>!r.opening&&!revisions.has(r.period)&&r.due_date&&r.due_date<today).map(r=>r.period))]
  .filter(p=>validMonth(p)&&p<=today.slice(0,7)).sort();
 const anchor=candidates.at(-1)||today.slice(0,7);
 const months=Array.from({length:monthCount},(_,i)=>monthFromIndex(monthIndex(anchor)-monthCount+1+i));
 const globalFirst=history.map(r=>r.period_id).filter(validMonth).sort()[0];
 const rows=[];
 for(const {o,ledger} of owners){
  const lots=[...new Set((lotLookup(o.id)||[]).map(String).filter(Boolean))].sort(compareLots);
  const older=empty(), recent=months.map(empty);
  let uncertain=0;
  for(const r of ledger.rows){
   const value=cents(r.remaining);
   if(!Number.isSafeInteger(value)||value<0)throw Error('Confira os saldos antes de gerar o relatório.');
   if(!value)continue;
   if(!r.opening&&!r.historical&&revisions.has(r.period)){uncertain+=value;continue;}
   // Nunca incluir fatura futura nem vencendo hoje.
   // O saldo de abertura confirmado como anterior ao histórico individualizado
   // é dívida preexistente; a competência mais antiga do histórico é um limite
   // para a idade da competência, não uma data de vencimento presumida.
   let due=r.due_date||null,ageMonths=0,legacy=false;
   if(!due&&r.opening&&o.opening_balance_reviewed===true){
    if(validMonth(r.period))due=periodMap.get(r.period)?.due_date||null;
    if(!due&&!r.pending&&String(o.opening_balance_source||'').startsWith('Histórico consolidado')){
     const first=history.filter(x=>x.owner_id===o.id).map(x=>x.period_id).filter(validMonth).sort()[0]||globalFirst;
     if(first&&first<today.slice(0,7)&&(!r.period||validMonth(r.period)&&r.period<first)){legacy=true;ageMonths=Math.max(0,monthIndex(today.slice(0,7))-monthIndex(r.period||first));}
    }
   }
   if(!due&&!legacy){uncertain+=value;continue;}
   if(due&&due>=today)continue;
   const days=due?overdueDays(due,today):0;
   if(due&&!days){uncertain+=value;continue;}
   const idx=months.indexOf(r.period);
   if(idx<0&&validMonth(r.period)&&r.period>anchor){
    // Nunca mover uma cobrança de competência futura para a coluna de anteriores.
    uncertain+=value;continue;
   }
   const cell=idx<0?older:recent[idx];
   add(cell,value,days,ageMonths,!due);
  }
  const total=older.amount+sum(recent);
  if(o.active===false&&!lots.length&&!total&&!uncertain)continue;
  rows.push({id:o.id,name:o.name||'Sem identificação',lots,older,recent,total,uncertain,
   status:total>0?'Inadimplente':uncertain>0?'Conferir':'Pagamento em dia'});
 }
 rows.sort((a,b)=>comparePeople(a,b,sortMode));
 const totals={older:sum(rows.map(r=>r.older)),recent:months.map((_,i)=>sum(rows.map(r=>r.recent[i]))),total:rows.reduce((n,r)=>n+r.total,0)};
 const overdue=rows.filter(r=>r.total>0).length,check=rows.filter(r=>r.uncertain>0).length,paid=rows.filter(r=>r.status==='Pagamento em dia').length;
 return {today,anchor,months,sortMode,rows,totals,overdue,check,paid};
}

export function drawDelinquency(ctx,report){
 const W=1080,header=224,tableHeader=60,footer=140;
 const rowH=Math.max(51,Math.min(67,Math.floor((2250-header-tableHeader-footer)/Math.max(report.rows.length,1))));
 const bottom=header+tableHeader+Math.max(1,report.rows.length)*rowH;
 ctx.canvas.width=W;ctx.canvas.height=bottom+footer;
 const navy='#16344b',white='#ffffff',green='#16623d',red='#ad2929',amber='#805616',gold='#dfb96f',muted='#506473';
 const rect=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
 const text=(s,x,y,size,color=navy,align='left',bold=false,max=1040)=>{
  ctx.font=(bold?'700 ':'400 ')+size+'px Arial, sans-serif';ctx.fillStyle=color;ctx.textAlign=align;
  ctx.fillText(String(s),x,y,max);
 };
 const lotW=88,nameW=245,oldW=149,totalW=126,monthW=(W-24-lotW-nameW-oldW-totalW)/report.months.length;
 const widths=[lotW,nameW,oldW,...report.months.map(()=>monthW),totalW],left=12;
 const edges=[left];widths.forEach(w=>edges.push(edges.at(-1)+w));
 const center=j=>(edges[j]+edges[j+1])/2;
 rect(0,0,W,ctx.canvas.height,white);rect(0,0,W,header,navy);rect(0,header-5,W,5,gold);
 text('PONTAL DA SERRA',24,39,28,gold,'left',true);
 text('Relatório de inadimplência',24,91,47,white,'left',true);
 text('Posição em '+dateLabel(report.today)+' · Ordem: '+(report.sortMode==='lot'?'lote':'nome')+' · Valores em R$',24,128,24,white);
 text(report.overdue+' inadimplente(s)  |  '+report.paid+' em dia'+(report.check?'  |  '+report.check+' a conferir':''),24,174,28,white,'left',true,542);
 text('R$ '+cash(report.totals.total),W-24,174,40,gold,'right',true,430);
 text('Uso administrativo • Somente valores vencidos',24,206,21,white);
 rect(left,header,W-24,tableHeader,navy);
 text('LOTE',center(0),header+37,23,white,'center',true,lotW-8);
 text('RESPONSÁVEL',edges[1]+7,header+27,23,white,'left',true,nameW-10);
 text('Situação',edges[1]+7,header+48,18,white);
 text('ANTERIORES',center(2),header+28,22,white,'center',true,oldW-6);
 text('saldo vencido',center(2),header+48,17,white,'center');
 report.months.forEach((p,i)=>text(shortMonth(p),center(i+3),header+37,23,white,'center',true,monthW-6));
 text('TOTAL',center(widths.length-1),header+37,24,white,'center',true,totalW-6);
 const cellText=(cell,j,y,ink,older=false)=>{
  const age=cell.amount?(older||!cell.days?ageText(cell):cell.days+' '+(cell.days===1?'dia':'dias')):'';
  text(cash(cell.amount),center(j),y+(age?rowH*.43:rowH*.64),24,ink,'center',!!cell.amount,widths[j]-6);
  if(age)text(age,center(j),y+rowH*.78,17,ink,'center',false,widths[j]-6);
 };
 if(!report.rows.length)text('Nenhum responsável cadastrado.',W/2,header+tableHeader+rowH*.65,26,muted,'center');
 report.rows.forEach((r,i)=>{
  const y=header+tableHeader+i*rowH,ink=r.total?red:r.uncertain?amber:green;
  rect(left,y,W-24,rowH,r.total?'#fff3f2':r.uncertain?'#fff7e6':i%2?'#f0f7f3':white);
  rect(left,y+rowH-1.5,W-24,1.5,'#afbec4');
  text(r.lots.join(' / ')||'—',center(0),y+rowH*.64,24,ink,'center',true,lotW-8);
  text(r.name,edges[1]+6,y+rowH*.43,23,ink,'left',false,nameW-10);
  text(r.status,edges[1]+6,y+rowH*.78,18,ink,'left',true,nameW-10);
  cellText(r.older,2,y,ink,true);
  r.recent.forEach((cell,i)=>cellText(cell,i+3,y,ink));
  text(cash(r.total),center(widths.length-1),y+rowH*.64,25,ink,'center',true,totalW-7);
 });
 // Divisórias internas finas aprovadas, preservando dimensões e valores.
 if(report.rows.length)for(const x of edges.slice(1,-1))rect(x-.7,header+tableHeader,1.4,bottom-header-tableHeader,'#afbec4');
 for(const x of edges.slice(1,-1))rect(x-.7,header,1.4,tableHeader,'#53717d');
 rect(left,bottom,W-24,54,navy);
 for(const x of edges.slice(2,-1))rect(x-.7,bottom,1.4,54,'#53717d');
 text('TOTAL GERAL',edges[0]+8,bottom+35,25,white,'left',true,lotW+nameW-12);
 text(cash(report.totals.older),center(2),bottom+35,24,white,'center',true,oldW-6);
 report.totals.recent.forEach((v,i)=>text(cash(v),center(i+3),bottom+35,24,white,'center',true,monthW-6));
 text(cash(report.totals.total),center(widths.length-1),bottom+35,24,white,'center',true,totalW-6);
 text('Anteriores: antes de '+shortMonth(report.months[0])+' e histórico consolidado confirmado.',24,bottom+80,20,muted,'left',false,W-48);
 text('Dias: desde o vencimento. ≥ meses: idade mínima da competência histórica.',24,bottom+105,20,muted,'left',false,W-48);
 text(report.check?'Saldos sem confirmação de vencimento ou em revisão não compõem a inadimplência.':'Faturas a vencer e vencendo hoje não compõem a inadimplência.',24,bottom+130,20,muted,'left',false,W-48);
}

export async function delinquencyPicture(report){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 if(!ctx)throw Error('Este aparelho não conseguiu gerar a imagem.');
 drawDelinquency(ctx,report);
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
 if(!blob)throw Error('Tente gerar a imagem novamente.');
 return {blob,name:'Pontal_Inadimplencia_'+report.today+'.png'};
}

// O arquivo existe somente no aparelho e não é publicado nem enviado sozinho.
export function mountDelinquencyPicture(host,makeReport,{authorized}){
 const img=host.querySelector('img'),save=host.querySelector('[data-debt-save]'),share=host.querySelector('[data-debt-share]'),status=host.querySelector('[role=status]');
 const order=host.querySelector('[data-debt-order]'),months=host.querySelector('[data-debt-months]'),consent=host.querySelector('[data-debt-authorize]');
 let url=null,file=null,name=null,generation=0,disposed=false;
 const revoke=()=>{if(url)URL.revokeObjectURL(url);url=null;file=null;name=null;};
 const live=()=>!disposed&&host.isConnected&&authorized();
 const showShare=available=>{share.hidden=!available;share.style.display=available?'':'none';};
 const syncButtons=()=>{save.disabled=share.disabled=!(live()&&url&&consent.checked);};
 const cleanup=new MutationObserver(()=>{
  if(!host.isConnected){disposed=true;generation++;revoke();cleanup.disconnect();}
 });
 cleanup.observe(document.getElementById('modal-root'),{childList:true,subtree:true});
 const refresh=async()=>{
  const token=++generation;revoke();img.removeAttribute('src');consent.checked=false;syncButtons();showShare(false);status.textContent='Gerando imagem atualizada…';
  try{
   if(!live())return;
   const report=makeReport(order.value,Number(months.value)),picture=await delinquencyPicture(report);
   if(token!==generation||!live())return;
   url=URL.createObjectURL(picture.blob);img.src=url;img.alt='Relatório de inadimplência: '+report.rows.length+' responsáveis, '+report.overdue+' inadimplentes. Total R$ '+cash(report.totals.total)+'.';
   name=picture.name;file=typeof File==='function'?new File([picture.blob],name,{type:'image/png'}):null;
   syncButtons();
   try{showShare(!!(file&&navigator.share&&navigator.canShare?.({files:[file]})));}catch{showShare(false);}
   status.textContent='';
  }catch(e){if(token===generation&&live())status.textContent=e.message||'Não foi possível gerar a imagem.';}
 };
 // A confirmação é anterior ao clique: preserva a ativação exigida pela folha de compartilhamento do iPhone.
 const confirmShare=()=>live()&&url&&consent.checked;
 consent.onchange=syncButtons;
 share.onclick=async()=>{
  if(!file||share.hidden||!confirmShare())return;
  try{await navigator.share({files:[file]});}catch(e){if(e.name!=='AbortError'&&live())status.textContent='Use Salvar imagem. No iPhone, abra a imagem salva e use Salvar Imagem para colocá-la em Fotos; depois envie por Fotos no WhatsApp.';}
 };
 save.onclick=()=>{
  if(!confirmShare())return;
  const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
 };
 order.onchange=refresh;months.onchange=refresh;
 void refresh();
}
