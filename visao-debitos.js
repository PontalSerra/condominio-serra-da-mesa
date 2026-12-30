import {ownerLedger} from './saldos.js';

const number = new Intl.NumberFormat('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const cents = value => Math.round(Number(value) * 100);
const sum = rows => rows.reduce((total, row) => total + row.balance, 0);
const dateText = date => date.split('-').reverse().join('/');

export function debtOverview(data, today) {
 const end = new Date(today + 'T00:00:00Z');
 end.setUTCDate(end.getUTCDate() + 7);
 const through = end.toISOString().slice(0, 10);
 const periods = data.periods || [];
 const inRevision = new Set(periods.filter(period => period.revision_open).map(period => period.id));
 const lastClosed = periods.filter(period => period.status === 'closed' && !period.revision_open)
  .map(period => period.id).sort().at(-1) ?? null;
 const general = {paid:0, overdue:0, upcoming:0};
 const latest = {paid:0, overdue:0, upcoming:0};
 const owners = (data.owners || []).map(owner => {
  const ledger = ownerLedger(data, owner.id, today);
  const dated = new Map();
  let undated = 0, underRevision = 0;
  for (const row of ledger.rows) {
   const balance = cents(row.remaining);
   const underReview = !row.opening && !row.historical && inRevision.has(row.period);
   if (row.due_date && !underReview) {
    const status = row.due_date < today ? 'overdue' : 'upcoming';
    general.paid += cents(row.paid);
    general[status] += balance;
    if (lastClosed && row.period === lastClosed) {
     latest.paid += cents(row.paid);
     latest[status] += balance;
    }
   }
   if (balance <= 0) continue;
   if (underReview) underRevision += balance;
   else if (row.due_date) dated.set(row.due_date, (dated.get(row.due_date) || 0) + balance);
   else undated += balance;
  }
  const dates = Array.from(dated, ([date, balance]) => ({date, balance})).sort((a, b) => a.date.localeCompare(b.date));
  return {id:owner.id,name: owner.name, overdue: dates.filter(row => row.date < today), upcoming: dates.filter(row => row.date >= today),
   undated, underRevision, credit: cents(ledger.credit)};
 }).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
 const dueSoon = owners.flatMap(owner => owner.upcoming.filter(row => row.date <= through).map(row => ({...row, name: owner.name})))
  .sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name, 'pt-BR'));
 return {owners, dueSoon, today, through, delinquency:{general,latest,lastClosed}};
}

function compactAmount(rows, h) {
 if (!rows.length) return '<span class="owner-debt-empty">—</span>';
 const first = rows[0].date;
 return `<strong>${number.format(sum(rows) / 100)}</strong><small><time datetime="${h(first)}" aria-label="${h(dateText(first))}">${h(dateText(first).slice(0, 5))}</time>${rows.length > 1 ? '<span class="owner-debt-extra"> +' + (rows.length - 1) + '</span>' : ''}</small>`;
}

function details(owner, {h, brl}) {
 const dates = (label, rows) => rows.map(row => `<li><span>${label} em <time datetime="${h(row.date)}">${h(dateText(row.date))}</time></span><strong>${brl(row.balance / 100)}</strong></li>`).join('');
 const item = (label, value) => value > 0 ? `<li><span>${label}</span><strong>${brl(value / 100)}</strong></li>` : '';
 return `<h2 id="owner-debt-name">${h(owner.name)}</h2>${owner.id?`<button type="button" class="btn outline no-print" data-action="members" data-id="${h(owner.id)}">Abrir ficha</button>`:''}<ul>${dates('Vencido', owner.overdue)}${dates('Vence', owner.upcoming)}${item('Saldo sem vencimento informado', owner.undated)}${item('Saldo em retificação', owner.underRevision)}${item('Crédito disponível', owner.credit)}</ul>${!owner.overdue.length && !owner.upcoming.length && !owner.undated && !owner.underRevision ? '<p>Em dia. Nenhum débito em aberto.</p>' : ''}`;
}

export function ownerDebtView({owners, today}, ui) {
 const {h} = ui;
 return `<section class="card owner-debt-overview" aria-labelledby="owner-debt-heading">
 <div class="owner-debt-header"><div><h2 id="owner-debt-heading">Débitos dos condôminos</h2><p>${owners.length} condôminos · ${h(dateText(today))} · Valores em R$</p></div><div class="owner-debt-actions"><button type="button" class="btn sm outline" data-action="debt-image">Imagem para WhatsApp</button><button type="button" class="btn sm outline" data-action="finance-section" data-id="summary">Voltar</button></div></div>
 <div class="owner-debt-table"><table aria-label="Débitos por condômino"><thead><tr><th scope="col">Nome</th><th scope="col">Débito vencido</th><th scope="col">Débito a vencer</th></tr></thead><tbody>
 ${owners.map((owner, index) => {
  const status = owner.overdue.length ? 'overdue' : owner.undated || owner.underRevision ? 'check' : 'current';
  const label = {overdue: 'Em atraso', check: 'Conferir', current: 'Em dia'}[status];
  return `<tr data-debt-status="${status}"><td><button type="button" class="owner-debt-name" data-debt-details="${index}" title="${h(owner.name)}"><span class="owner-debt-dot" title="${label}" aria-hidden="true"></span><span class="owner-debt-person">${h(owner.name)}</span><span class="owner-debt-sr-only">, ${label}. Ver detalhes.</span></button>${owner.credit?`<span class="available-credit">Crédito · R$ ${number.format(owner.credit/100)}</span>`:''}</td><td class="owner-debt-amount owner-debt-overdue">${compactAmount(owner.overdue, h)}</td><td class="owner-debt-amount">${compactAmount(owner.upcoming, h)}</td></tr>`;
 }).join('') || '<tr><td colspan="3">Nenhum condômino cadastrado.</td></tr>'}
 </tbody></table></div><p class="owner-debt-key"><span class="owner-debt-legend"><i></i> Em atraso</span><span class="owner-debt-legend"><i></i> Em dia</span>${owners.some(owner => owner.undated || owner.underRevision) ? '<span class="owner-debt-legend"><i></i> Conferir</span>' : ''}<span>Toque no nome para ver os detalhes.</span></p>
 <dialog class="owner-debt-dialog card" aria-labelledby="owner-debt-name"><form method="dialog"><button class="btn sm outline">Fechar</button></form><div data-debt-content></div></dialog>
 ${owners.map((owner, index) => `<template data-debt-template="${index}">${details(owner, ui)}</template>`).join('')}</section>`;
}

export function bindDebtDetails(event) {
 const button = event.target.closest('[data-debt-details]');
 if (!button) return;
 const view = button.closest('.owner-debt-overview');
 const template = view.querySelector(`template[data-debt-template="${button.dataset.debtDetails}"]`);
 const dialog = view.querySelector('dialog');
 dialog.querySelector('[data-debt-content]').replaceChildren(template.content.cloneNode(true));
 dialog.showModal();
}

export function dueSoonContent({dueSoon, today, through}, {h, brl}) {
 const period = `De ${dateText(today)} a ${dateText(through)}`;
 if (!dueSoon.length) return `<p class="mini muted">${h(period)} · Nenhum débito com vencimento no período.</p>`;
 return `<p class="mini muted">${h(period)} · Total a receber <strong>${brl(sum(dueSoon) / 100)}</strong></p>
 <div class="table-wrap owner-debt-upcoming"><table aria-label="Próximos vencimentos"><thead><tr><th scope="col">Nome</th><th scope="col">Vencimento</th><th scope="col" class="amount">Saldo</th></tr></thead><tbody>
 ${dueSoon.map(row => `<tr><td>${h(row.name)}</td><td><time datetime="${h(row.date)}">${row.date === today ? 'Hoje, ' : ''}${h(dateText(row.date))}</time></td><td class="amount">${brl(row.balance / 100)}</td></tr>`).join('')}
 </tbody></table></div>`;
}

const periodLabel = new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'});
const debtChartSeries = [
 ['paid','Quitado'],
 ['overdue','Vencido'],
 ['upcoming','A vencer'],
];

export function delinquencyChartHtml({general,latest,lastClosed}, {h,brl}) {
 const chart = (title, subtitle, values) => {
  const total = values && Object.values(values).reduce((sum,value) => sum + value,0);
  const bar = total ? `<div class="delinquency-bar" aria-hidden="true">${debtChartSeries.map(([key]) =>
   values[key] ? `<span data-kind="${key}" style="flex-grow:${values[key]}"></span>` : '').join('')}</div>` : '';
  return `<section class="delinquency-chart"><h3>${title}</h3>${subtitle ? `<p class="mini muted">${h(subtitle)}</p>` : ''}
   ${values ? `${bar}<dl>${debtChartSeries.map(([key,label]) =>
    `<div><dt><i data-kind="${key}" aria-hidden="true"></i>${label}</dt><dd>${brl(values[key] / 100)}</dd></div>`).join('')}</dl>`
    : '<p>Nenhuma competência fechada.</p>'}</section>`;
 };
 const month = lastClosed ? periodLabel.format(new Date(`${lastClosed}-01T12:00:00Z`)) : '';
 return `<div class="delinquency-charts">${chart('Todas as competências','',general)}
  ${chart('Última competência fechada',month,lastClosed ? latest : null)}</div>`;
}
