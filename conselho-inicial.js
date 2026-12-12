import { electionClient } from './eleicoes-oficiais-acesso.js';

export async function managementCandidates(client) {
  const { data, error } = await client.rpc('pontal_management_candidates');
  if (error || !Array.isArray(data)) throw Error('Não foi possível consultar os cadastros. Tente novamente.');
  return data.map(person => ({
    id: person.user_id,
    label: person.full_name + ' · CPF final ' + person.cpf_tail,
  })).sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
}

export function fillGovernancePortraits(host, portraits) {
  for (const slot of host.querySelectorAll('[data-management-portrait]')) {
    const url = portraits.get(slot.dataset.managementPortrait);
    if (!url || slot.querySelector('img')) continue;
    const image = document.createElement('img');
    image.className = 'profile-portrait portrait-thumb';
    image.alt = '';
    image.width = 45;
    image.height = 60;
    image.referrerPolicy = 'no-referrer';
    image.addEventListener('load', () => slot.replaceChildren(image), { once: true });
    image.src = url;
  }
}

if (globalThis.customElements) {
  customElements.define('pontal-initial-council', class extends HTMLElement {
    async connectedCallback() {
      try {
        this.api = await electionClient();
        await this.load();
      } catch {
        this.showUnavailable();
      }
    }

    async load() {
      const { data, error } = await this.api.rpc('pontal_initial_council_read');
      if (!this.isConnected) return;
      if (error) throw error;
      if (!Array.isArray(data?.members)) {
        this.replaceChildren();
        return;
      }
      this.posts = data.posts || [];
      this.members = new Map(data.members.map(member => [member.seat, member]));
      this.canManage = Boolean(data.manager && this.hasAttribute('manage'));
      this.render();
    }

    showUnavailable() {
      if (this.isConnected) this.textContent = 'Não foi possível consultar a composição inicial. Abra Gestão novamente para tentar.';
    }

    setPortraits(portraits) {
      this.portraits = portraits;
      fillGovernancePortraits(this, portraits);
    }

    render() {
      const section = document.createElement('section');
      const addButton = (parent, text, label, handler) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn sm outline';
        button.textContent = text;
        button.setAttribute('aria-label', label);
        button.addEventListener('click', () => handler(button));
        parent.append(button);
      };
      const row = (list, member, key, caption, edit, open) => {
        const item = document.createElement('li');
        item.className = 'management-person';
        const identity = document.createElement('div');
        identity.className = 'owner-identity';
        if (member?.name) {
          const photo = document.createElement('span');
          photo.className = 'management-portrait';
          photo.dataset.managementPortrait = key;
          photo.innerHTML = '<span class="portrait-placeholder mini">Sem foto</span>';
          identity.append(photo);
        }
        const label = document.createElement('div');
        const name = document.createElement('strong');
        name.textContent = member?.name || 'Em aberto';
        label.append(name);
        if (key.startsWith('initial:')) {
          const position = document.createElement('small');
          position.textContent = caption;
          label.append(position);
        }
        identity.append(label);
        item.append(identity);
        if (this.canManage) addButton(item, edit, edit + ' · ' + caption, open);
        list.append(item);
      };
      const group = (title, interim) => {
        const block = document.createElement('div');
        block.className = 'community-item';
        const heading = document.createElement('h3');
        heading.textContent = title;
        const list = document.createElement('ul');
        list.className = 'management-people';
        block.append(heading);
        if (interim && this.hasAttribute('interim-' + interim)) {
          const note = document.createElement('div');
          note.className = 'mini';
          note.dataset.interim = interim;
          note.textContent = 'Indicação temporária do síndico até a eleição de ' + (interim === 'deputy' ? '2028.' : '2027.');
          block.append(note);
        }
        block.append(list);
        section.append(block);
        return list;
      };
      for (const post of this.posts) {
        row(group(post.title, post.deputy ? 'deputy' : null), post, 'post:' + post.id, post.title, 'Editar',
          trigger => this.openForm(section, null, trigger, post));
      }
      if (!this.hasAttribute('current-council')) {
        const list = group('Conselho Fiscal','council');
        for (const seat of [1,2,3]) {
          const member = this.members.get(seat);
          row(list, member, 'initial:' + seat, 'Vaga ' + seat,
            member ? (member.account_id ? 'Editar' : 'Vincular cadastro') : 'Cadastrar conselheiro',
            trigger => this.openForm(section, seat, trigger));
        }
      }
      if (this.canManage) addButton(section, 'Novo cargo', 'Novo cargo',
        trigger => this.openForm(section, null, trigger));
      const status = document.createElement('p');
      status.className = 'mini';
      status.setAttribute('role','status');
      section.append(status);
      this.replaceChildren(section);
      if (this.portraits) fillGovernancePortraits(this, this.portraits);
    }

    async openForm(section, seat, trigger, post = null) {
      section.querySelector('form')?.remove();
      const buttons = [...section.querySelectorAll('button')];
      const isPost = seat === null;
      const member = isPost ? post : this.members.get(seat);
      const form = document.createElement('form');
      form.innerHTML = `
        <fieldset>
          <legend>${isPost ? (post ? 'Editar cargo' : 'Novo cargo') : `${member ? 'Editar' : 'Cadastrar'} conselheiro na vaga ${seat}`}</legend>
          ${isPost && !post?.deputy ? '<label class="field"><span>Nome do cargo</span><input required maxlength="60" minlength="2" placeholder="Ex. Tesoureiro ou Secretário"></label>' : ''}
          <label class="field"><span>${isPost ? "Pessoa cadastrada" : "Conselheiro cadastrado"}</span>
            <select ${isPost ? '' : 'required'} disabled><option value="">Consultando cadastros…</option></select>
          </label>
          <div class="actions">
            <button type="submit" disabled class="btn primary">Salvar</button>
            <button type="button" class="btn outline">Cancelar</button>
          </div>
          <p class="mini" role="alert"></p>
        </fieldset>
      `;
      const fieldset = form.querySelector('fieldset');
      const title = form.querySelector('input');
      if (title) title.value = post?.title || '';
      const account = form.querySelector('select');
      const alert = form.querySelector('[role="alert"]');
      const save = form.querySelector('[type="submit"]');
      form.querySelector('[type="button"]').addEventListener('click', () => {
        form.remove();
        trigger.focus();
      });
      form.addEventListener('submit', async event => {
        event.preventDefault();
        event.stopPropagation();
        if ((!isPost && !account.value) || save.disabled || fieldset.disabled) return;
        fieldset.disabled = true;
        buttons.forEach(button => { button.disabled = true; });
        alert.textContent = '';
        try {
          const { error } = isPost ? await this.api.rpc('pontal_board_post_save', {
            p_id: post?.id ?? null, p_revision: post?.revision ?? null,
            p_title: title?.value.trim() ?? post.title, p_account: account.value || null,
          }) : await this.api.rpc('pontal_initial_council_save', {
            p_seat: seat, p_name: null, p_revision: member?.revision ?? null, p_account: account.value,
          });
          if (error) throw error;
        } catch (error) {
          alert.textContent = error.message || 'Não foi possível salvar o cadastro. Tente novamente.';
          fieldset.disabled = false;
          buttons.forEach(button => { button.disabled = false; });
          return;
        }
        try {
          this.portraits?.delete(isPost ? 'post:' + post?.id : 'initial:' + seat);
          await this.load();
          this.reloadPortraits?.();
          const status = this.querySelector('[role="status"]');
          if (status) {
            status.textContent = isPost ? 'Cargo salvo.' : `Cadastro da vaga ${seat} salvo.`;
            status.tabIndex = -1;
            status.focus({preventScroll:true});
          }
        } catch {
          this.showUnavailable();
        }
      });
      const item = trigger.closest('li');
      if (item) item.append(form);
      else trigger.after(form);
      form.style.flexBasis = '100%';
      form.style.minWidth = '0';
      fieldset.style.minWidth = '0';
      try {
        const people = await managementCandidates(this.api);
        if (!form.isConnected) return;
        account.options[0].text = isPost ? 'Em aberto' : 'Selecione uma pessoa';
        const otherSeats = new Set([...this.members.values()].filter(m => m.seat !== seat).map(m => m.account_id));
        for (const person of people) {
          if (isPost || !otherSeats.has(person.id)) account.add(new Option(person.label, person.id));
        }
        if (!isPost && account.options.length === 1) throw Error('Nenhum cadastro disponível. Confira o nome completo e o CPF em Pessoas.');
        if (member?.account_id) {
          if (!people.some(person => person.id === member.account_id)) {
            account.add(new Option('Cadastro indisponível. Selecione outra pessoa.', member.account_id));
            account.lastElementChild.disabled = true;
          }
          account.value = member.account_id;
        }
        if (!account.value) account.selectedIndex = 0;
        account.disabled = save.disabled = false;
        (title || account).focus();
      } catch (error) {
        account.options[0].text = 'Cadastro indisponível';
        alert.textContent = error.message;
      }
    }
  });
}
