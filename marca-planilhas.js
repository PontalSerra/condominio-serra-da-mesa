// As duas rotas recebem apenas livros novos, construídos localmente pelo Pontal.
// O desenho flutua na parte superior da primeira linha. Nenhuma célula muda de lugar.
import {logoJpeg} from './marca-documentos.js';
const main='http://schemas.openxmlformats.org/';
const rel=main+'officeDocument/2006/relationships';
const header='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const link=(kind,target)=>header+'<Relationships xmlns="'+main+'package/2006/relationships"><Relationship Id="rIdLogo" Type="'+rel+'/'+kind+'" Target="'+target+'"/></Relationships>';
const drawing=header+`<xdr:wsDr xmlns:xdr="${main}drawingml/2006/spreadsheetDrawing" xmlns:a="${main}drawingml/2006/main" xmlns:r="${rel}">
<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>38100</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>38100</xdr:rowOff></xdr:from>
<xdr:ext cx="1615440" cy="388620"/><xdr:pic>
<xdr:nvPicPr><xdr:cNvPr id="1" name="Tucunaré" descr="Pontal da Serra"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>
<xdr:blipFill><a:blip r:embed="rIdLogo"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>
<xdr:spPr><a:xfrm><a:off x="38100" y="38100"/><a:ext cx="1615440" cy="388620"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr>
</xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>`;
export function writePontalWorkbook(book,XLSX){
 const {CFB}=XLSX;
 const Sheets={...book.Sheets};
 for(const name of book.SheetNames){
  const sheet=Sheets[name],rows=[...(sheet['!rows']||[])];
  rows[0]={hpt:62};
  Sheets[name]={...sheet,'!rows':rows};
 }
 const bytes=XLSX.write({...book,Sheets},{type:'array',bookType:'xlsx'});
 const zip=CFB.read(new Uint8Array(bytes),{type:'array'});
 const enc=new TextEncoder(),dec=new TextDecoder();
 const add=(path,data)=>CFB.utils.cfb_add(zip,path,typeof data==='string'?enc.encode(data):data);
 const xml=path=>dec.decode(CFB.find(zip,'/'+path).content);
 add('xl/media/tucunare.jpg',Uint8Array.from(atob(logoJpeg),c=>c.charCodeAt(0)));
 let types=xml('[Content_Types].xml');
 if(!types.includes('Extension="jpg"'))types=types.replace('<Override ','<Default Extension="jpg" ContentType="image/jpeg"/><Override ');
 book.SheetNames.forEach((_,index)=>{
  const n=index+1, sheet='xl/worksheets/sheet'+n+'.xml',path='xl/drawings/drawing'+n+'.xml';
  const data=xml(sheet);
  if(CFB.find(zip,'/xl/worksheets/_rels/sheet'+n+'.xml.rels')||!data.includes('</worksheet>'))throw Error('Confira os vínculos da planilha antes de exportar.');
  add(sheet,data.replace('</worksheet>','<drawing xmlns:r="'+rel+'" r:id="rIdLogo"/></worksheet>'));
  add('xl/worksheets/_rels/sheet'+n+'.xml.rels',link('drawing','../drawings/drawing'+n+'.xml'));
  add(path,drawing);
  add('xl/drawings/_rels/drawing'+n+'.xml.rels',link('image','../media/tucunare.jpg'));
  types=types.replace('</Types>','<Override PartName="/'+path+'" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>');
 });
 add('[Content_Types].xml',types);
 return new Uint8Array(CFB.write(zip,{type:'array',fileType:'zip',compression:true}));
}
