export const PORTRAITS_BUCKET = 'pontal-responsible-portraits';
export const PORTRAIT_MAX_BYTES = 40 * 1024;
const TARGET_BYTES = 24 * 1024;

export function profileForm(profile, { h, lots, principal, demo, defaultName = '', defaultPhone = '' }) {
  return `<form id="personal-profile-form">
    <p><strong>Lotes vinculados</strong> · ${h(lots.join(', ') || 'Em conferência')}</p>
    <p class="mini muted">Se faltar um lote ou algum número estiver incorreto, fale com a administração.</p>
    ${demo ? '<p class="note">Demonstração. Use apenas dados fictícios.</p>' : ''}
    <div class="field"><label for="profile-name">Nome completo</label>
      <input id="profile-name" name="full_name" autocomplete="name" required minlength="3" maxlength="160" value="${h(profile.full_name || defaultName)}"></div>
    <div class="field"><label for="profile-cpf">CPF</label>
      <input id="profile-cpf" name="cpf" inputmode="numeric" autocomplete="off" maxlength="18" value="${h(profile.cpf)}" required></div>
    <div class="field"><label for="profile-phone">Telefone com DDD</label>
      <input id="profile-phone" name="phone" type="tel" autocomplete="tel" maxlength="24" value="${h(profile.phone || defaultPhone)}" required></div>
    ${principal ? `<fieldset class="profile-photo">
      <legend>Foto 3×4 do responsável</legend>
      <p id="profile-photo-help" class="mini muted">Tire a selfie de frente, sem chapéu ou boné, com o rosto inteiro visível e bem iluminado.</p>
      <div class="actions">
        <button id="profile-take-photo" class="btn outline" type="button" aria-describedby="profile-photo-help">Tirar selfie</button>
        <button id="profile-choose-photo" class="btn light" type="button">Escolher foto</button>
      </div>
      <input id="profile-camera" name="camera_photo" type="file" accept="image/*" capture="user" hidden>
      <input id="profile-gallery" name="gallery_photo" type="file" accept="image/*" hidden>
      <small id="profile-photo-status" role="status">${profile.photo_path ? 'Foto cadastrada. Se quiser, você pode trocar.' : 'A foto é obrigatória para concluir o cadastro do responsável.'}</small>
    </fieldset>` : '<p class="mini muted">Sua conta está vinculada como familiar. A foto é solicitada apenas à conta marcada como responsável pelo cadastro. Se você for o responsável, peça à administração para conferir seu vínculo.</p>'}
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
