import {pdfLogo,drawLogo} from './marca-documentos.js';
import {invoicePrintScale} from './invoice-print.js';
import {compareLots} from './ordenacao.js';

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
function pdfFile(pages){
 if(!pages.length)throw Error('Escolha pelo menos um documento.');
 const pageIds=pages.map((_,i)=>3+i);
 const font=3+pages.length,firstStream=font+3;
 const objects=[
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids ['+pageIds.map(id=>id+' 0 R').join(' ')+'] /Count '+pages.length+' >>',
  ...pages.map((_,i)=>`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${WIDTH} ${HEIGHT}] /Resources << /XObject << /Tucunare ${firstStream+pages.length} 0 R >> /Font << /F1 ${font} 0 R /F2 ${font+1} 0 R /F3 ${font+2} 0 R >> >> /Contents ${firstStream+i} 0 R >>`),
  ...['Helvetica','Helvetica-Bold','Courier'].map(name=>'<< /Type /Font /Subtype /Type1 /BaseFont /'+name+' /Encoding /WinAnsiEncoding >>'),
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
const fallbackMeasure=(s,z,font)=>s.length*z*(font==='F3'?0.6:0.56);
function invoicePage(data,{measure=fallbackMeasure,matrix}={}){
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
 function block(s,{x=0,w=INNER,z=10,font='F1',color='0.12 0.21 0.24',gap=2}={}){
  for(const l of lines(s,z,font,w)){ops.push({kind:'text',s:l,x,y:y+z,z,font,color});y+=z+gap;}
 }
 function rect(x,top,w,h,color){ops.push({kind:'rect',x,y:top,w,h,color});}
 function label(s){block(s,{font:'F2',z:9});}
 const headerTop=y;
 y+=6;
 block('ASSOCIAÇÃO DOS CONDÔMINOS · SERRA DA MESA',{x:72,w:INNER-84,z:9,font:'F2',color:'1 1 1'});
 block('PONTAL DA SERRA',{x:72,w:INNER-84,z:19,font:'F2',color:'1 1 1'});
 block(data.address,{x:72,w:INNER-84,z:8,color:'1 1 1'});
 block([data.title||'Fatura individual',data.period,data.due].filter(Boolean).join(' · '),{x:72,w:INNER-84,z:10,font:'F2',color:'1 1 1'});
 y=Math.max(y+8,65);
 ops.push({kind:'logo',x:10,y:(y-50)/2,w:50});
 ops.unshift({kind:'rect',x:0,y:headerTop,w:INNER,h:y,color:'0.07 0.24 0.29'});
 y+=10;
 block(data.status,{font:'F2',z:10});
 block(data.owner,{font:'F2',z:13});
 block(data.lots);
 block(data.identifier,{z:8});
 for(const detail of data.notes??[])block(detail,{z:9});
 y+=7;
 if(data.items?.length){label('Descrição');ops.push({kind:'text',s:'Valor',x:INNER-70,y:y-2,z:9,font:'F2',color:'0.12 0.21 0.24'});}
 for(const row of data.items??[]){
  rect(0,y,INNER,0.45,'0.78 0.85 0.85');
  y+=3;const rowTop=y;
  block(row.label,{w:INNER-120,font:'F2',z:9});
  if(row.detail)block(row.detail,{w:INNER-120,z:8});
  const endLeft=y;y=rowTop;block(row.amount,{x:INNER-105,w:104,z:9,font:'F2'});y=Math.max(endLeft,y)+2;
 }
 y+=6;
 for(const line of data.totals??[])block(line,{font:'F2',z:11});
 for(const line of data.history??[])block(line,{z:8});
 block(data.foot,{z:8});
 if(data.pix?.code){
  if(!matrix?.size||typeof matrix.get!=='function')throw Error('Não foi possível montar o QR Code Pix do PDF.');
  y+=8;const boxTop=y, pad=11, qrSize=110, qrX=INNER-qrSize-pad;
  y+=pad;
  block('Pagamento por Pix',{x:pad,w:qrX-2*pad,z:13,font:'F2'});
  block(data.pix.amount,{x:pad,w:qrX-2*pad,z:10,font:'F2'});
  block(data.pix.reference,{x:pad,w:qrX-2*pad,z:9});
  block(data.pix.code,{x:pad,w:qrX-2*pad,z:8,font:'F3'});
  block(data.pix.note,{x:pad,w:qrX-2*pad,z:8});
  const qrTop=boxTop+pad;
  y=Math.max(y+pad,qrTop+qrSize+pad);
  ops.push({kind:'qr',x:qrX,y:qrTop,w:qrSize,h:qrSize,matrix});
 }
 const scale=invoicePrintScale(INNER,y,INNER,HEIGHT-2*MARGIN-2);
 if(scale===null)throw Error('Não foi possível ajustar a fatura à página.');
 const origin=MARGIN+(INNER-INNER*scale)/2;
 const X=x=>n(origin+x*scale),Y=t=>n(HEIGHT-MARGIN-t*scale);
 return ops.map(o=>{
  if(o.kind==='logo')return drawLogo(X(o.x),Y(o.y+o.w),n(o.w*scale));
  if(o.kind==='text')return `${o.color} rg BT /${o.font} ${n(o.z*scale)} Tf 1 0 0 1 ${X(o.x)} ${Y(o.y)} Tm <${hex(o.s)}> Tj ET`;
  if(o.kind==='rect')return `${o.color} rg ${X(o.x)} ${Y(o.y+o.h)} ${n(o.w*scale)} ${n(o.h*scale)} re f`;
  const {matrix:m}=o,unit=o.w/(m.size+8),parts=[`1 1 1 rg ${X(o.x)} ${Y(o.y+o.h)} ${n(o.w*scale)} ${n(o.h*scale)} re f`,'0 0 0 rg'];
  for(let r=0;r<m.size;r++)for(let c=0;c<m.size;){if(!m.get(r,c)){c++;continue;}const start=c;while(c<m.size&&m.get(r,c))c++;
   parts.push(`${X(o.x+(start+4)*unit)} ${Y(o.y+(r+5)*unit)} ${n((c-start)*unit*scale)} ${n(unit*scale)} re`);
  }
  parts.push('f');return parts.join('\n');
 }).join('\n');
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
