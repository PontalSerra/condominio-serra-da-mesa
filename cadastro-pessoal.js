import {addressForm,addressFromForm,addressErrors,birthDateError} from './endereco.js';
export const PORTRAITS_BUCKET = 'pontal-responsible-portraits';
export const PORTRAIT_MAX_BYTES = 40 * 1024;
const TARGET_BYTES = 24 * 1024;

export function profileForm(profile, { h, lots, principal, demo, defaultPhone = '',ownership = null }) {
  const hasSavedProfile = profileComplete(profile);
  return `<form id="personal-profile-form">
    <div class="profile-current-photo"></div>
    <p><strong>Lotes vinculados</strong> · ${h(lots.join(', ') || 'Em conferência')}</p>
    <p class="mini muted">Se faltar um lote ou algum número estiver incorreto, fale com a administração.</p>
    ${demo ? '<p class="note">Demonstração. Use apenas dados fictícios.</p>' : ''}
    <div class="field"><label for="profile-name">Nome completo</label>
      <input id="profile-name" name="full_name" autocomplete="${hasSavedProfile ? 'name' : 'off'}" required minlength="3" pattern=".*\\s+.*" maxlength="160" value="${h(hasSavedProfile ? profile.full_name : '')}"></div>
    <div class="field"><label for="profile-cpf">CPF</label>
      <input id="profile-cpf" name="cpf" inputmode="numeric" autocomplete="off" maxlength="18" value="${h(profile.cpf)}" required></div>
    <div class="field"><label for="profile-phone">Telefone com DDD</label>
      <input id="profile-phone" name="phone" type="tel" autocomplete="tel" maxlength="24" value="${h(profile.phone || defaultPhone)}" required></div>
    ${addressForm(profile,{h})}
    ${principal?ownershipForm(ownership,{h}):''}
    ${`<fieldset class="profile-photo">
      <legend>Sua foto 3×4</legend>
      <p id="profile-photo-help" class="mini muted">Tire a selfie de frente, sem chapéu ou boné, com o rosto inteiro visível e bem iluminado.</p>
      <div class="actions">
        <button id="profile-take-photo" class="btn outline" type="button" aria-describedby="profile-photo-help">Tirar selfie</button>
        <button id="profile-choose-photo" class="btn light" type="button">Escolher foto</button>
      </div>
      <input id="profile-camera" name="camera_photo" type="file" accept="image/*" capture="user" hidden>
      <input id="profile-gallery" name="gallery_photo" type="file" accept="image/*" hidden>
      <small id="profile-photo-status" role="status">${profile.photo_path ? 'Foto cadastrada. Se quiser, você pode trocar.' : 'Escolha uma foto do rosto para continuar.'}</small>
    </fieldset>`}
    <section class="note profile-review"><strong>Confira antes de salvar</strong>
     <p>Lotes · ${h(lots.join(', ') || 'Em conferência')}</p>
     <p data-review-phone></p><p data-review-address></p>
     <button type="button" class="btn outline" data-review-edit="phone">Corrigir telefone</button>
     <button type="button" class="btn outline" data-review-edit="address_cep">Corrigir endereço</button></section>
    <button class="btn primary" type="submit">Salvar meus dados</button>
  </form>`;
}

export function bindPortrait(form) {
  const review=form.querySelector('.profile-review');
  if(review){
    const update=()=>{
      const value=name=>form.elements.namedItem(name)?.value.trim()||'';
      const parts=['street','number','complement','district','city','uf','cep'].map(k=>value('address_'+k)).filter(Boolean);
      review.querySelector('[data-review-phone]').textContent='Telefone · '+(value('phone')||'Preencha o telefone');
      review.querySelector('[data-review-address]').textContent='Endereço · '+(parts.join(', ')||'Preencha o endereço');
    };
    form.addEventListener('input',update);form.addEventListener('change',update);update();
    review.addEventListener('click',event=>{
      const target=event.target.closest('[data-review-edit]')?.dataset.reviewEdit;
      if(target){const input=form.elements.namedItem(target);form.showField?.(input);input?.focus();}
    });
  }
  const camera = form.elements.camera_photo;
  if (!camera) return;
  const gallery = form.elements.gallery_photo;
  const status = form.querySelector('#profile-photo-status');
  form.querySelector('#profile-take-photo').addEventListener('click', () => camera.click());
  form.querySelector('#profile-choose-photo').addEventListener('click', () => gallery.click());
  for (const [input, other] of [[camera, gallery], [gallery, camera]]) {
    input.addEventListener('change', () => {
      if (!input.files.length) return;
      other.value = '';
      status.textContent = 'Foto selecionada. Grave seus dados para continuar.';
      const preview = document.createElement('img');
      const localUrl = URL.createObjectURL(input.files[0]);
      preview.className = 'profile-portrait';preview.width = 90;preview.height = 120;preview.alt = 'Prévia da sua foto';
      preview.onload = preview.onerror = () => URL.revokeObjectURL(localUrl);preview.src = localUrl;
      form.querySelector('.profile-current-photo')?.replaceChildren(preview);
    });
  }
}

export async function compressPortrait(file) {
  if (!file || file.size === 0) throw Error('Tire ou selecione uma foto.');
  const url = URL.createObjectURL(file);
  try {
    const photo = new Image();
    photo.src = url;
    try { await photo.decode(); } catch { throw Error('Não consegui abrir a foto. Tire outra ou escolha uma imagem JPG.'); }
    const cropWidth = Math.min(photo.naturalWidth, photo.naturalHeight * 3 / 4);
    const cropHeight = cropWidth * 4 / 3;
    const canvas = document.createElement('canvas');
    for (const width of [240, 180]) {
      canvas.width = width;
      canvas.height = width * 4 / 3;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) throw Error('Não foi possível preparar a foto neste aparelho.');
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(photo, (photo.naturalWidth - cropWidth) / 2, (photo.naturalHeight - cropHeight) / 2,
        cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.75, 0.6, 0.45]) {
        const file = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
        if (file && file.size <= (width === 240 ? TARGET_BYTES : PORTRAIT_MAX_BYTES)) return file;
      }
    }
    throw Error('A foto ficou grande. Tire outra com o rosto perto da câmera.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function profileComplete(profile) {
  return !!(profile && profile.full_name?.trim().split(/\s+/).length >= 2 && validCPF(profile.cpf)
    && /^\d{10,11}$/.test(profile.phone || '') && profile.photo_path && !addressErrors(profile.address,profile.birth_date).length);
}
export function validCPF(value) {
  const cpf = String(value || '').replace(/\D/g, '');
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  for (let n = 9; n <= 10; n++) {
    const sum = [...cpf.slice(0, n)].reduce((total, digit, i) => total + Number(digit) * (n + 1 - i), 0);
    if ((sum * 10 % 11) % 10 !== Number(cpf[n])) return false;
  }
  return true;
}
export function personalErrors(data) {
  const {full_name,cpf,phone}=data;
  const errors = [];
  if (!full_name?.trim() || full_name.trim().split(/\s+/).length < 2) errors.push('Informe seu nome completo, com sobrenome.');
  if (!validCPF(cpf)) errors.push('Confira o CPF informado.');
  const number = String(phone || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
  if (!/^\d{10,11}$/.test(number)) errors.push('Informe um telefone com DDD.');
  const birthError=birthDateError(data.birth_date);
  if(birthError)errors.push(birthError);
  return errors;
}
export function profileErrors(data) {
  return [...new Set([...personalErrors(data),...addressErrors(data.address||addressFromForm(data),data.birth_date)])];
}

export function ownershipForm(ownership,{h}){
 const o=ownership||{},contacts=(o.contacts||[]).filter(c=>c.relationship==='co_owner'),users=o.users||[];
 return `<fieldset class="profile-ownership"><legend>Proprietários e contatos do cadastro</legend><p>O coproprietário também é dono do lote. A pessoa autorizada tem acesso por convite, sem se tornar proprietária.</p><div class="field"><label for="profile-ownership-count">Há mais de um proprietário?</label><select id="profile-ownership-count" name="has_coowners" required><option value="">Selecione</option><option value="no" ${o.has_coowners===false?'selected':''}>Não</option><option value="yes" ${o.has_coowners===true?'selected':''}>Sim</option></select></div>${contacts.length?'<p>Coproprietários já informados: '+contacts.map(c=>h(c.full_name)).join(', ')+'</p>':''}<div class="coowner-entry" ${o.has_coowners!==true?'hidden':''}><p>Informe nome e celular do coproprietário. Ele completará os próprios dados ao entrar.</p><div class="form-grid"><div class="field"><label for="profile-coowner-name">Nome do coproprietário${contacts.length?' adicional':''}</label><input id="profile-coowner-name" name="coowner_name" maxlength="160"></div><div class="field"><label for="profile-coowner-phone">Celular com DDD</label><input id="profile-coowner-phone" name="coowner_phone" type="tel" maxlength="24"></div></div></div>${['billing','voting'].map(kind=>`<div class="field"><label for="profile-${kind}">${kind==='billing'?'Contato para cobranças':'Representante para votação'}</label><select id="profile-${kind}" name="${kind}_user_id"><option value="">Conta principal do cadastro</option>${users.map(u=>`<option value="${h(u.user_id)}" ${o[kind+'_user_id']===u.user_id?'selected':''}>${h(u.full_name||u.email||'Conta vinculada')}</option>`).join('')}</select></div>`).join('')}<p class="mini muted">As funções podem ficar com pessoas diferentes. A escolha do contato de cobrança não transfere a responsabilidade pelo pagamento. A representação para votação vale para novas consultas.</p></fieldset>`;
}

export const IDENTITY_BUCKET = 'pontal-identity-documents';
export function identityForm(label='Enviar documento'){
 return `<form id="identity-documents-form">
  <div class="actions"><button class="btn primary" type="button" id="identity-camera">Tirar fotos</button>
   <button class="btn outline" type="button" id="identity-saved">Escolher arquivo salvo</button></div>
  <input type="file" id="identity-file" accept="image/*,application/pdf,.pdf" multiple hidden>
  <div id="identity-camera-fields" hidden>
   <label class="field">Frente<input id="identity-front" name="front" type="file" accept="image/*" capture="environment"></label>
   <label class="field">Verso<input id="identity-back" name="back" type="file" accept="image/*" capture="environment"></label>
  </div>
  <p class="mini">Use duas fotos, uma imagem com os dois lados ou um PDF com uma ou duas páginas. O Pontal salva as imagens das páginas.</p>
  <p role="status"></p><div id="identity-preview"></div>
  <label id="identity-check" hidden><input type="checkbox" name="both"> Conferi que a frente e o verso estão completos e legíveis.</label>
  <button class="btn primary" type="submit" disabled>${label}</button></form>`;
}

async function renderDocumentPDF(file){
 if(!file.size||file.size>15*1024*1024)throw Error('Use um PDF de até 15 MB.');
 const pdf=await import('./vendor/pdfjs/pdf.min.mjs');
 pdf.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdfjs/pdf.worker.min.mjs',import.meta.url).href;
 const task=pdf.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,useWasm:false,
  enableXfa:false,stopAtErrors:true,maxImageSize:20000000});
 try{
  const doc=await task.promise;
  if(doc.numPages<1||doc.numPages>2)throw Error('Escolha apenas a identidade, em uma ou duas páginas.');
  const out=[];
  for(let index=1;index<=doc.numPages;index++){
   const page=await doc.getPage(index),size=page.getViewport({scale:1});
   const viewport=page.getViewport({scale:1800/Math.max(size.width,size.height)});
   const canvas=document.createElement('canvas');
   canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
   await page.render({canvas,viewport}).promise;
   out.push(await encodeIdentity(canvas));canvas.width=0;
  }
  return out;
 }catch(e){
  if(e.message?.startsWith('Escolha apenas'))throw e;
  throw Error('Não consegui ler o PDF. Use um PDF sem senha ou escolha as fotos dos dois lados.');
 }finally{await task.destroy();}
}
async function encodeIdentity(canvas){
 for(const quality of [0.9,0.8,0.7]){
  const image=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
  if(image&&image.size<=2*1024*1024)return image;
 }
 throw Error('A imagem ficou grande. Tente novamente com o documento inteiro enquadrado.');
}

export function bindIdentity(form,backOnly=false){
 const q=sel=>form.querySelector(sel),file=q('#identity-file'),camera=q('#identity-camera-fields'),
  preview=q('#identity-preview'),status=q('[role=status]'),submit=q('[type=submit]'),both=q('[name=both]');
 if(backOnly){
  q('#identity-camera').textContent='Fotografar o verso';
  file.multiple=false;
  q('.mini').textContent='A frente será mantida. Envie uma foto ou um PDF de uma página com o verso.';
  both.nextSibling.textContent=' Conferi que o verso está completo e legível.';
  submit.textContent='Enviar verso';
 }
 let version=0;
 function reset(){
  version++;form.imagesReady=null;both.checked=false;both.required=false;both.parentElement.hidden=true;
  submit.disabled=true;preview.replaceChildren();status.textContent='';
 }
 async function prepare(files){
  reset();const v=version;
  try{
   if(!files.length)return;
   const pdf=files.some(x=>x.type==='application/pdf'||/\.pdf$/i.test(x.name));
   if(files.length>2||pdf&&files.length!==1)throw Error('Escolha um PDF ou até duas imagens.');
   status.textContent='Preparando a prévia…';
   const images=pdf?await renderDocumentPDF(files[0]):await Promise.all(files.map(prepareIdentityPhoto));
   if(backOnly&&images.length!==1)throw Error('Escolha só o verso, em uma foto ou uma página de PDF.');
   if(v!==version||!form.isConnected)return;
   for(const [i,blob] of images.entries()){
    const img=document.createElement('img'),url=URL.createObjectURL(blob);
    img.alt=backOnly?'Verso':images.length===1?'Frente e verso':i?'Verso':'Frente';img.style.width='100%';
    const figure=document.createElement('figure'),caption=document.createElement('figcaption');
    caption.textContent=img.alt;figure.style.margin='0 0 12px';
    img.onload=img.onerror=()=>URL.revokeObjectURL(url);img.src=url;figure.append(caption,img);preview.append(figure);
   }
   form.imagesReady=images;both.parentElement.hidden=false;both.required=true;
   status.textContent=backOnly?'Confira o verso antes de enviar.':images.length===1?'Os dois lados devem aparecer nesta imagem. Se faltar um lado, selecione as duas fotos juntas.':'Confira os dois lados antes de enviar.';
  }catch(e){if(version===v)status.textContent=e.message||'Não consegui abrir o arquivo.';}
 }
 both.onchange=()=>{submit.disabled=!both.checked||!form.imagesReady;};
 q('#identity-camera').onclick=()=>{
  camera.hidden=backOnly;
  if(backOnly){form.elements.back.click();return;}
  if(!form.elements.front.files.length)form.elements.front.click();
  else if(!form.elements.back.files.length)form.elements.back.click();
  // As duas fotos continuam selecionadas. Cada campo permite trocar apenas seu lado.
 };
 q('#identity-saved').onclick=()=>{file.value='';file.click();};
 file.onchange=()=>{if(file.files.length){camera.hidden=true;void prepare([...file.files]);}};
 camera.onchange=()=>{
  const a=form.elements.front.files[0],b=form.elements.back.files[0];
  if(backOnly&&b)void prepare([b]);else if(a&&b)void prepare([a,b]);else{reset();status.textContent=a?'Agora tire a foto do verso.':'Envie também a frente.';}
 };
}
export async function prepareIdentityPhoto(file) {
  if (!file?.size) throw Error('Selecione as duas fotos do documento.');
  const url = URL.createObjectURL(file);
  try {
    const photo = new Image();
    photo.src = url;
    try { await photo.decode(); } catch { throw Error('Não consegui abrir a foto. Tente uma nova imagem ou use JPG.'); }
    const scale = Math.min(1, 1800 / Math.max(photo.naturalWidth, photo.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(photo.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(photo.naturalHeight * scale));
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw Error('Não foi possível preparar a foto neste aparelho.');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(photo, 0, 0, canvas.width, canvas.height);
    return await encodeIdentity(canvas);
  } finally {
    URL.revokeObjectURL(url);
  }
}
