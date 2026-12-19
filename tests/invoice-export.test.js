import test from 'node:test';import assert from 'node:assert/strict';
import {invoicePdfFilename,makeInvoicePdf,makeInvoiceBundle,zipInvoiceFiles} from '../invoice-export.js';
test('nome do PDF usa a competência e agrupa os lotes sem duplicar',()=>{
 assert.equal(invoicePdfFilename('2026-11',['14']),'Fatura_Nov_26_Lote_14.pdf');
 assert.equal(invoicePdfFilename('2026-11',['18-B','9-A','4','9-A']),'Fatura_Nov_26_Lote_4_e_9-A_e_18-B.pdf');
 assert.equal(invoicePdfFilename('2026-12',[]),'Fatura_Dez_26_Sem_Lote.pdf');
 assert.throws(()=>invoicePdfFilename('2026-13',['14']));
});
test('o arquivo nasce com uma página, até com muitas rubricas e QR',()=>{
 const pdf=Buffer.from(makeInvoicePdf({owner:'José',items:Array.from({length:110},(_,i)=>({label:'Rubrica '+i,amount:'R$ 10,00'})),pix:{code:'PixTeste'}},{matrix:{size:21,get:(r,c)=>(r+c)%2}})).toString('ascii');
 assert.match(pdf,/\/Type \/Pages \/Kids \[3 0 R\] \/Count 1/);
 assert.match(pdf,/\/MediaBox \[0 0 595\.28 841\.89\]/);
 const offset=Number(pdf.split('startxref\n')[1].split('\n')[0]);assert.equal(pdf.slice(offset,offset+4),'xref');
 assert.throws(()=>makeInvoicePdf({pix:{code:'PixTeste'}}),/QR Code/);
});
test('ZIP guarda dois PDFs com nomes únicos, sem juntá-los',async()=>{
 const z=await zipInvoiceFiles([{filename:'Fatura_Nov_26_Lote_14.pdf',data:new Uint8Array([1,2])},{filename:'Fatura_Nov_26_Lote_14.pdf',data:new Uint8Array([3])}]).arrayBuffer();
 const d=new DataView(z);assert.equal(d.getUint32(0,true),0x04034b50);
 const b=Buffer.from(z);assert.ok(b.includes('Fatura_Nov_26_Lote_14.pdf'));assert.ok(b.includes('Fatura_Nov_26_Lote_14_2.pdf'));
 assert.equal(d.getUint16(z.byteLength-12,true),2);
});

test('faturas do mesmo atendimento têm páginas individuais e um único Pix consolidado',()=>{
 const data={owner:'Exemplo',items:[{label:'Taxa',amount:'R$ 10,00'}]};
 const pix={title:'Pix selecionado',pix:{code:'PixExemplo'}};
 const pages=[{data},{data},{data:pix,matrix:{size:21,get:()=>false}}];
 const pdf=Buffer.from(makeInvoiceBundle(pages)).toString('ascii');
 assert.match(pdf,/\/Kids \[3 0 R 4 0 R 5 0 R\] \/Count 3/);
 assert.equal(pdf.split(Buffer.from('PixExemplo').toString('hex')).length-1,1);
 assert.throws(()=>makeInvoiceBundle([]),/Escolha/);
});

test('quitada apresenta a cor do responsável, identificador do recibo e emissão em Brasília',()=>{
 const issuedAt=new Date('2026-12-19T00:15:06Z');
 const receiptId='00000000-0000-4000-8000-000000000001';
 const data={month:'Novembro',year:'2026',due:'20 de dezembro de 2026',issuedAt,ranch:'Rancho de teste',
  items:[{label:'13º salário e férias',amount:'R$ 10,80'}],
  totals:[{label:'Valor original desta fatura',amount:'R$ 203,42'},{label:'Saldo desta fatura',amount:'R$ 0,00'}]};
 const read=settlement=>Buffer.from(makeInvoicePdf({...data,settlement})).toString('ascii');
 const emit='Documento emitido em 18/12/2026 às 21:15:06 (horário de Brasília)';
 const encoded=s=>Buffer.from(s,'latin1').toString('hex');
 for(const [ink,signer,color] of [['blue','Oliveira','0.04 0.25 0.62'],['red','Fábio Aguiar','0.72 0.055 0.09']]){
  const pdf=read({date:'30/11/2026',ink,signer,receiptId});
  assert.ok(pdf.includes(color+' RG'));
  for(const text of ['Recebido em:',signer,'Identificador do recebimento: '+receiptId,emit,'Rancho de teste']){
   assert.ok(pdf.includes('<'+encoded(text)+'>'),text);
  }
 }
 const open=read(null);
 assert.ok(open.includes('<'+encoded(emit)+'>'));
 assert.ok(!open.includes('<5041474f>'));
 assert.ok(!open.includes('/FontFile2'));
});
