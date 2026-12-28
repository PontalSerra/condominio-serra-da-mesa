import {makeReportPdf} from './report-pdf.js';

export function documentBytes(report){
 const canvas=document.createElement('canvas').getContext('2d');
 const measure=canvas?(text,size,bold)=>{
  canvas.font=(bold?'bold ':'')+size+'px Arial, sans-serif';
  return canvas.measureText(text).width*1.06;
 }:undefined;
 return makeReportPdf(report,{measure});
}

export function pdfFilename(title){
 return title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9-]+/gi,'_')
  .replace(/^_+|_+$/g,'').slice(0,100)+'.pdf';
}

export function pdfActions(makeBytes,filename,{shareLabel,shareText,print}={}){
 const actions=document.createElement('div');
 actions.className='actions no-print pdf-actions';
 const status=document.createElement('p');
 status.className='mini muted';
 status.setAttribute('role','status');
 status.hidden=true;
 const say=text=>{status.hidden=!text;status.textContent=text;};
 let file,printFile;
 function pdf(forPrint=false){
  if(forPrint&&print){
   printFile??=new File([print.makeBytes()],print.filename,{type:'application/pdf'});
   return printFile;
  }
  file??=new File([makeBytes()],filename,{type:'application/pdf'});
  return file;
 }
 function link(label,download){
  const a=document.createElement('a');
  a.href='#';
  const primary=download?!shareLabel&&!print:!!print;
  a.className=primary?'btn primary':'btn outline';
  a.textContent=label;
  if(download)a.download=filename;
  else{a.target='_blank';a.rel='noopener';}
  a.addEventListener('click',event=>{
   say('');
   try{
    const url=URL.createObjectURL(pdf(!download));
    a.href=url;
    setTimeout(()=>{
     URL.revokeObjectURL(url);
     if(a.href===url)a.href='#';
    },120000);
   }catch(error){
    event.preventDefault();
    say(error.message||'Não foi possível gerar o PDF.');
   }
  });
  return a;
 }
 if(print)actions.append(link(print.label,false));
 if(shareLabel){
  const share=document.createElement('button');
  share.type='button';
  share.className=print?'btn outline':'btn primary';
  share.textContent=shareLabel;
  share.addEventListener('click',async()=>{
   say('');
   try{
    const files=[pdf()];
    if(!navigator.canShare?.({files})||!navigator.share){
     say('Use Baixar PDF e anexe o arquivo à conversa no WhatsApp.');
     return;
    }
    share.disabled=true;
    const payload=shareText?{files,text:shareText}:{files};
    await navigator.share(shareText&&navigator.canShare(payload)?payload:{files});
   }catch(error){
    if(error.name!=='AbortError')say('Use Baixar PDF e anexe o arquivo à conversa no WhatsApp.');
   }finally{share.disabled=false;}
  });
  actions.append(share);
 }
 actions.append(link('Baixar PDF',true));
 if(!print)actions.append(link('Abrir PDF para imprimir',false));
 actions.append(status);
 return actions;
}
