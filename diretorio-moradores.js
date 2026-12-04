import { PORTRAITS_BUCKET } from './cadastro-pessoal.js';
import { electionClient } from './eleicoes-oficiais-acesso.js';

const normalize = value => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const compareLots = new Intl.Collator('pt-BR', { numeric: true }).compare;
const sharingFields = [
  ['photo', 'Foto do cadastro'],
  ['whatsapp', 'Meu número de WhatsApp'],
  ['ranch', 'Nome do rancho'],
];

function textElement(tag, value, className = '') {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = value;
  return element;
}

if (globalThis.customElements) {
  customElements.define('pontal-resident-directory', class extends HTMLElement {
    connectedCallback() {
      if (!window.PONTAL_CONFIG?.supabaseUrl) return;
      this.innerHTML = `
        <details class="card no-print">
          <summary><strong>Diretório de moradores</strong></summary>
          <div class="resident-directory-content"></div>
        </details>
      `;
      this.body = this.querySelector('.resident-directory-content');
      this.querySelector('details').addEventListener('toggle', event => {
        if (event.currentTarget.open) this.load();
      });
    }

    async load(message = '') {
      const body = this.body;
      this.body.textContent = 'Carregando diretório…';
      try {
        this.api ??= await electionClient();
        const { data, error } = await this.api.rpc('pontal_resident_directory_read');
        if (error) throw error;
        if (!body.isConnected) return;
        if (!Array.isArray(data?.entries)) {
          this.replaceChildren();
          return;
        }
        this.state = data;
        this.render(message);
      } catch {
        if (body.isConnected) body.textContent = 'Não foi possível consultar o diretório. Feche e abra a seção para tentar novamente.';
      }
    }

    render(message) {
      this.body.innerHTML = `
        <p>Os cartões são visíveis às pessoas com acesso ao Pontal.</p>
        <p class="mini" role="status"></p>
        <div class="actions"></div>
        <div class="resident-directory-edit"></div>
        <label class="field"><span>Buscar por nome, lote ou rancho</span>
          <input type="search">
        </label>
        <div class="resident-directory-list"></div>
      `;
      this.body.querySelector('[role="status"]').textContent = message;
      if (this.state.can_publish || this.state.mine) {
        const button = textElement('button', this.state.mine ? 'Meu cartão no diretório' : 'Publicar meu cartão', 'btn outline');
        button.type = 'button';
        button.addEventListener('click', () => this.edit(button));
        this.body.querySelector('.actions').append(button);
      }
      const search = this.body.querySelector('input');
      const list = this.body.querySelector('.resident-directory-list');
      const entries = this.state.entries.map(entry => ({ ...entry, lots: [...entry.lots].sort(compareLots) }));
      entries.sort((a, b) => compareLots(a.lots[0] ?? '', b.lots[0] ?? '') || a.name.localeCompare(b.name, 'pt-BR'));
      const cards = entries.map(entry => this.card(entry));
      const filter = () => {
        const term = normalize(search.value.trim());
        cards.forEach(({ card, keywords }) => { card.hidden = !keywords.includes(term); });
        empty.hidden = cards.some(({ card }) => !card.hidden);
      };
      const empty = textElement('p', cards.length ? 'Nenhum cartão encontrado.' : 'Ainda não há cartões publicados.', 'mini');
      list.append(...cards.map(({ card }) => card), empty);
      search.addEventListener('input', filter);
      filter();
      this.loadPhotos(cards);
    }

    card(entry) {
      const card = textElement('article', '', 'community-item');
      const title = textElement('h3', '', 'owner-identity');
      const image = entry.photo ? document.createElement('img') : null;
      if (image) {
        image.className = 'profile-portrait portrait-thumb';
        image.alt = '';
        image.width = 45;
        image.height = 60;
        image.loading = 'lazy';
        image.referrerPolicy = 'no-referrer';
        image.hidden = true;
        title.append(image);
      }
      title.append(entry.name);
      card.append(title);
      if (entry.lots.length) {
        const label = entry.lots.length > 1 ? 'Lotes' : 'Lote';
        card.append(textElement('p', `${label} ${entry.lots.join(' e ')}`));
      }
      if (entry.ranch) card.append(textElement('p', entry.ranch));
      if (/^\d{10,11}$/.test(entry.whatsapp ?? '')) {
        const phone = entry.whatsapp;
        const formatted = `(${phone.slice(0, 2)}) ${phone.slice(2, -4)}-${phone.slice(-4)}`;
        const contact = textElement('a', `WhatsApp ${formatted}`, 'btn outline');
        contact.href = `https://wa.me/55${phone}`;
        contact.target = '_blank';
        contact.rel = 'noopener noreferrer';
        card.append(contact);
      }
      return { card, image, path: entry.photo, keywords: normalize([entry.name, ...entry.lots, entry.ranch].join(' ')) };
    }

    async loadPhotos(cards) {
      const paths = [...new Set(cards.map(({ path }) => path).filter(Boolean))];
      if (!paths.length) return;
      try {
        const { data } = await this.api.storage.from(PORTRAITS_BUCKET).createSignedUrls(paths, 120);
        const urls = new Map((data ?? []).map(row => [row.path, row.signedUrl]));
        for (const { image, path } of cards) {
          if (!image?.isConnected || !urls.get(path)) continue;
          image.src = urls.get(path);
          image.hidden = false;
        }
      } catch {
        // The directory remains available while photos cannot be loaded.
      }
    }

    edit(button) {
      const host = this.body.querySelector('.resident-directory-edit');
      const { mine, can_publish: allowed, available_fields: available } = this.state;
      host.innerHTML = `
        <form>
          <fieldset>
            <legend>Meu cartão no diretório</legend>
            <p>O nome escolhido e os lotes vinculados aparecem no cartão. Você decide o que mais quer mostrar.</p>
            <label class="field"><span>Nome que vai aparecer</span>
              <input required minlength="2" maxlength="100" placeholder="Ex.: Oliveira e Família">
            </label>
            <div class="resident-directory-options"></div>
            <div class="actions">
              <button type="submit" class="btn primary">Salvar e publicar</button>
              <button type="button" class="btn outline">Cancelar</button>
            </div>
            <p class="mini" role="alert"></p>
          </fieldset>
        </form>
      `;
      const form = host.querySelector('form');
      const input = form.querySelector('input');
      const alert = form.querySelector('[role="alert"]');
      const fieldset = form.querySelector('fieldset');
      input.value = mine?.display_name ?? '';
      const options = form.querySelector('.resident-directory-options');
      for (const [key, label] of sharingFields) {
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.name = key;
        checkbox.checked = Boolean(mine?.[`share_${key}`] && available?.[key]);
        checkbox.disabled = !available?.[key];
        const row = document.createElement('p');
        const field = document.createElement('label');
        field.append(checkbox, ` ${label}${checkbox.disabled ? ' (disponível após preencher o cadastro)' : ''}`);
        row.append(field);
        options.append(row);
      }
      const cancel = form.querySelector('[type="button"]');
      cancel.addEventListener('click', () => { host.replaceChildren(); button.focus(); });
      const save = form.querySelector('[type="submit"]');
      save.hidden = !allowed;
      const submit = async name => {
        fieldset.disabled = true;
        alert.textContent = '';
        try {
          const { error } = await this.api.rpc('pontal_resident_directory_save', {
            p_name: name,
            p_photo: form.elements.photo.checked,
            p_whatsapp: form.elements.whatsapp.checked,
            p_ranch: form.elements.ranch.checked,
          });
          if (error) throw error;
          await this.load(name === null ? 'Cartão retirado do diretório.' : 'Cartão publicado.');
        } catch (error) {
          fieldset.disabled = false;
          alert.textContent = error.message || 'Não foi possível salvar. Tente novamente.';
        }
      };
      form.addEventListener('submit', event => {
        event.preventDefault();
        event.stopPropagation();
        if (allowed) submit(input.value);
      });
      if (mine) {
        const remove = textElement('button', 'Retirar meu cartão', 'btn outline');
        remove.type = 'button';
        remove.addEventListener('click', () => submit(null));
        save.parentElement.append(remove);
      }
      input.focus();
    }
  });
}
