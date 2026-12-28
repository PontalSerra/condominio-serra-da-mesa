const guide = [
  ['Meu consumo','Confira as leituras de água e luz do rancho e compare mês a mês.'],
  ['Faturas','Veja valores, vencimentos e o que você já pagou. Gere o Pix das cobranças em aberto.'],
  ['Energia Solar','Acompanhe o investimento do condomínio em gráficos, com cotas, pagamentos e saldos.'],
  ['Vida no Pontal','Vai pescar de barco? Registre a saída e confirme a volta. Por aqui também dá para consultar e compartilhar indicações de profissionais.'],
  ['Minha carteirinha','Tenha sua identificação digital à mão.'],
];

export function welcomeGreeting(name, personalized, ownerStyle = true) {
  if (personalized) return personalized;
  if (!name?.trim()) return ownerStyle ? 'Chega mais! Bom ter você aqui.' : 'Boas-vindas ao Pontal da Serra!';
  const firstTwo = name.trim().split(/\s+/).slice(0,ownerStyle ? 2 : 1).join(' ').replace(/ (?:da|de|do|das|dos|e)$/i,'');
  const display = firstTwo === firstTwo.toUpperCase()
    ? firstTwo.toLocaleLowerCase('pt-BR').replace(/(^|[ -])\p{L}/gu, letter => letter.toLocaleUpperCase('pt-BR'))
    : firstTwo;
  if (!ownerStyle) return `Olá, ${display}!`;
  const key = display.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
  const greeting = [
    `Chega mais, ${display}!`,
    `Bom ter você aqui, ${display}!`,
    `Grande ${display}!`,
  ];
  return greeting[(key.codePointAt(0)+key.length)%greeting.length];
}

const fallbackMessage = 'Bom ter você aqui! No Pontal, você pode conferir seu consumo, consultar faturas e acompanhar as novidades do condomínio.';
const noticeText = value => typeof value === 'string' ? value.trim() : '';

export function showOpeningNotice(notice, onClose, onExplore = () => {}) {
  const campaign = notice.kind === 'campaign';
  const featured = notice.kind === 'featured';
  const name = noticeText(notice.name);
  const dialog = document.createElement('dialog');
  dialog.className = 'pontal-opening';
  dialog.setAttribute('aria-labelledby','pontal-opening-title');
  dialog.innerHTML = `
    <div class="pontal-opening-layout">
      <div class="pontal-opening-cover">
        <img class="pontal-opening-logo" src="assets/icon-192.png" alt="Pontal da Serra" width="40" height="40" draggable="false">
        ${notice.welcome ? '<span class="pontal-opening-brand">Boas-vindas ao Pontal da Serra</span>' : ''}
        <button type="button" class="pontal-opening-dismiss" aria-label="Fechar" autofocus>×</button>
        <img class="pontal-opening-tuca" src="assets/boas-vindas/tuca.webp" alt="Tuca, o mascote, diz: Vem pro Pontal!" draggable="false">
        <h2 id="pontal-opening-title"></h2>
      </div>
      <div class="pontal-opening-body">
        ${notice.welcome ? `
          <p class="pontal-opening-message"></p>
          <ul>${guide.map(([label, body]) => `<li><strong>${label}</strong><span>${body}</span></li>`).join('')}</ul>
          <p class="pontal-opening-signature">Um abraço do Tuca e da equipe do Pontal da Serra.</p>`
        : `${campaign && name ? '<p class="pontal-opening-person"></p>' : ''}<p class="pontal-opening-message"></p>`}
      </div>
      <div class="pontal-opening-actions">
        <button type="button" class="btn outline pontal-opening-close">Fechar</button>
        <button type="button" class="btn primary pontal-opening-explore">${featured ? 'Ver avisos' : 'Explorar o aplicativo'}</button>
      </div>
    </div>`;
  dialog.querySelector('h2').textContent = notice.welcome
    ? welcomeGreeting(name, noticeText(notice.greeting), notice.owner_style)
    : noticeText(notice.title) || 'Boas-vindas ao Pontal da Serra';
  dialog.querySelector('.pontal-opening-message').textContent = noticeText(notice.body) ||
    (featured ? 'O texto deste aviso está indisponível agora. Abra Avisos para consultar os comunicados do Pontal.' : fallbackMessage);
  if (campaign && !notice.welcome && name) {
    dialog.querySelector('.pontal-opening-person').textContent = welcomeGreeting(name, null, notice.owner_style);
  }
  const close = () => dialog.close();
  dialog.querySelector('.pontal-opening-dismiss').addEventListener('click',close);
  dialog.querySelector('.pontal-opening-close').addEventListener('click',close);
  dialog.querySelector('.pontal-opening-explore').addEventListener('click',() => {
    close();
    onExplore();
  });
  dialog.addEventListener('close',() => {
    onClose();
    dialog.remove();
  }, {once:true});
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

export function createOpeningNotices(app,getClient) {
  let entry;
  let checked = false;
  let loading = false;
  let generation = 0;
  let dialog, saving;
  const main = () => app.querySelector('.main .system-banner');
  let account;
  const visitKey=id=>'pontal-opening-visit:'+id;
  function visited(id){try{return sessionStorage.getItem(visitKey(id))==='1';}catch{return false;}}
  function markVisit(id,seen){try{if(seen)sessionStorage.setItem(visitKey(id),'1');else sessionStorage.removeItem(visitKey(id));}catch{}}
  async function check() {
    const id=main()?.dataset.openingUser;
    if (!id || document.hidden || loading || checked || dialog || visited(id)) return;
    // A janela de aviso não deve cobrir a última imagem do vídeo de entrada.
    const film = app.ownerDocument?.querySelector('dialog.tucunare-film.film-reveal[open]');
    if (film) {
      film.addEventListener('close',check,{once:true});
      return;
    }
    entry ??= crypto.randomUUID();
    checked = true;
    markVisit(id,true);
    const current = generation;
    loading = true;
    try {
      const client = await getClient();
      await saving;
      const {data,error} = await client.rpc('pontal_opening_campaign_entry',{p_entry:entry});
      if (error) throw error;
      if (data == null || current !== generation || main()?.dataset.openingUser!==id || document.hidden) return;
      if (Array.isArray(data) && data.length === 0) return;
      if (!data.id) throw Error('Aviso de abertura incompleto.');
      // Dicas das telas antigas não devem encaminhar a destinos guardados.
      const obsolete = data.kind==='campaign' && /diretório|agenda do pontal|pontal conecta|caronas?|encomendas?|classificados|cartão no diretório|condições do lago|aparece no seu cartão|olhada na agenda/i.test([data.title,data.body].join(' '));
      dialog = showOpeningNotice(obsolete ? {...data,title:'Vida no Pontal',body:'Em Mais, abra Vida no Pontal para ver achados e perdidos, indicações de profissionais, aniversariantes e navegação de barco.'} : data,() => {
        dialog = null;
        if (current !== generation || !main() || !noticeText(data.body)) return;
        saving = Promise.resolve(client.rpc('pontal_opening_campaign_seen',{p_id:data.id,p_kind:data.kind}))
          .then(({error}) => { if (error) throw error; })
          .catch(() => console.warn('Não foi possível registrar a leitura do aviso.'));
      },() => {
        if (data.kind==='featured') app.querySelector('.sidebar .nav :is([data-id="avisos"],[data-id="mensagens"])')?.click();
      });
    } catch {
      console.warn('Avisos de abertura indisponíveis.');
    } finally {
      if (current===generation) loading = false;
    }
  }

  function mountCampaignManager() {
    const messages = app.querySelector('.sidebar .nav [data-id="mensagens"].active');
    const firstCard = app.querySelector('.main > .card');
    if (!messages || !firstCard || app.querySelector('[data-campaign-manager]')) return;
    const section = document.createElement('section');
    section.dataset.campaignManager = '';
    section.className = 'card';
    section.innerHTML = `
      <h2>Sequência de mensagens na abertura</h2>
      <p>Acrescente um recado para todos os moradores. O app coloca a novidade no fim da sequência de cada pessoa.</p>
      <details><summary>Adicionar mensagem</summary>
        <form class="pontal-campaign-form">
          <label class="field">Título<input name="title" required minlength="2" maxlength="80"></label>
          <label class="field">Mensagem<textarea name="body" required minlength="2" maxlength="800" rows="3"></textarea></label>
          <button type="submit" class="btn primary">Adicionar à sequência</button>
          <p role="status" class="mini"></p>
        </form>
      </details>`;
    firstCard.before(section);
    const form = section.querySelector('form');
    const status = section.querySelector('[role="status"]');
    const save = form.querySelector('button');
    form.addEventListener('submit',async event => {
      event.preventDefault();
      event.stopPropagation();
      save.disabled = true;
      status.textContent = 'Salvando mensagem…';
      try {
        const client = await getClient();
        const {error} = await client.rpc('pontal_opening_campaign_add',{
          p_title:form.elements.title.value,p_body:form.elements.body.value,
        });
        if (error) throw error;
        form.reset();
        status.textContent = 'Mensagem adicionada à sequência.';
      } catch {
        status.textContent = 'Não foi possível salvar a mensagem. Tente novamente.';
      } finally {
        save.disabled = false;
      }
    });
  }

  async function manageNotices() {
    const controls = [...app.querySelectorAll('.main [data-action="noticewa"]:not([data-expired])')];
    const missing = controls.filter(control => !control.parentElement.querySelector('[data-feature-notice]'));
    if (!missing.length || !app.querySelector('.sidebar .nav [data-id="mensagens"].active')) return;
    const entries = missing.map(control => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn sm outline';
      button.dataset.featureNotice = control.dataset.id;
      button.disabled = true;
      button.textContent = 'Consultar destaque…';
      control.after(' ',button);
      return button;
    });
    function setButtons(ids) {
      for (const button of entries) {
        const featured = ids.includes(button.dataset.featureNotice);
        button.textContent = featured ? 'Retirar destaque da abertura' : 'Destacar ao abrir o app';
        button.setAttribute('aria-pressed',String(featured));
        button.disabled = false;
      }
    }
    try {
      const client = await getClient();
      const {data,error} = await client.rpc('pontal_opening_notice_admin');
      if (error) throw error;
      setButtons(data||[]);
      const update = async button => {
        entries.forEach(entry => {entry.disabled = true;});
        try {
          const {data,error} = await client.rpc('pontal_opening_notice_admin',{
            p_announcement_id:button.dataset.featureNotice,p_featured:button.getAttribute('aria-pressed')!=='true',
          });
          if (error) throw error;
          setButtons(data||[]);
        } catch {
          button.textContent = 'Falha ao salvar. Tente novamente.';
          entries.forEach(entry => {entry.disabled = false;});
        }
      };
      entries.forEach(button => button.addEventListener('click',() => update(button)));
    } catch {
      entries.forEach(button => {button.textContent = 'Destaque indisponível';});
    }
  }

  function reset(){
    generation++;
    checked=false;
    entry=undefined;
    loading=false;
    dialog?.close();
  }
  window.addEventListener('pontal-signout',()=>{
    if(account)markVisit(account,false);
    account=null;
    reset();
  });
  // A câmera, o Pix e a navegação entre telas podem ocultar temporariamente o app.
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check();});
  window.addEventListener('pageshow',event=>{
    if(event.persisted&&account){markVisit(account,false);reset();check();}
  });
  return () => {
    const id=main()?.dataset.openingUser;
    if(!id)return;
    if(account!==id){reset();account=id;}
    check();
    mountCampaignManager();
    manageNotices();
  };
}
