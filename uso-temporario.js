import {installPlatform, installedAsApp} from './instalacao-facil.js';

export function openedAsMobileApp(nav, win) {
  return installPlatform(nav.userAgent, nav.platform, nav.maxTouchPoints) !== 'desktop'
    && installedAsApp(win.matchMedia?.('(display-mode: standalone)')?.matches, nav.standalone === true);
}

const VISIT_KEY = 'pontal_uso_temporario';
const VISIT_GAP = 30 * 60 * 1000;
const CHECK_INTERVAL = 60 * 1000;
const dateTime = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short', timeStyle: 'medium', timeZone: 'America/Sao_Paulo'
});

const labels = {
  visit: 'Abriu o aplicativo', login: 'Entrou na conta', logout: 'Saiu da conta',
  invoice: 'Abriu uma fatura', pix: 'Copiou o Pix', document: 'Abriu ou baixou um documento',
  inicio: 'Início', carteirinha: 'Minha carteirinha', faturas: 'Faturas', consumo: 'Meu consumo',
  explicacao: 'Explicação do mês', pagamentos: 'Pagamentos', solar: 'Energia Solar',
  avisos: 'Avisos', estatuto: 'Estatuto', gestao: 'Gestão', projetos: 'Projetos', vida: 'Vida no Pontal'
};

function formattedDate(value) {
  return value ? dateTime.format(new Date(value)) : 'Sem registro';
}

export function createUsageTracker(getClient, getUser) {
  let visit;
  let eligibility;

  function saveVisit() {
    try { sessionStorage.setItem(VISIT_KEY, JSON.stringify(visit)); } catch {}
  }

  function currentVisit(user) {
    if (!visit) {
      try { visit = JSON.parse(sessionStorage.getItem(VISIT_KEY)); } catch {}
    }
    const now = Date.now();
    if (visit?.user !== user || now - visit.lastActivity >= VISIT_GAP) {
      visit = {user, id: crypto.randomUUID(), lastActivity: now};
    }
    visit.lastActivity = now;
    saveVisit();
    return visit;
  }

  function enabled(client, user) {
    if (eligibility?.user !== user || Date.now() - eligibility.checked >= CHECK_INTERVAL) {
      eligibility = {
        user, checked: Date.now(),
        result: Promise.resolve(client.rpc('pontal_app_usage_active')).then(
          ({data, error}) => !error && data === true, () => false
        )
      };
    }
    return eligibility.result;
  }

  async function record(event, {screen = false, period = null} = {}) {
    const client = getClient();
    const user = getUser();
    if (!client || !user || !navigator.onLine) return;
    let current, trackedEvent;
    try {
      const installed = openedAsMobileApp(navigator, window);
      // Em telas sem histórico próprio, registrar só a visita, sem o nome da tela.
      if (!Object.hasOwn(labels, event) || event === 'visit') {
        if (!screen || !installed) return;
        event = 'visit';
      }
      trackedEvent = installed && event !== 'logout' ? 'app:' + event : event;
      if (!(await enabled(client, user)) || getUser() !== user) return;
      current = currentVisit(user);
      if (screen && current.screen === trackedEvent) return;
      if (screen) {
        current.screen = trackedEvent;
        saveVisit();
      }
      const {data} = await client.rpc('pontal_record_app_usage', {
        p_visit: current.id, p_event: trackedEvent, p_period: period
      });
      if (screen && data !== true && visit === current && current.screen === trackedEvent) {
        delete current.screen;
        saveVisit();
      }
    } catch {
      // Uma falha de conexão permite nova tentativa na mesma tela.
      if (screen && current && visit === current && current.screen === trackedEvent) {
        delete current.screen;
        saveVisit();
      }
    }
  }

  return {
    record,
    background() {
      if (visit?.user !== getUser() || !visit) return;
      visit.lastActivity = Date.now();
      saveVisit();
    },
    async logout() {
      let deadline;
      try {
        if (visit) await Promise.race([
          record('logout'),
          new Promise(resolve => { deadline = setTimeout(resolve, 650); })
        ]);
      } finally {
        clearTimeout(deadline);
        visit = undefined;
        eligibility = undefined;
        try { sessionStorage.removeItem(VISIT_KEY); } catch {}
      }
    }
  };
}

// Primeiro dia completo de acompanhamento do modo de abertura (Brasília).
export function usageGroup(account){
 if(typeof account.used_mobile_app!=='boolean')return null;
 if(account.used_mobile_app)return 'confirmed';
 return Date.parse(account.last_activity)>=Date.parse('2026-12-16T00:00:00-03:00')?'access':'waiting';
}

export function usageReportHtml(report, h) {
  const {accounts = [], registrations = [], email = {}} = report;
  const confirmed = accounts.filter(a => a.used_mobile_app === true).length;
  const eligible=accounts.filter(a=>usageGroup(a)!==null);
  const hasStatus=eligible.length>0;
  const accessed=eligible.filter(a=>usageGroup(a)==='access').length;
  const waiting=eligible.length-confirmed-accessed;
  const installation = a => typeof a.used_mobile_app !== 'boolean' ? '' :
    `<br><span class="pill usage-install${a.used_mobile_app ? ' green' : ''}">${a.used_mobile_app?'Uso pelo ícone confirmado':usageGroup(a)==='access'?'Uso pelo ícone ainda não confirmado · com acesso':'Sem acesso desde 16/12/2026 · Uso pelo ícone ainda não confirmado'}</span>`;
  const accountRows = accounts.map(account => `<tr>
    <td><button class="btn sm light" data-action="usage-history" data-id="${h(account.user_id)}" data-name="${h(account.name)}" data-pdf-text>${h(account.name)}</button>${installation(account)}</td>
    <td>${h(account.visits)}</td><td>${h(account.logins)}</td><td>${h(account.logouts)}</td>
    <td>${h(formattedDate(account.last_activity))}</td></tr>`).join('');
  const registrationRows = registrations.map(person => `<li>
    <strong>${h(person.name)}</strong> concluiu o cadastro em ${h(formattedDate(person.recorded_at))}.
    ${person.indicated_by ? 'Indicação de ' + h(person.indicated_by) + '.' : ''}
    ${person.linked_to ? 'Vínculo com ' + h(person.linked_to) + '.' : ''}</li>`).join('');
  const emailHint = email.recent_count >= 2
    ? `Referência conservadora para tentar novamente: ${h(formattedDate(email.hour_after_last_send))}.`
    : 'O Supabase confirma a disponibilidade ao tentar enviar.';
  const status = report.active
    ? `Coleta ativa até ${h(formattedDate(report.ends_at))}.`
    : 'Coleta de uso desativada.';
  return `<div data-usage-report>
    <p>${status} ${report.purge_at ? 'Histórico disponível até ' + h(formattedDate(report.purge_at)) + '.' : ''}</p>
    <div class="actions"><button class="btn light" data-action="usage-report">Atualizar painel</button>
      ${report.active ? '<button class="btn outline" data-action="usage-stop">Encerrar coleta</button>' : ''}</div>
    <section class="card">
      <h3>Cadastros e e-mails</h3>
      <p><strong>Último cadastro concluído no acompanhamento:</strong> ${h(formattedDate(registrations[0]?.recorded_at))}<br>
      <strong>Última conta criada:</strong> ${h(formattedDate(email.last_account_created))}<br>
      <strong>Último e-mail registrado:</strong> ${h(formattedDate(email.last_send))}<br>
      <strong>Último e-mail de confirmação:</strong> ${h(formattedDate(email.last_confirmation))}</p>
      <p>${h(email.recent_count ?? 0)} envio(s) identificado(s) na última hora. ${emailHint}</p>
      ${registrations.length ? '<ul>' + registrationRows + '</ul>' : '<p>Nenhum cadastro concluído no período de acompanhamento.</p>'}
    </section>
    <section class="card">
      <h3>Uso por morador</h3>
      ${hasStatus ? `<p><strong>Abertura pelo ícone em ${confirmed} de ${eligible.length} contas.</strong></p>
      <ul><li><strong>${confirmed}</strong> com uso pelo ícone confirmado</li><li><strong>${accessed}</strong> com acesso sem confirmação</li><li><strong>${waiting}</strong> sem acesso registrado desde 16/12/2026</li></ul>
      <p>A contagem de acessos considera o período desde 16/12/2026, horário de Brasília. A última atividade inclui o navegador. O registro pelo ícone confirma que o aplicativo foi usado dessa forma em algum momento. Remover o ícone não apaga esse registro.</p>` : ''}
      <p>Uma nova visita começa ao abrir o app ou voltar após 30 minutos fora. Saídas são registradas pelo botão Sair da conta.</p>
      <div class="table-wrap"><table class="usage-accounts"><thead><tr><th>Morador</th><th>Visitas</th><th>Logins</th><th>Saídas</th><th>Última atividade observada</th></tr></thead>
      <tbody>${accountRows || '<tr><td colspan="5">Nenhuma visita registrada.</td></tr>'}</tbody></table></div>
    </section></div>`;
}

export function usageHistoryHtml(events, user, name, offset, h) {
  const rows = events.slice(0, 50).map(entry => `<tr><td>${h(formattedDate(entry.recorded_at))}</td>
    <td>${h(labels[entry.event] ?? entry.event)}${entry.period ? ' · ' + h(entry.period.slice(5) + '/' + entry.period.slice(0, 4)) : ''}</td></tr>`).join('');
  const historyLink = (label, next) => `<button class="btn light" data-action="usage-history" data-id="${h(user)}"
    data-name="${h(name)}" data-offset="${next}">${label}</button>`;
  return `<div class="table-wrap"><table><thead><tr><th>Data e hora</th><th>Tela ou ação</th></tr></thead>
  <tbody>${rows || '<tr><td colspan="2">Nenhuma atividade registrada.</td></tr>'}</tbody></table></div>
  <div class="actions"><button class="btn light" data-action="usage-report">Voltar ao painel</button>
   ${offset > 0 ? historyLink('Mais recentes', Math.max(0, offset - 50)) : ''}
   ${events.length > 50 ? historyLink('Mais antigas', offset + 50) : ''}</div>`;
}
