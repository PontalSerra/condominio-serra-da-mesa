import {addressForm,addressFromForm,addressErrors} from './endereco.js';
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
      <small id="profile-photo-status" role="status">${profile.photo_path ? 'Foto cadastrada. Se quiser, você pode trocar.' : 'A foto é obrigatória para concluir seu cadastro.'}</small>
    </fieldset>`}
    <button class="btn primary" type="submit">Salvar meus dados</button>
  </form>`;
}

export function bindPortrait(form) {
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
      status.textContent = 'Foto selecionada. Salve seus dados para concluir.';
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
export function profileErrors(data) {
  const {full_name,cpf,phone}=data;
  const errors = [];
  if (!full_name?.trim() || full_name.trim().split(/\s+/).length < 2) errors.push('Informe seu nome completo, com sobrenome.');
  if (!validCPF(cpf)) errors.push('Confira o CPF informado.');
  const number = String(phone || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
  if (!/^\d{10,11}$/.test(number)) errors.push('Informe um telefone com DDD.');
  return [...errors,...addressErrors(data.address||addressFromForm(data),data.birth_date)];
}

export function ownershipForm(ownership,{h}){
 const o=ownership||{},contacts=(o.contacts||[]).filter(c=>c.relationship==='co_owner'),users=o.users||[];
 return `<fieldset class="profile-ownership"><legend>Proprietários e contatos do cadastro</legend><div class="field"><label>Há mais de um proprietário?</label><select name="has_coowners" required><option value="">Selecione</option><option value="no" ${o.has_coowners===false?'selected':''}>Não</option><option value="yes" ${o.has_coowners===true?'selected':''}>Sim</option></select></div>${contacts.length?'<p>Coproprietários já informados: '+contacts.map(c=>h(c.full_name)).join(', ')+'</p>':''}<div class="coowner-entry" ${o.has_coowners!==true?'hidden':''}><p>Informe nome e celular do coproprietário. Ele completará os próprios dados ao entrar.</p><div class="form-grid"><div class="field"><label>Nome do coproprietário${contacts.length?' adicional':''}</label><input name="coowner_name" maxlength="160"></div><div class="field"><label>Celular com DDD</label><input name="coowner_phone" type="tel" maxlength="24"></div></div></div>${['billing','voting'].map(kind=>`<div class="field"><label>${kind==='billing'?'Contato para cobranças':'Representante para votação'}</label><select name="${kind}_user_id"><option value="">Conta principal do cadastro</option>${users.map(u=>`<option value="${h(u.user_id)}" ${o[kind+'_user_id']===u.user_id?'selected':''}>${h(u.full_name||u.email||'Conta vinculada')}</option>`).join('')}</select></div>`).join('')}<p class="mini muted">As funções podem ficar com pessoas diferentes. A escolha do contato de cobrança não transfere a responsabilidade pelo pagamento. A representação para votação vale para novas consultas.</p></fieldset>`;
}

export const IDENTITY_BUCKET = 'pontal-identity-documents';
export function identityForm() {
  return `<form id="identity-documents-form">
    <div class="field"><label for="identity-front">Frente da carteira de identidade</label>
      <input id="identity-front" name="front" type="file" accept="image/*" required></div>
    <div class="field"><label for="identity-back">Verso da carteira de identidade</label>
      <input id="identity-back" name="back" type="file" accept="image/*" required></div>
    <button class="btn primary" type="submit">Enviar documento</button>
  </form>`;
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
    for (const quality of [0.9, 0.8, 0.7]) {
      const image = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
      if (image && image.size <= 2 * 1024 * 1024) return image;
    }
    throw Error('A foto ficou grande. Tire outra com o documento inteiro enquadrado.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
