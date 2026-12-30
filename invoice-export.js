import {pdfLogo,drawLogo} from './marca-documentos.js';
import {invoicePrintScale} from './invoice-print.js';
import {competenceText} from './cobrancas-individuais.js';
import {compareLots} from './ordenacao.js';
import {handwritingWidths,handwritingBox,handwritingAscent,handwritingDescent,handwritingLength,handwritingFont} from './invoice-handwriting.js';

const MONTHS='Jan Fev Mar Abr Mai Jun Jul Ago Set Out Nov Dez'.split(' ');
export function invoicePeriodFileTag(period){
 const m=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(period||'');
 if(!m)throw Error('Informe uma competência válida.');
 return MONTHS[Number(m[2])-1]+'_'+m[1].slice(2);
}
export function invoicePdfFilename(period,lots=[]){
 const numbers=[...new Set(lots.map(l=>String(l??'').trim().toUpperCase().replace(/[^A-Z0-9-]/g,'')).filter(Boolean))].sort(compareLots);
 return 'Fatura_'+invoicePeriodFileTag(period)+(numbers.length?'_Lote_'+numbers.join('_e_'):'_Sem_Lote')+'.pdf';
}
const enc=new TextEncoder(), WIDTH=595.28, HEIGHT=841.89, MARGIN=36, INNER=WIDTH-2*MARGIN;
const extras=Object.fromEntries(Array.from('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ',(ch,i)=>[ch,[128,130,131,132,133,134,135,136,137,138,139,140,142,145,146,147,148,149,150,151,152,153,154,155,156,158,159][i]]));
const latin=s=>Array.from(String(s??'').normalize('NFC').replace(/[\u00a0\u202f]/g,' ')).map(c=>{const x=c.charCodeAt(0);return x>=32&&x<=255?c:extras[c]?String.fromCharCode(extras[c]):c.normalize('NFD').replace(/[\u0300-\u036f]/g,'').match(/^[ -~]$/)?.[0]??'?';}).join('');
const hex=s=>Array.from(latin(s),c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('');
const n=v=>Number(v.toFixed(4));
const issuanceFormat=new Intl.DateTimeFormat('pt-BR',{
 timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'medium'
});
export function invoiceIssuanceText(date){
 return 'Documento emitido em '+issuanceFormat.format(date).replace(', ',' às ')+' (horário de Brasília)';
}
function pdfFile(pages){
 if(!pages.length)throw Error('Escolha pelo menos um documento.');
 const pageIds=pages.map((_,i)=>3+i);
 const font=3+pages.length,handwriting=font+3;
 const usesHandwriting=pages.some(page=>page.includes('/F4 '));
 const firstStream=handwriting+(usesHandwriting?3:0);
 const objects=[
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids ['+pageIds.map(id=>id+' 0 R').join(' ')+'] /Count '+pages.length+' >>',
  ...pages.map((_,i)=>`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${WIDTH} ${HEIGHT}] /Resources << /XObject << /Tucunare ${firstStream+pages.length} 0 R >> /Font << /F1 ${font} 0 R /F2 ${font+1} 0 R /F3 ${font+2} 0 R${usesHandwriting?' /F4 '+handwriting+' 0 R':''} >> >> /Contents ${firstStream+i} 0 R >>`),
  ...['Helvetica','Helvetica-Bold','Courier'].map(name=>'<< /Type /Font /Subtype /Type1 /BaseFont /'+name+' /Encoding /WinAnsiEncoding >>'),
  ...(usesHandwriting?[`<< /Type /Font /Subtype /TrueType /BaseFont /Caveat-Regular /FirstChar 32 /LastChar 255 /Widths [${handwritingWidths.join(' ')}] /Encoding /WinAnsiEncoding /FontDescriptor ${handwriting+1} 0 R >>`,
  `<< /Type /FontDescriptor /FontName /Caveat-Regular /Flags 32 /FontBBox [${handwritingBox}] /ItalicAngle 0 /Ascent ${handwritingAscent} /Descent ${handwritingDescent} /CapHeight 660 /StemV 70 /FontFile2 ${handwriting+2} 0 R >>`,
  `<< /Length ${handwritingFont.length+1} /Length1 ${handwritingLength} /Filter [/ASCIIHexDecode /FlateDecode] >>\nstream\n${handwritingFont}>\nendstream`]:[]),
  ...pages.map(body=>`<< /Length ${body.length} >>\nstream\n${body}\nendstream`),pdfLogo()
 ];
 let pdf='%PDF-1.4\n';const offsets=[];
 objects.forEach((obj,i)=>{offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';});
 const xref=pdf.length,size=objects.length+1;
 pdf+='xref\n0 '+size+'\n0000000000 65535 f \n'+offsets.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('');
 return enc.encode(pdf+'trailer\n<< /Size '+size+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
}
export function makeInvoiceBundle(pages,measure){
 return pdfFile(pages.map(({data,matrix})=>invoicePage(data,{measure,matrix})));
}
export function makeInvoicePdf(data,options){
 return pdfFile([invoicePage(data,options)]);
}

// A impressão usa a seleção já conferida, sem alterar a ordem dos alvos do Pix.
export function consolidatedInvoiceData(selection,{owner,lots,address,issuedAt,ranch,pix},{brl,fmtDate}){
 const lines=[...selection.lines].sort((a,b)=>a.period.localeCompare(b.period));
 const months=lines.map(({period})=>competenceText(period).slice(0,3)+'/'+period.slice(0,4));
 return {
  title:'Fatura consolidada',period:new Intl.ListFormat('pt-BR').format(months),
  owner,lots:lots.length?(lots.length===1?'Lote ':'Lotes ')+lots.join(' / '):'',address,issuedAt,ranch,pix,
  competences:lines.map(line=>({month:competenceText(line.period),
   due:line.due_date?fmtDate(line.due_date):'Não informado',balance:brl(line.amount),
   ...(line.late?{detail:'Principal '+brl(line.late.principal)+'   ·   Encargos pendentes '+brl(line.late.fees_due)+' em '+fmtDate(line.late.as_of)}:{})})),
  total:brl(selection.amount),
  foot:(selection.payOn?'Valor para '+fmtDate(selection.payOn)+'. A diferença será ajustada na próxima fatura. ':'')+'Os vencimentos originais de cada mês permanecem válidos. Este documento não comprova pagamento.'
 };
}
const standardWidths={
 F1:[
  278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,
  556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,
  667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,
  556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,350,
  556,350,222,556,333,1000,556,556,333,1000,667,333,1000,350,611,350,350,222,222,333,333,350,556,1000,
  333,1000,500,333,944,350,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,
  400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,
  667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,
  556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,
  611,556,556,556,556,500,556,500
 ],
 F2:[
  278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,
  556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,
  667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,
  611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,350,
  556,350,278,556,500,1000,556,556,333,1000,667,333,1000,350,611,350,350,278,278,500,500,350,556,1000,
  333,1000,556,333,944,350,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,
  400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,
  667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,
  556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,
  611,611,611,611,611,556,611,556
 ]
};
const pdfMeasure=(s,z,font)=>{
 const value=latin(s);
 const widths=standardWidths[font];
 return (widths?Array.from(value,ch=>widths[ch.charCodeAt(0)-32]).reduce((a,b)=>a+b,0):value.length*600)*z/1000;
 };
function stampOperators(settlement,x,y,scale){
 const colors={blue:'0.04 0.25 0.62',red:'0.72 0.055 0.09'};
 const ink=colors[settlement.ink]||'0.26 0.31 0.32';
 const pen='0.04 0.20 0.58';
 const tilt=5*Math.PI/180,c=n(scale*Math.cos(tilt)),s=n(scale*Math.sin(tilt));
 const hand=(raw,z,baseline,center=0,available=108)=>{
  const value=latin(raw);
  const width=Array.from(value,ch=>handwritingWidths[ch.charCodeAt(0)-32]??0).reduce((a,b)=>a+b,0);
  const fit=width?Math.min(z,available*1000/width):z;
  return `${pen} rg BT /F4 ${n(fit)} Tf 1 0 0 1 ${n(center-width*fit/2000)} ${baseline} Tm <${hex(raw)}> Tj ET`;
 };
 const [day,month,year]=settlement.date.split('/');
 const bottom=settlement.signer?-39:-29;
 const marks=[
  `-60 ${bottom+5} m -59 23 l -56 26 l 19 26 l S`,
  `22 26 m 56 26 l 59 24 l 60 5 l S`,
  `60 1 m 60 ${bottom+4} l 56 ${bottom+1} l -52 ${bottom} l S`,
  `-54 ${bottom} m -57 ${bottom+1} l S`
 ];
 const flecks=Array.from({length:15},(_,i)=>{
  const dx=-61+(i*13%15)/2,dy=bottom+(i*7%17)/2;
  return `${n(dx)} ${n(dy)} ${i%3?0.45:0.75} 0.6 re`;
 }).join(' ');
 return [
  `q ${c} ${s} ${-s} ${c} ${x} ${y} cm`,
  `${ink} RG ${ink} rg 1.6 w 1 J 1 j`,...marks,
  '0.62 0.61 0.65 rg '+flecks+' f',
  `${ink} rg BT /F2 29 Tf 1 0 0 1 -41 1 Tm <5041474f> Tj ET`,
  `${ink} rg BT /F2 8 Tf 1 0 0 1 -55 -14 Tm <${hex('Recebido em:')}> Tj ET`,
  `${ink} RG 0.55 w 1 -17 m 13 -17 l 18 -17 m 30 -17 l 35 -17 m 54 -17 l 13.8 -17 m 17 -9 l 30.8 -17 m 34 -9 l S`,
  hand(day,16,-15,7,12),hand(month,16,-15,24,12),hand(year,16,-15,44.5,19),
  ...(settlement.signer?[`${ink} RG -49 -32 m 49 -32 l S`,hand(settlement.signer,17,-30)]:[]),
  'Q'
 ].join('\n');
}
function invoicePage(data,{measure=pdfMeasure,matrix}={}){
 const textWidth=(s,z,font)=>measure(String(s),z,font)*1.045;
 const ops=[];let y=0;
 function lines(raw,z,font,maxWidth){
  const words=String(raw??'').replace(/\s+/g,' ').trim().split(' '), out=[];let line='';
  for(let word of words){
   if(!word)continue;
   const candidate=line?line+' '+word:word;
   if(textWidth(candidate,z,font)<=maxWidth){line=candidate;continue;}
   if(line){out.push(line);line='';}
   // O Pix copia e cola e identificadores longos também quebram, sem perder caracteres.
   while(textWidth(word,z,font)>maxWidth&&word.length>1){
    let end=1;while(end<word.length&&textWidth(word.slice(0,end+1),z,font)<=maxWidth)end++;
    out.push(word.slice(0,end));word=word.slice(end);
   }
   line=word;
  }
  if(line)out.push(line);return out;
 }
 const text=(s,x,baseline,z,font='F1',color='0.12 0.21 0.24')=>{
  ops.push({kind:'text',s,x,y:baseline,z,font,color});
 };
 function block(s,{x=0,w=INNER,z=10,font='F1',color='0.12 0.21 0.24',gap=2}={}){
  for(const l of lines(s,z,font,w)){text(l,x,y+z,z,font,color);y+=z+gap;}
 }
 function right(s,end,baseline,z,font='F2'){
  if(s)text(s,end-pdfMeasure(s,z,font),baseline,z,font);
 }
 function rect(x,top,w,h,color){ops.push({kind:'rect',x,y:top,w,h,color});}
 function label(s){block(s,{font:'F2',z:9});}
 const headerTop=y;
 y+=12;
 block('ASSOCIAÇÃO DOS CONDÔMINOS · SERRA DA MESA',{x:203,w:INNER-215,z:9,font:'F2',color:'1 1 1'});
 block(data.address,{x:203,w:INNER-215,z:8,color:'1 1 1'});
 const white='1 1 1',headerX=203,headerSize=10;
 function headerLine(parts){
  let x=headerX;
  for(const [word,font] of parts){
   text(word,x,y+headerSize,headerSize,font,white);
   x+=pdfMeasure(word,headerSize,font);
  }
  y+=headerSize+2;
 }
 const title=data.title||'Fatura individual';
 if(data.competences){
  y+=3;
  block(title,{x:headerX,w:INNER-215,z:14,font:'F2',color:white});
  block(data.period,{x:headerX,w:INNER-215,z:10,color:white});
 }else if(data.month&&data.year)headerLine([[title+' · ','F1'],[data.month,'F2'],[' de '+data.year,'F1']]);
 else block([title,data.period].filter(Boolean).join(' · '),{x:headerX,w:INNER-215,z:headerSize,font:'F2',color:white});
 if(data.due)headerLine([['Vencimento: ','F1'],[data.due,'F2']]);
 else if(data.month)block('Vencimento original não informado',{x:headerX,w:INNER-215,z:headerSize,color:white});
 y=Math.max(y+8,65);
 rect(0,0,190,y,'1 1 1');
 ops.push({kind:'logo',x:5,y:(y-180*204/848)/2,w:180});
 ops.unshift({kind:'rect',x:0,y:headerTop,w:INNER,h:y,color:'0.07 0.24 0.29'});
 y+=10;
 if(!data.settlement)block(data.status,{font:'F2',z:10});
 block(data.owner,{font:'F2',z:data.received?15:13});
 block(data.lots);
 block(data.ranch);
 block(data.identifier,{z:8});
 for(const detail of data.notes??[])block(detail,{z:data.received?11:9});
 y+=7;
 const amountEnd=INNER-5,amountWidth=112,descriptionWidth=INNER-amountWidth-10;
 const rule=()=>rect(0,y,INNER,0.45,'0.78 0.85 0.85');
 if(data.competences){
  const height=data.competences.length>16?17:24;
  rect(0,y,INNER,24,'0.91 0.95 0.95');
  text('Competência',8,y+16,10,'F2');
  text('Vencimento original',222,y+16,10,'F2');
  right('Saldo em aberto',INNER-8,y+16,10);
  y+=24;
  for(const row of data.competences){
   const baseline=y+height/2+3.5;
   text(row.month,8,baseline,10);
   text(row.due,222,baseline,10);
   right(row.balance,INNER-8,baseline,10);
   y+=height;
   if(row.detail){text(row.detail,8,y+4,8);y+=10;}
   rule();
  }
  rect(0,y,INNER,32,'0.86 0.93 0.91');
  text('Total a pagar',8,y+21,13,'F2');
  right(data.total,INNER-8,y+21,13);
  y+=37;
 }
 function receiptBand(label,value){
  y+=7;
  rect(0,y,INNER,34,'0.87 0.96 0.91');
  right(value,INNER-10,y+22,15);
  y+=9;block(label,{x:10,w:INNER-158,z:12,font:'F2',color:'0.02 0.31 0.23'});y+=17;
 }
 if(data.received){receiptBand('Total recebido',data.received);y+=8;}
 if(data.items?.length){label('Descrição');right('Valor',amountEnd,y-2,9);}
 let lastRowStart=y;
 for(const row of data.items??[]){
  rule();
  const size=data.received?12:9;
  y+=data.received?9:3;lastRowStart=y;
  block(row.label,{w:descriptionWidth,font:'F2',z:size});
  if(row.detail)block(row.detail,{w:descriptionWidth,z:data.received?10:8});
  right(row.amount,amountEnd,lastRowStart+size,size);
  y+=data.received?8:2;
 }
 if(data.items?.length)rule();
 for(const row of data.totals??[]){
  y+=2;
  block(row.label+(data.received?'':':'),{w:descriptionWidth,font:'F2',z:data.received?12:11});
  right(row.amount,amountEnd,y-2,data.received?12:11);
  y+=2;
  rule();
 }
 if(data.credit)receiptBand('Saldo credor deste recebimento',data.credit);
 if(data.settlement){
  const center=INNER*0.62,stampHalfWidth=65;
  const anchor=y-42;
  const nearby=ops.filter(o=>o.kind==='text'&&o.y>=anchor-34&&o.y-o.z<=anchor+44);
  const hasGap=nearby.every(o=>o.x>center+stampHalfWidth||o.x+textWidth(o.s,o.z,o.font)<center-stampHalfWidth);
  const overlay=!data.received&&hasGap&&!!data.items?.length&&y-lastRowStart>=57;
  const stampHeight=data.settlement.signer?70:60;
  if(overlay){
   ops.push({kind:'stamp',x:center,y:anchor,settlement:data.settlement});
  }else{
   y+=17;
   ops.push({kind:'stamp',x:INNER/2,y:y+30,settlement:data.settlement});
   y+=stampHeight;
  }
 }
 y+=5;
 if(data.settlement?.receiptId)block('Identificador do recebimento: '+data.settlement.receiptId,{z:8});
 for(const line of data.history??[])block(line,{z:data.received?10:8});
 block(data.foot,{z:data.received?10:8});
 if(data.pix?.code){
  if(!matrix?.size||typeof matrix.get!=='function')throw Error('Não foi possível montar o QR Code Pix do PDF.');
  y+=8;const boxTop=y, pad=11, qrSize=110, qrX=INNER-qrSize-pad;
  y+=pad;
  block('Pagamento por Pix',{x:pad,w:qrX-2*pad,z:13,font:'F2'});
  if(!data.competences)block(data.pix.amount,{x:pad,w:qrX-2*pad,z:10,font:'F2'});
  block(data.pix.reference,{x:pad,w:qrX-2*pad,z:9});
  block(data.pix.code,{x:pad,w:qrX-2*pad,z:8,font:'F3'});
  block(data.pix.note,{x:pad,w:qrX-2*pad,z:8});
  const qrTop=boxTop+pad;
  y=Math.max(y+pad,qrTop+qrSize+pad);
  ops.push({kind:'qr',x:qrX,y:qrTop,w:qrSize,h:qrSize,matrix});
 }
 const footer=data.issuedAt?invoiceIssuanceText(data.issuedAt):null;
 const scale=invoicePrintScale(INNER,y,INNER,HEIGHT-2*MARGIN-(footer?24:2));
 if(scale===null)throw Error('Não foi possível ajustar a fatura à página.');
 const origin=MARGIN+(INNER-INNER*scale)/2;
 const X=x=>n(origin+x*scale),Y=t=>n(HEIGHT-MARGIN-t*scale);
 const body=ops.map(o=>{
  if(o.kind==='stamp')return stampOperators(o.settlement,X(o.x),Y(o.y),scale);
  if(o.kind==='logo')return drawLogo(X(o.x),Y(o.y+o.w*204/848),n(o.w*scale));
  if(o.kind==='text')return `${o.color} rg BT /${o.font} ${n(o.z*scale)} Tf 1 0 0 1 ${X(o.x)} ${Y(o.y)} Tm <${hex(o.s)}> Tj ET`;
  if(o.kind==='rect')return `${o.color} rg ${X(o.x)} ${Y(o.y+o.h)} ${n(o.w*scale)} ${n(o.h*scale)} re f`;
  const {matrix:m}=o,unit=o.w/(m.size+8),parts=[`1 1 1 rg ${X(o.x)} ${Y(o.y+o.h)} ${n(o.w*scale)} ${n(o.h*scale)} re f`,'0 0 0 rg'];
  for(let r=0;r<m.size;r++)for(let c=0;c<m.size;){if(!m.get(r,c)){c++;continue;}const start=c;while(c<m.size&&m.get(r,c))c++;
   parts.push(`${X(o.x+(start+4)*unit)} ${Y(o.y+(r+5)*unit)} ${n((c-start)*unit*scale)} ${n(unit*scale)} re`);
  }
  parts.push('f');return parts.join('\n');
 }).join('\n');
 if(!footer)return body;
 return body+`\n0.78 0.85 0.85 rg ${MARGIN} ${MARGIN+12} ${INNER} 0.45 re f\n0.27 0.39 0.42 rg BT /F1 8 Tf 1 0 0 1 ${MARGIN} ${MARGIN} Tm <${hex(footer)}> Tj ET`;
}

const crcTable=Uint32Array.from({length:256},(_,i)=>{let x=i;for(let k=0;k<8;k++)x=x&1?0xedb88320^(x>>>1):x>>>1;return x;});
const makeHeader=(length,write)=>{const a=new Uint8Array(length);write(new DataView(a.buffer));return a;};
const u16=(d,p,v)=>d.setUint16(p,v,true),u32=(d,p,v)=>d.setUint32(p,v,true);
export function zipInvoiceFiles(files){
 if(!files.length||files.length>65535)throw Error('Não há uma quantidade válida de faturas para baixar.');
 const fragments=[],central=[],seen=new Set();let pos=0,centralSize=0;
 for(const {filename,data} of files){
  let name=filename;let duplicate=2;
  while(seen.has(name)){name=filename.replace(/(\.[^.]+)$/,'_'+duplicate+'$1');duplicate++;}
  seen.add(name);
  const file=enc.encode(name);let crc=0xffffffff;for(const b of data)crc=crcTable[(crc^b)&255]^(crc>>>8);crc=(crc^0xffffffff)>>>0;
  const local=makeHeader(30,d=>{u32(d,0,0x04034b50);u16(d,4,20);u16(d,6,0x800);u16(d,12,0x21);u32(d,14,crc);u32(d,18,data.length);u32(d,22,data.length);u16(d,26,file.length);});
  const dir=makeHeader(46,d=>{u32(d,0,0x02014b50);u16(d,4,20);u16(d,6,20);u16(d,8,0x800);u16(d,14,0x21);u32(d,16,crc);u32(d,20,data.length);u32(d,24,data.length);u16(d,28,file.length);u32(d,42,pos);});
  fragments.push(local,file,data);central.push(dir,file);centralSize+=dir.length+file.length;pos+=local.length+file.length+data.length;
 }
 const end=makeHeader(22,d=>{u32(d,0,0x06054b50);u16(d,8,files.length);u16(d,10,files.length);u32(d,12,centralSize);u32(d,16,pos);});
 return new Blob([...fragments,...central,end],{type:'application/zip'});
}
