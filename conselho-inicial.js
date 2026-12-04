import { electionClient } from './eleicoes-oficiais-acesso.js';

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
      this.render();
    }

    showUnavailable() {
      if (this.isConnected) this.textContent = 'Não foi possível consultar a composição inicial. Abra Gestão novamente para tentar.';
    }

    render() {
      const section = document.createElement('section');
      section.className = 'community-item';
      section.innerHTML = `
        <h3>Composição inicial do Conselho Fiscal</h3>
        <p class="mini">Registro administrativo das três vagas.</p>
        <ul class="community-text"></ul>
        <p class="mini" role="status"></p>
      `;
      const list = section.querySelector('ul');
      for (const seat of [1, 2, 3]) {
        const member = this.members.get(seat);
        const item = document.createElement('li');
        const label = document.createElement('span');
        label.textContent = `Vaga ${seat} · ${member?.name ?? 'Em aberto'}`;
        item.append(label);
        if (this.canManage) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'btn outline';
          button.textContent = member ? 'Editar' : 'Cadastrar conselheiro';
          button.setAttribute('aria-label', `${button.textContent} na vaga ${seat}`);
          button.addEventListener('click', () => this.openForm(section, seat, button));
          item.append(' ', button);
        }
        list.append(item);
      }
      this.replaceChildren(section);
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
          <div class="actions">
            <button type="submit" class="btn primary">Salvar</button>
            <button type="button" class="btn outline">Cancelar</button>
          </div>
          <p class="mini" role="alert"></p>
        </fieldset>
      `;
      const fieldset = form.querySelector('fieldset');
      const input = form.querySelector('input');
      const alert = form.querySelector('[role="alert"]');
      input.value = member?.name ?? '';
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
          });
          if (error) throw error;
        } catch (error) {
          alert.textContent = error.message || 'Não foi possível salvar o conselheiro. Tente novamente.';
          fieldset.disabled = false;
          buttons.forEach(button => { button.disabled = false; });
          return;
        }
        try {
          await this.load();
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
