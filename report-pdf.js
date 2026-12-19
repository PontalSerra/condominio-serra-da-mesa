import {pdfLogo,drawLogo} from './marca-documentos.js';
import {paperJpeg,paperWidth,paperHeight} from './papel-2025.js';
// Geração de PDF local, sem impressão do navegador e sem envio de dados para serviços externos.
// As células são tratadas exclusivamente como texto.
const encoder=new TextEncoder();
const moneyColumns=report=>new Set(report.moneyColumns||[]);
const win1252={8364:128,8218:130,402:131,8222:132,8230:133,8224:134,8225:135,710:136,8240:137,352:138,8249:139,338:140,381:142,8216:145,8217:146,8220:147,8221:148,8226:149,8211:150,8212:151,732:152,8482:153,353:154,8250:155,339:156,382:158,376:159};
function latin(value){
 return Array.from(String(value??'').normalize('NFC'),ch=>{
  const cp=ch.codePointAt(0);
  if(cp===10||cp===13||cp===9)return ' ';
  if(cp>=32&&cp<=255)return ch;
  if(win1252[cp])return String.fromCharCode(win1252[cp]);
  const flat=ch.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  return /^[ -~]$/.test(flat)?flat:'?';
 }).join('');
}
const hex=value=>Array.from(latin(value),ch=>ch.charCodeAt(0).toString(16).padStart(2,'0')).join('');
const fmt=(value,col,currencies)=>{
 if(value==null)return '—';
 if(typeof value==='number')return value.toLocaleString('pt-BR',currencies.has(col)?{minimumFractionDigits:2,maximumFractionDigits:2}:{maximumFractionDigits:6});
 return String(value);
};
function wrap(value,width,size,measure,bold=false){
 const lines=[];
 let line='';
 for(let word of String(value??'').trim().split(/\s+/)){
  if(!word)continue;
  const candidate=line?line+' '+word:word;
  if(measure(candidate,size,bold)<=width){line=candidate;continue;}
  if(line){lines.push(line);line='';}
  while(word.length>1&&measure(word,size,bold)>width){
   let end=1;
   while(end<word.length&&measure(word.slice(0,end+1),size,bold)<=width)end++;
   lines.push(word.slice(0,end));
   word=word.slice(end);
  }
  line=word;
 }
 if(line)lines.push(line);
 return lines;
}
function pdfDocument(pageStreams,width,height,paper,gray){
 const n=pageStreams.length,objects=[];
 objects.push('<< /Type /Catalog /Pages 2 0 R >>');
 objects.push('<< /Type /Pages /Kids ['+pageStreams.map((_,i)=>(5+2*i)+' 0 R').join(' ')+'] /Count '+n+' >>');
 objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
 objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
 for(let i=0;i<n;i++){
  const pageNo=5+2*i,streamNo=pageNo+1,stream=pageStreams[i].join('\n');
  objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+width+' '+height+'] /Resources << /XObject << /Tucunare '+(5+2*n)+' 0 R >> '+(paper?'/ExtGState << /PaperInk << /Type /ExtGState /BM /Multiply >> >> ':'')+'/Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+streamNo+' 0 R >>');
  objects.push('<< /Length '+encoder.encode(stream).length+' >>\nstream\n'+stream+'\nendstream');
 }
 objects.push(pdfLogo(gray));
 let pdf='%PDF-1.4\n',offsets=[];
 objects.forEach((obj,i)=>{offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';});
 const xref=pdf.length;
 pdf+='xref\n0 '+(objects.length+1)+'\n0000000000 65535 f \n'+offsets.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('');
 pdf+='trailer\n<< /Size '+(objects.length+1)+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF';
 return encoder.encode(pdf);
}
export function makeReportPdf(report,{measure=(s,z)=>s.length*z*0.68}={}){
 if(!report||report.blocked)throw Error('Confira as pendências antes de gerar este relatório.');
 const sections=[report,...(report.sections||[]).map(s=>({period:report.period,periodLabel:report.periodLabel,privacy:report.privacy,...s}))];
 if(sections.some(s=>s.blocked))throw Error('Confira as pendências antes de gerar este relatório.');
 const maxCols=Math.max(...sections.flatMap(s=>[s.headers?.length||0,...(s.blocks||[]).map(b=>b.headers?.length||0)]),1);
 const portrait=report.portrait&&maxCols<=4;
 const wide=maxCols>10;
 const width=portrait?595.28:wide?1190.55:841.89,height=portrait||wide?841.89:595.28;
 const left=32,right=32,top=height-34,bottom=40,usable=width-left-right;
 const paper=report.paper2025===true&&report.grayscale&&portrait;
 const pages=[];
 let ops=[],y=top;
 const ink=report.grayscale?'0.16 g':'0.12 0.20 0.24 rg';
 const lineColor=paper?'0.45 G':report.grayscale?'0.76 G':'0.76 0.82 0.83 RG';
 const footer=report.grayscale?'0.38 g':'0.40 0.46 0.48 rg';
 const put=(x,pos,text,size,bold=false,color=ink)=>ops.push(color+' BT /'+(bold?'F2':'F1')+' '+size+' Tf 1 0 0 1 '+x.toFixed(2)+' '+pos.toFixed(2)+' Tm <'+hex(text)+'> Tj ET');
 const startPage=()=>{
  if(ops.length)pages.push(ops);
  ops=[];y=top;
  if(paper){
   // A imagem estática é embutida localmente. Texto e valores permanecem separados.
   const jpg=Array.from(atob(paperJpeg),c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('');
   ops.push('q '+width+' 0 0 '+height+' 0 0 cm BI /W '+paperWidth+' /H '+paperHeight+' /CS /RGB /BPC 8 /F [/AHx /DCT] ID\n'+jpg+'>\nEI Q');
   ops.push('0.18 g '+left+' '+(y-88)+' '+usable+' 96 re f');
   ops.push(drawLogo(left+12,y-71,62));
   put(left+86,y-13,'ASSOCIAÇÃO DOS CONDÔMINOS · SERRA DA MESA',10,true,'1 g');
   put(left+86,y-43,'PONTAL DA SERRA',25,true,'1 g');
   put(left+86,y-69,report.period,15,true,'1 g');
   y-=120;
   for(const line of wrap(report.title,usable,15,measure,true)){put(left,y,line,15,true);y-=21;}
   return;
  }
  ops.push(drawLogo(left,y-23,38));
  put(left+49,y-8,'PONTAL DA SERRA · RELATÓRIO',12,true);y-=43;
  for(const line of wrap(report.title||'Relatório',usable,13,measure,true)){put(left,y,line,13,true);y-=17;}
  const metadata=[report.period&&((report.periodLabel||'Competência')+': '+report.period),report.privacy].filter(Boolean).join(' · ');
  for(const line of wrap(metadata,usable,9,measure)){put(left,y,line,9);y-=13;}
  y-=8;
 };
 const paragraph=(text,size=10,bold=false)=>{
  for(const line of wrap(text,usable,size,measure,bold)){
   if(y<bottom+size)startPage();
   put(left,y,line,size,bold);y-=size+4;
  }
  y-=5;
 };
 const rule=()=>ops.push(lineColor+' 0.45 w '+left+' '+(y+5).toFixed(2)+' m '+(width-right)+' '+(y+5).toFixed(2)+' l S');
 function table(section){
  const headers=section.headers||[];
  if(!headers.length)return;
  const currencies=moneyColumns(section);
  const weights=headers.map(label=>/descriç|referência|respons[aá]vel|cond[oô]mino|observaç|verificaç/i.test(label)?2.4:/situa[cç][aã]o/i.test(label)?1.5:1.2);
  const weightSum=weights.reduce((sum,w)=>sum+w,0);
  const columns=weights.map(w=>usable*w/weightSum);
  const size=paper?(section.rows?.length>6?12:13):headers.length>14?7:headers.length>8?8:9;
  const step=size+4;
  const cells=(row,bold)=>columns.map((w,j)=>wrap(fmt(row[j],j,currencies),w-8,size,measure,bold));
  const heading=cells(headers,true);
  const heightOf=lines=>Math.max(1,...lines.map(c=>c.length));
  function write(lines,i,bold){
   let x=left;
   lines.forEach((cell,j)=>{if(cell[i])put(x+3,y,cell[i],size,bold);x+=columns[j];});
   y-=step;
  }
  function headingOnPage(){
   for(let i=0;i<heightOf(heading);i++)write(heading,i,true);
   rule();y-=paper?(section.rows?.length>6?6:12):3;
  }
  if(y<(heightOf(heading)+2)*step+bottom)startPage();
  headingOnPage();
  const rows=[...(section.rows||[]),...(section.totalRow?[section.totalRow]:[])];
  if(!rows.length)paragraph('Sem registros neste período.',size);
  for(const [index,row] of rows.entries()){
   const bold=Boolean(section.totalRow)&&index===rows.length-1;
   if(paper&&bold)y-=12;
   const data=cells(row,bold);
   // Células históricas recortadas, sem a linha original ou seus campos de pagamento.
   const image=report.grayscale&&section.grayCells?.[index];
   if(image){
    const {w,h,grayHex}=image;
    if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||w>256||h<1||h>80||
      typeof grayHex!=='string'||grayHex.length!==2*w*h||/[^a-f0-9]/i.test(grayHex))throw Error('Imagem de valor inválida.');
    const scale=Math.min(20/h,(columns.at(-1)-8)/w);
    const dx=w*scale,dy=h*scale;
    if(y<bottom+dy+step){startPage();headingOnPage();}
    y-=9;
    ops.push('q '+(paper?'/PaperInk gs ':'')+dx.toFixed(2)+' 0 0 '+dy.toFixed(2)+' '+(left+columns[0]+3).toFixed(2)+' '+(y-6).toFixed(2)+' cm BI /W '+w+' /H '+h+' /CS /G /BPC 8 /F /AHx ID\n'+grayHex+'>\nEI Q');
   }
   const lines=heightOf(data);
   const room=Math.floor((top-bottom-125)/step);
   if(lines<=room&&y<bottom+lines*step){startPage();headingOnPage();}
   for(let i=0;i<lines;i++){
    if(y<bottom+step){startPage();headingOnPage();}
    write(data,i,bold);
   }
   if(image)y-=7;
   rule();y-=paper?(section.rows?.length>6?6:12):3;
  }
  y-=9;
 }
 startPage();
 for(const [i,section] of sections.entries()){
  if(i>0&&section.title)paragraph(section.title,11,true);
  if(i>0&&section.period&&section.period!==report.period)paragraph((section.periodLabel||'Competência')+': '+section.period,9);
  for(const note of section.notes||[])paragraph(note,paper?12:9);
  if(section.blocks){
   for(const block of section.blocks){
    if(block.headers)table(block);
    else paragraph(block.text,block.heading?11:10,block.heading);
   }
  }else table(section);
 }
 pages.push(ops);
 pages.forEach((ops,i)=>ops.push(footer+' BT /F1 8 Tf 1 0 0 1 '+(width-right-75).toFixed(2)+' 18 Tm <'+hex('Página '+(i+1)+' de '+pages.length)+'> Tj ET'));
 return pdfDocument(pages,width,height,paper,report.grayscale);
}

// Converte só o conteúdo do documento exibido. Controles e conteúdo oculto ficam fora.
export function reportFromElement(root,title){
 if(!root)throw Error('Abra o documento antes de gerar o PDF.');
 const omit='[data-document-brand],.no-print,[hidden],button,input,select,textarea,script,style,svg';
 const clone=root.cloneNode(true);
 clone.querySelectorAll('button[data-pdf-text]').forEach(el=>el.replaceWith(el.textContent));
 clone.querySelectorAll('br').forEach(el=>el.replaceWith(' '));
 clone.querySelectorAll(omit).forEach(el=>el.remove());
 const plain=el=>(
  el.matches('.balance-row')?Array.from(el.children,child=>child.textContent).join(' · '):el.textContent
 ).replace(/\s+/g,' ').trim();
 const blocks=[];
 const paragraph=(text,heading=false)=>{
  if(text&&text!==title)blocks.push({text,heading});
 };
 function visit(node){
  if(node.nodeType===3){paragraph(node.textContent.trim());return;}
  if(node.nodeType!==1)return;
  if(node.matches('table')){
   const rows=Array.from(node.rows);
   const first=rows.find(r=>r.parentElement.tagName==='THEAD')||rows[0];
   if(!first)return;
   const values=row=>Array.from(row.cells).flatMap(cell=>[plain(cell),...Array(cell.colSpan-1).fill('')]);
   blocks.push({headers:values(first),rows:rows.filter(r=>r!==first).map(values)});
   return;
  }
  if(node.matches('h1,h2,h3,h4,h5,h6,p,summary,dt,dd')||!node.querySelector('h1,h2,h3,h4,h5,h6,p,summary,dt,dd,table,li')){
   paragraph(plain(node),/^H[1-6]$/.test(node.tagName));
   return;
  }
  for(const child of node.childNodes)visit(child);
 }
 visit(clone);
 if(!blocks.length)throw Error('Documento sem conteúdo para gerar PDF.');
 return {title,portrait:true,blocks};
}
