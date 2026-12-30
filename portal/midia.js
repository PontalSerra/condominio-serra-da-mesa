// Tudo até o clique em "Enviar para revisão" é local. O JPEG da prévia é o do envio.
const MB=1024*1024;
const formatos=['image/jpeg','image/png','image/webp','image/heic','image/heif'];
export function verificarArquivo(file){
 if(!file)return;
 if(!file.size)throw Error('O arquivo está vazio. Escolha outro ou remova o anexo.');
 if(file.type==='video/mp4'){
  if(file.size>8*MB)throw Error('O vídeo passa de 8 MB. Escolha um trecho menor ou remova o vídeo.');
 }else{
  if(!formatos.includes(file.type))throw Error('Escolha uma foto JPEG, PNG, WebP ou HEIC, ou um vídeo MP4.');
  if(file.size>24*MB)throw Error('A foto passa de 24 MB. Escolha uma foto menor ou remova o arquivo.');
 }
}
async function preparar(file){
 verificarArquivo(file);
 if(file.type==='video/mp4'){
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(String.fromCharCode(...bytes.slice(4,8))!=='ftyp')throw Error('Não reconheci este vídeo como MP4. Escolha outro arquivo.');
  const texto=new TextDecoder('latin1').decode(bytes);
  if(/Exif\x00\x00|com\.apple\.quicktime\.location|©xyz|location\.ISO6709/i.test(texto))throw Error('Retire os dados de localização do vídeo antes de enviar ou escolha outro arquivo.');
  // A prévia e o envio usam a mesma cópia já lida, mesmo se a origem for temporária.
  return new Blob([bytes],{type:'video/mp4'});
 }
 const img=new Image(),src=URL.createObjectURL(file);
 try{
  img.src=src;
  await img.decode();
  const escala=Math.min(1,1800/Math.max(img.naturalWidth,img.naturalHeight));
  const tela=document.createElement('canvas');
  tela.width=Math.max(1,Math.round(img.naturalWidth*escala));
  tela.height=Math.max(1,Math.round(img.naturalHeight*escala));
  const ctx=tela.getContext('2d',{alpha:false});
  ctx.fillStyle='#fff';ctx.fillRect(0,0,tela.width,tela.height);
  ctx.drawImage(img,0,0,tela.width,tela.height);
  const jpeg=await new Promise(ok=>tela.toBlob(ok,'image/jpeg',.87));
  if(!jpeg||jpeg.size>8*MB)throw Error();
  return jpeg;
 }catch{throw Error('Não foi possível preparar essa foto. Tente uma imagem JPEG ou PNG.')}
 finally{URL.revokeObjectURL(src)}
}
function tamanho(blob){
 return blob.size>=MB?(blob.size/MB).toLocaleString('pt-BR',{maximumFractionDigits:2})+' MB':Math.ceil(blob.size/1024)+' KB';
}
export function prepararMidia(form,atualizarCapa){
 const campo=form.elements.arquivo,btn=form.querySelector('[type=submit]');
 const caixa=form.querySelector('.midia'),amostra=form.querySelector('#amostra');
 const nota=form.querySelector('#tipo-midia'),aviso=form.querySelector('.aviso');
 let anexo=null,endereco='',numero=0;
 const escolher=form.querySelector('#escolher-anexo');
 const pausar=()=>amostra.querySelector('video')?.pause();
 const liberar=()=>{
  pausar();
  amostra.replaceChildren();
  if(endereco)URL.revokeObjectURL(endereco);
  endereco='';anexo=null;
 };
 function reset(){
  numero++;liberar();escolher.textContent='Escolher foto ou vídeo';
  caixa.hidden=true;nota.textContent='';aviso.textContent='';
  campo.removeAttribute('aria-invalid');
  btn.disabled=false;
  form.elements.consentimento.checked=false;
  atualizarCapa();
 }
 function limpar(){campo.value='';reset()}
 form.querySelector('#remover').onclick=()=>{limpar();campo.focus()};
 campo.onchange=async()=>{
  reset();
  const arquivo=campo.files[0];
  if(!arquivo)return;
  const atual=numero;escolher.textContent='Trocar foto ou vídeo';
  caixa.hidden=false;nota.textContent='Preparando a prévia…';btn.disabled=true;
  try{
   const pronto=await preparar(arquivo);
   if(atual!==numero)return;
   anexo=pronto;
   const foto=pronto.type==='image/jpeg';
   const el=document.createElement(foto?'img':'video');
   if(foto)el.alt='Prévia da foto que será enviada';
   else{el.controls=true;el.playsInline=true;el.preload='metadata'}
   el.onerror=()=>{
    if(atual===numero)nota.textContent='Este aparelho não conseguiu exibir a prévia. Confira o arquivo antes de enviar.';
   };
   endereco=URL.createObjectURL(pronto);
   el.src=endereco;amostra.append(el);
   nota.textContent=(foto?'Foto pronta · ':'Vídeo MP4 · ')+tamanho(pronto);
   btn.disabled=false;
   atualizarCapa();
  }catch(e){
   if(atual!==numero)return;
   liberar();
   nota.textContent=e.message;
   campo.setAttribute('aria-invalid','true');
   btn.disabled=true;
  }
 };
 return {
  limpar,pausar,
  foto:()=>anexo?.type==='image/jpeg',
  arquivo(){
   if(campo.files.length&&!anexo)throw Error('Verifique o anexo antes de continuar.');
   return anexo;
  }
 };
}
