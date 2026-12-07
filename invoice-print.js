// A4 com margem interna: todo o documento é medido e escalado como uma peça só.
export function invoicePrintScale(width,height,availableWidth,availableHeight){
 if(![width,height,availableWidth,availableHeight].every(n=>Number.isFinite(n)&&n>0))return null;
 return Math.min(1,availableWidth/width,availableHeight/height);
}
let clearActivePrint;
export function printInvoiceSinglePage(bill){
 if(!bill)throw Error('A fatura não está disponível para impressão.');
 clearActivePrint?.();
 const sheet=document.createElement('div'), area=document.createElement('div'), content=document.createElement('div');
 sheet.className='invoice-print-sheet';
 area.className='invoice-print-area';
 content.className='invoice-print-content';
 sheet.setAttribute('aria-hidden','true');
 const copy=bill.cloneNode(true);
 copy.removeAttribute('id');
 copy.querySelectorAll('.no-print').forEach(el=>el.remove());
 copy.querySelectorAll('details').forEach(el=>el.open=true);
 content.append(copy);
 area.append(content);
 sheet.append(area);
 document.body.append(sheet);
 const paper=document.createElement('style');
 paper.media='print';
 paper.textContent='@page { size: A4 portrait; margin: 0; }';
 document.head.append(paper);
 document.body.classList.add('printing-invoice-single');
 function fit(){
  const width=content.offsetWidth,height=content.offsetHeight;
  // Uma pequena folga evita que o arredondamento do navegador encoste na margem.
  const availableWidth=area.clientWidth,availableHeight=area.clientHeight;
  const scale=invoicePrintScale(width,height,availableWidth,availableHeight-1);
  if(scale===null)return false;
  content.style.transform='scale('+scale+')';
  content.style.left=Math.max(0,(availableWidth-width*scale)/2)+'px';
  return true;
 }
 function cleanup(){
  if(clearActivePrint!==cleanup)return;
  clearActivePrint=undefined;
  window.removeEventListener('beforeprint',fit);
  window.removeEventListener('afterprint',cleanup);
  document.body.classList.remove('printing-invoice-single');
  sheet.remove();
  paper.remove();
 }
 clearActivePrint=cleanup;
 window.addEventListener('beforeprint',fit);
 window.addEventListener('afterprint',cleanup);
 try{
  if(!fit())throw Error('Não foi possível ajustar a fatura ao papel.');
  window.print();
 }catch(error){cleanup();throw error;}
}
