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
    ${principal ? `<div class="field"><label for="profile-photo">Foto 3×4 do responsável</label>
      <input id="profile-photo" name="photo" type="file" accept="image/*" capture="user" ${profile.photo_path ? '' : 'required'}>
      <small>${profile.photo_path ? 'Foto cadastrada. Escolha outra se quiser trocar.' : 'Tire a selfie de frente, sem chapéu ou boné, com o rosto inteiro visível e bem iluminado.'}</small></div>` : ''}
    <button class="btn primary" type="submit">Salvar meus dados</button>
  </form>`;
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
