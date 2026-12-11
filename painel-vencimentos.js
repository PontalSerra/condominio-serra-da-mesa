import {bindDebtDetails} from './visao-debitos.js';
import {mountMemberClosing} from './fechamento-individual.js';
import {mountInviteWhatsApp} from './gestao-acessos.js';
import {mountSolarDashboard} from './painel-solar.js';
import {createOpeningNotices} from './boas-vindas.js';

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
 mountMemberClosing(app, getClient, {supabaseUrl,supabaseAnonKey}, ui);
 const modal=app.querySelector('#modal-root');
 if(modal===modalRoot)return;
 inviteObserver.disconnect();
 modalRoot=modal;
 if(modalRoot)inviteObserver.observe(modalRoot,{childList:true});
}
new MutationObserver(mountAppControls).observe(app, {childList:true});
mountAppControls();
