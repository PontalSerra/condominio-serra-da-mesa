import { electionClient } from './eleicoes-oficiais-acesso.js';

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
      this.members = new Map(data.members.map(member => [member.seat, member]));
      this.canManage = Boolean(data.manager && this.hasAttribute('manage'));
      this.canLinkPortraits = data.portrait_linking === true;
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
      section.className = 'community-item';
      section.innerHTML = `
        <h3>Composição inicial do Conselho Fiscal</h3>
        <ul class="management-people"></ul>
        <p class="mini" role="status"></p>
      `;
      const list = section.querySelector('ul');
      for (const seat of [1, 2, 3]) {
        const member = this.members.get(seat);
        const item = document.createElement('li');
        item.className = 'management-person';
        const identity = document.createElement('div');
        identity.className = 'owner-identity';
        if (member) {
          const photo = document.createElement('span');
          photo.className = 'management-portrait';
          photo.dataset.managementPortrait = `initial:${seat}`;
          photo.innerHTML = '<span class="portrait-placeholder mini">Sem foto</span>';
          identity.append(photo);
        }
        const label = document.createElement('div');
        const name = document.createElement('strong');
        const position = document.createElement('small');
        name.textContent = member?.name ?? 'Em aberto';
        position.textContent = `Vaga ${seat}`;
        label.append(name, position);
        identity.append(label);
        item.append(identity);
        if (this.canManage) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'btn sm outline';
          button.textContent = member ? 'Editar' : 'Cadastrar conselheiro';
          button.setAttribute('aria-label', `${button.textContent} na vaga ${seat}`);
          button.addEventListener('click', () => this.openForm(section, seat, button));
          item.append(button);
        }
        list.append(item);
      }
      this.replaceChildren(section);
      if (this.portraits) fillGovernancePortraits(this, this.portraits);
    }

    openForm(section, seat, trigger) {
      section.querySelector('form')?.remove();
      const buttons = [...section.querySelectorAll('li button')];
      const member = this.members.get(seat);
      const form = document.createElement('form');
      form.innerHTML = `
        <fieldset>
          <legend>${member ? 'Editar' : 'Cadastrar'} conselheiro na vaga ${seat}</legend>
          <label class="field"><span>Nome completo</span>
            <input required minlength="2" maxlength="160" autocomplete="off">
          </label>
          ${this.canLinkPortraits ? `<label class="field"><span>Conta para exibir a foto do cadastro</span>
            <select><option value="">Sem conta vinculada</option></select>
          </label>` : ''}
          <div class="actions">
            <button type="submit" class="btn primary">Salvar</button>
            <button type="button" class="btn outline">Cancelar</button>
          </div>
          <p class="mini" role="alert"></p>
        </fieldset>
      `;
      const fieldset = form.querySelector('fieldset');
      const input = form.querySelector('input');
      const account = form.querySelector('select');
      const alert = form.querySelector('[role="alert"]');
      input.value = member?.name ?? '';
      if (account) {
        const profiles = [...(this.profiles ?? [])].sort((a, b) => a.full_name.localeCompare(b.full_name, 'pt-BR'));
        for (const profile of profiles) account.add(new Option(profile.full_name, profile.user_id));
        if (member?.account_id && !profiles.some(profile => profile.user_id === member.account_id)) {
          account.add(new Option('Conta vinculada', member.account_id));
        }
        account.value = member?.account_id ?? '';
      }
      form.querySelector('[type="button"]').addEventListener('click', () => {
        form.remove();
        trigger.focus();
      });
      form.addEventListener('submit', async event => {
        event.preventDefault();
        event.stopPropagation();
        fieldset.disabled = true;
        buttons.forEach(button => { button.disabled = true; });
        alert.textContent = '';
        try {
          const { error } = await this.api.rpc('pontal_initial_council_save', {
            p_seat: seat, p_name: input.value, p_revision: member?.revision ?? null,
            ...(account ? { p_account: account.value || null } : {}),
          });
          if (error) throw error;
        } catch (error) {
          alert.textContent = error.message || 'Não foi possível salvar o conselheiro. Tente novamente.';
          fieldset.disabled = false;
          buttons.forEach(button => { button.disabled = false; });
          return;
        }
        try {
          this.portraits?.delete(`initial:${seat}`);
          await this.load();
          this.reloadPortraits?.();
          const status = this.querySelector('[role="status"]');
          if (status) {
            status.textContent = `Cadastro da vaga ${seat} salvo.`;
            this.querySelectorAll('li button')[seat - 1]?.focus();
          }
        } catch {
          this.showUnavailable();
        }
      });
      section.append(form);
      input.focus();
    }
  });
}
