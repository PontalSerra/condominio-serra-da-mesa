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
 if(typeof value==='number')return value.toLocaleString('pt-BR',currencies.has(col)?{minimumFractionDigits:2,maximumFractionDigits:2}:{maximumFractionDigits:4});
 return String(value);
};
const crop=(value,width,size)=>{const str=String(value??'').replace(/\s+/g,' ').trim();const limit=Math.max(5,Math.floor((width-8)/(size*0.52)));return str.length>limit?str.slice(0,limit-1)+'…':str;};
function pdfDocument(pageStreams,width,height){
 const n=pageStreams.length,objects=[];
 objects.push('<< /Type /Catalog /Pages 2 0 R >>');
 objects.push('<< /Type /Pages /Kids ['+pageStreams.map((_,i)=>(5+2*i)+' 0 R').join(' ')+'] /Count '+n+' >>');
 objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
 objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
 for(let i=0;i<n;i++){
  const pageNo=5+2*i,streamNo=pageNo+1,stream=pageStreams[i].join('\n');
  objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+width+' '+height+'] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+streamNo+' 0 R >>');
  objects.push('<< /Length '+encoder.encode(stream).length+' >>\nstream\n'+stream+'\nendstream');
 }
 let pdf='%PDF-1.4\n',offsets=[];
 objects.forEach((obj,i)=>{offsets.push(encoder.encode(pdf).length);pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';});
 const xref=encoder.encode(pdf).length;
 pdf+='xref\n0 '+(objects.length+1)+'\n0000000000 65535 f \n'+offsets.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('');
 pdf+='trailer\n<< /Size '+(objects.length+1)+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF';
 return encoder.encode(pdf);
}
export function makeReportPdf(report){
 if(!report||report.blocked)throw Error('Confira as pendências antes de gerar este relatório.');
 const sections=[report,...(report.sections||[]).map(s=>({...report,...s,notes:s.notes||[]}))];
 const maxCols=Math.max(...sections.map(s=>(s.headers||[]).length),1);
 const wide=maxCols>10;
 const width=wide?1190.55:841.89,height=wide?841.89:595.28;
 const left=32,right=32,top=height-34,bottom=34,usable=width-left-right;
 const pages=[];
 for(const [sectionIndex,section] of sections.entries()){
  const headers=section.headers||[],values=section.rows||[],all=[...values,...(section.totalRow?[section.totalRow]:[])];
  const weights=headers.map((label,i)=>/respons[aá]vel|cond[oô]mino/i.test(label)?2.6:/lote/i.test(label)?1.35:/situa[cç][aã]o/i.test(label)?1.6:1.35);
  const sumWeights=weights.reduce((x,y)=>x+y,0)||1,columns=weights.map(w=>usable*w/sumWeights);
  const textSize=headers.length>14?6:headers.length>9?7:8;
  const rowHeight=textSize+10;
  let ops=[],y=top,rowCount=0;
  const put=(x,pos,text,size=9,bold=false)=>{ops.push('0.12 0.20 0.24 rg BT /'+(bold?'F2':'F1')+' '+size+' Tf 1 0 0 1 '+x.toFixed(2)+' '+pos.toFixed(2)+' Tm <'+hex(text)+'> Tj ET');};
  const startPage=()=>{
   if(ops.length)pages.push(ops);
   ops=[];y=top;rowCount=0;
   put(left,y,'PONTAL DA SERRA · RELATÓRIO',13,true);y-=20;
   put(left,y,crop(section.title||'Relatório mensal',usable,11),11,true);y-=17;
   put(left,y,'Competência: '+String(section.period||'')+'   |   '+String(section.privacy||''),8);y-=20;
   if(!headers.length)return;
   let x=left;for(let j=0;j<headers.length;j++){put(x+2,y,crop(headers[j],columns[j],textSize),textSize,true);x+=columns[j];}
   y-=rowHeight;ops.push('0.55 0.62 0.65 RG 0.5 w '+left+' '+(y+rowHeight-4).toFixed(2)+' m '+(width-right)+' '+(y+rowHeight-4).toFixed(2)+' l S');
  };
  startPage();
  for(let i=0;i<all.length;i++){
   if(y-rowHeight<bottom+22)startPage();
   const row=all[i],totals=Boolean(section.totalRow)&&i===all.length-1;
   let x=left;
   for(let j=0;j<headers.length;j++){put(x+2,y,crop(fmt(row[j],j,moneyColumns(section)),columns[j],textSize),textSize,totals);x+=columns[j];}
   if(i%2===1&&!totals)ops.push('0.85 0.88 0.89 RG 0.25 w '+left+' '+(y-5).toFixed(2)+' m '+(width-right)+' '+(y-5).toFixed(2)+' l S');
   y-=rowHeight;rowCount++;
  }
  const note=(section.notes||[]).slice(0,3);
  for(const line of note){if(y-22<bottom+22)startPage();put(left,y,crop(line,usable,7),7);y-=12;}
  pages.push(ops);
  if(sectionIndex<sections.length-1){} 
 }
 pages.forEach((ops,i)=>ops.push('0.40 0.46 0.48 rg BT /F1 8 Tf 1 0 0 1 '+(width-right-75).toFixed(2)+' 18 Tm <'+hex('Página '+(i+1)+' de '+pages.length)+'> Tj ET'));
 return pdfDocument(pages,width,height);
}
