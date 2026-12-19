import {pdfLogo,drawLogo} from './marca-documentos.js';
import {paperJpeg,paperWidth,paperHeight} from './papel-2025.js';
import {handwritingWidths,handwritingBox,handwritingAscent,handwritingDescent,handwritingLength,handwritingFont} from './invoice-handwriting.js';
import {councilHandwriting} from './council-handwriting.js';

const seatFonts=[
 {key:'F3',name:'Caveat-Regular',widths:handwritingWidths,box:handwritingBox,ascent:handwritingAscent,
  descent:handwritingDescent,length:handwritingLength,font:handwritingFont},
 {key:'F5',...councilHandwriting[0]},
 {key:'F6',...councilHandwriting[1]}
];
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
function pdfDocument(pageStreams,width,height,paper,gray,stamps){
 const n=pageStreams.length,objects=[],logo=5+2*n;
 const fonts=seatFonts.filter((_,i)=>stamps.some(stamp=>stamp.seat===i+1));
 const resources=fonts.map(({key},i)=>'/'+key+' '+(logo+1+3*i)+' 0 R').join(' ');
 objects.push('<< /Type /Catalog /Pages 2 0 R >>');
 objects.push('<< /Type /Pages /Kids ['+pageStreams.map((_,i)=>(5+2*i)+' 0 R').join(' ')+'] /Count '+n+' >>');
 objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
 objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
 for(let i=0;i<n;i++){
  const pageNo=5+2*i,streamNo=pageNo+1,stream=pageStreams[i].join('\n');
  const fontResources=stamps.length?resources+' /F4 '+(logo+1+3*fonts.length)+' 0 R':'';
  objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+width+' '+height+'] /Resources << /XObject << /Tucunare '+logo+' 0 R >> '+(paper?'/ExtGState << /PaperInk << /Type /ExtGState /BM /Multiply >> >> ':'')+'/Font << /F1 3 0 R /F2 4 0 R '+fontResources+' >> >> /Contents '+streamNo+' 0 R >>');
  objects.push('<< /Length '+encoder.encode(stream).length+' >>\nstream\n'+stream+'\nendstream');
 }
 objects.push(pdfLogo(gray));
 for(const [i,font] of fonts.entries()){
  const descriptor=logo+2+3*i;
  objects.push(
   `<< /Type /Font /Subtype /TrueType /BaseFont /${font.name} /FirstChar 32 /LastChar 255 /Widths [${font.widths.join(' ')}] /Encoding /WinAnsiEncoding /FontDescriptor ${descriptor} 0 R >>`,
   `<< /Type /FontDescriptor /FontName /${font.name} /Flags 32 /FontBBox [${font.box}] /ItalicAngle 0 /Ascent ${font.ascent} /Descent ${font.descent} /CapHeight 660 /StemV 70 /FontFile2 ${descriptor+1} 0 R >>`,
   `<< /Length ${font.font.length+1} /Length1 ${font.length} /Filter [/ASCIIHexDecode /FlateDecode] >>\nstream\n${font.font}>\nendstream`
  );
 }
 if(stamps.length)objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>');
 let pdf='%PDF-1.4\n',offsets=[];
 objects.forEach((obj,i)=>{offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';});
 const xref=pdf.length;
 pdf+='xref\n0 '+(objects.length+1)+'\n0000000000 65535 f \n'+offsets.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('');
 pdf+='trailer\n<< /Size '+(objects.length+1)+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF';
 return encoder.encode(pdf);
}
const councilDesigns=[
 {width:130,ink:'0.07 0.19 0.45',tilt:4,thickness:1.6,titleSize:10},
 {width:202,ink:'0.29 0.43 0.57',tilt:-2,thickness:1.1,titleSize:12},
 {width:169,ink:'0.12 0.12 0.13',tilt:-4,thickness:2.3,titleSize:13}
];
const fixed=value=>Number(value.toFixed(3));
function councilStamp(stamp,x,y,measure){
 const design=councilDesigns[stamp.seat-1],{ink,titleSize}=design;
 const handwriting=seatFonts[stamp.seat-1],hand=handwriting.key;
 const w=design.width/2;
 const slope=design.tilt*Math.PI/180,c=fixed(Math.cos(slope)),s=fixed(Math.sin(slope));
 const pen='0.08 0.26 0.54';
 const estimate=(value,size,font)=>font===hand
  ?Array.from(latin(value),ch=>handwriting.widths[ch.charCodeAt(0)-32]||0).reduce((a,b)=>a+b,0)*size/1000
  :measure(value,size,font!=='F1');
 function text(value,baseline,size,font,color,center=0,stroke=false){
  const fontSize=Math.min(size,size*(design.width-14)/Math.max(1,estimate(value,size,font)));
  const left=center-estimate(value,fontSize,font)/2;
  return `${color} rg BT /${font} ${fixed(fontSize)} Tf ${stroke?'2 Tr ':''}1 0 0 1 ${fixed(left)} ${baseline} Tm <${hex(value)}> Tj ET`;
 }
 const cut=stamp.seat===3?7:3,top=50,bottom=-48;
 const outline=[
  `${-w} ${bottom+cut} m ${-w} ${top-cut} l ${-w+cut} ${top} l ${w*.18} ${top} l S`,
  `${w*.18+4} ${top} m ${w-cut} ${top} l ${w} ${top-cut} l ${w} 13 l S`,
  `${w} 9 m ${w} ${bottom+cut} l ${w-cut} ${bottom} l ${-w+cut+7} ${bottom} l S`,
  `${-w+cut+3} ${bottom} m ${-w+cut} ${bottom} l S`
 ];
 if(stamp.seat===1)outline.push(`${-w+4} ${bottom+4} ${2*w-8} ${top-bottom-8} re S`);
 if(stamp.seat===2)outline.push(`${-w+5} ${bottom+5} m ${-w+5} ${bottom+27} l S ${w-5} 23 m ${w-5} ${top-5} l S`);
 const smudges=Array.from({length:stamp.seat===3?42:17},(_,i)=>{
  const right=stamp.seat===3&&i>30;
  const dx=right?w-3+(i*7%10)/2:-w-1+(i*13%18)/2;
  const dy=right?top-12+(i*3%14)/2:bottom-1+(i*7%12)/2;
  return `${fixed(dx)} ${fixed(dy)} ${i%4===0?1.8:0.5} ${i%3===0?0.9:0.45} re`;
 }).join(' ');
 const rows=stamp.seat===1?[['CONFERIDO E',35],['APROVADO',23]]:[[stamp.title,30]];
 const font=stamp.seat===2?'F4':'F2';
 const pitted=rows.map(([title,baseline])=>{
  const width=Math.min(design.width-14,estimate(title,titleSize,font));
  const count=stamp.seat===2?12:stamp.seat===3?9:6;
  const chips=Array.from({length:count},(_,i)=>{
   const offset=-width/2+width*(i+0.47)/count;
   return `${fixed(offset)} ${fixed(baseline+1+(i*7%9)*titleSize/13)} ${i%3===0?1.15:0.65} ${i%2?0.65:1.05} re`;
  }).join(' ');
  return `q ${-w} ${baseline-2} ${2*w} ${titleSize+5} re ${chips} W* n ${ink} RG 0.24 w ${text(title,baseline,titleSize,font,ink,0,stamp.seat===3)} Q`;
 });
 const phrase='Conferido em',first=estimate(phrase,8,'F1'),second=estimate(stamp.date,14,hand);
 return [
  `q ${c} ${s} ${-s} ${c} ${fixed(x)} ${fixed(y)} cm`,
  `${ink} RG ${design.thickness} w 1 J 1 j`,...outline,
  `${ink} rg ${smudges} f`,...pitted,
  `${ink} RG 0.5 w ${-w+14} 6 m ${w-14} 6 l S`,
  text(stamp.signature,8,19,hand,pen),
  text(stamp.name,-6,9,'F1',ink),text('Conselheiro Fiscal',-17,8,'F1',ink),
  text(phrase,-29,8,'F1',ink,-(second+5)/2),text(stamp.date,-29,14,hand,pen,(first+5)/2),
  text('ID da conferência: '+stamp.code,-40,7.8,'F2',ink),'Q'
 ].join('\n');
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
 const stamps=report.council?.stamps||[];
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
   ops.push('1 g '+left+' '+(y-88)+' 225 96 re f');
   ops.push(drawLogo(left+8,y-65,209));
   put(left+237,y-30,'ASSOCIAÇÃO DOS CONDÔMINOS · SERRA DA MESA',9,true,'1 g');
   put(left+237,y-56,report.period,16,true,'1 g');
   y-=120;
   for(const line of wrap(report.title,usable,15,measure,true)){put(left,y,line,15,true);y-=21;}
   return;
  }
  // PONTAL DA SERRA · RELATÓRIO
  ops.push(drawLogo(left,y-23,154));
  y-=43;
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
 if(report.council){
  if(y<bottom+(stamps.length?167:55))startPage();
  paragraph('Conferências do Conselho Fiscal',11,true);
  paragraph(report.council.status,9);
  let next=0;
  while(next<stamps.length){
   const row=[];
   let span=0;
   while(next<stamps.length){
    const stamp=stamps[next],design=councilDesigns[stamp.seat-1];
    if(row.length&&span+design.width+24>usable)break;
    row.push(stamp);span+=design.width+(row.length>1?24:0);next++;
   }
   if(y<bottom+122)startPage();
   let x=left+(usable-span)/2;
   for(const offset of [18,45,72,99]){
    ops.push(lineColor+' 0.34 w '+left+' '+fixed(y-offset)+' m '+(width-right)+' '+fixed(y-offset)+' l S');
   }
   for(const stamp of row){
    const w=councilDesigns[stamp.seat-1].width;
    ops.push(councilStamp(stamp,x+w/2,y-59,measure));
    x+=w+24;
   }
   y-=122;
  }
 }
 pages.push(ops);
 pages.forEach((ops,i)=>ops.push(footer+' BT /F1 8 Tf 1 0 0 1 '+(width-right-75).toFixed(2)+' 18 Tm <'+hex('Página '+(i+1)+' de '+pages.length)+'> Tj ET'));
 return pdfDocument(pages,width,height,paper,report.grayscale,stamps);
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
