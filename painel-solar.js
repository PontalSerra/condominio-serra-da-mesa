const cents = value => Math.round(Number(value) * 100);
const compare = new Intl.Collator('pt-BR', { numeric:true, sensitivity:'base' }).compare;
const stages = {
  paid:{ label:'Quitadas', status:'Quitada', color:'green' },
  partial:{ label:'Parciais', status:'Pagamento parcial', color:'yellow' },
  open:{ label:'Em aberto sem pagamento', status:'Em aberto', color:'red' },
};

export function solarDashboardSummary(entries) {
  const counts = { paid:0, partial:0, open:0 };
  const totals = { due:0, paid:0, pending:0, credit:0 };
  const rows = entries.map(entry => {
    const due = cents(entry.due);
    const paid = cents(entry.paid);
    const balance = due - paid;
    const stage = balance <= 0 ? 'paid' : paid > 0 ? 'partial' : 'open';
    counts[stage]++;
    totals.due += due;
    totals.paid += paid;
    totals.pending += Math.max(balance, 0);
    totals.credit += Math.max(-balance, 0);
    return { ...entry, lots:[...entry.lots].sort(compare), due, paid, balance, stage };
  });
  rows.sort((a,b) => compare(a.lots[0] ?? '', b.lots[0] ?? '') || compare(a.name,b.name));
  return { counts, totals, rows };
}

function bars(series, format) {
  const max = Math.max(1,...series.map(({value}) => Math.abs(value)));
  return `<dl class="solar-bars">${series.map(({label,value,color}) => `
    <div>
      <dt>${label}</dt><dd>${format(value)}</dd>
      <meter class="solar-bar ${color}" min="0" max="${max}" value="${Math.abs(value)}" aria-hidden="true"></meter>
    </div>`).join('')}</dl>`;
}

export function solarDashboardHtml(entries, {h,brl}, showParticipants) {
  const { counts, totals, rows } = solarDashboardSummary(entries);
  const money = value => brl(value / 100);
  const amounts = [
    {label:'Cotas com ajustes',value:totals.due,color:'base'},
    {label:'Recebimentos líquidos',value:totals.paid,color:'green'},
    {label:'Saldos em aberto',value:totals.pending,color:'red'},
    {label:'Créditos',value:totals.credit,color:'base'},
  ];
  const status = Object.entries(stages).map(([key, {label,color}]) => ({label,color,value:counts[key]}));
  return `
    <div class="solar-charts">
      <section aria-label="Valores do investimento"><h3>Valores do investimento</h3>${bars(amounts,money)}</section>
      <section aria-label="Situação das cotas"><h3>Situação das cotas</h3>${bars(status,value => value)}</section>
    </div>
    ${rows.some(row => row.source_reported) ? '<p class="note">Alguns recebimentos vieram da planilha de origem e estão sujeitos à conferência pela administração.</p>' : ''}
    ${showParticipants ? `<h3>Contribuições por responsável</h3>
      <div class="table-wrap"><table class="solar-participants-table">
        <thead><tr><th scope="col">Responsável e lotes</th><th scope="col">Cota ajustada</th><th scope="col">Recebido</th><th scope="col">Saldo</th></tr></thead>
        <tbody>${rows.map(row => {
          const { status, color } = stages[row.stage];
          return `<tr>
            <th scope="row">${h(row.name)}${row.lots.length ? `<small>Lote${row.lots.length > 1 ? 's' : ''} ${h(row.lots.join(' / '))}</small>` : ''}</th>
            <td class="amount">${money(row.due)}</td><td class="amount">${money(row.paid)}</td>
            <td class="amount">${row.balance < 0 ? `Crédito de ${money(-row.balance)}` : money(row.balance)}
              <span class="pill ${color}">${status}</span></td>
          </tr>`;
        }).join('') || '<tr><td colspan="4">Nenhuma participação cadastrada.</td></tr>'}</tbody>
      </table></div>` : ''}
  `;
}

export function mountSolarDashboard(app, getClient, config, ui) {
  if (!config.supabaseUrl || !config.supabaseAnonKey ||
      !app.querySelector('.sidebar .nav [data-id="solar"].active') ||
      app.querySelector('#solar-project-dashboard')) return;
  const intro = app.querySelector('.main > .sect');
  if (!intro) return;
  const admin = Boolean(intro.querySelector('[data-action="solarnew"]'));
  const panel = document.createElement('section');
  panel.id = 'solar-project-dashboard';
  panel.className = 'card';
  panel.innerHTML = `<div class="sect"><h2>Visão geral do investimento</h2>
    <button type="button" class="btn sm outline">Atualizar</button></div>
    <p role="status" class="mini"></p><div class="solar-project-content"></div>`;
  intro.after(panel);
  const button = panel.querySelector('button');
  const message = panel.querySelector('[role="status"]');
  const content = panel.querySelector('.solar-project-content');
  async function load() {
    button.disabled = true;
    message.textContent = 'Consultando as cotas e os recebimentos…';
    try {
      const {data,error} = await (await getClient()).rpc('pontal_solar_overview');
      if (error || !Array.isArray(data)) throw error || Error('Painel indisponível');
      if (!panel.isConnected) return;
      content.innerHTML = solarDashboardHtml(data,ui,!admin);
      message.textContent = '';
    } catch {
      message.textContent = 'Não foi possível consultar a posição geral. Toque em Atualizar para tentar de novo.';
    } finally {
      button.disabled = false;
    }
  }
  button.addEventListener('click', load);
  load();
}
