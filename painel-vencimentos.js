import {bindDebtDetails,debtOverview,delinquencyChartHtml,dueSoonContent} from './visao-debitos.js';
import {mountMemberClosing} from './fechamento-individual.js';
import {mountInviteWhatsApp} from './gestao-acessos.js';
import {mountSolarDashboard} from './painel-solar.js';
import {createOpeningNotices} from './boas-vindas.js';

const queries = {
 owners: 'id,name,opening_balance,opening_balance_source,opening_breakdown',
 invoices: 'id,owner_id,period_id,due_date,issued_at,current_amount,imported_debt_id:snapshot->>imported_debt_id',
 periods: 'id,status,revision_open',
 historical_invoices: 'id,owner_id,period_id,due_date,source_name,original_amount,remaining_amount,paid_date',
 payments: 'id,owner_id,paid_at,amount,debt_targets',
 payment_adjustments: 'id,payment_id,amount,effective_on',
 historical_payment_links: 'id,payment_id,allocations',
};

const app = document.getElementById('app');
const {supabaseUrl,supabaseAnonKey} = window.PONTAL_CONFIG || {};
const todayLocal = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit'});
const currency = new Intl.NumberFormat('pt-BR', {style: 'currency', currency: 'BRL'});
const entities = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'};
const ui = {h: value => String(value).replace(/[&<>"']/g, char => entities[char]), brl: value => currency.format(value)};
let client;
function getClient() {
 return client ??= import('./vendor/supabase.js').then(({createClient}) =>
  createClient(supabaseUrl, supabaseAnonKey, {auth: {autoRefreshToken:false, detectSessionInUrl:false}}));
}

async function readRows(sb, table, columns) {
 const rows = [];
 for (let offset = 0;; offset += 500) {
  const {data,error} = await sb.from(table).select(columns).order('id').range(offset, offset + 499);
  if (error) throw error;
  rows.push(...data);
  if (data.length < 500) return rows;
 }
}

async function mountDueSoon() {
 const metrics = app.querySelector('.main .stats:has(#receipt-metric)');
 const dashboard = app.querySelector('.sidebar .nav [data-id="dashboard"].active');
 if (!metrics || !dashboard || !supabaseUrl || !supabaseAnonKey || document.getElementById('owner-due-soon')) return;
 const card = document.createElement('section');
 card.id = 'owner-due-soon';
 card.className = 'card';
 card.setAttribute('aria-labelledby', 'owner-due-soon-heading');
 card.innerHTML = `<div class="sect"><h2 id="owner-due-soon-heading">Vencimentos em até 7 dias</h2><button class="btn sm outline" data-action="finance-section" data-id="owner-debts">Ver todos</button></div><div class="owner-debt-due-body" aria-live="polite">Consultando vencimentos…</div>`;
 metrics.after(card);
 const container = card.querySelector('.owner-debt-due-body');
 try {
  const sb = await getClient();
  const {data: {session}, error: sessionError} = await sb.auth.getSession();
  if (sessionError) throw sessionError;
  if (!session || !card.isConnected) return card.remove();
  const {data: admin,error} = await sb.from('app_admins').select('user_id').eq('user_id', session.user.id).maybeSingle();
  if (error) throw error;
  if (!admin || !card.isConnected) return card.remove();
  const data = Object.fromEntries(await Promise.all(Object.entries(queries).map(async ([table,columns]) =>
   [table, await readRows(sb, table, columns)])));
  if (!card.isConnected) return;
  data.invoices = data.invoices.map(invoice => ({...invoice,snapshot:{imported_debt_id:invoice.imported_debt_id}}));
  const overview = debtOverview(data, todayLocal.format(new Date()));
  container.innerHTML = dueSoonContent(overview, ui);
  const delinquency = document.createElement('section');
  delinquency.className = 'card';
  delinquency.setAttribute('aria-labelledby', 'delinquency-heading');
  delinquency.innerHTML = `<h2 id="delinquency-heading">Inadimplência</h2>${delinquencyChartHtml(overview.delinquency,ui)}`;
  card.before(delinquency);
 } catch {
  container.textContent = 'Não foi possível consultar os vencimentos. Abra o Financeiro para conferir.';
 }
}

app.addEventListener('click', bindDebtDetails);

function mountClosingReportButton() {
 if (!app.querySelector('.sidebar .nav [data-id="cobrancas"].active')) return;
 const main = app.querySelector('.main');
 const heading = main.querySelector('[data-action="reopenmonth"]') ? main.querySelector(':scope > .sect .actions')
  : main.querySelector('[data-action="adminreport"][data-id="worksheet"]')?.closest('.sect');
 if (!heading || heading.querySelector('[data-id="worksheetMobile"]')) return;
 const button = document.createElement('button');
 button.className = 'btn sm primary';
 button.dataset.action = 'adminreport';
 button.dataset.id = 'worksheetMobile';
 button.textContent = 'Fechamento no celular';
 heading.prepend(button);
}

const mountOpeningNotices = supabaseUrl && supabaseAnonKey ? createOpeningNotices(app,getClient) : null;
let modalRoot;
const inviteObserver=new MutationObserver(()=>mountInviteWhatsApp(modalRoot));

function mountAppControls() {
 mountOpeningNotices?.();
 mountSolarDashboard(app, getClient, {supabaseUrl,supabaseAnonKey}, ui);
 mountClosingReportButton();
 mountDueSoon();
 mountMemberClosing(app, getClient, {supabaseUrl,supabaseAnonKey}, ui);
 const modal=app.querySelector('#modal-root');
 if(modal===modalRoot)return;
 inviteObserver.disconnect();
 modalRoot=modal;
 if(modalRoot)inviteObserver.observe(modalRoot,{childList:true});
}
new MutationObserver(mountAppControls).observe(app, {childList:true});
mountAppControls();
