import {requestCorrection,correctionEntry} from './correcao-ficha.js';
import {readLateTerms,chargeLines,lateNote} from './encargos.js';
import {latePanel,bindLatePreview} from './encargos-painel.js';
import {writePontalWorkbook} from './marca-planilhas.js';
import {documentMark,documentBrand} from './marca-documentos.js';
import {paperJpeg} from './papel-2025.js';
import {archivePanel,mountArchive,lotOptions,archiveOptions,groupKey} from './arquivo-lotes.js';
import {mountPaid} from './despesas-pagas.js';
import {solarPicture,mountSolarPicture} from './solar-celular.js';
import {mapBar,mountLotMap} from './mapa-lotes.js';
import {mapFile,lotFile,accountFile} from './cadastro.js';
import {cadastroImpacto} from './cadastro-impacto.js';
import {matchesPerson,registryName,referenceName,household,personFile,personList,searchable,mountPersonFields,personalFields} from './pessoas.js';
import {loadSheets} from './planilhas.js';
import {readMonthlyBook,planReadings,readingsPreview,importState,commitReadings} from './importacao-leituras.js';
import {life,reserve,services,restricted,labels,matchesRecipient,noticeConfirmation,menu,serviceGrid,setupSearch,trapDialog,residentTabs} from './experiencia.js';
import {waAction,mountWaPreference} from './whatsapp-pontal.js';
import {dueGroups,mountQuery} from './consultas-caixa.js';
import {createUsageTracker,usageReportHtml,usageHistoryHtml} from './uso-temporario.js';
import {openAlerts,watchAlerts} from './alertas.js';
import {homeFeatures,manageFeatures} from './destaques.js';
import {showTucunare,watchTucunareReturn,filmPreferences,bindFilmPreferences} from './tucunare.js';
import {backArrow,installNavigation,watchEdits,dirtyForm} from './saida.js';
import {mountCommunity} from './comunidade.js';
import {mountVidaComments,removeDemoComments} from './vida-comentarios.js';
import {closingGuide,rulePreview,reviewQueue,reviewBoard,reviewHome,refreshCouncilActions} from './roteiro.js';
import {councilApprovalCount,councilApprovalDocument,councilCanClose,councilStampsHtml,currentCouncilReview} from './carimbos-conselho.js';
import {preferenciasDeToque,preferenciaDeLetras} from './botoes.js';
import {debtOverview,delinquencyChartHtml,dueSoonContent} from './visao-debitos.js';
import {delinquencyReport,mountDelinquencyPicture} from './inadimplencia-imagem.js';
import {consumoAgua, leituraAgua, volumeAgua, detalheLeitura} from './agua.js';
import {invoiceEmailRecipient,invoiceEmailMime,connectInvoiceGmail,preloadInvoiceGmail,sendInvoiceGmail,isGmailClientId} from './invoice-email.js';
import {invoicePdfFilename,invoicePeriodFileTag,makeInvoicePdf,makeInvoiceBundle,consolidatedInvoiceData,zipInvoiceFiles} from './invoice-export.js';
import {reportFromElement} from './report-pdf.js';
import {documentBytes,pdfActions,pdfFilename} from './pdf-acoes.js';
import {mountMemberClosing} from './fechamento-individual.js';
import {navigationForm,navigationView} from './navegacao.js';
import {createTrackController} from './trilha.js';
import {manualForm,collectManualRows,repaintManualTotals,directoryHtml,referralForm} from './operacao-0318.js';
import {caretakerPhotoUrl,caretakerProfileForm,saveCaretakerProfile} from './caseiro.js';
import {fundForm,fundOperation} from './caixinhas.js';
import {bankDay,reservePreview,checkBankDivision,bankPreview,comparePreview,openingValues,openingForm,latestOpening,startDate,annualCashReport,financialOverview,financialSections,financialView,validFinancialRange,financialAccountabilityReport,financialReportRange,
 paidExpenseForm,paidExpenseMatches,paidExpenseReview,financialEntries,financialEntryForm,financialEntryDetails,financialSettlementForm,financialSupplierForm} from './financeiro-admin.js';
import {initTheme,themeMenu} from './temas.js';
import {rondaAccess,currentOfflineRoute,clearOfflineAccount,forgetRonda,mountCollector,mountRondaAdmin,mountResidentPhotos,showInvoicePhotos} from './ronda.js';
import {PONTAL_ADDRESS} from './endereco-pontal.js';
import {matchesReceiptMonth,receiptSummary,proofField,validateProof,saveBankProof,mountBankProof,fetchReceiptContext,paymentAllocationPreview,singleReceipt,receiptLedger} from './recebimentos.js';
import {ownerLedger,paymentQuote,ledgerHtml,paymentMovements,paymentNet,receiptNet,solarPortion,creditBadge,invoiceStatus,visibleHistoricalInvoices,invoiceHasPaidStamp,paymentReceiptInvoices} from './saldos.js';
import {competenceHtml,competenceText,dueParts,selectableDebts,selectedPayment,nextInvoiceDue as due,draftDueDate} from './cobrancas-individuais.js';
import {comparePeople,compareLots,sortReport} from './ordenacao.js';
import {addressForm,addressFromForm,addressErrors,bindAddress} from './endereco.js';
import {personalErrors,profileComplete,profileErrors,profileForm,bindPortrait,compressPortrait,PORTRAITS_BUCKET,IDENTITY_BUCKET,identityForm,bindIdentity} from './cadastro-pessoal.js';
import {memberCardHtml,cardVerificationURL,formatCPF} from './carteirinha.js';
import {managementCandidates} from './conselho-inicial.js';
import {termDates,termLastDay,validateTerm,governanceView,governanceForm,reviewDecisionContext,reviewDecisionPrompt,bindReviewDecision,demoGovernance,statuteSeat,mountStatuteIndex,mountGovernancePortraits} from './governanca.js';
import {auditSummary,buildCouncilAudit,councilAuditHtml} from './conferencia-conselho.js';
import {NOTE_STATUS,noteErrors,noteText,notesHtml,bindNoteFilters,pendingNotesText,noteReleaseUpdates} from './melhorias.js';
import {supportsPasskeys,signInPasskey,registerPasskey,listPasskeys,removePasskey} from './seguranca.js';
import {reopeningBlockers,simulationHtml} from './fechamento.js';
import './pontal-conecta.js';
import './noticias-regiao.js';
import {COMMUNITY_CATEGORIES,DOCUMENT_KINDS,communityErrors,communityView,mountDocumentSearch,regionLinks,monthlyDocumentsHtml,investmentDocumentsHtml} from './vida-pontal.js';
/* Pontal da Serra Web — aplicação e navegação. */
import {inviteSummary,representativeSummary,inviteStatus,invitationText,householdInviteFields,householdInviteLabel,householdInviteRelationship} from './gestao-acessos.js';
import {monthlyReport,reportHtml} from './transparencia.js';
import {REPORTS,reserveRows,reserveNotes,adminReport,adminReportHtml,reportCSV,reportWorkbook} from './relatorios.js';
import {watchUpdates} from './atualizacoes.js';
import {mobileSteps,installPlatform,installedAsApp,canInvite,illustratedSteps,installHelpHtml,INSTALL_SKIP_KEY} from './instalacao-facil.js';
import {calculate,provisions,fee,financialLots,balance,expenseValue,solarBalance,solarVisibleTransactions,validMonth} from './finance.js';
import {validatePayload,importPreview,importTables} from './dados-importacao.js';
import {validInviteCode} from './convite-link.js';
import {clearSignup,confirmedInvite,returningToSignup,signupHtml,claimHtml,createAccount,redeem,newInvite,inviteHash,passwordErrors,passwordServiceMessage,maskEmail} from './acesso.js';
import {allocationPanel,ruleForm,parseRuleForm,groupSummary} from './admin-config.js';
import {CATEGORIES,effectiveRule,ruleErrors,allocationDetail} from './rateios.js';
const CONFIG=window.PONTAL_CONFIG||{};
const VERSION='0.3.145';
let receiptOwnerFilter='',showReceiptReversals=false,receiptPaidMonth='',receiptBillMonth='';
let conectaPilot=false;
const showConecta=()=>technicalArea()&&conectaPilot&&!DEMO&&!collectorScreen;
document.documentElement.style.setProperty('--paper-2025','url("data:image/jpeg;base64,'+paperJpeg+'")');
initTheme();
const signupCallback=new URLSearchParams(location.hash.slice(1)).get('type')==='signup';
const DEMO=!(CONFIG.supabaseUrl&&CONFIG.supabaseAnonKey);
const LS='pontal_da_serra_demo_v031'; // Base nova de demonstração; a v0.1 permanece intacta no navegador
const $=s=>document.querySelector(s);
const h=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const brl=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(Number(n)||0);
const nf=n=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:3}).format(Number(n)||0);
const num=v=>Number(v)||0;
const round=v=>Math.round((num(v)+Number.EPSILON)*100)/100;
const uuid=()=>crypto.randomUUID();
const ymDate=s=>{const [y,m]=s.split('-').map(Number);return new Date(y,m-1,1)};
const labelMonth=s=>ymDate(s).toLocaleDateString('pt-BR',{month:'long',year:'numeric'}).replace(/^./,x=>x.toUpperCase());
const nextYm=s=>{const d=ymDate(s);d.setMonth(d.getMonth()+1);return d.toISOString().slice(0,7)};
const prevYm=s=>{const d=ymDate(s);d.setMonth(d.getMonth()-1);return d.toISOString().slice(0,7)};
const todayISO=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const fmtDate=s=>!s?'—':/^\d{4}-\d{2}-\d{2}T/.test(String(s))?new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo'}).format(new Date(s)):String(s).slice(0,10).split('-').reverse().join('/');
const monthToday=()=>todayISO().slice(0,7);
const isNum=x=>x!==''&&x!==null&&x!==undefined&&Number.isFinite(Number(x));
const asMoney=x=>round(num(x));
const sum=(arr,fn=x=>x)=>arr.reduce((n,x)=>n+num(fn(x)),0);
const toInputNum=v=>v===null||v===undefined?'':v;
const csvLine=arr=>arr.map(x=>'"'+String(x??'').replace(/"/g,'""')+'"').join(';');
const periodColumns=['energy_rate','general_prev','general_curr','general_invoice','pump_prev','pump_curr','pump_invoice','water_divisor','caretaker','solar_per_lot','caretaker_energy_prev','caretaker_energy_curr','caretaker_water_prev','caretaker_water_curr'];
let sb=null,role='admin',active='dashboard',periodId='',currentOwnerId=null,remoteUser=null,store={},modalOpen=false;
let trackSessionClosed=false;
const trackAccount=()=>trackSessionClosed||registrationGate||collectorScreen||workingProfile==='family'?null:DEMO?'demo-local':remoteUser?.id||null;
let navigationRead=0;
const track=createTrackController({rpc:navigationRpc,account:trackAccount,h,notify:message,reload:loadNavigation,
 returnPlan:async id=>{
  if(!DEMO)return navigationRpc('return',{p_id:id});
  const plan=store.navigationPlans?.find(p=>p.id===id);
  if(plan)plan.returned_at=new Date().toISOString();
  saveDemo();
 }});
const appUsage=createUsageTracker(()=>sb,()=>!DEMO&&role==='owner'&&!collectorScreen&&currentOwnerId?remoteUser?.id:null);

let release0316=false, profileEditRequests=[], rondaPermissions=null, preparedRonda=null, collectorScreen=false, residentAfterRonda=false;
let revisionPeriods=[],referralsEnabled=false;
let myProfile={},portraitUrls=new Map(),portraitUrlExpirations=new Map(),portraitProfiles=[],profileRequired=false,identityRequired=false,ranchRequired=false,myRanch=null;
const profileNames={syndic:'Síndico',council:'Conselho Fiscal',owner:'Titular',family:'Familiar ou autorizado',caretaker:'Caseiro'};
let workingProfile=null;
const councilAudits=new Map();
let guideMonth='',guideStep=0,guideReturn=false;
let memberCard=null,memberCardError='',ownerships=[];
let receiptMonth=monthToday();
let financeSection='summary',financeRange=null;
let archivePeriodId=null;
let sortMode=localStorage.getItem('pontal_sort')==='lot'?'lot':'name';
let rememberedPersonalOwner=null;
let governance={}, councilReviews=[], individualMode=false, accountIsAdmin=false, hasOwnArea=false;
let peopleDirectory=null;
let accessOverview=[],accessLoadedAt='',accessLoading=false;
let collectiveReports=[],reportLoadError='',openedReport=null;
let reportIncludeNames=false; // opção voluntária; padrão sem nomes
const updates=watchUpdates({version:VERSION,notify:t=>message(t)});
window.addEventListener('appinstalled',()=>{
 rememberInstall();
 if(pendingSetup()&&$('#modal-root')&&(!$('#modal-root').firstChild||$('#modal-root .phone-setup')))finishSetupDialog();
 else if($('#modal-root .phone-setup'))hideModal();
});
function phonePlatform(){
 return installPlatform(navigator.userAgent,navigator.platform,navigator.maxTouchPoints);
}
function phoneStandalone(){
 return installedAsApp(window.matchMedia('(display-mode: standalone)').matches,navigator.standalone===true);
}
let installedHere=false,invitedHere=false,pendingInstallFor='';
function rememberInstall(){
 installedHere=true;
 try{localStorage.setItem(INSTALL_SKIP_KEY+'.installed','1');}catch{}
}
// No iOS, o aplicativo instalado pode começar com armazenamento próprio.
function firstIconLaunch(){
 if(!phoneStandalone()||phonePlatform()==='desktop'||installedHere)return false;
 try{return !localStorage.getItem(INSTALL_SKIP_KEY+'.installed');}catch{return false;}
}
function pendingSetup(){
 if(!remoteUser?.id)return false;
 if(pendingInstallFor===remoteUser.id)return true;
 try{return localStorage.getItem(INSTALL_SKIP_KEY+'.pending.'+remoteUser.id)==='1';}catch{return false;}
}
function setPendingSetup(pending){
 if(!remoteUser?.id)return;
 pendingInstallFor=pending?remoteUser.id:'';
 const key=INSTALL_SKIP_KEY+'.pending.'+remoteUser.id;
 try{if(pending)localStorage.setItem(key,'1');else localStorage.removeItem(key);}catch{}
 const reminder=$('[data-resume-install]');
 if(reminder)reminder.hidden=!pending;
}
function installAfterSignup(){
 if(!profileRequired&&!identityRequired&&!ranchRequired&&!registrationGate&&role==='owner'){
  setPendingSetup(true);
  invitePhone(true);
 }
}
function finishSetupDialog(){
 if($('#modal-root .phone-setup'))hideModal();
 showModal('Pontal instalado',`<div class="phone-setup">
 <p class="phone-icon"><img alt="" src="assets/icon-192-v0399.png" width="52" height="52">Agora você pode entrar pelo ícone do Pontal.</p>
 <button type="button" class="btn primary" data-action="finish-setup">Concluir</button></div>`);
}
function invitePhone(saved=false){
 if(DEMO||role!=='owner'||collectorScreen||profileRequired||identityRequired||ranchRequired||registrationGate||!currentOwnerId||!remoteUser?.id||!$('.resident-shell')||!$('#modal-root')||$('#modal-root').firstChild)return;
 const platform=phonePlatform(),standalone=phoneStandalone(),pending=pendingSetup();
 const key=INSTALL_SKIP_KEY+'.shown.'+remoteUser.id;
 let lastShown,confirmed=installedHere;
 try{
  lastShown=localStorage.getItem(key);
  confirmed=confirmed||localStorage.getItem(INSTALL_SKIP_KEY+'.installed')==='1'||!!localStorage.getItem(INSTALL_SKIP_KEY);
 }catch{}
 if(standalone){
  if(!pending&&firstIconLaunch())setPendingSetup(true);
  rememberInstall();
  if(pendingSetup()){
   finishSetupDialog();
  }
  return;
 }
 if(saved&&installedHere){finishSetupDialog();return;}
 if(!saved&&(invitedHere||!canInvite({platform,standalone,confirmed,lastShown})))return;
 invitedHere=true;
 try{localStorage.setItem(key,String(Date.now()));}catch{}
 const first=myProfile?.full_name?.trim().split(/\s+/)[0]||'';
 const name=first.slice(0,1).toLocaleUpperCase('pt-BR')+first.slice(1).toLocaleLowerCase('pt-BR');
 showModal(pending?'Dados gravados':'Pontal na tela inicial',`<div class="phone-setup">
 <p class="phone-icon"><img src="assets/icon-192-v0399.png" alt="Ícone do Pontal" width="58" height="58"><strong>${pending?'Falta colocar o Pontal na tela inicial':'Boas-vindas ao Pontal'}${name?', '+h(name):''}!</strong></p>
 <p>Com o ícone, você entra no Pontal sem procurar o link no WhatsApp.</p>
 <button type="button" class="btn primary" data-action="installapp">Instalar agora</button>
 <button type="button" class="btn outline" data-action="closemodal">Fazer depois</button>
 <button type="button" class="btn light" data-action="phone-already">Já tenho o ícone</button></div>`);
}
async function startPhoneInstall(kind){
 if($('#modal-root .phone-setup'))hideModal();
 if(phoneStandalone()||installedHere){
  if(pendingSetup())finishSetupDialog();else message('O Pontal já está instalado neste aparelho.');
  return;
 }
 if(kind!=='ios'&&updates.hasInstallPrompt()){
  try{
   const choice=await updates.install();
   if(installedHere||choice?.outcome==='accepted')return;
   if(choice?.outcome==='dismissed'){message('Instalação adiada. Retome quando quiser pelo Início.');return;}
  }catch{}
 }
 if(kind==='desktop')return showInstallInstructions();
 phoneInstructions(kind);
}
function installationReturn(){
 return `<p class="phone-icon"><img alt="" src="assets/icon-192-v0399.png" width="52" height="52">Depois de adicionar, abra o Pontal pelo ícone. Se voltou a esta tela, confirme se o ícone apareceu.</p>
 <button type="button" class="btn primary" data-action="phone-already">Já tenho o ícone</button>
 <button type="button" class="btn light" data-action="closemodal">Fazer depois</button>`;
}
function phoneInstructions(kind){
 const guide=mobileSteps(kind,navigator.userAgent,false);
 const platform=kind==='ios'?(/iPhone/.test(navigator.userAgent)?'iPhone':'iPad'):'Android';
 const home=new URL('./',location.href).href;
 showModal('Ícone no '+platform,`<div class="phone-setup">
 ${illustratedSteps(guide)}
 ${guide.copy?`<p>Se precisar, copie o endereço e cole no ${guide.browser}.</p><button class="btn outline" type="button" data-action="copy" data-text="${h(home)}">Copiar endereço do Pontal</button>`:''}
 ${installationReturn()}</div>`);
}
function showInstallInstructions(){
 const platform=installPlatform(navigator.userAgent,navigator.platform,navigator.maxTouchPoints);
 const body=installHelpHtml(platform)+'<p><a href="instalar.html" target="_blank" rel="noopener">Ver guia completo, se precisar</a></p>';
 if($('#modal-root')){showModal('Colocar ícone na tela inicial','<div class="phone-setup">'+body+installationReturn()+'</div>');return;}
 // A tela de cadastro não possui modal-root; mantenha os passos na própria página.
 const offer=document.querySelector('.easy-install');if(!offer)return;
 let help=offer.querySelector('.install-inline-help');
 if(!help){help=document.createElement('div');help.className='note install-inline-help';offer.append(help);}
 help.innerHTML=body;help.scrollIntoView({block:'nearest'});
}
let missingFeatures=[], approvedInvoices=new Map(), pendingImport=null;
const financeTables=['finance_bank_reference','finance_openings','finance_suppliers','finance_entries','finance_settlements','reserve_applications','finance_fund_movements'];
const TABLES=['owners','lots','periods','meter_readings','invoices','invoice_deferrals','payments','payment_adjustments','historical_invoices','historical_payment_links','payment_requests','announcements','lot_access','owner_members','payment_config','whatsapp_log','expenses','employee_payouts','financial_links','fee_rules','solar_participants','solar_transactions','allocation_rules','import_batches','community_items','month_reopen_events','improvement_notes','month_explanations',...financeTables];
const adminAllowed=()=>role==='admin';
function assertAdmin(){if(!adminAllowed())throw Error('Esta ação exige a área administrativa.');if(missingFeatures.length)throw Error('Atualização do banco pendente. Os dados existentes estão disponíveis para consulta.');}

function freshDemo(){
 const a=uuid(),b=uuid(),c=uuid(),d=uuid(),e=uuid(),l1=uuid(),l2=uuid(),l3=uuid(),l4=uuid(),l5=uuid(),l6=uuid();
 return {owners:[
   {id:a,name:'CONDÔMINO EXEMPLO A',whatsapp:'',login_user_id:null,opening_balance:0,monthly_fee:null},
   {id:b,name:'CONDÔMINO EXEMPLO B',whatsapp:'',login_user_id:null,opening_balance:0,monthly_fee:null},
   {id:c,name:'CONDÔMINO EXEMPLO C',whatsapp:'',login_user_id:null,opening_balance:120,monthly_fee:null},
   {id:d,name:'CONDÔMINO EXEMPLO D',whatsapp:'',login_user_id:null,opening_balance:0,monthly_fee:null},
   {id:e,name:'CONDÔMINO EXEMPLO E',whatsapp:'',login_user_id:null,opening_balance:0}],
  lots:[{id:l1,number:'4',owner_id:a,built:true,solar_opt_in:true},{id:l2,number:'5',owner_id:a,built:false,solar_opt_in:true},{id:l3,number:'9-A',owner_id:b,built:true,solar_opt_in:false},{id:l4,number:'18-B',owner_id:c,built:false,solar_opt_in:false},{id:l5,number:'9-B',owner_id:d,built:false,solar_opt_in:false},{id:l6,number:'18-A',owner_id:e,built:false,solar_opt_in:false}],
  periods:[{id:'2026-10',due_date:'2026-11-20',status:'draft',energy_rate:1.21864,general_prev:100,general_curr:380,general_invoice:341.22,pump_prev:20,pump_curr:120,pump_invoice:0,pump_inside_general:true,water_unit_confirmed:true,water_divisor:1000,caretaker:1500,lighting:0,provision:0,extra_amount:0,extra_scope:'built',solar_per_lot:0,notes:'DEMONSTRAÇÃO — substitua pelos valores reais.'}],
  meter_readings:[{id:uuid(),period_id:'2026-10',owner_id:a,energy_prev:1000,energy_curr:1040,water_prev:10000,water_curr:12100},{id:uuid(),period_id:'2026-10',owner_id:b,energy_prev:500,energy_curr:560,water_prev:20000,water_curr:23000},{id:uuid(),period_id:'2026-10',owner_id:c,energy_prev:0,energy_curr:0,water_prev:0,water_curr:0},{id:uuid(),period_id:'2026-10',owner_id:d,energy_prev:0,energy_curr:0,water_prev:0,water_curr:0},{id:uuid(),period_id:'2026-10',owner_id:e,energy_prev:0,energy_curr:0,water_prev:0,water_curr:0}],
  allocation_rules:[],financial_links:[],fee_rules:[],solar_participants:[],solar_transactions:[],expenses:[],employee_payouts:[],invoices:[],payments:[],announcements:[{id:uuid(),title:'Bem-vindo ao Pontal da Serra',body:'Este aviso e todos os dados desta demonstração são fictícios. O aplicativo de produção exige configuração do banco de dados e dos acessos.',category:'geral',audience:'all',target_owner_ids:[],created_at:new Date().toISOString()}],lot_access:[],owner_members:[],whatsapp_log:[],payment_config:[{id:1,pix_key:'',pix_name:'CONDOMINIO PONTAL DA SERRA',pix_city:'NIQUELANDIA',pix_enabled:false}]};
}
function saveDemo(){if(DEMO)localStorage.setItem(LS,JSON.stringify(store))}
function syncSelectedCompetence(){
 if(store.periods.some(p=>p.id===periodId))return;
 const periods=store.periods.slice().sort((a,b)=>b.id.localeCompare(a.id));
 const draft=periods.find(p=>p.status!=='closed'||p.revision_open);
 periodId=draft?.id??periods[0]?.id??monthToday();
}
let registrationGate=null;
// Um atalho offline pertence à última conta autenticada neste mesmo navegador.
function savedAccount(){
 try{return JSON.parse(localStorage.getItem('sb-'+new URL(CONFIG.supabaseUrl).hostname.split('.')[0]+'-auth-token'))?.user?.id||null;}
 catch{return null;}
}
const networkFailure=error=>error?.networkFailure===true||error?.name==='AuthRetryableFetchError'||
 /failed to fetch|networkerror|load failed|network request failed|internet connection appears to be offline/i.test(error?.message||'');
async function readGate(){
 const {data,error,status}=await sb.rpc('pontal_pendencia_cadastro');
 if(error)throw Object.assign(Error('Não foi possível verificar o cadastro. Atualize o aplicativo e tente novamente.'),
  {networkFailure:status===0||networkFailure(error)});
 return data;
}
async function checkRegistrationStatus(){
 if(DEMO||!navigator.onLine||document.hidden||!remoteUser||!sb)return;
 const user=remoteUser.id;
 try{
  const gate=await readGate();
  if(remoteUser?.id!==user)return;
  if(gate?.item!==registrationGate?.item||gate?.identity!==registrationGate?.identity){
   await refresh();return;
  }
  const host=$('#registration-notice');
  if(!gate&&host&&!modalOpen&&adminAllowed())await mountRegistrationReview(host);
 }catch{}
}
async function load(onEntry){
 const requestedDay=todayISO();
 if(DEMO){try{store=JSON.parse(localStorage.getItem(LS))||freshDemo()}catch{store=freshDemo()}for(const t of TABLES)store[t]??=[];currentOwnerId??=store.owners[0]?.id||null;governance=store.governance||={available:true};release0316=store.roundMonthlyInvoices=true;if(role==='admin'){syncSelectedCompetence();await syncNoteResults();}return true}
 revisionPeriods=[];referralsEnabled=false;conectaPilot=false;
 const saved=savedAccount();
 const local=saved?await currentOfflineRoute().catch(()=>null):null;
 const canResume=local&&local.user===saved&&!registrationGate&&!signupCallback&&(!location.hash||location.hash==='#ronda');
 const resume=()=>{
  if(!canResume||savedAccount()!==saved)throw Error('Conecte-se à internet e prepare a ronda neste aparelho.');
  preparedRonda=local;collectorScreen=true;hasOwnArea=false;accountIsAdmin=false;individualMode=false;
  workingProfile=null;role='caretaker';store={};rondaPermissions=null;remoteUser=null;
  return true;
 };
 // O telefone pode estar conectado a um Wi-Fi sem saída para a internet.
 // A espera é limitada apenas para quem já guardou a própria ronda.
 const check=async request=>{
  if(!canResume)return request;
  let timer;
  try{return await Promise.race([request,new Promise((_,reject)=>{
   timer=setTimeout(()=>reject(Object.assign(Error('Sem resposta da rede.'),{networkFailure:true})),5500);
  })]);}finally{clearTimeout(timer);}
 };
 if(!navigator.onLine&&canResume)return resume();
 let session;
 try{
  const result=await check(sb.auth.getSession());
  if(result.error)throw result.error;
  session=result.data.session;
 }catch(error){if(canResume&&networkFailure(error))return resume();throw error;}
 if(!session){track.reset();registrationGate=null;approvedInvoices.clear();lastPage=null;pageTrail.length=0;councilAudits.clear();guideMonth='';guideReturn=false;workingProfile=null;clearOfflineAccount();remoteUser=null;collectorScreen=false;rondaPermissions=null;individualMode=false;accountIsAdmin=false;hasOwnArea=false;if(signupCallback||await returningToSignup())resumeLogin();else if(location.hash==='#primeiro-acesso')renderSignup();else if(location.hash==='#cadastro-leituras')renderRondaSignup();else renderLogin();return false}
 if(local&&local.user!==session.user.id)clearOfflineAccount();
 if(remoteUser?.id!==session.user.id){track.reset();approvedInvoices.clear();lastPage=null;pageTrail.length=0;councilAudits.clear();guideMonth='';guideStep=0;guideReturn=false;workingProfile=null;individualMode=false;periodId='';archivePeriodId=null;}
 remoteUser=session.user;trackSessionClosed=false;
 // Uma vez por entrada autenticada, antes dos caminhos específicos de cada perfil.
 onEntry?.();
 if(navigator.onLine){
  try{registrationGate=await check(readGate());}
  catch(error){if(canResume&&session.user.id===saved&&networkFailure(error))return resume();throw error;}
  if(registrationGate){
   collectorScreen=false;preparedRonda=null;workingProfile=null;individualMode=false;role='owner';
   accountIsAdmin=false;hasOwnArea=false;currentOwnerId=null;myProfile={};myRanch=null;store={};
   profileRequired=false;identityRequired=registrationGate.identity;ranchRequired=registrationGate.ranch;
   lastPage=null;pageTrail.length=0;memberCard=null;rondaPermissions=null;
   clearOfflineAccount();hideModal();return true;
  }
 }
 collectorScreen=false;
 preparedRonda=null;
 try{rondaPermissions=await check(rondaAccess(sb));}
 catch(error){
  if(canResume&&session.user.id===saved&&networkFailure(error))return resume();
  throw error;
 }
 if(!rondaPermissions?.manager&&!rondaPermissions?.caretaker&&(!rondaPermissions?.collector||local?.field))clearOfflineAccount();
 if(rondaPermissions?.caretaker){
  store={};role='caretaker';collectorScreen=true;hasOwnArea=false;return true;
 }
 const {data:adminRow,error:adminError}=await sb.from('app_admins').select('user_id').eq('user_id',remoteUser.id).maybeSingle();
 if(adminError)throw Error('Não foi possível conferir suas permissões: '+adminError.message);
 accountIsAdmin=!!adminRow;individualMode=accountIsAdmin&&individualMode;
 if(!accountIsAdmin&&rondaPermissions?.collector&&!rondaPermissions?.manager&&!residentAfterRonda){
  const {data:hasResident,error:residentError}=await sb.rpc('pontal_has_my_area');
  if(residentError)throw Error(residentError.message);
  hasOwnArea=hasResident===true;collectorScreen=true;return true;
 }
 role=accountIsAdmin&&!individualMode?'admin':'owner';
 try{const pilot=await sb.rpc('pontal_conecta_pilot_enabled');conectaPilot=!pilot.error&&pilot.data===true;}catch{conectaPilot=false;}
 const names=role==='admin'?TABLES:['owners','lots','meter_readings','invoices','invoice_deferrals','payments','payment_adjustments','historical_invoices','historical_payment_links','payment_requests','announcements','lot_access','owner_members','payment_config','financial_links','solar_participants','solar_transactions','community_items','month_explanations'];
 missingFeatures=[];
 const optional=new Set(['historical_invoices','historical_payment_links','payment_requests','payment_adjustments','financial_links','fee_rules','solar_participants','solar_transactions','expenses','employee_payouts','allocation_rules','import_batches','community_items','month_reopen_events','improvement_notes','month_explanations',...financeTables]);
 const waterUnits=role==='owner'?sb.rpc('pontal_unidades_agua'):null;
 const profileRequest=sb.rpc('pontal_my_profile');
 const gov=sb.rpc('pontal_governance_read');
 const ownData=accountIsAdmin?sb.rpc(individualMode?'pontal_my_area':'pontal_has_my_area'):null;
 const fetched=individualMode?[]:await Promise.all(names.map(async t=>{
   const rows=[];let offset=0;for(;;){
    let q=sb.from(t).select('*');
    const keys=t==='lot_access'?['lot_id','owner_id']:t==='owner_members'?['owner_id','user_id']:['id'];
    for(const key of keys)q=q.order(key);
    const {data,error}=await q.range(offset,offset+499);
    if(error){if(optional.has(t)&&['42P01','PGRST205'].includes(error.code)){missingFeatures.push(t);return[t,[]]};throw Error(t+': '+error.message)}
    rows.push(...(data||[]));if((data||[]).length<500)break;offset+=500;
   }return[t,rows];
 }));
 const [govResult,personal,latePolicy]=await Promise.all([gov,ownData,readLateTerms(sb)]);
 governance=govResult.error?{available:false}:{...govResult.data,available:true};
 if(governance.available){
   const {data,error}=await sb.rpc('pontal_council_review_list');
   if(error)throw Error('Conselho Fiscal: '+error.message);
   councilReviews=data||[];
 }else councilReviews=[];
 if(govResult.error&&!['42883','PGRST202'].includes(govResult.error.code))throw Error('Gestão: '+govResult.error.message);
 if(personal?.error&&!['42883','PGRST202'].includes(personal.error.code))throw Error('Minha área: '+personal.error.message);
 hasOwnArea=individualMode?!!personal?.data?.owners?.length:personal?.data===true;
 if(individualMode&&!hasOwnArea)throw Error('Sua conta ainda precisa estar vinculada ao seu cadastro de condômino.');
 store=individualMode?personal.data:Object.fromEntries(fetched);
 store.late_fees=latePolicy;
 noticeDay=requestedDay;
 if(individualMode&&store.invoices?.length){
  const {data,error}=await sb.from('invoice_deferrals').select('*').in('id',store.invoices.map(i=>i.id));
  if(error)throw Error('Não foi possível conferir os centavos transferidos.');
  store.invoice_deferrals=data;
 }
 for(const name of TABLES)store[name]??=[];
 if(role==='admin'&&store.periods.some(p=>!Object.hasOwn(p,'water_unit_confirmed')))missingFeatures.push('regras financeiras 0.3');
 if(role==='admin'&&!Object.hasOwn(store.owners[0]||{},'opening_breakdown')&&store.owners.length)missingFeatures.push('saldos e estornos 0.3.12');
 if(waterUnits){const result=await waterUnits;store.waterUnits=result.data||[];}
 const profileResult=await profileRequest;
 if(profileResult.error)throw Error('Não consegui conferir seu cadastro. Tente entrar novamente.');
 myProfile=profileResult.data||{};
 const ownInfo=await sb.rpc('pontal_my_ownerships');ownerships=ownInfo.error?[]:ownInfo.data||[];
 const available=accessibleOwners();
 if(role==='owner'&&!accountIsAdmin&&!available.length&&navigator.onLine){
  const code=await confirmedInvite(remoteUser);
  if(code){
   try{await redeem(sb,code);}
   catch(error){
    guidePage(claimHtml(remoteUser.email,h,code)+'<p class="note alert" role="alert">'+h(error.message)+'</p>');
    return false;
   }
   active='inicio';
   return load();
  }
 }
 const revisions=await sb.rpc('pontal_my_revisions');
 if(!revisions.error)revisionPeriods=revisions.data||[];
 profileRequired=(accountIsAdmin?hasOwnArea:available.length>0)&&!profileComplete(myProfile);
 currentOwnerId=role==='owner'?(available.some(o=>o.id===currentOwnerId)?currentOwnerId:available[0]?.id||null):null;
 identityRequired=false;ranchRequired=false;myRanch=null;
 if(role==='owner'&&currentOwnerId&&!profileRequired){
  const [identity,ranch]=await Promise.all([sb.rpc('pontal_identity_documents'),sb.rpc('pontal_my_ranch')]);
  for(const result of [identity,ranch])if(result.error&&!['42883','PGRST202'].includes(result.error.code))throw Error('Não consegui conferir as informações do cadastro.');
  if(identity.error)throw Error('Não consegui conferir o documento. Tente entrar novamente.');
  identityRequired=!identity.data;
  ranchRequired=!ranch.error&&!ranch.data;
  myRanch=ranch.data;
 }
 await loadPortraits();
 if(identityRequired||ranchRequired){memberCard=null;memberCardError='';}
 else await loadMemberCard();
 const {data:release,error:releaseError}=await sb.rpc('pontal_profile_edit_info',{p_owner:null});
 release0316=!releaseError&&release?.version==='0.3.16';
 profileEditRequests=release?.requests||[];
 store.roundMonthlyInvoices=release0316;
 if(role==='admin'){
  const {data:cap,error:capError}=await sb.rpc('pontal_capabilities');
  if(capError||cap?.version!=='0.3.6')missingFeatures.push('atualização consolidada 0.3.6');
  if(!release0316)missingFeatures.push('atualização 0.3.16');

 }
 reportLoadError='';collectiveReports=[];const published=await sb.rpc('pontal_month_reports');if(published.error){reportLoadError='O demonstrativo mensal depende da atualização do banco para 0.3.2.';}else collectiveReports=published.data||[];
 if(role==='admin'){
  const [profile,access,directory]=await Promise.all([sb.rpc('pontal_minha_conta_tecnica'),sb.rpc('pontal_access_overview'),sb.rpc('pontal_people_directory')]);
  peopleDirectory=directory.error?null:directory.data;
  store.isTechnical=profile.data===true&&!profile.error;
  if(store.isTechnical){if(release0316)await syncNoteResults();const usage=await sb.rpc('pontal_app_usage_report');store.appUsage=usage.data||null;}
  accessOverview=[];accessLoadedAt='';if(access.error)missingFeatures.push('painel de acessos 0.3.6');else{accessOverview=access.data||[];accessLoadedAt=new Date().toISOString();}}
 if(role==='admin')syncSelectedCompetence();
 return true;
}
async function saveRow(table,row,conflict){
 assertAdmin();
 if(DEMO){if(['owners','lots','periods','meter_readings','invoices','invoice_deferrals','payments','payment_adjustments','expenses','financial_links','fee_rules','allocation_rules','solar_participants'].includes(table))store.month_explanations=[];const list=store[table]||(store[table]=[]);const key=table==='periods'?'id':table==='payment_config'?'id':'id';const idx=list.findIndex(x=>x[key]===row[key]);if(idx<0)list.push({...row});else list[idx]={...list[idx],...row};saveDemo();return row}
 const q=sb.from(table).upsert(row,conflict?{onConflict:conflict}:{}).select().single();const {data,error}=await q;if(error)throw Error(error.message);return data;
}
async function saveMany(table,rows,conflict){assertAdmin();if(!rows.length)return;if(DEMO){for(const row of rows)await saveRow(table,row);return}
 const {error}=await sb.from(table).upsert(rows,conflict?{onConflict:conflict}:{});if(error)throw Error(error.message);
}
async function deleteRow(table,id){assertAdmin();if(DEMO){store[table]=store[table].filter(x=>x.id!==id);saveDemo();return}const {error}=await sb.from(table).delete().eq('id',id);if(error)throw Error(error.message)}
async function refresh(){const ok=await load();if(ok!==false)render()}
function message(t){const old=$('.toast');if(old)old.remove();const toast=document.createElement('div');toast.className='toast';toast.textContent=t;document.body.appendChild(toast);setTimeout(()=>toast.remove(),3500)}
function ownLots(id){return financialLots(store,id)}
function permittedLots(id){const linked=new Set((store.lot_access||[]).filter(x=>x.owner_id===id).map(x=>x.lot_id));const financial=new Set(ownLots(id).map(l=>l.id));return store.lots.filter(l=>financial.has(l.id)||linked.has(l.id))}
function activePeriod(){return store.periods.find(p=>p.id===periodId)}
function archivedPeriods(){
 const current=new Set(store.periods.map(p=>p.id));
 return [...new Set(visibleHistoricalInvoices(store).map(i=>i.period_id))].filter(id=>!current.has(id)).sort().reverse();
}
function competenceOptions(){
 const option=(id,value,selected)=>'<option value="'+h(value)+'" '+(selected?'selected':'')+'>'+h(labelMonth(id))+'</option>';
 const live=store.periods.slice().sort((a,b)=>b.id.localeCompare(a.id)).map(p=>option(p.id,p.id,!archivePeriodId&&p.id===periodId));
 const archives=archivedPeriods().map(id=>option(id,'history:'+id,id===archivePeriodId));
 const current=live.join('')||`<option value="" disabled ${archivePeriodId?'':'selected'}>Sem competência cadastrada</option>`;
 return current+(archives.length?'<optgroup label="Histórico">'+archives.join('')+'</optgroup>':'');
}
function activeReadings(id){return store.meter_readings.find(x=>x.owner_id===id&&x.period_id===periodId)}
function orderedOwners(){return [...store.owners].sort((a,b)=>comparePeople({...a,lots:ownLots(a.id).map(l=>l.number)},{...b,lots:ownLots(b.id).map(l=>l.number)},sortMode))}
function sortControl(){return `<label class="sort-control">Ordenar por <select data-sort-mode><option value="name" ${sortMode==='name'?'selected':''}>Nome (A–Z)</option><option value="lot" ${sortMode==='lot'?'selected':''}>Número do lote</option></select></label>`;}
function sortedReport(report){return sortReport(report,sortMode,name=>{const o=store.owners.find(o=>o.name===name);return o?ownLots(o.id).map(l=>l.number):[];});}

// Provisão mensal simples: 13º = 1/12; férias = 1/12 + adicional constitucional de 1/3.
// Encargos patronais e situações trabalhistas específicas exigem cálculo/registro próprios.
function monthlyProvisions(salary){return provisions(salary)}
function feeSuggested(o){return fee({...store,fee_rules:[]},{...o,monthly_fee:null},periodId)}
function feeDue(o){return fee(store,o,periodId)}
function activeExpenses(ym){return (store.expenses||[]).filter(x=>x.start_period<=ym&&x.end_period>=ym)}
function extrasCard(p){
 return `<section class="card"><div class="sect"><div><h2>Despesas e taxas extras</h2><p>Valores a ratear em ${h(labelMonth(p.id))}. O rateio não registra pagamento ao fornecedor.</p></div><button class="btn sm primary" data-action="newexpense">＋ Lançar</button></div>
 ${activeExpenses(p.id).slice().sort((a,b)=>b.start_period.localeCompare(a.start_period)).map(e=>`<div class="balance-row"><div><b>${h(e.title)}</b><div class="mini muted">${e.kind==='fee'?'Taxa':'Despesa'} • ${h(e.start_period)}${e.start_period===e.end_period?'':` a ${h(e.end_period)}`} • ${h(e.scope==='lot'?'por lote':e.scope==='all'?'todos':e.scope==='selected'?'selecionados':'construídos')}</div>${receiptLabel(e)}</div><strong>${brl(expenseValue(e,p.id))}</strong></div>`).join('')||'<div class="empty">Nenhuma despesa ou taxa extra cadastrada.</div>'}
 </section>`;
}
function reserveCard(p,calc){
 const today=todayISO();
 const rows=reserveRows(store,p.id,today);
 const [,,,,,balance13,balanceVacation]=rows.at(-1)||[0,0,0,0,0,0,0];
 const recorded=rows.find(row=>row[0]===p.id);
 const monthly=p.status==='closed'?{thirteenth:recorded[1],vacation:recorded[2]}:calc.provisions;
 return `<section class="card"><div class="sect"><div><h2>Reserva de férias e 13º</h2><p>${h(labelMonth(p.id))} · Registre aqui apenas pagamentos que ainda não constam no Caixa.</p></div><button class="btn sm primary" data-action="newpayout">＋ Registrar pagamento</button></div>
 <div class="balance-row"><span>Provisão deste mês: 13º</span><b>${brl(monthly.thirteenth)}</b></div>
 <div class="balance-row"><span>Provisão deste mês: férias e adicional de 1/3</span><b>${brl(monthly.vacation)}</b></div>
 <div class="balance-row"><span>Saldo acumulado 13º</span><b>${brl(balance13)}</b></div><div class="balance-row"><span>Saldo acumulado férias</span><b>${brl(balanceVacation)}</b></div>
 ${(store.employee_payouts||[]).filter(x=>x.period_id<=p.id&&x.paid_at<=today).sort((a,b)=>b.paid_at.localeCompare(a.paid_at)).slice(0,4).map(e=>`<div class="balance-row"><div><b>${h(e.type==='13'?'13º':'Férias')}</b><div class="mini muted">Pago em ${fmtDate(e.paid_at)}</div>${receiptLabel(e)}</div><b>${brl(e.amount)}</b></div>`).join('')}
 ${reserveNotes(store,p.id,today).map(note=>`<div class="note">${h(note)}</div>`).join('')}
 <div class="note">Provisão contábil básica: 13º = salário ÷ 12; férias + 1/3 = salário ÷ 9. Pagamentos registrados diminuem a reserva, não geram outra cobrança. Encargos trabalhistas não estão incluídos.</div></section>`;
}
function periodControl(section){
 const p=activePeriod();
 if(!p)return '<section class="card">Crie uma competência em Fechamento para consultar este controle.</section>';
 const reserve=section==='reserve';
 return (reserve?reserveCard(p,calcMonth(p)):extrasCard(p))+
  `<div class="actions"><button class="btn outline" data-action="adminreport" data-id="${reserve?'provisions':'expenses'}">${reserve?'Ver histórico de reservas':'Ver rateios previstos'}</button></div>`;
}
function receiptLabel(x){return x.receipt_name?`<button class="btn sm light" data-action="receipt" data-kind="${x.participant_id?'solar':x.type?'payout':'expense'}" data-id="${h(x.id)}">📎 ${h(x.receipt_name)}</button>`:'<span class="mini muted">Não anexado</span>'}
async function prepareReceipt(file,shared=false,ticket={}){assertAdmin();if(!file||!file.size)return {receipt_path:null,receipt_name:null};
 if(!['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type))throw Error('Anexe foto JPG, PNG, WEBP ou PDF.');
 if(file.size>5*1024*1024)throw Error('Comprovante maior que 5 MB. Reduza a imagem antes de enviar.');
 const name=shared?'comprovante.'+({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','application/pdf':'pdf'})[file.type]:file.name.replace(/[^a-z0-9_.-]/gi,'_').slice(-70);
 if(DEMO){if(file.size>350*1024)throw Error('Na demonstração, anexe imagens de até 350 KB. No banco online, limite de 5 MB.');
  const content=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file)});return {receipt_path:content,receipt_name:file.name};}
 const bucket=sb.storage.from('expense-receipts');
 // Se a resposta do envio se perdeu, consulte o caminho privado reservado
 // para este mesmo arquivo antes de voltar a transmitir o comprovante.
 const retry=!!ticket.path,path=ticket.path||=`comprovantes/${uuid()}_${name}`;
 if(!retry||!(await bucket.exists(path)).data){
  const {error}=await bucket.upload(path,file,{contentType:file.type,upsert:false,cacheControl:shared?'0':'3600'});
  if(error)throw Error('Não foi possível anexar comprovante: '+error.message);
 }
 return {receipt_path:path,receipt_name:file.name};
}
async function openReceipt(kind,id){assertAdmin();const list=kind==='payout'?store.employee_payouts:kind==='solar'?store.solar_transactions:kind==='finance'?store.finance_settlements:store.expenses;const row=list.find(x=>x.id===id);if(!row?.receipt_path)return message('Comprovante não encontrado');
 if(DEMO){const a=document.createElement('a');a.href=row.receipt_path;a.download=row.receipt_name||'comprovante';document.body.appendChild(a);a.click();a.remove();return;}
 const {data,error}=await sb.storage.from('expense-receipts').createSignedUrl(row.receipt_path,90);
 if(error)throw Error('Não foi possível acessar o comprovante: '+error.message);
 window.open(data.signedUrl,'_blank','noopener');
}

function compareOwnerRows(a,b){const x=store.owners.find(o=>o.id===a.owner_id)||{name:'',id:a.owner_id},y=store.owners.find(o=>o.id===b.owner_id)||{name:'',id:b.owner_id};return comparePeople({...x,lots:ownLots(x.id).map(l=>l.number)},{...y,lots:ownLots(y.id).map(l=>l.number)},sortMode);}
function monthlyInvoices(month=periodId){return store.invoices.filter(i=>i.period_id===month).sort(compareOwnerRows)}
function ownerInvoices(id){return store.invoices.filter(i=>i.owner_id===id).sort((a,b)=>a.period_id.localeCompare(b.period_id))}
function hasOwnerReceipt(id){
 const today=todayISO();
 return store.payments.some(p=>p.owner_id===id&&paymentNet(store,p,today)>0);
}
function totalCharges(id,upto=null){return sum(store.invoices.filter(i=>i.owner_id===id&&(!upto||i.period_id<=upto)),i=>i.current_amount)}
function totalPayments(id,until=null){return sum(paymentMovements(store).filter(p=>p.owner_id===id&&(!until||p.paid_at<=until)),p=>p.amount)}
function ownerBalance(id,upto=null){return balance(store,id,upto,todayISO())}
function scopedAnnouncements(day=todayISO()){
 const admin=adminAllowed();
 const start=a=>a.publish_on||fmtDate(a.created_at).split('/').reverse().join('-');
 return store.announcements.filter(a=>admin||(
  noticeState(a,day)!=='scheduled'&&(a.audience==='all'||(a.target_owner_ids||[]).includes(currentOwnerId))
 )).sort((a,b)=>start(b).localeCompare(start(a))||b.created_at.localeCompare(a.created_at));
}
function monetaryRow(label,value,detail=''){return{label,amount:round(value),detail}}
function calcMonth(p){return calculate(store,p)}
function monthSummary(){const inv=monthlyInvoices(),receipts=receiptSummary(store,receiptMonth,todayISO());return {billed:sum(inv,i=>i.current_amount),received:receipts.received,receiptMonth,receipts,debt:sum(store.owners,o=>Math.max(0,ownerBalance(o.id))),owners:store.owners.length}}
function receiptMonthControl(){return `<label class="receipt-month-control">Mês dos recebimentos<input id="receipt-month" type="month" value="${h(receiptMonth)}" aria-label="Mês dos recebimentos, independente da competência das faturas"></label>`;}
const areaNames={
 eleicoes:'Eleições',
 "dashboard": "Início",
 "inicio": "Início",
 "cadastros": "Pessoas",
 "cobrancas": "Fechamento",
 "financeiro": "Caixa",
 "relatorios": "Relatórios",
 "mensagens": "Avisos",
 "envios": "Enviar faturas",
 "avisos": "Avisos",
 "consumo": "Consumo",
 "faturas": "Faturas",
 "carteirinha": "Carteirinha",
 "gestao": "Gestão",
 "estatuto": "Estatuto",
 "projetos": "Projetos",
 "solar": "Energia solar",
 "vida": "Comunidade",
 "conecta": "Pontal Conecta",
 "leituras": "Leituras",
 "explicacao": "Entenda sua fatura",
 "pagamentos": "Pagamentos",
 "ajustes": "Configurações",
 "mais": "Mais", ...labels
};
function titleOf(view){return areaNames[view];}
function navItems(){const items=role==='admin'?[
 ['dashboard','◈'],['estatuto','▤'],['gestao','♙'],['cadastros','♙'],
 ['leituras','◷'],['cobrancas','▤'],['financeiro','▧'],['relatorios','▦'],['mensagens','✉'],['envios','▤'],
 ['projetos','▦'],['solar','☀'],['vida','⌂'],['ajustes','⚙']
]: [['inicio','◈'],['estatuto','▤'],['gestao','♙'],['consumo','◷'],['faturas','▤'],['relatorios','▦'],['explicacao','▦'],['pagamentos','◉'],['solar','☀'],['projetos','▦'],['carteirinha','▣'],['vida','⌂'],['avisos','✉']];
 for(const id of ['despesaspagas','ocorrencia','documentos',...Object.keys(life)])items.push([id,'']);
 if(!DEMO&&technicalArea())for(const id of ['guardados',...Object.keys(reserve)])items.push([id,'']);
 return items.map(([id,icon])=>[id,icon,titleOf(id)]);}
function refreshHomeFeatures(){
 const host=$('#home-features');if(!host)return;
 const available=navItems().map(([id])=>id).filter(id=>!restricted(id));
 if(role==='owner'&&currentOwnerId&&!DEMO)available.push('eleicoes');
 homeFeatures(host,{sb,h,labels:areaNames,available:role==='owner'?available.filter(id=>id!=='mapalotes'):available,owner:role==='owner',canShowManager:adminAllowed()&&(!workingProfile||workingProfile==='syndic')}).catch(()=>{});
}
// Uma única tabela mantém a ordem, os controles e os totais na tela e na impressão.
function prepareTable(table){
 const host=table.parentElement;
 if(!host?.matches('.table-wrap,.statute-table,.owner-debt-table,.closing-phone-table')||
    host.matches('.people-table,.solar-contribution-table')||table.closest('.invoice-print-sheet'))return;
 const header=table.tHead?.rows;
 let labels=[];
 if(header?.length===1)labels=Array.from(header[0].cells,c=>c.textContent.trim());
 else if(table.matches('.reading-grid')&&header?.length===2){
  const [person,lot,energy,water]=header[0].cells;
  labels=[person.textContent,lot.textContent,...Array.from(header[1].cells,(c,i)=>
   (i<energy.colSpan?energy:water).textContent+' · '+c.textContent)];
 }else if(header?.length)return;
 const rows=[...table.tBodies,table.tFoot].filter(Boolean).flatMap(section=>[...section.rows]);
 if(!labels.length&&rows.some(row=>row.cells.length>2))return;
 host.classList.add('sheet-host');
 host.classList.toggle('sheet-wide',labels.length>=6);
 table.classList.add('sheet-cards');
 for(const row of rows){
  let column=0;
  for(const cell of row.cells){
   const label=labels[column]||'';
   cell.dataset.label=cell.colSpan===1?label:'';
   column+=cell.colSpan;
  }
 }
}
// Inclui janelas, relatórios e resultados carregados depois da navegação.
new MutationObserver(changes=>{
 const added=new Set();
 for(const change of changes){
  for(const node of change.addedNodes){
   if(node.nodeType!==1||!node.isConnected)continue;
   if(node.matches('table,thead,tbody,tfoot,tr,th,td'))added.add(node.closest('table'));
   node.querySelectorAll('table').forEach(t=>added.add(t));
  }
 }
 for(const table of added)if(table)prepareTable(table);
}).observe(document.body,{childList:true,subtree:true});
const modalTrail=[],pageTrail=[];
let lastPage=null;
const pageState=()=>({active,financeSection,profile:workingProfile,role,person:currentOwnerId,individual:individualMode,period:periodId,archive:archivePeriodId,registry:typeof registrySection==='undefined'?null:registrySection});
function rememberPage(){
 const current=pageState();
 if(lastPage&&(lastPage.role!==role||lastPage.profile!==workingProfile||lastPage.person!==currentOwnerId||lastPage.individual!==individualMode))pageTrail.length=0;
 else if(lastPage&&JSON.stringify(lastPage)!==JSON.stringify(current)){pageTrail.push(lastPage);if(pageTrail.length>40)pageTrail.shift();}
 lastPage=current;modalTrail.length=0;modalOpen=false;
}
const checkAlerts=watchAlerts(()=>!DEMO&&sb&&remoteUser&&!workingProfile&&navigator.onLine&&
 (document.querySelector('.system-banner,#identity-documents-form,#ranch-form,#correction-entry')||collectorScreen&&document.querySelector('#ronda-collector'))?
 {id:remoteUser.id,sb,onUpdated:()=>refresh().catch(fail),onFinish:openPendingRegistration,identityForm,bindIdentity,bucket:IDENTITY_BUCKET,
  gate:registrationGate?.item,required:identityRequired||ranchRequired,needsRanch:ranchRequired&&!identityRequired}:null);
// Inicie a espera dos avisos quando a entrada terminar. Durante a
// dissolução o diálogo do vídeo ainda impede a abertura de outros avisos.
function scheduleEntryAlerts(delay=800,force=false){
 const film=document.querySelector('dialog.tucunare-film.film-reveal[open]');
 const schedule=()=>setTimeout(()=>checkAlerts(force),delay);
 if(film)film.addEventListener('close',schedule,{once:true});
 else schedule();
}
function renderCorrectionEntry(){
 authLayout(`<div id="correction-entry"><h2>Conclua seu cadastro</h2>
  <p>Para acessar o Pontal, corrija a pendência indicada no aviso. O acesso volta assim que você concluir.</p>
  <button type="button" class="btn primary" id="open-correction">Ver pendência</button>
  <button type="button" class="btn outline" data-action="logout">Sair da conta</button>
  <p class="mini">Se os dados do documento estiverem incorretos, procure a administração.</p></div>`);
 $('#open-correction').onclick=()=>checkAlerts(true);
 scheduleEntryAlerts(150,true);
}
async function openPendingRegistration(){
 if(accountIsAdmin&&!individualMode)await switchMyArea();
 const step=$('#identity-documents-form,#ranch-form');
 if(step){
  step.scrollIntoView({block:'center'});
  if(step.id==='ranch-form')step.elements.ranch_name.focus();
  else step.querySelector('button').focus({preventScroll:true});
 }else await refresh();
}
function alertPanel(editId){return openAlerts({sb,h,today:todayISO(),fmtDate,showModal,technical:technicalArea,editId});}
function render(initialQuery=null){
 if(!trackAccount()||profileRequired||identityRequired||ranchRequired)track.reset();
 if(registrationGate){
  if(registrationGate.fields){
   const user=remoteUser.id,gate=registrationGate;
   return correctionEntry({gate,h,guidePage,sb,user,valid:()=>remoteUser?.id===user&&registrationGate===gate,
    done:async()=>{active='inicio';await refresh();if(remoteUser?.id===user)message('Correções enviadas para nova conferência.');}});
  }
  if(identityRequired)return renderRequiredIdentity();
  if(ranchRequired)return renderRequiredRanch();
  return renderCorrectionEntry();
 }
 if(collectorScreen){openCollector({offline:preparedRonda,standalone:true}).catch(fail);return;}
 if(!DEMO&&role==='owner'&&!currentOwnerId&&!accountIsAdmin){
  guidePage(claimHtml(remoteUser?.email,h)+'<p><button class="btn light" data-action="logout">Sair da conta</button></p>');return;
 }
 if(!DEMO&&profileRequired)return renderRequiredProfile();
 if(!DEMO&&identityRequired)return renderRequiredIdentity();
 if(!DEMO&&ranchRequired)return renderRequiredRanch();
 const allItems=navItems();
 const owner=role==='owner';
 const more=['mais','⊞','Mais'];
 const tabs=owner?residentTabs.map(id=>[id,'']):[['dashboard','⌂','Início'],['cobrancas','▤','Fechamento'],['financeiro','▧','Caixa'],['cadastros','♙','Pessoas'],more];
 if(active!=='mais'&&!allItems.some(i=>i[0]===active))active=owner?'inicio':'dashboard';
 const home=owner&&active==='inicio';
 const selectedTab=tabs.some(([id])=>id===active)?active:['leituras','envios'].includes(active)&&!owner?'cobrancas':'mais';
 const navHtml=mode=>`<nav class="nav ${mode}" aria-label="Navegação principal">${tabs.map(([id,ico])=>`<button data-action="nav" data-id="${id}" class="${selectedTab===id?'active':''}" ${selectedTab===id?'aria-current="page"':''}><span class="ico" aria-hidden="true">${residentNavIcons[id]||ico}</span>${h(titleOf(id))}</button>`).join('')}</nav>`;
 rememberPage();
 if(document.visibilityState==='visible')void appUsage.record(active,{screen:true});
 const ap=activePeriod();
 $('#app').innerHTML=`<div class="shell ${owner?'resident-shell':''} ${home?'resident-home':''} ${!owner&&active==='dashboard'?'admin-home':''}"><aside class="sidebar"><div class="brand"><img class="pontal-side-brand" src="assets/identidade/principal-negativa.svg" alt="Pontal da Serra · Serra da Mesa, Goiás"></div>${navHtml('')}
  <div class="sidefoot"><span class="tag">${DEMO?'DEMONSTRAÇÃO LOCAL':'ACESSO ONLINE'}</span><div>${role==='admin'?adminRoleLabel():'Espaço do condômino'} • ${VERSION}</div><div>${DEMO?'Dados fictícios de teste':h(remoteUser?.email||'')}</div>${DEMO?'<button data-action="toggle">Alternar visão de teste</button>':'<button data-action="logout">Sair da conta</button>'}</div></aside>
  <div class="main"><div class="top"><div><div class="eyebrow">Condomínio Pontal da Serra</div><h1>${h(active==='dashboard'&&role==='admin'?(technicalArea()?'Administração técnica':adminRoleLabel()==='Síndico'?'Painel do síndico':'Administração'):titleOf(active))}</h1></div>
  <div class="top-actions">${workingProfile?profileReturn():''}${DEMO?'<span class="chip warn">⚠️ Testes — sem nuvem</span>':`<span class="chip">${role==='admin'?adminRoleLabel():'Acesso individual'}</span>`}
    ${!home?sizeControl():''}
    ${!individualMode&&(rondaPermissions?.collector||(!adminAllowed()&&rondaPermissions?.manager))?'<button class="btn outline" data-action="rondacenter">Fazer leituras</button>':''}
    ${!home&&!workingProfile&&accountIsAdmin&&hasOwnArea?`<button class="btn outline area-switch" data-action="myarea">${individualMode?'Administração':'Minha área'}</button>`:''}


    ${role==='admin'&&['cadastros','cobrancas','leituras','financeiro','relatorios'].includes(active)?sortControl():''}${role==='admin'&&['cobrancas','leituras','relatorios','dashboard','envios','financeiro','solar'].includes(active)?`<select id="period-select" class="btn outline" aria-label="Competência">${competenceOptions()}</select>`:''}
  </div></div>
  ${DEMO?'<div class="note alert no-print" style="margin-bottom:16px">Este é um protótipo de teste, com dados fictícios salvos apenas neste navegador. NÃO insira dados pessoais reais até configurar o Supabase e os acessos protegidos.</div>':''}
  <section class="system-banner no-print" hidden data-opening-user="${h(!DEMO&&!workingProfile?remoteUser?.id||'':'')}" aria-label="Pontal da Serra"><div><span>ASSOCIAÇÃO DOS CONDÔMINOS</span><strong>Pontal da Serra</strong><p class="pontal-public-address">${h(PONTAL_ADDRESS)}</p></div><img src="assets/identidade/pontal-lago.webp" alt="Símbolo do Tucunaré sobre as águas do lago" width="160" height="160"></section>
  ${!DEMO&&!workingProfile&&adminAllowed()?'<div id="registration-notice" class="note no-print" hidden></div>':''}
  ${missingFeatures.length&&role==='admin'?'<div class="note alert">Atualização do banco pendente: consulta disponível; gravações bloqueadas até aplicar e homologar a migração preparada.</div>':''}${guideReturn&&adminAllowed()?'<button class="btn outline" data-action="guide-return">Voltar ao fechamento</button>':''}${ownerSelector()}${['dashboard','inicio'].includes(active)?'<div id="navigation-alert" aria-live="polite"></div>':''}${active==='mais'?residentMenu(allItems):servicePage()??(role==='admin'?renderAdminView(ap):renderOwnerView())}
  <footer class="app-help no-print" ${active==='mais'?'':'hidden'}><a href="instalar.html" target="_blank" rel="noopener">Instalação e primeiro acesso</a>${owner&&!DEMO?'<details class="note"><summary>Privacidade e acompanhamento de uso</summary><p>Durante o acompanhamento temporário, o Pontal registra visitas, entradas, saídas, telas consultadas e cadastros concluídos por conta vinculada. A administração usa o relatório para acompanhar a adoção do aplicativo. A coleta dura até 60 dias e o histórico é apagado após mais sete dias. Informações de localização e o conteúdo consultado não são coletados por esse acompanhamento.</p></details>':''}<button class="btn sm light" data-action="installapp">Instalar aplicativo</button><button class="btn sm light" data-action="checkupdate">Verificar atualização</button><span class="mini muted">Versão ${VERSION}</span></footer></div>${navHtml('mobile')}</div><div id="modal-root"></div>`;
 if(!DEMO&&!workingProfile&&remoteUser?.id&&(owner&&currentOwnerId||!owner&&hasOwnArea)){
  const session=remoteUser.id,ownerId=currentOwnerId,shell=$('#app .shell');
  const host=owner&&active==='faturas'?$('#wa-preference'):null;
  const valid=()=>shell?.isConnected&&remoteUser?.id===session&&currentOwnerId===ownerId&&!workingProfile;
  void mountWaPreference({sb,session,owner:ownerId,host,valid,showModal,hideModal,message}).catch(()=>{});
 }
 if($('#registration-notice'))void mountRegistrationReview($('#registration-notice'));
 scheduleEntryAlerts();
 refreshHomeFeatures();
 if(adminAllowed()&&active==='financeiro'&&financeSection==='queries'){
  mountQuery(store,currentFinancialOverview(),{h,brl,initial:initialQuery?.source?initialQuery:null,open:report=>{
   assertAdmin();openedReport=report;showTableReport(report.title,report);
  }});
 }
 if(active==='estatuto')mountStatuteIndex($('.statute-panel'));
 if(active==='documentos')mountDocumentSearch($('#community-documents'));
 if(!DEMO&&active==='gestao')mountGovernancePortraits($('#management-team'),sb);
 if(!DEMO&&adminAllowed())void loadCaretakerCard();
 mountMonthlyPdfs($('#app'));
 bindPixSelection($('#select-payment-form'));
 if(adminAllowed()&&active==='ajustes')bindLatePreview($('#simular-encargos'),store.late_fees,{h,brl});
 const mapHost=$('#lot-map-view');
 if(mapHost)mapBar(mapHost,showModal);
 if(mapHost&&active==='mapalotes')mapHost.mapReady=showCommunityLotMap(mapHost);
 else if(mapHost&&adminAllowed())mapHost.mapReady=showLotMap(mapHost);
 const communityHost=$('#community-services');
 if(communityHost)mountCommunity(communityHost,{sb,admin:adminAllowed(),user:remoteUser?.id||'demo',h,brl,fmtDate,today:todayISO(),events:store.community_items,conecta:false,initial:active,back:goBack});
 for(const panel of document.querySelectorAll('[data-guide-step]')){
  panel.addEventListener('toggle',()=>{if(!panel.open||!panel.isConnected)return;guideMonth=periodId;guideStep=Number(panel.dataset.guideStep);});
 }
 if(active==='mais'||home||active==='dashboard'){
  setupSearch($('#app'),backSearch);
  if(!DEMO&&active==='mais')bindFilmPreferences($('#app'));
 }
 backSearch=null;
 if(!DEMO&&active==='consumo'&&rondaPermissions!==null){
  const host=$('#ronda-resident');
  if(host)mountResidentPhotos(host,sb,divisorAgua).catch(error=>{host.textContent=error.message;});
 }
 if(active==='carteirinha'&&role==='owner')drawMemberCardQR();
  if(!DEMO&&role==='owner'&&active==='faturas')mountDocumentaryInvoices($('#app [data-archive]'),ownLots(currentOwnerId));
  if(active==='despesaspagas'&&!DEMO){
   const actor=remoteUser?.id,admin=adminAllowed();
   void mountPaid($('#paid-history'),sb,{admin,h,fmtDate,brl,labelMonth,showModal,message,openCommunity:openCommunityDocument,
    valid:()=>active==='despesaspagas'&&remoteUser?.id===actor&&adminAllowed()===admin&&!registrationGate&&!collectorScreen});
  }
  if(active==='relatorios'&&role==='owner'&&!DEMO)mountMemberClosing($('#app'),async()=>sb,{supabaseUrl:CONFIG.supabaseUrl,supabaseAnonKey:CONFIG.supabaseAnonKey},{h});
 if(active==='leituras'&&$('#readings-form'))showReadingTotals($('#readings-form'));
 if(active==='diretorio'&&technicalArea()){const directory=$('pontal-resident-directory details');if(directory)directory.open=true;}
 if(active==='profissionais')loadDirectory().catch(fail);
 if(active!=='barco'&&trackAccount())$('#app').insertAdjacentHTML('afterbegin','<button type="button" id="gps-indicator" class="btn primary" data-action="nav" data-id="barco" hidden></button>');
 track.render();
 if(active==='barco'&&trackAccount()){
  const proa=document.querySelector('pontal-proa');
  if(proa&&!proa.view)import('./proa.js').then(()=>track.render()).catch(()=>{
   if(proa.isConnected)proa.textContent='Vista da proa indisponível. Reabra o Pontal com internet.';
  });
 }
 if(['barco','inicio','dashboard'].includes(active))loadNavigation().catch(console.error);
 const mobileNav=$('.nav.mobile'),selected=mobileNav?.querySelector('.active');if(selected&&matchMedia('(max-width:760px)').matches)mobileNav.scrollLeft=selected.offsetLeft-(mobileNav.clientWidth-selected.offsetWidth)/2;
 const sideNav=$('.sidebar>.nav'),sideSelected=sideNav?.querySelector('.active');
 if(sideSelected&&matchMedia('(min-width:761px)').matches){const n=sideNav.getBoundingClientRect(),a=sideSelected.getBoundingClientRect();if(a.top<n.top)sideNav.scrollTop-=n.top-a.top;else if(a.bottom>n.bottom)sideNav.scrollTop+=a.bottom-n.bottom;}
 }
function archivedCompetenceView(){
 const entries=visibleHistoricalInvoices(store).filter(i=>i.period_id===archivePeriodId);
 if(!entries.length)return '<div class="note">Nenhuma cobrança histórica nesta competência.</div>';
 return `<section class="card"><h2>Histórico de ${h(labelMonth(archivePeriodId))}</h2><p>O resumo mensal por lote e a planilha completa ficam na aba <strong>Relatórios</strong>. Acesse o resumo para compartilhar somente números dos lotes, ou escolha incluir nomes para conferência administrativa.</p><button class="btn primary" data-action="nav" data-id="relatorios">Abrir Relatórios</button> <button class="btn outline" data-action="nav" data-id="envios">Enviar faturas</button></section>`;
}
function renderAdminView(p){if(archivePeriodId&&['dashboard','cobrancas'].includes(active))return (active==='dashboard'?adminInvoiceShortcut():'')+archivedCompetenceView();switch(active){case'estatuto':case'gestao':case'projetos':return renderGovernance();case'dashboard':return dashboard(p);case'cobrancas':return closingView(p);case'leituras':return readingsView(p);case'cadastros':return ownersView();case'pagamentos':financeSection='receipts';return financialView(store,financeSection,currentFinancialOverview(),{h,brl,fmtDate,periodControl,receiptContent:paymentsView,solarContent:()=>solarView(true)});case'financeiro':return financialView(store,financeSection,currentFinancialOverview(),{h,brl,fmtDate,periodControl,receiptContent:paymentsView,solarContent:()=>solarView(true)});case'mensagens':return announcementsView();case'envios':return invoiceDeliveryView();case'relatorios':return reportsView();case'ajustes':return settingsView();case'solar':return solarView();default:return dashboard(p)}}
function portalMemberReports(){return (currentOwnerId?creditBadge(ownerLedger(store,currentOwnerId,todayISO()).credit,brl):'')+'<section class="card"><h2>Relatório mensal por lote</h2><p>O resumo público contém apenas números dos lotes e as rubricas, sem nomes de condôminos. Disponível quando a administração liberar o fechamento.</p><div id="member-reports-mount"></div></section>';}
 function renderOwnerView(){switch(active){case'estatuto':case'gestao':case'projetos':return renderGovernance();case'inicio':return portalHome();case'carteirinha':return portalMemberCard();case'faturas':return portalInvoices();case'relatorios':return portalMemberReports();case'consumo':return portalConsumption();case'explicacao':return portalExplanation();case'solar':return solarView();case'pagamentos':return portalPayments();case'avisos':return portalNotices();default:return portalHome()}}
function rowStatus(id){const balance=ownerBalance(id);return `<span class="pill ${balance>0.009?'red':'green'}">${balance>0.009?'Em aberto':'Em dia'}</span>`}
function technicalArea(){return !workingProfile&&adminAllowed()&&(DEMO||store.isTechnical===true);}
function adminRoleLabel(){
 if(technicalArea())return 'Administrador técnico';
 if(workingProfile==='syndic')return 'Síndico';
 return (governance.terms||[]).some(t=>t.my_syndic_term&&t.starts_on<=todayISO()&&todayISO()<t.ends_on)?'Síndico':'Administração';
}
const adminTime=value=>value?new Date(value).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}):'Sem registro';
function supportPanel(){
 const pending=ownNotes().filter(n=>['pending','in_progress'].includes(n.status)).length;
 const invites=accessOverview.flatMap(row=>row.invites||[]).filter(i=>inviteStatus(i)==='Aguardando vínculo');
 const usage=store.appUsage;
 return `<details class="card support-panel"><summary>Painel técnico <span class="pill">Versão ${VERSION}</span></summary>
 <div class="support-links">
 ${DEMO?'':'<button class="btn outline" data-action="nav" data-id="guardados">Recursos guardados<small>Só administração técnica</small></button>'}
 <button class="btn outline" data-action="support-access">Acessos e convites<small>${accessLoadedAt?invites.length+' convite(s) aguardando vínculo':'Consultar por lote'}</small></button>
 <button class="btn outline" data-action="registry-section" data-id="owners">Pedidos de cadastro<small>${profileEditRequests.length} para analisar</small></button>
 ${DEMO?'':'<button class="btn outline" data-action="alert-panel">Alertas e avisos</button>'}
 <button class="btn outline" data-action="notes">Melhorias<small>${pending} em aberto</small></button>
 <button class="btn outline" data-action="support-usage">Uso do aplicativo<small>${usage?(usage.active?'Acompanhamento ativo':'Acompanhamento inativo'):'Consultar atividade registrada'}</small></button></div>
 ${usage?.email?`<p>Último cadastro registrado · ${h(adminTime(usage.email.last_account_created))}<br>Último e-mail de acesso registrado · ${h(adminTime(usage.email.last_send))}</p>`:''}
 <div class="actions"><button class="btn outline" data-action="support-diagnostics">Diagnóstico e armazenamento</button><a class="btn outline" href="HISTORICO_DE_VERSOES.md" target="_blank" rel="noopener">Histórico de versões</a></div>
 <h3>Visões do aplicativo</h3><div class="support-links"><button class="btn primary" data-action="syndic-preview">Ver como síndico</button>${[['council','Conselho Fiscal'],['owner','Titular'],['family','Familiar ou autorizado'],['caretaker','Caseiro']].map(([key,title])=>`<button class="btn outline" data-action="profile-preview" data-id="${key}">${title}</button>`).join('')}</div></details>`;
}
function showSupportAccess(){
 const rows=orderedOwners().filter(o=>o.active!==false).map(o=>{
  const info=accessOverview.find(x=>x.owner_id===o.id);
  const lots=ownLots(o.id).map(l=>l.number).join(' / ');
  const statuses=[...new Set((info?.invites||[]).map(i=>inviteStatus(i)))];
  if(!statuses.length)statuses.push(info?'Sem convite':'Sem informação de convite');
  return `<tr data-support-row data-status="${h(statuses.join('|'))}" data-search="${h((lots+' '+o.name).toLocaleLowerCase('pt-BR'))}"><td>${h(lots||'—')}</td><td>${h(o.name)}</td><td>${h(statuses.join(' · '))}</td><td><button class="btn outline" data-action="members" data-id="${h(o.id)}">Acessos</button></td></tr>`;
 });
 showModal('Suporte · Acessos e convites',`<p>Consulta ao painel · ${h(adminTime(accessLoadedAt))}</p><div class="form-grid two"><label>Buscar lote ou nome<input id="support-search" type="search"></label><label>Situação do convite<select id="support-filter">${['Todas','Aguardando vínculo','Vínculo concluído','Expirado','Revogado','Sem convite','Sem informação de convite'].map(s=>'<option>'+s+'</option>').join('')}</select></label></div><div class="table-wrap"><table><thead><tr><th>Lote</th><th>Responsável</th><th>Convite</th><th>Consulta</th></tr></thead><tbody>${rows.join('')}</tbody></table></div><p id="support-empty" hidden>Nenhum cadastro encontrado.</p>`,true);
 const search=$('#support-search'),filter=$('#support-filter');
 function apply(){
  let count=0;
  for(const row of document.querySelectorAll('[data-support-row]')){
   row.hidden=!row.dataset.search.includes(search.value.trim().toLocaleLowerCase('pt-BR'))||(filter.value!=='Todas'&&!row.dataset.status.split('|').includes(filter.value));
   if(!row.hidden)count++;
  }
  $('#support-empty').hidden=count>0;
 }
 search.oninput=apply;filter.onchange=apply;apply();
}
async function showSupportUsage(){
 if(DEMO)return showModal('Uso do aplicativo','<p>Acompanhamento disponível na versão online.</p>');
 const {data,error}=await sb.rpc('pontal_app_usage_report');
 if(error)throw Error('Não foi possível consultar o acompanhamento.');
 store.appUsage=data;
 const badge=$('[data-action="support-usage"] small');
 if(badge)badge.textContent=data.active?'Acompanhamento ativo':'Acompanhamento inativo';
 hideModal();
 showModal('Uso do aplicativo',usageReportHtml(data,h),true);
 appendDocumentPdf($('#modal-root [data-usage-report]'),'Uso do aplicativo');
}
function dailyPlan(p,tasks,errors,technical){
 const today=todayISO(),groups=dueGroups(store,{today,entries:financialEntries(store,today)});
 const list=[];
 const verbs={payable:'Contas a pagar',owners:'Faturas dos condôminos',receivable:'Outras contas a receber'};
 const labels={overdue:'Em atraso',today:'Vence hoje',next7:'Próximos 7 dias'};
 function addGroup(source,status){
  const group=groups.find(g=>g.source===source&&g.status===status);
  if(!group)return;
  const {count,amount,firstDue}=group;
  const when=status==='today'&&count>1?'Vencem hoje':labels[status];
  const detail=count===1?'Vencimento em '+fmtDate(firstDue):count+' vencimentos'+(status==='today'?'':' · primeiro em '+fmtDate(firstDue));
  list.push({tone:status,icon:source==='owners'?'faturas':'financeiro',label:when,title:verbs[source],amount:brl(amount),detail,
   target:`data-action="dashboard-query" data-id="${source}" data-status="${status}"`});
 }
 addGroup('payable','overdue');
 addGroup('payable','today');
 if(tasks.length){
  const task=tasks[0];
  list.push({tone:'month',icon:'leituras',label:labelMonth(p.id),title:tasks.length===1?'Preencher a última leitura':'Preencher '+tasks.length+' leituras',
   detail:task.label,target:`data-action="fix-reading" data-id="${h(task.id)}" data-col="${task.key}"`});
 }else if(errors?.length){
  list.push({tone:'month',icon:'relatorios',label:labelMonth(p.id),title:'Conferir fechamento',detail:errors.length===1?'Um alerta para revisar':errors.length+' alertas para revisar',target:'data-action="closing-alerts"'});
 }
 if(technical&&profileEditRequests.length)list.push({tone:'month',icon:'cadastros',label:'Cadastros',title:'Revisar alterações',detail:profileEditRequests.length===1?'Um pedido para analisar':profileEditRequests.length+' pedidos para analisar',target:'data-action="registry-section" data-id="owners"'});
 for(const status of ['overdue','today','next7'])for(const source of status==='next7'?['payable','owners','receivable']:['owners','receivable'])addGroup(source,status);
 const item=task=>`<button type="button" class="day-task" data-tone="${task.tone}" ${task.target}>
  <span class="day-icon">${residentNavIcons[task.icon]}</span><span class="day-copy"><span class="day-label">${h(task.label)}</span>
  <strong>${h(task.title)}</strong>${task.amount?`<b>${h(task.amount)}</b>`:''}<small>${h(task.detail)}</small></span><span class="day-arrow" aria-hidden="true">›</span></button>`;
 return `<section class="day-plan" aria-labelledby="day-title"><header><h2 id="day-title">${list.length?'Prioridades':'Hoje'}</h2><time datetime="${today}">${h(fmtDate(today))}</time></header>
 ${list.length?`<div class="day-list">${list.slice(0,3).map(item).join('')}</div>`:'<p>Sem atrasos ou vencimentos confirmados até os próximos 7 dias.</p>'}</section>
 ${list.length>3?`<details class="day-more"><summary><span>Ver mais ${list.length-3} ${list.length===4?'pendência':'pendências'}</span><span>Recolher pendências</span></summary><div class="day-list">${list.slice(3).map(item).join('')}</div></details>`:''}`;
}
function managementSummary(p,technical){
 const calculation=p&&p.status!=='closed'?calcMonth(p):null;
 const labels={water_prev:'Água anterior',water_curr:'Água atual',energy_prev:'Energia anterior',energy_curr:'Energia atual'};
 const tasks=(calculation?.missing||[]).flatMap(({owner,lots,row})=>Object.entries(labels).filter(([key])=>!isNum(row[key])).map(([key,label])=>({key,id:owner.id,label:label+' · '+(lots.length?'lote '+lots.map(l=>l.number).join(' e '):owner.name)})));
 const overview=debtOverview(store,todayISO()),debt=overview.delinquency.general;
 const reviews=councilReviews.filter(r=>r.period_id===p?.id).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
 const latest=p?currentCouncilReview(p,reviews):null;
 const eligible=calculation?.result.filter(r=>calculation.manual||r.lots.length||r.total>0)||[];
 const approved=eligible.filter(r=>approvedInvoices.get(r.owner.id)===approvalKey(r));
 const missingReceipts=p?activeExpenses(p.id).filter(e=>!e.receipt_name&&!e.receipt_path):[];
 const pending=tasks.length||calculation?.errors?.length||missingReceipts.length;
 return `${dailyPlan(p,tasks,calculation?.errors,technical)}
 ${adminInvoiceShortcut()}${residentMenu(navItems(),true)}
 <details class="card management-month"><summary>${pending?'O que falta conferir':'Fechamento do mês'} · ${p?h(labelMonth(p.id)):'Iniciar'} <span class="pill">${p?p.revision_open?'Em retificação':p.status==='closed'?'Fechado':'Rascunho':'Sem competência'}</span></summary>
 ${sortControl()}
 ${tasks.length?`<p>${tasks.length===1?'Falta preencher uma leitura':'Faltam preencher '+tasks.length+' leituras'}</p><button class="btn primary" data-action="fix-reading" data-id="${h(tasks[0].id)}" data-col="${tasks[0].key}">${h(tasks[0].label)} · Preencher</button>`:''}
 ${calculation?.errors?.length?`<details id="closing-alerts"><summary>Alertas do fechamento (${calculation.errors.length})</summary><ul>${calculation.errors.map(e=>'<li>'+h(e)+'</li>').join('')}</ul></details>`:''}
 ${calculation?`<p>Faturas conferidas nesta sessão · ${approved.length} de ${eligible.length}</p>`:''}
 ${missingReceipts.length?`<details><summary>Despesas sem comprovante (${missingReceipts.length})</summary><ul>${missingReceipts.map(e=>`<li>${h(e.title)}</li>`).join('')}</ul></details>`:''}
 <div class="actions">${p?`<button class="btn outline" data-action="nav" data-id="cobrancas">${p.status==='closed'?'Consultar fechamento':'Continuar fechamento'}</button>`:''}${!p||p.status==='closed'?'<button class="btn outline" data-action="newmonth">Abrir novo mês</button>':''}</div>
 ${p?`<p>Conselho Fiscal · ${latest?`Versão ${reviews.length} · ${councilApprovalCount(latest)} de 3 conselheiros aprovaram${councilCanClose(latest)?' · fechamento liberado':''}`:'Sem planilha enviada para esta competência'}</p>${latest?`<button class="btn light" data-action="govreview" data-id="${h(latest.id)}">Consultar planilha</button>`:''}`:''}</details>
 <details class="card management-cash"><summary>Recebimentos e saldos por condômino</summary><div class="balance-row"><span>Faturas em atraso</span><strong>${brl(debt.overdue/100)}</strong></div><div class="balance-row"><span>Faturas a vencer ou vencendo hoje</span><strong>${brl(debt.upcoming/100)}</strong></div>
 <div class="actions"><button class="btn outline" data-action="finance-section" data-id="receipts">Histórico de recebimentos</button><button class="btn outline" data-action="finance-section" data-id="owner-debts">Ver saldos por condômino</button></div></details>
 <details class="card"><summary>Inadimplência e vencimentos nos próximos 7 dias</summary>${delinquencyChartHtml(overview.delinquency,{h,brl})}${dueSoonContent(overview,{h,brl})}</details>`;
}
function profileReturn(){
 return `<button class="btn outline" data-action="profile-exit">Voltar ao painel técnico</button><span class="chip">Visão: ${h(profileNames[workingProfile])}</span>`;
}
async function openWorkingProfile(profile){
 if(!technicalArea()||!Object.hasOwn(profileNames,profile))return;
 const personal=['owner','family','council'].includes(profile);
 if(personal&&!DEMO&&!hasOwnArea)throw Error('Sua conta precisa de um vínculo individual para abrir a área de morador.');
 archivePeriodId=null;workingProfile=profile;
 try{
  if(profile==='caretaker'){
   if(!DEMO&&!rondaPermissions?.manager)throw Error('Sua conta precisa de acesso à ronda.');
   await openCollector({standalone:true});
  }else if(personal){
   individualMode=true;role='owner';active=profile==='council'?'gestao':'inicio';
   currentOwnerId=rememberedPersonalOwner;
   await refresh();invitePhone();
  }else{active='dashboard';render();}
 }catch(error){await exitWorkingProfile();throw error;}
}
async function exitWorkingProfile(){
 if(!workingProfile)return;
 workingProfile=null;individualMode=false;collectorScreen=false;
 role='admin';active='dashboard';currentOwnerId=null;hideModal();await refresh();
}
async function showTechnicalDiagnostics(){
 if(!technicalArea())return;
 const installed=installedAsApp(window.matchMedia('(display-mode: standalone)').matches,navigator.standalone===true);
 showModal('Diagnóstico técnico','<p id="technical-check" role="status">Consultando…</p>');
 const host=$('#technical-check');
 const result=DEMO?null:await sb.rpc('pontal_diagnostico_tecnico');
 if(!host.isConnected||!technicalArea())return;
 const d=result?.data;
 showModal('Diagnóstico técnico',`<dl class="tech-diagnostics">
 <dt>Versão neste aparelho</dt><dd>${VERSION}</dd><dt>Modo de abertura neste aparelho</dt><dd>${installed?'Aplicativo instalado':'Navegador'}</dd>
 <dt>Consulta ao banco</dt><dd>${d?'Respondida em '+h(adminTime(d.checked_at)):DEMO?'Demonstração local':'Não foi possível consultar'}</dd>
 <dt>Contas vinculadas a titulares ativos</dt><dd>${d?h(d.linked):'Sem medição'}</dd>
 <dt>Cadastros com etapa pendente</dt><dd>${d?h(d.missing_fields):'Sem medição'} · perfil, documento ou identificação do rancho</dd>
 <dt>Armazenamento de arquivos do projeto</dt><dd>${d?nf(d.file_bytes/1048576)+' MiB'+(d.unknown_sizes?' · '+h(d.unknown_sizes)+' arquivo(s) sem tamanho informado':''):'Sem medição'}</dd>
 <dt>Tráfego e backups</dt><dd>Consultados no painel do provedor. Confirme ali a data e a restauração da cópia de produção.</dd><dt>Ensaio de restauração</dt><dd>27/12/2026 · Validação automática do Pontal no GitHub Actions. Apenas dados fictícios em uma segunda base isolada.</dd>
 <dt>Sincronização da ronda</dt><dd>O servidor mostra as fotos recebidas e conferidas. A fila ainda sem envio só pode ser consultada no aparelho que fez a coleta.</dd></dl>
 <div class="actions"><button class="btn outline" data-action="checkupdate">Verificar atualização</button><a class="btn outline" rel="noopener" target="_blank" href="https://supabase.com/dashboard/project/${h(new URL(CONFIG.supabaseUrl||'https://demo.invalid').hostname.split('.')[0])}">Abrir painel do provedor</a></div>`,true);
}
function adminInvoiceShortcut(){
 if(!adminAllowed()||collectorScreen)return '';
 return `<section class="card task-shortcuts no-print" aria-label="Ações frequentes">
  <button type="button" class="btn primary" data-action="admin-bills">${residentNavIcons.faturas}<span>Faturas e Pix</span></button>
  ${archivePeriodId?'':`<button type="button" class="btn outline" data-action="paymentnew">${residentNavIcons.pagamentos}<span>Registrar recebimento</span></button>
  <button type="button" class="btn outline" data-action="noticenew">${residentNavIcons.avisos}<span>Novo aviso</span></button>
  <button type="button" class="btn outline" data-action="nav" data-id="envios">${residentNavIcons.send}<span>Enviar faturas</span></button>`}
  <button type="button" class="btn outline" data-action="nav" data-id="relatorios">${residentNavIcons.relatorios}<span>Relatórios</span></button>
 </section>`;
}
function mountDocumentaryInvoices(host,lots,options={}){
 if(DEMO||!host)return;
 const actor=remoteUser?.id,account=currentOwnerId,admin=adminAllowed(),page=active;
 return mountArchive(host,sb,{admin,h,brl,fmtDate,labelMonth,competenceHtml,showModal,message,address:PONTAL_ADDRESS,
  lots:lots.map(l=>String(l.number)),...options,
  pdf:(report,name)=>pdfActions(()=>documentBytes(report),pdfFilename(name)),
  valid:()=>!!actor&&remoteUser?.id===actor&&adminAllowed()===admin&&currentOwnerId===account&&active===page&&!registrationGate&&!collectorScreen});
}
function refreshInvoiceLookup(){
 const selected=$('#invoice-export-month').value,group=$('#invoice-export-group')?.value||'';
 const results=$('#invoice-export-results'),archive=!DEMO&&/^arquivo:2025(?:-(0[1-9]|1[012]))?$/.test(selected);
 const month=archive?selected.slice('arquivo:'.length):selected;
 $('#invoice-receipts').hidden=archive||!!group;
 $('#invoice-receipts').style.display=archive||group?'none':'';
 $('#invoice-export-help').hidden=archive||!!group;
 if(!archive){results.innerHTML=invoiceExportRows(month,group);return;}
 const lots=group?store.lots.filter(l=>group.split('/').includes(String(l.number))):store.lots;
 results.innerHTML=archivePanel();
 mountDocumentaryInvoices(results.querySelector('[data-archive]'),lots,{all:!group,month:month==='2025'?'':month,table:month!=='2025'});
}
// Prévia descartável. A data jamais muda o vencimento ou registra uma baixa.
function dateChoice(){
 const policy=store.late_fees;
 if(policy?.version!==2||!(policy.enabled||policy.scheduled))return '';
 const d=todayISO();
 return '<div class="field no-print" style="min-width:0;max-width:100%;width:100%">'+
  '<label>Data prevista do pagamento<input type="date" required data-pay-on min="'+d+'" value="'+d+'" style="box-sizing:border-box;width:100%;min-width:0"></label>'+
  '<small>O vencimento continua o mesmo. O Pix e o PDF usam a data escolhida. A diferença será acertada pelo depósito confirmado.</small>'+
  '<strong data-quote-total aria-live="polite"></strong></div>';
}
function readPayOn(root){
 const el=root?.querySelector?.('[data-pay-on]');
 if(el&&(!el.value||!el.checkValidity()))throw Error('Escolha a data de hoje ou uma data futura.');
 return el?.value||todayISO();
}
function quoteContext(ownerId,day){
 const ledger=store.late_fees?.version===2?paymentQuote(store,ownerId,day):ownerLedger(store,ownerId,todayISO());
 return {data:store,ledger,isRevising:revising,day};
}
function quotedDebts(ownerId,day){
 return selectableDebts(store,ownerId,quoteContext(ownerId,day).ledger).filter(d=>d.historical||!revising(d.period));
}
function quoteNote(selection){
 return 'Valor para '+fmtDate(selection.payOn||todayISO())+'. Diferenças pela data e pelo valor recebidos serão ajustadas na próxima fatura. Se já pagou, não pague de novo.';
}
function quoteBreakdown(selection){
 const fees=round(selection.lines.reduce((n,x)=>n+(x.late?.fees_due||0),0));
 return 'Total de '+brl(selection.amount)+(fees?' · inclui '+brl(fees)+' de encargos em aberto':'');
}
function updateDatedBill(el){
 const host=el.closest('#assist-bills')||el.closest('[role="dialog"]');
 const date=host?.querySelector('[data-pay-on]');
 if(!date)return;
 const output=host.querySelector('[data-quote-total]');
 try{
  const day=readPayOn(host);
  if(host.id==='assist-bills'){
   const ids=[...host.querySelectorAll('[name=assist-id]:checked')].map(x=>x.value);
   output.textContent=ids.length?quoteBreakdown(selectedPayment(quotedDebts($('#assist-owner').value,day),ids)):'';
   return;
  }
  const pdf=host.querySelector('[data-action=printinvoice]');
  if(!pdf)return;
  host.querySelector('[data-invoice-pdf-actions]')?.remove();
  const id=pdf.dataset.id,invoice=invoiceRecord(id);
  const context=quoteContext(invoice.owner_id,day);
  const r=context.ledger.rows.find(x=>x.id===id);
  if(!r?.remaining)return;
  const text='Gerar Pix de '+brl(r.remaining);
  const action=host.querySelector('[data-action=paydebt]');
  if(action)action.textContent=text;
  host.querySelector('[data-bill-amount]').textContent='Saldo para '+fmtDate(day)+' · '+brl(r.remaining);
  host.querySelector('.bill').replaceWith(billForExport(invoice,id.startsWith('history:'),context));
  output.textContent='';
 }catch(error){output.textContent=error.message;}
}

function openAdminBills(){
 assertAdmin();
 showModal('Faturas e Pix',`<div class="field"><label for="assist-owner">Escolha o responsável pelo nome ou lote</label><select id="assist-owner"><option value="">Selecione o responsável</option>${orderedOwners().map(o=>`<option value="${h(o.id)}">${h(o.name)} · ${h(ownLots(o.id).map(l=>l.number).join(' / ')||'Sem lote')}</option>`).join('')}</select></div><div id="assist-bills"></div>`,true);
 renderAssistedBills();
}
function openAssistedInvoices(ownerId){
 // O saldo de abertura não é uma fatura emitida. A consulta ao histórico fica em Enviar faturas.
 return openDebts(ownerId).filter(d=>!d.opening&&validMonth(d.period))
  .sort((a,b)=>String(b.due_date||'').localeCompare(String(a.due_date||''))||b.period.localeCompare(a.period));
}
function renderAssistedBills(){
 const host=$('#assist-bills'),ownerId=$('#assist-owner').value;
 const invoices=ownerId?openAssistedInvoices(ownerId):[];
 host.innerHTML=!ownerId?'':!invoices.length?'<p role="status">Nenhuma fatura em aberto para este responsável.</p>':`<fieldset><legend>Escolha uma ou mais faturas em aberto</legend>${invoices.map(row=>{
  return `<label class="open-invoice"><input type="checkbox" name="assist-id" value="${h(row.id)}" ${invoices.length===1?'checked':''}><span>${competenceHtml(row.period,row.due_date,{h})}${invoiceStatus(row,{h,fmtDate,today:todayISO()})}Saldo: <b>${brl(row.remaining)}</b></span></label>`;
 }).join('')}</fieldset>${dateChoice()}<label class="field">O que o morador pediu?<select id="assist-format"><option value="both">Fatura e Pix</option><option value="invoice">Só a fatura</option><option value="pix">Só o código Pix</option></select></label><button class="btn primary" data-action="assist-prepare">Preparar para imprimir ou enviar</button>`;
}
async function prepareAssistedBills(button){
 assertAdmin();
 const actor=remoteUser?.id;
 const sameAdmin=()=>button.isConnected&&adminAllowed()&&!collectorScreen&&!registrationGate&&(DEMO||actor===remoteUser?.id);
 const ownerSelect=$('#assist-owner'),host=$('#assist-bills');
 const ownerId=ownerSelect.value,mode=$('#assist-format').value;
 const ids=[...host.querySelectorAll('[name="assist-id"]:checked')].map(input=>input.value);
 if(!ids.length)throw Error('Escolha pelo menos uma fatura.');
 const withPix=mode!=='invoice',day=readPayOn(host);
 ownerSelect.disabled=true;host.inert=true;
 try{
  const before=selectedPayment(quotedDebts(ownerId,day),ids);
  if(!DEMO){
   if(!navigator.onLine)throw Error('Conecte-se à internet para conferir as faturas.');
   if(await load()===false)return;
  }
  if(!sameAdmin())return;
  assertAdmin();
  if(collectorScreen)throw Error('Abra a área administrativa para continuar.');
  const owner=store.owners.find(o=>o.id===ownerId),invoices=ids.map(id=>invoiceRecord(id));
  if(!owner||invoices.some(i=>!i||i.owner_id!==ownerId))throw Error('A seleção mudou. Escolha novamente as faturas deste responsável.');
  const selection=selectedPayment(quotedDebts(ownerId,day),ids);
  if(selection.lines.some((line,i)=>line.amount!==before.lines[i].amount))throw Error('O saldo mudou. Confira os valores e selecione as faturas novamente.');
  selection.payOn=day;
  const context=quoteContext(ownerId,day);
  let pix,matrix;
  if(withPix){
   if(owner.opening_balance_reviewed===false)throw Error('Confira o saldo de abertura deste responsável antes de gerar Pix.');
   if(!window.QRCode?.create)throw Error('Atualize o aplicativo para carregar o QR Code.');
   const {code,reference}=await requestPix(ownerId,selection);
   pix={code,reference:'Identificação: '+reference,amount:brl(selection.amount),note:quoteNote(selection)};
   matrix=window.QRCode.create(code,{errorCorrectionLevel:'M'}).modules;
  }
  if(!sameAdmin())return;
  const pages=[];
  if(mode!=='pix')for(const [i,invoice] of invoices.entries()){
   const embed=withPix&&ids.length===1;
   pages.push({data:await pdfInvoiceData(billForExport(invoice,ids[i].startsWith('history:'),context),invoice,embed?pix:null,context),matrix:embed?matrix:null});
  }
  if(!sameAdmin())return;
  if(withPix&&(mode==='pix'||ids.length>1))pages.push({data:{
   title:'Pix das faturas selecionadas',owner:owner.name,address:PONTAL_ADDRESS,
   items:selection.lines.map(line=>({label:labelMonth(line.period),amount:brl(line.amount)})),pix
  },matrix});
  const lots=invoices[0].snapshot?.lot_numbers||ownLots(ownerId).map(l=>l.number);
  const filename=ids.length===1?invoicePdfFilename(invoices[0].period_id,lots).replace(/^Fatura/,mode==='pix'?'Pix':'Fatura'):pdfFilename((mode==='pix'?'Pix':'Faturas')+' '+owner.name+' '+invoices.map(i=>i.period_id).sort().filter((m,i,a)=>i===0||i===a.length-1).join(' a '));
  const bytes=makeInvoiceBundle(pages);
  let print,months=invoices.map(i=>labelMonth(i.period_id)).join(' / ');
  if(mode!=='pix'&&ids.length>1){
   const lotNumbers=[...new Set(invoices.flatMap(i=>i.snapshot?.lot_numbers||ownLots(ownerId).map(l=>l.number)))].sort(compareLots);
   const data=consolidatedInvoiceData(selection,{owner:owner.name,lots:lotNumbers,address:PONTAL_ADDRESS,
    issuedAt:pages[0].data.issuedAt,ranch:pages[0].data.ranch,pix},{brl,fmtDate});
   months=data.period;
   print={label:'Imprimir fatura consolidada',filename:filename.replace(/^Faturas_/,'Fatura_consolidada_'),
    makeBytes:()=>makeInvoicePdf(data,{matrix})};
  }
  const title=mode==='pix'?'Pix pronto':print?'Faturas selecionadas':'Fatura pronta para envio';
  showModal(title,`${documentBrand}<div class="payment-selection">
   <p><b>${h(owner.name)}</b><br>${h(months)}</p>
   ${pix?`<p>Valor do Pix <b>${brl(selection.amount)}</b></p>`:''}
   <p>${h(quoteNote(selection))}</p>
   ${print?'<p>A impressão reúne os meses em uma página. Ao baixar ou enviar o PDF, cada mês fica em uma página separada.</p>':''}
   <div id="assist-output"></div>
   ${pix?`<details${mode==='pix'?' open':''}><summary>Ver código Pix</summary><p class="pixtext">${h(pix.code)}</p></details>
    <button class="btn outline" data-action="copy" data-text="${h(pix.code)}">Copiar código Pix</button>
    <a class="btn outline" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent(pix.code)}">Enviar só o código pelo WhatsApp</a>`:''}
   <p class="mini muted">${h(billingHint(owner))}</p></div>`,true);
  $('#assist-output').replaceWith(pdfActions(()=>bytes,filename,{shareLabel:'Enviar PDF pelo WhatsApp',shareText:mode==='both'?pix.code:undefined,print}));
 }catch(error){if(host.isConnected)renderAssistedBills();throw error;}
 finally{ownerSelect.disabled=false;host.inert=false;}
}

function dashboard(p,technical=technicalArea()){const s=monthSummary();
 return `${managementSummary(p,technical)}${technical?supportPanel():''}<div id="home-features"></div>
 <details class="card month-details"><summary>Resumo do mês, recebimentos e saldos</summary><div class="stats"><div class="metric"><small>Condôminos cadastrados</small><div class="num">${store.owners.length}</div><div class="hint">${store.lots.length} lotes vinculados</div></div>
 <div class="metric green"><small>Faturas — ${h(labelMonth(periodId))}</small><div class="num">${brl(s.billed)}</div><div class="hint">${monthlyInvoices().length} faturas emitidas</div></div>
 <div class="metric gold" id="receipt-metric"><small>Recebido em ${h(labelMonth(receiptMonth))}</small><div class="num">${brl(s.received)}</div><div class="hint">Pela data do pagamento · ${s.receipts.count} recebimento(s)</div>${receiptMonthControl()}${s.receipts.refunds?`<div class="hint">Devoluções descontadas: ${brl(s.receipts.refunds)}</div>`:""}<button class="btn sm light" data-action="adminreport" data-id="receipts">Ver recebimentos</button></div>
 <div class="metric dark"><small>Saldo total em aberto</small><div class="num">${brl(s.debt)}</div><div class="hint">considera abertura, cobranças e pagamentos</div></div></div>
 <div class="layout two"><section class="card"><div class="sect"><div><h2>Resumo ${h(labelMonth(periodId))}</h2><p>Vencimento em ${fmtDate(p?.due_date)}</p></div><span class="pill ${p?.status==='closed'?'green':'yellow'}">${p?.status==='closed'?'Fechado':'Em preparação'}</span></div>
 <div class="balance-row"><span>Conta geral de energia</span><strong>${brl(p?.general_invoice)}</strong></div><div class="balance-row"><span>Custo de energia da bomba</span><strong>${brl(p?.pump_invoice)}</strong></div><div class="balance-row"><span>Salário, iluminação e provisões</span><strong>${brl(num(p?.caretaker)+(p?calcMonth(p).lightingCost:0)+(p?calcMonth(p).provisions.thirteenth:0)+(p?calcMonth(p).provisions.vacation:0))}</strong></div><div class="balance-row"><span>Extras vigentes no mês</span><strong>${brl(sum(activeExpenses(periodId),e=>e.amount))}</strong></div><div class="actions" style="margin-top:18px"><button data-action="nav" data-id="leituras" class="btn light">Conferir leituras</button></div></section>
 <section class="card"><div class="sect"><h2>Maiores saldos em aberto</h2><span class="pill red">${store.owners.filter(o=>ownerBalance(o.id)>0.009).length} em aberto</span></div>
 ${store.owners.filter(o=>ownerBalance(o.id)>0.009).sort((a,b)=>ownerBalance(b.id)-ownerBalance(a.id)).slice(0,6).map(o=>`<div class="balance-row"><div><strong>${h(o.name)}</strong><div class="mini muted">${h(ownLots(o.id).map(l=>l.number).join(', ')||'Sem lote')}</div></div><strong>${brl(ownerBalance(o.id))}</strong></div>`).join('')||'<div class="empty">Nenhum débito em aberto.</div>'}
 </section></div></details>`}
const sharedCharges=new Set(['salary','lighting','provision13','vacation','caretakerUtilities']);
function closingTotals(calc,invoices){
 const totals=[0,0,0,0,0,0];
 for(const row of calc.result){
  const invoice=invoices.find(i=>i.owner_id===row.owner.id), items=invoice?.items||row.items;
  ['energy','water','fee'].forEach((code,i)=>{totals[i]+=sum(items.filter(item=>item.code===code),item=>item.amount);});
  totals[3]+=sum(items.filter(item=>sharedCharges.has(item.code)),item=>item.amount);
  totals[4]+=num(invoice?.current_amount??row.total);
  totals[5]+=num(invoice?.previous_balance_at_issue??ownerLedger(store,row.owner.id,todayISO(),prevYm(periodId)).balance);
 }
 return totals.map(round);
}
function closingView(p){if(!p)return `<div class="card"><h2>Comece criando um mês</h2><button class="btn primary" data-action="newmonth">＋ Novo mês</button></div>`;
 const calc=calcMonth(p),closed=p.status==='closed',invoices=closed?monthlyInvoices():[],consolidated=p.manual_billing?.consolidated_columns;
 return closingGuide(p,calc,{h,brl,fmtDate,previous:store.periods.find(r=>r.id===prevYm(p.id)),expenses:activeExpenses(p.id),reviews:councilReviews,approved:r=>approvedInvoices.get(r.owner.id)===approvalKey(r),demo:DEMO,step:guideMonth===p.id?guideStep:0})+`<div class="sect"><div><h2>${h(labelMonth(p.id))}</h2><small class="invoice-due">Vence em ${h(fmtDate(p.due_date))}</small></div><div class="actions"><span class="pill ${closed?'green':'yellow'}">${closed?'Mês fechado':'Rascunho'}</span><button class="btn light" data-action="newmonth">＋ Novo mês</button></div></div>
 ${!closed?`<div class="actions"><button class="btn ${p.revision_open?'primary':'outline'}" data-action="manual-billing">${p.manual_billing?'Editar valores manuais':'Lançar valores manualmente'}</button></div>`:''}
 ${p.revision_open?'<p class="note">Mês em retificação. Os pagamentos já registrados serão abatidos da fatura revisada.</p>':''}
 <div class="actions"><button class="btn outline" data-action="nav" data-id="leituras">Conferir leituras</button>${!closed&&rondaPermissions?.manager?'<button class="btn primary" data-action="rondacenter">📷 Fotografar medidores</button>':''}<button class="btn outline" data-action="registry-section" data-id="caretaker">Cadastro do caseiro</button></div>
 <div class="layout two" style="margin:18px 0">${extrasCard(p)}${reserveCard(p,calc)}</div>
 ${consolidated?'':`<div class="stats" style="margin-top:18px"><div class="metric"><small>Tarifa utilizada</small><div class="num">${brl(calc.rate)}<span class="mini muted">/kWh</span></div></div><div class="metric"><small>Custo da bomba</small><div class="num">${brl(calc.pumpCost)}</div></div><div class="metric"><small>Iluminação pública (diferença)</small><div class="num">${nf(calc.lightingKwh)} <span class="mini muted">kWh</span></div><div class="hint">${brl(calc.lightingCost)} • ${calc.bCount} participante(s)</div></div></div>
 ${allocationGroupSummary(calc)}`}
 ${!closed&&calc.errors.length?`<div class="note alert"><b>Corrija antes de fechar:</b><ul>${calc.errors.map(e=>`<li>${h(e)}</li>`).join('')}</ul></div>`:''}
 ${consolidated?'':`<div class="note ${Math.abs(calc.energyDifference)>.01?'alert':''}" style="margin:12px 0"><b>Conferência da energia:</b> conta geral ${brl(p.general_invoice)} • custos estimados (ranchos, iluminação e ${p.pump_inside_general!==false?'bomba incluída':'bomba fora da conta geral'}) ${brl(calc.expectedEnergy)} • diferença ${brl(calc.energyDifference)}. Se houver diferença, confira tarifa, créditos, tributos e medidores antes do fechamento. A diferença de kWh, e não a diferença em reais, forma a rubrica iluminação pública.</div>`}
 <section class="card" style="margin-top:17px"><div class="sect"><div><h2>Prévia das faturas</h2><p>${closed?'Faturas emitidas e preservadas':'Confira os valores antes de fechar definitivamente.'}</p></div>${closed?`<div class="actions"><button class="btn light" data-action="nav" data-id="envios">Enviar faturas</button><button class="btn outline" data-action="reopenmonth">Reabrir mês</button></div>`:`<div class="actions"><button class="btn outline" data-action="publishexplanation">Disponibilizar explicação provisória</button><button class="btn outline" data-action="simulatemonth">Simular fechamento</button><button class="btn primary" data-action="closemonth">✓ Fechar mês e emitir faturas</button></div>`}</div>
 ${!closed&&calc.missing.length?`<div class="note alert">Faltam leituras para: ${h(calc.missing.map(x=>x.owner.name).join(', '))}. O fechamento será bloqueado até completar os campos.</div>`:''}
 ${!closed&&calc.unallocated?'<div class="note red">Não há volume de água medido para distribuir o custo informado da bomba. Confira as leituras.</div>':''}
 ${!closed&&calc.lightingError?'<div class="note red">ERRO: a soma dos submedidores (e bomba, se aplicável) é maior que o consumo geral. Confira leituras antes de fechar.</div>':''}
 ${!closed&&calc.unallocatedLighting?'<div class="note red">Iluminação sem titulares participantes no rateio. Confira as regras de participação.</div>':''}
 <div class="table-wrap report-scroll" style="margin-top:14px"><table><thead><tr><th>Condômino</th><th>Lotes</th><th class="right">Energia</th><th class="right">Água</th><th class="right">Condomínio</th><th class="right">Compartilhado</th><th class="right">Total mês</th><th class="right">Débito anterior</th><th></th></tr></thead><tbody>
 ${[...calc.result].sort((a,b)=>comparePeople({name:a.owner.name,lots:a.lots.map(l=>l.number)},{name:b.owner.name,lots:b.lots.map(l=>l.number)},sortMode)).map(r=>{const invoice=invoices.find(x=>x.owner_id===r.owner.id),items=invoice?.items||r.items,current=invoice?invoice.current_amount:r.total,prior=invoice?invoice.previous_balance_at_issue:ownerLedger(store,r.owner.id,todayISO(),prevYm(periodId)).balance;return `<tr><td><strong>${h(r.owner.name)}</strong></td><td>${h(r.lots.map(l=>l.number).join(', '))}</td><td class="amount">${brl(sum(items.filter(x=>x.code==='energy'),x=>x.amount))}</td><td class="amount">${brl(sum(items.filter(x=>x.code==='water'),x=>x.amount))}</td><td class="amount">${brl(sum(items.filter(x=>x.code==='fee'),x=>x.amount))}</td><td class="amount">${brl(sum(items.filter(x=>sharedCharges.has(x.code)),x=>x.amount))}</td><td class="amount">${brl(current)}</td><td class="amount">${brl(prior)}</td><td>${invoice?`${invoiceStatus(ownerLedger(store,r.owner.id,todayISO()).rows.find(row=>row.id===invoice.id),{h,fmtDate,today:todayISO()})}<button class="btn sm light" data-action="invoice" data-id="${invoice.id}">Fatura</button>`:`<button class="btn sm ${approvedInvoices.get(r.owner.id)===approvalKey(r)?'light':'primary'}" data-action="reviewinvoice" data-id="${r.owner.id}">${approvedInvoices.get(r.owner.id)===approvalKey(r)?'✓ Conferida':'Conferir'}</button>`}</td></tr>`}).join('')}
 </tbody><tfoot><tr><th>TOTAL</th><td></td>${closingTotals(calc,invoices).map(value=>`<td class="amount">${brl(value)}</td>`).join('')}<td></td></tr></tfoot></table></div></section>${consolidated?'':reopenHistoryHtml(p.id)}${monthlyDocumentsHtml(store.community_items,p.id,true,{h,fmtDate})}`}
function field(name,label,value,type='text',disabled=false,extras=''){return `<div class="field"><label>${h(label)}</label><input name="${name}" type="${type}" value="${h(toInputNum(value))}" ${extras} ${disabled?'disabled':''}></div>`}
function readingsView(p){
 if(!p)return '<div class="note">Crie um mês primeiro.</div>';
 const closed=p.status==='closed';
 const input=(key,value,label,owner)=>`<input ${owner?`data-owner="${h(owner)}" data-col="${key}"`:`name="${key}"`} data-meter-reading aria-label="${h(label)}" type="number" min="0" step="0.001" value="${h(toInputNum(value))}" ${closed?'disabled':''}>${key.includes('water')?'<small data-water-volume></small>':''}`;
 const pair=(keys,values,label,owner)=>`<td>${input(keys[0],values[0],label+' anterior',owner)}</td><td>${input(keys[1],values[1],label+' atual',owner)}</td><td><output data-meter-total>—</output></td>`;
 const checked=(name,label,value)=>`<label><input type="checkbox" name="${name}" ${value?'checked':''} ${closed?'disabled':''}> ${h(label)}</label>`;
 return `<section class="card"><div class="sect"><h2>Leituras de ${h(labelMonth(p.id))}</h2><div class="actions"><button class="btn primary" data-action="rondacenter">${closed?'Consultar ronda de leituras':'📷 Fotografar medidores'}</button><button class="btn outline" data-action="importxlsx">Importar planilha</button></div></div>
 <form id="readings-form" data-period="${h(p.id)}">
 <div class="form-grid four">
 ${field('due_date','Data de vencimento',p.due_date,'date',closed,'required')}
 ${field('general_reading_date','Data da leitura geral',p.general_reading_date||p.pump_reading_date||p.caretaker_reading_date||'','date',closed)}
 ${field('next_reading_date','Próxima leitura prevista',p.next_reading_date||'','date',closed)}
 ${field('energy_rate','Tarifa manual (R$/kWh)',p.energy_rate,'number',closed,'step="0.000001" min="0"')}
 ${field('general_invoice','Valor total da conta de energia (R$)',p.general_invoice,'number',closed,'step="0.01" min="0"')}
 ${field('pump_invoice','Custo específico da bomba (R$)',p.pump_invoice,'number',closed,'step="0.01" min="0"')}
 </div><p class="mini muted">${p.pump_inside_general===false?'Neste mês, a bomba está configurada fora do medidor geral.':'O consumo da bomba integra o medidor geral.'} Deixe o custo específico em zero para calcular pelo kWh.</p>
 <div class="table-wrap"><table class="reading-grid"><thead><tr><th rowspan="2">Proprietário ou medidor</th><th rowspan="2">Lote</th><th colspan="3">Energia (kWh)</th><th colspan="3">Água · hidrômetros</th></tr><tr><th>Anterior</th><th>Atual</th><th>Total</th><th>Anterior</th><th>Atual</th><th>Total</th></tr></thead><tbody>
 <tr><th scope="row">Medidor geral de energia</th><td>—</td>${pair(['general_prev','general_curr'],[p.general_prev,p.general_curr],'Medidor geral em kWh')}<td colspan="3">—</td></tr>
 <tr><th scope="row">Energia da bomba (kWh)</th><td>—</td>${pair(['pump_prev','pump_curr'],[p.pump_prev,p.pump_curr],'Bomba em kWh')}<td colspan="3">—</td></tr>
 <tr><th scope="row">Casa do caseiro</th><td>—</td>${pair(['caretaker_energy_prev','caretaker_energy_curr'],[p.caretaker_energy_prev,p.caretaker_energy_curr],'Energia do caseiro')}${pair(['caretaker_water_prev','caretaker_water_curr'],[p.caretaker_water_prev,p.caretaker_water_curr],'Água do caseiro')}</tr>
 ${orderedOwners().map(o=>{const r=activeReadings(o.id)||{};return `<tr><td><div class="owner-identity">${userPortrait(o.login_user_id)}${registryLink(o.id,o.name)}</div></td><td>${h(ownLots(o.id).map(x=>x.number).join(', '))}</td>${pair(['energy_prev','energy_curr'],[r.energy_prev,r.energy_curr],'Energia de '+o.name,o.id)}${pair(['water_prev','water_curr'],[r.water_prev,r.water_curr],'Água de '+o.name,o.id)}</tr>`;}).join('')}
 </tbody></table></div><details class="reading-options"><summary>Opções de cálculo e observações</summary><div class="form-grid two">
 ${field('water_divisor','Unidades brutas por m³ de água',p.water_divisor,'number',closed,'min="0.001" step="0.001"')}
 ${field('solar_per_lot','Solar legado por responsável (R$)',p.solar_per_lot,'number',closed,'step="0.01" min="0"')}
 ${checked('pump_inside_general','A bomba faz parte do medidor geral',p.pump_inside_general!==false)}
 ${checked('water_unit_confirmed','Conferi a unidade dos hidrômetros',p.water_unit_confirmed)}
 ${checked('replace_legacy','Substituir iluminação e provisão manuais pelo cálculo automático',false)}
 ${(p.review_flags||[]).map(flag=>checked('review_'+h(flag.id),'Conferi: '+flag.detail,flag.resolved)).join('')}
 <label class="field">Observações do mês<textarea name="notes" ${closed?'disabled':''}>${h(p.notes||'')}</textarea></label></div></details>
 ${closed?'<p class="note">Competência fechada. Leituras preservadas no histórico.</p>':'<button class="btn primary" type="submit">Salvar todas as leituras</button>'}
 </form></section>`;
}
function showReadingTotals(form){
 form.querySelectorAll('tbody tr').forEach(row=>{
  const values=[...row.querySelectorAll('[data-meter-reading]')].map(input=>input.value===''?null:Number(input.value));
  const divisor=form.elements.water_unit_confirmed.checked?form.elements.water_divisor.value:null;
  row.querySelectorAll('[data-water-volume]').forEach(out=>{out.textContent=volumeAgua(out.previousElementSibling.value,divisor);});
  row.querySelectorAll('[data-meter-total]').forEach((output,i)=>{
   const [previous,current]=values.slice(i*2,i*2+2);
   output.textContent=previous===null||current===null?'—':output.parentElement.previousElementSibling.querySelector('[data-water-volume]')?leituraAgua(current-previous,divisor):nf(current-previous);
  });
 });
}
let registrySection='owners', lotMapMode=false;
let caretakerCardRequest=0;
function ownersView(){
 const selected=registrySection;
 const tabs=[['owners','Pessoas'],['lots','Lotes'],['caretaker','Caseiro']];
 return `<div class="actions" aria-label="Seções do cadastro">${tabs.map(([id,label])=>`<button class="btn ${selected===id?'primary':'outline'}" data-action="registry-section" data-id="${id}" aria-pressed="${selected===id}">${label}</button>`).join('')}</div>`+(selected==='lots'?lotRegistry():selected==='caretaker'?caretakerRegistry():ownerRegistry());
}

function caretakerRegistry(){
 const p=activePeriod(),closed=!p||p.status==='closed';
 return `<section class="card" aria-labelledby="caretaker-title">
 <h2 id="caretaker-title">Caseiro do condomínio</h2>
 <div class="caretaker-row">
  <div class="owner-identity" id="caretaker-person" aria-live="polite">${DEMO?caretakerPerson({full_name:'Caseiro de demonstração'}):'Consultando cadastro…'}</div>
  ${rondaPermissions?.manager?'<button class="btn sm outline" data-action="caretaker-account">Identificação e conta</button>':''}
 </div>
 <details${registrySection==='caretaker'?' open':''}><summary id="caretaker-salary">Salário por competência</summary>
 ${p?`<p>Competência selecionada: ${h(labelMonth(p.id))}</p><form id="caretaker-salary-form" data-period="${h(p.id)}">
 ${field('caretaker','Salário-base mensal (R$)',p.caretaker,'number',closed,'required min="0" step="0.01"')}
 <p><label><input type="checkbox" name="included" ${p.caretaker_salary_in_fee?'checked':''} ${closed?'disabled':''}> Salário já incluído nas taxas de condomínio</label></p>
 ${closed?'<p>Competência fechada.</p>':'<button class="btn primary" type="submit">Salvar salário do caseiro</button>'}</form>`:'<p>Crie uma competência para informar o salário.</p>'}</details></section>`;
}
function caretakerPerson(profile,photoUrl=''){
 return `${photoUrl?`<img class="profile-portrait portrait-thumb" src="${h(photoUrl)}" alt="" width="45" height="60" referrerpolicy="no-referrer">`:`<span class="portrait-placeholder mini">${profile.photo_path?'Foto indisponível':'Foto pendente'}</span>`}
 <strong>${h(registryName(profile.full_name)||'Identificação pendente')}</strong>`;
}
async function loadCaretakerCard(profile){
 const host=$('#caretaker-person');
 if(!host)return;
 if(!rondaPermissions?.manager){host.textContent='Identificação disponível para a gestão da ronda.';return;}
 const request=++caretakerCardRequest;
 try{
  if(!profile){
   const {data,error}=await sb.rpc('pontal_caretaker_identification');
   if(error)throw error;
   profile=data||{};
  }
  if(!host.isConnected||request!==caretakerCardRequest)return;
  host.innerHTML=caretakerPerson(profile);
  if(!profile.photo_path)return;
  const photoUrl=await caretakerPhotoUrl(sb,profile.photo_path);
  if(host.isConnected&&request===caretakerCardRequest&&photoUrl)host.innerHTML=caretakerPerson(profile,photoUrl);
 }catch{
  if(host.isConnected&&request===caretakerCardRequest&&!profile)host.textContent='Não foi possível consultar a identificação.';
 }
}
function peopleContext(){
 const iconStatus=userId=>technicalArea()&&!DEMO?store.appUsage?.accounts?.find(a=>a.user_id===userId)?.used_mobile_app:null;
 const mapRegistry=adminAllowed()&&!DEMO?{
  ready:!!accessLoadedAt&&!missingFeatures.includes('fotos e cadastro 0.3.12'),
  profiles:new Set(portraitProfiles.map(p=>p.user_id))
 }:null;
 return {store,ownerships,accessOverview,portraitProfiles,iconStatus,mapRegistry,directory:peopleDirectory,ownLots,h,brl,fmtDate,feeDue,balance:ownerBalance,demo:DEMO,ready:release0316,userPortrait,registryPhoto};
}
// Ficha por identificador. O mapa público não recebe dados extras.
function mapRegistry(){
 const actor=remoteUser?.id,scope=role,selected=currentOwnerId;
 const get=entry=>!actor||actor!==remoteUser?.id||scope!==role||selected!==currentOwnerId||registrationGate||collectorScreen?
  null:mapFile({admin:adminAllowed(),role,ownerId:currentOwnerId,userId:actor,store},entry);
 return {
  lotAction:entry=>get(entry)?.label||'',
  async openLot(entry){
   const found=get(entry);
   if(!found)return;
   if(adminAllowed())showRegistryLot(found.id);
   else if(profileOwner().id===selected)await showPersonalProfile();
  }
 };
}

function registryLink(id,name){
 if(!id||!adminAllowed()||!store.owners.some(o=>o.id===id))return h(name);
 return `<button type="button" class="registry-jump" data-action="members" data-id="${h(id)}" aria-label="Abrir ficha de ${h(name)}">${h(name)} <span aria-hidden="true">›</span></button>`;
}
function showRegistryLot(id){
 assertAdmin();
 const lot=store.lots.find(l=>l.id===id);
 if(!lot)throw Error('Lote indisponível. Consulte a lista atualizada.');
 if(returnToCard('cadastroLote',id))return;
 const ctx=peopleContext();
 showModal('Lote '+lot.number,lotFile(lot,store,{h,brl,groupFor:o=>household(o,ctx)}));
}
function showRegistryAccount(id){
 assertAdmin();
 const owner=store.owners.find(o=>o.id===id);
 if(!owner)throw Error('Cadastro indisponível.');
 const today=todayISO();
 showModal('Faturas, pagamentos e consumo',accountFile(store,owner,{h,brl,fmtDate,labelMonth,divisorAgua,invoiceBadge,
  bills:allOwnerInvoices(id),ledger:ownerLedger(store,id,today),today}));
}

// Voltar ao mesmo lote ou responsável não deve empilhar cópias da ficha.
function returnToCard(key,id){
 const i=modalTrail.findIndex(page=>page.querySelector('.person-file')?.dataset[key]===id);
 if(i<0)return false;
 const root=$('#modal-root');
 const [fragment]=modalTrail.splice(i);
 root.replaceChildren(fragment);
 restoreDialog(root);
 return true;
}
function restoreDialog(root){
 trapDialog(root);
 const panel=root.querySelector('.modal');
 if(panel?.pontalScroll!=null){panel.scrollTop=panel.pontalScroll;delete panel.pontalScroll;}
}
function saveViewState(root){
 const panel=root.querySelector('.modal')||root,card=panel.querySelector('.person-file');
 const filters=[...panel.querySelectorAll('#person-search,#support-search,#support-filter,[data-owner-filter],[data-debt-order],[data-debt-months],#debt-finder')].map(el=>[el.id?'#'+el.id:el.hasAttribute('data-debt-order')?'[data-debt-order]':el.hasAttribute('data-debt-months')?'[data-debt-months]':'[data-owner-filter]',el.value]);
 const detailKey=d=>d.dataset.account||d.querySelector(':scope > summary')?.textContent.trim();
 const expanded=[...panel.querySelectorAll('details[open]')].map(detailKey);
 const top=panel.pontalScroll??panel.scrollTop;
 const scrolls=[...panel.querySelectorAll('.table-wrap')].map(r=>[r.scrollLeft,r.scrollTop]);
 return {
  person:card?.dataset.owner,lot:card?.dataset.cadastroLote,account:card?.dataset.cadastroResumo,
  support:!!panel.querySelector('#support-search'),image:!!panel.querySelector('#debt-image-panel'),
  restore(element){
   if(!element)return;
   for(const [selector,value] of filters){
    const input=element.querySelector(selector);
    if(!input||input.value===value)continue;
    input.value=value;
    input.dispatchEvent(new Event(input.tagName==='SELECT'?'change':'input',{bubbles:true}));
   }
   for(const d of element.querySelectorAll('details'))if(expanded.includes(detailKey(d)))d.open=true;
   element.querySelectorAll('.table-wrap').forEach((r,i)=>{if(scrolls[i])r.scrollTo(...scrolls[i]);});
   element.scrollTop=top;
  }
 };
}
// Guarde os campos de leitura modificados, por responsável e competência.
// Nunca reemita os lançamentos ou copie um valor para outra linha pela posição.
function readingDraft(){
 const form=$('#readings-form');
 if(!form||!dirtyForm(document.querySelector('.shell')))return ()=>{};
 const key=el=>JSON.stringify([el.dataset.owner,el.dataset.col,el.name]);
 const edited=new Map([...form.elements].filter(el=>el.matches('input,textarea')&&
  (el.type==='checkbox'?el.checked!==el.defaultChecked:el.value!==el.defaultValue))
  .map(el=>[key(el),el.type==='checkbox'?el.checked:el.value]));
 return ()=>{
  const target=$('#readings-form');
  if(!target||target.dataset.period!==form.dataset.period)return;
  for(const el of target.elements){
   if(el.disabled||!edited.has(key(el)))continue;
   const v=edited.get(key(el));
   if(el.type==='checkbox')el.checked=v;else el.value=v;
   target.dataset.pontalEdited='true';
  }
  showReadingTotals(target);
 };
}
async function returnAfterRegistryEdit(){
 const pages=modalTrail.map(saveViewState),actor=remoteUser?.id,scope=role,working=workingProfile;
 const main=$('.shell'),restoreReadings=readingDraft();
 const parent=main&&saveViewState(main),pos=[window.scrollX,window.scrollY],area=active;
 const map=$('#lot-map-view')?.captureMap?.();
 hideModal();
 await refresh();
 const valid=()=>actor===remoteUser?.id&&role===scope&&working===workingProfile&&active===area&&!registrationGate&&!collectorScreen&&!!$('.shell');
 if(!valid())return;
 parent?.restore($('.shell'));
 restoreReadings();
 const host=$('#lot-map-view');
 if(host&&map){
  await host.mapReady;
  if(!valid()||!host.isConnected||modalOpen)return;
  const entry=pages.find(p=>p.lot);
  const number=entry&&store.lots.find(l=>l.id===entry.lot)?.number;
  await host.restoreMap?.({...map,lot:number??map.lot});
 }
 for(const page of pages){
  if(!valid()||!adminAllowed())break;
  if(page.support&&technicalArea())showSupportAccess();
  else if(page.image)showDebtPicture();
  else if(page.person)showMembers(page.person);
  else if(page.lot)showRegistryLot(page.lot);
  else if(page.account)showRegistryAccount(page.account);
  else continue;
  page.restore($('#modal-root .modal'));
 }
 if(valid())window.scrollTo(...pos);
}

async function saveRegistryRecord(table,row){
 assertAdmin();
 const review=cadastroImpacto(store,table,row,periodId,brl);
 if(review&&!confirm(review))return;
 await saveRow(table,row);
 await returnAfterRegistryEdit();
 message(table==='lots'?'Lote salvo.':'Condômino salvo.');
}


function ownerRegistry(){
 const ctx=peopleContext(),groups=orderedOwners().map(o=>household(o,ctx));
 const requests=profileEditRequests.map(r=>`<div class="balance-row"><div><strong>${h(registryName(r.name))}</strong><div>${h(r.reason)}</div><small>${h(r.owner_name)} · ${fmtDate(r.requested_at)}</small></div><button class="btn sm light" data-action="profiledata" data-owner="${h(r.owner_id)}" data-id="${h(r.user_id)}">Analisar pedido</button></div>`).join('');
 return `${requests?`<section class="card"><h2>Pedidos de alteração cadastral</h2>${requests}</section>`:''}
 <section class="card registry-directory"><div class="sect"><h2>Cadastros (${groups.length})</h2><button class="btn primary" data-action="ownernew">Novo cadastro</button></div>
 ${!DEMO&&!peopleDirectory?'<p role="alert">Cargos e preferências indisponíveis. Atualize os acessos.</p>':''}
 ${personList(groups,ctx)}</section>
 <details class="card registry-options"><summary>Opções da administração</summary>
 <div class="file-buttons"><button class="btn outline" data-action="refreshaccess">Atualizar acessos</button>
 <button class="btn outline" data-action="nav" data-id="gestao">Cargos e mandatos</button>
 <button class="btn light" data-action="importxlsx">Importar Excel do síndico</button>
 ${store.owners.some(o=>o.id==='46785172-f607-463c-92ef-bf2ffa60e3ae')?'<button class="btn outline" data-action="removehomologation">Excluir teste de homologação</button>':''}</div>
 ${allocationRulesView()}</details>`;
}

async function showLotMap(host,target=''){
 if(!adminAllowed())return;
 const actor=remoteUser?.id;
 host.textContent='Abrindo o mapa…';
 const {data:ranches,error:ranchError}=await sb.rpc('pontal_admin_map_ranches');
 if(!host.isConnected||!adminAllowed()||remoteUser?.id!==actor)return;
 const ranchByUser=new Map((ranches||[]).map(r=>[r.user_id,r.ranch_name]));
 const ctx=peopleContext();
 const groups=new Map(store.owners.map(o=>[o.id,household(o,ctx)]));
 const activeOwners=new Set(store.owners.filter(o=>o.active!==false).map(o=>o.id));
 const ownerIds=lot=>[...new Set([lot.owner_id,...store.lot_access.filter(a=>a.lot_id===lot.id).map(a=>a.owner_id)])].filter(id=>activeOwners.has(id));
 const ownerGroup=lot=>{const ids=ownerIds(lot);return ids.length?JSON.stringify(ids.sort()):null;};
 function people(lot){
  const ids=ownerIds(lot);
  const list=new Map();
  for(const id of ids){
   for(const [i,person] of (groups.get(id)?.owners||[]).entries()){
    const key=person.id||id+':'+i;
    list.set(key,{...person,key,lotName:registryName(groups.get(id).o.name),ranch:ranchByUser.get(person.id)});
   }
  }
  return [...list.values()];
 }
 const photoPaths=new Map(portraitProfiles.map(p=>[p.user_id,p.photo_path]));
 for(const group of ownerships)for(const p of group.users||[])if(p.photo_path&&!photoPaths.get(p.user_id))photoPaths.set(p.user_id,p.photo_path);
 return mountLotMap(host,{...mapRegistry(),target,registry:true,doc:store.community_items.find(d=>d.lot_map_layout&&d.published===false),lots:store.lots,people,h,showModal,ranchError:!!ranchError,ownerGroup,
  renewPhotos:()=>loadPortraitUrls([...photoPaths.values()]),photo:p=>portraitUrls.get(photoPaths.get(p.id))
 });
}
// A consulta comunitária não carrega a ficha cadastral, documentos ou dados financeiros.
async function showCommunityLotMap(host){
 if(DEMO||!remoteUser){host.textContent='O mapa está disponível na conta online do condômino.';return;}
 const target=mapTarget;mapTarget='';
 if(adminAllowed())return showLotMap(host,target);
 const actor=remoteUser.id,valid=()=>host.isConnected&&remoteUser?.id===actor&&active==='mapalotes';
 host.textContent='Abrindo o mapa…';
 try{
  const {data,error}=await sb.rpc('pontal_resident_lot_map');
  if(!valid())return;
  if(error)throw Error('Não foi possível consultar o mapa. Volte e tente novamente.');
  const lots=Array.isArray(data?.lots)?data.lots:[];
  const paths=[...new Set(lots.flatMap(l=>(l.people||[]).map(p=>p.photo_path)).filter(Boolean))];
  const photos=new Map();let expires=0;
  async function renewPhotos(){
   if(!valid()||expires>Date.now()||!paths.length)return;
   const result=await sb.storage.from(PORTRAITS_BUCKET).createSignedUrls(paths,900);
   if(!valid()||result.error)return;
   photos.clear();
   for(const row of result.data||[])if(row.signedUrl)photos.set(row.path,row.signedUrl);
   expires=Date.now()+14*60*1000;
  }
  await mountLotMap(host,{...mapRegistry(),plan:data?.plan,lots,target,mine:role==='owner'&&currentOwnerId?ownLots(currentOwnerId).map(l=>l.number):[],people:l=>l.people||[],h,showModal,renewPhotos,photo:p=>photos.get(p.photo_path)});
 }catch(e){if(valid())host.textContent=e.message;}
}
function lotRegistry(){
 const canMap=adminAllowed()&&!DEMO;
 const map=canMap&&lotMapMode;
 const ownersById=new Map(store.owners.map(owner=>[owner.id,owner]));
 const toggle=canMap?`<button type="button" class="btn outline" data-action="lot-map-mode" aria-pressed="${map}">${map?'Ver em lista':'Ver no mapa'}</button>`:'';
 if(map)return `<section class="card plan-page"><div class="sect"><h2>Mapa dos lotes</h2>${toggle}</div><div id="lot-map-view"></div></section>`;
 return `<section class="card"><div class="sect"><h2>Cadastro de lotes</h2>${toggle}<button class="btn primary" data-action="lotnew">＋ Novo lote</button><span class="mini muted">Inclui 9-A, 9-B, 18-A e 18-B quando cadastrados</span></div>
 <div class="table-wrap people-table"><table aria-label="Lotes"><thead><tr><th>Lote</th><th>Responsável financeiro</th><th>Construção</th><th>Energia solar</th><th>Ações</th></tr></thead>${[...store.lots].sort((a,b)=>a.number.localeCompare(b.number,'pt-BR',{numeric:true})).map(l=>`<tbody><tr class="people-record"><td class="people-name lot-heading"><button type="button" class="registry-jump" data-action="cadastro-lote" data-id="${h(l.id)}" aria-label="Abrir ficha do lote ${h(l.number)}">Lote ${h(l.number)} <span aria-hidden="true">›</span></button>${registryPhoto(ownersById.get(l.owner_id)?.login_user_id)}</td><td data-field="Responsável financeiro"><span>${registryLink(l.owner_id,registryName(ownersById.get(l.owner_id)?.name)||'—')}</span></td><td data-field="Construção">${l.built?'<span class="pill green">Sim</span>':'<span class="pill gray">Vazio</span>'}</td><td data-field="Energia solar"><span>${l.solar_opt_in?'Participa':'Não'}</span></td><td class="people-tools lot-tools"><div><button class="btn sm light" data-action="lotedit" data-id="${l.id}">Editar</button> <button class="btn sm outline" data-action="lotaccess" data-id="${l.id}">Coproprietários</button> <button class="btn sm light" data-action="financiallink" data-id="${l.id}">Casa independente</button></div></td></tr></tbody>`).join('')}</table></div></section>
 <div class="note alert" style="margin-top:15px">Se duas pessoas são proprietárias do mesmo lote, use um responsável por cobrança conjunta. Para duas casas independentes com cobranças separadas, use Casa independente. O segundo coproprietário pode ser autorizado a consultar os dados daquele lote, sem acesso às cobranças pessoais do titular. O vínculo de acesso é feito pelo convite individual gerado em Pessoas.</div>`}
function paymentsView(){return `<div class="sect"><p>Registre pagamentos conferidos no extrato.</p><button class="btn primary" data-action="paymentnew">＋ Registrar recebimento</button></div>
 <section class="card admin-report"><h2>Recebimentos</h2><div class="form-grid"><label class="field">Condômino<select id="receipt-owner-filter"><option value="">Todos os condôminos</option>${orderedOwners().map(o=>`<option value="${h(o.id)}" ${o.id===receiptOwnerFilter?'selected':''}>${h(o.name)} · Lote(s) ${h(ownLots(o.id).map(l=>l.number).join(', '))}</option>`).join('')}</select></label><label class="field">Mês do recebimento<input type="month" id="receipt-paid-month" value="${h(receiptPaidMonth)}"></label>
 <label class="field">Mês da fatura<input type="month" id="receipt-bill-month" value="${h(receiptBillMonth)}"></label>
 <label class="field"><span>Auditoria</span><span><input type="checkbox" id="receipt-show-reversals" ${showReceiptReversals?'checked':''}> Mostrar estornos e cancelamentos</span></label></div><div id="receipt-filter-results">${paymentHistoryHtml(receiptOwnerFilter||null,true)}</div></section>`;}
function paymentHistoryHtml(ownerId,admin=false){
 const selectedLedger=ownerId?ownerLedger(store,ownerId,todayISO()):null;
 const installments=admin&&selectedLedger&&!receiptPaidMonth&&!receiptBillMonth?ledgerHtml(selectedLedger,{h,brl,fmtDate},'Parcelas deste condômino'):creditBadge(selectedLedger?.credit,brl);
 const allocated=new Map();
 const byOwner=selectedLedger?[selectedLedger]:admin?
  [...new Set(store.payments.map(p=>p.owner_id))].map(id=>ownerLedger(store,id,todayISO())):[];
 const credits=new Map(byOwner.map(l=>[l.owner_id,l.credit]));
 for(const item of byOwner.flatMap(v=>v.allocations||[])){
  const list=allocated.get(item.payment_id)||[];list.push(item);allocated.set(item.payment_id,list);
 }
 const match=p=>!admin||matchesReceiptMonth(store,p,receiptPaidMonth,receiptBillMonth,allocated.get(p.id));
 const original=store.payments.filter(p=>(!ownerId||p.owner_id===ownerId)&&match(p)).slice().sort((a,b)=>(admin?compareOwnerRows(a,b):0)||b.paid_at.localeCompare(a.paid_at));
 const today=todayISO(),adjustments=(store.payment_adjustments||[]).filter(e=>e.effective_on<=today);
 const corrections=new Map();
 for(const e of adjustments.filter(e=>e.kind==='cancel'))corrections.set(e.payment_id,(corrections.get(e.payment_id)||0)+asMoney(e.amount));
 const audit=admin&&showReceiptReversals?adjustments.filter(e=>(!ownerId||e.owner_id===ownerId)&&e.kind==='cancel'&&original.some(p=>p.id===e.payment_id)).sort((a,b)=>b.effective_on.localeCompare(a.effective_on)):[];
 const archived=audit.length?`<details class="no-print"><summary>Consultar auditoria dos cancelamentos</summary><div class="table-wrap"><table><thead><tr><th>Data</th><th>Responsável</th><th>Valor</th><th>Justificativa</th></tr></thead><tbody>${audit.map(e=>`<tr><td>${fmtDate(e.effective_on)}</td><td>${h(store.owners.find(o=>o.id===e.owner_id)?.name)}</td><td>${brl(e.amount)}</td><td>${h(e.reason)}<small>Registro ${h(e.id)} · ${h(e.created_at)} · ${h(e.created_by)}</small></td></tr>`).join('')}</tbody></table></div></details>`:'';
 return installments+`<div class="table-wrap payment-history"><table><thead><tr><th>Data</th>${admin?'<th>Responsável</th>':''}<th>Descrição / referência</th><th>Valor recebido</th><th>Ações / situação</th></tr></thead><tbody>${original.filter(p=>(admin&&showReceiptReversals)||receiptNet(store,p,today)>0).map(p=>{
 const net=receiptNet(store,p,today),solar=solarPortion(store,p,today),events=adjustments.filter(e=>e.payment_id===p.id&&['refund','cancel'].includes(e.kind)).sort((a,b)=>a.effective_on.localeCompare(b.effective_on)||a.id.localeCompare(b.id));
 return `<tr><td>${fmtDate(p.paid_at)}</td>${admin?`<td>${registryLink(p.owner_id,store.owners.find(o=>o.id===p.owner_id)?.name)}${ownerId?'':creditBadge(credits.get(p.owner_id),brl)}</td>`:''}<td>${h(p.method)}${p.reference?' · '+h(p.reference):''}${solar?`<small>Energia solar · ${brl(solar.amount)}${Number(solar.solar_balance_after)===0?' · quitada':''}</small>`:''}${(allocated.get(p.id)||[]).map(a=>`<small>Abateu ${a.period?h(labelMonth(a.period)):'saldo anterior'} · ${brl(a.amount)}</small>`).join('')}</td><td class="amount">${brl(net)}${events.some(e=>e.kind==='refund')?`<small>Antes da devolução · ${brl(asMoney(p.amount-(corrections.get(p.id)||0)))}</small>`:''}</td><td><button class="btn sm light no-print" data-action="paymentreceipt" data-id="${h(p.id)}">${admin?(net<=0?'Consultar estorno e anexo':'Recibo e anexo'):'Abrir recibo'}</button> ${admin&&paymentNet(store,p,today)>0?`<button class="btn sm outline" data-action="paymentadjust" data-id="${h(p.id)}">Cancelar / devolver</button>`:net===0?'Integralmente estornado':'Registrado'}</td></tr>${(admin&&showReceiptReversals?events:[]).map(e=>`<tr><td>${fmtDate(e.effective_on)}</td>${admin?'<td></td>':''}<td>${e.kind==='refund'?'Devolução efetiva':'Cancelamento de registro'}: ${h(e.reason)}${e.reference?' · '+h(e.reference):''}<div class="mini muted">Registro ${h(e.id)} · ${h(e.created_at||'')} · responsável ${h(e.created_by||'')}</div></td><td class="amount">− ${brl(e.amount)}</td><td>Histórico preservado</td></tr>`).join('')}`;
 }).join('')||`<tr><td colspan="${admin?5:4}">Nenhum pagamento.</td></tr>`}</tbody></table></div>`+archived;
}
function announcementsView(){
 const notices=scopedAnnouncements();
 return `<section class="card notice-board">
 <button class="btn primary" data-action="noticenew">＋ Novo aviso</button>
 ${noticeList(notices,true)}</section>`;
}
function noticeState(a,day){
 if(a.publish_on&&a.publish_on>day)return 'scheduled';
 if(!a.urgent_until)return 'ordinary';
 return a.urgent_until>=day?'featured':'history';
}
function noticeList(notices,admin=false){
 const day=todayISO();
 return notices.map(a=>{
  const state=noticeState(a,day);
  if(!admin&&state==='scheduled')return '';
  const audience=a.audience==='all'?'Todos os condôminos':admin?'Destinatários selecionados':'Para o seu cadastro';
  return `<article class="notice-entry">
   <h2>${h(a.title)}</h2>
   <div class="mini">${state==='scheduled'?'Agendado para ':''}${fmtDate(a.publish_on||a.created_at)} · ${audience} · ${h(a.category||'geral')}</div>
   ${state==='scheduled'?'<span class="pill yellow">Agendado</span> ':''}
   ${state==='history'?'<span class="pill">Histórico</span>':a.urgent_until?`<span class="pill yellow">Destaque até ${fmtDate(a.urgent_until)}</span>`:''}
   <p>${h(a.body)}</p>
   ${admin?`<div class="actions">
    <button class="btn outline" data-action="noticewa" data-id="${h(a.id)}" ${state==='scheduled'?'disabled':''} ${state==='history'?'data-expired':''}>Baixar lista para WhatsApp</button>
    <button class="btn outline remove-notice" data-action="notice-remove" data-id="${h(a.id)}">Excluir do mural</button>
   </div>`:''}
  </article>`;
 }).join('')||'<p class="empty">Nenhum aviso publicado.</p>';
}
function invoiceDeliveryView(){
 const month=archivePeriodId||periodId;
 const documents=`<section class="card"><div class="sect" style="flex-wrap:wrap"><h2>${archivePeriodId?'Histórico de ':'Faturas de '}${h(labelMonth(month))}</h2>${DEMO||archivePeriodId?'':'<button data-action="wa-panel" class="btn outline">Acompanhar WhatsApp</button>'}</div>
 <p>Para enviar uma fatura, abra o documento e confira o nome e o lote.</p>${invoiceExportRows(month)}</section>`;
 // Os lembretes consultam a competência corrente. Nunca misturá-los com o arquivo.
 if(archivePeriodId)return documents;
 return documents+`<details class="card delivery-wa"><summary>Faturas e lembretes por WhatsApp</summary>
 <p>O envio assistido abre o WhatsApp para você conferir e enviar. Os avisos automáticos exigem autorização do destinatário.</p>
 <p>Os avisos incluem faturas e pagamentos registrados. Na véspera, se a fatura ainda tiver saldo, o lembrete também mostra os débitos anteriores e o total em aberto até essa fatura.</p>
 <div class="actions"><button data-action="downloadwa" class="btn light">⬇ Lista de mensagens individuais</button></div>
 <div class="table-wrap" style="margin-top:18px"><table><thead><tr><th>Proprietário</th><th>Destinatário da cobrança</th><th class="right">Saldo</th><th>WhatsApp assistido</th><th>Envio da fatura pela integração</th></tr></thead><tbody>${orderedOwners().map(o=>{const contact=billingContact(o);return `<tr><td>${h(o.name)}</td><td>${h(contact.name)}<br>${h(contact.phone||'Sem telefone')}</td><td class="amount">${brl(ownerBalance(o.id))}</td><td><button class="btn sm light" data-action="whatsapp" data-id="${o.id}" data-contact="${h(JSON.stringify(contact))}" ${!billingPhone(o)?'disabled':''}>Preparar mensagem</button></td><td>${store.whatsapp_log?.some(log=>log.owner_id===o.id&&log.period_id===periodId&&log.kind==='invoice'&&log.provider_message_id)?'Envio aceito pelo provedor':'Sem confirmação'}</td></tr>`}).join('')}</tbody></table></div></details>`;
}
function solarPhoneButton(){
 return adminAllowed()&&!collectorScreen?'<button type="button" class="btn primary" data-action="solar-phone">Energia solar · imagem para o grupo</button>':'';
}
async function openSolarPhone(){
 if(!adminAllowed()||collectorScreen)throw Error('Acesso administrativo necessário.');
 const actor=remoteUser?.id,section=active;
 let data;
 if(DEMO){
  data=store.solar_participants.map(p=>({...solarBalance(p,store.solar_transactions),lots:p.lot_ids.map(id=>store.lots.find(l=>l.id===id)?.number)}));
 }else{
  const result=await sb.rpc('pontal_solar_overview');
  if(result.error)throw Error('Não foi possível atualizar as cotas. Confira a conexão e tente de novo.');
  data=result.data;
 }
 const picture=await solarPicture(data);
 if(!adminAllowed()||collectorScreen||remoteUser?.id!==actor||active!==section)return;
 showModal('Energia solar',`<section id="solar-phone"><div class="actions" style="margin:0 0 8px"><button hidden style="display:none" type="button" class="btn primary">Compartilhar</button><a class="btn outline">Salvar imagem</a></div><div role="status"></div><img alt="Cotas de energia solar por lote, sem nomes. Valores pagos e saldos." style="display:block;margin:auto;max-width:100%;width:auto;height:auto;max-height:calc(92vh - 150px);max-height:calc(92dvh - 150px);object-fit:contain"></section>`);
 mountSolarPicture($('#solar-phone'),picture);
}
function debtImageButton(label='Inadimplência · imagem para WhatsApp'){return '<button type="button" class="btn outline" data-action="debt-image">'+h(label)+'</button>'; }
async function openDebtImage(){
 if(!adminAllowed()||collectorScreen)throw Error('Acesso administrativo necessário.');
 const actor=remoteUser?.id,section=active,origin=$('#modal-root')?.firstChild;
 // Atualiza o razão antes de gerar: não exibe valores anteriores à baixa.
 const ok=await load();
 if(ok===false||!adminAllowed()||collectorScreen||remoteUser?.id!==actor)throw Error('Não foi possível atualizar os saldos administrativos.');
 if(active!==section||(origin&&!origin.isConnected))return;
 if(missingFeatures.length)throw Error('A consulta financeira está incompleta. Confira a conexão antes de gerar o relatório.');
 showDebtPicture();
}
function showDebtPicture(){
 assertAdmin();
 const actor=remoteUser?.id;
 showModal('Relatório de inadimplência',`<section id="debt-image-panel"><div class="form-grid two"><label class="field">Ordenação<select data-debt-order><option value="name" ${sortMode==='name'?'selected':''}>Nome (A–Z)</option><option value="lot" ${sortMode==='lot'?'selected':''}>Número do lote</option></select></label><label class="field">Competências<select data-debt-months><option value="4" selected>Últimas quatro</option><option value="3">Últimas três (compacto)</option></select></label></div><p class="mini muted">Apenas débitos vencidos. Uso administrativo: compartilhe somente com destinatário autorizado.</p><label class="mini"><input type="checkbox" data-debt-authorize> Confirmo que o destinatário está autorizado a receber os dados.</label><div class="actions"><button type="button" class="btn primary" data-debt-share hidden disabled style="display:none">Compartilhar foto</button><button type="button" class="btn outline" data-debt-save disabled>Salvar imagem</button></div><p class="mini muted">No WhatsApp, envie como foto, não como documento. Se necessário, salve a imagem em Fotos/Galeria e escolha-a em Fotos no WhatsApp.</p><p role="status"></p><img alt="Relatório de inadimplência" style="display:block;width:100%;height:auto;max-height:calc(100dvh - 210px);object-fit:contain;margin:auto"></section>`,true);
 const host=$('#modal-root #debt-image-panel');
 // A lista navegável fica fora da imagem e da exportação para o WhatsApp.
 const list=document.createElement('details');
 list.className='registry-debt-list no-print';
 list.innerHTML='<summary>Consultar cadastro por nome ou lote</summary>'+personList(orderedOwners().map(o=>household(o,peopleContext())),peopleContext());
 list.querySelector('#person-search').id='debt-finder';
 list.querySelector('#person-empty').id='debt-empty';
 host.after(list);
 mountDelinquencyPicture(host,(order,count)=>delinquencyReport(store,todayISO(),{sortMode:order,monthCount:count,lotLookup:id=>ownLots(id).map(l=>l.number)}),{authorized:()=>adminAllowed()&&!collectorScreen&&remoteUser?.id===actor});
}
function receiptButtons(){
 const today=todayISO();
 const buttons=store.payments.filter(p=>p.paid_at.slice(0,7)===receiptMonth&&p.paid_at<=today)
  .map(p=>({p,net:receiptNet(store,p,today)})).filter(item=>item.net>0)
  .map(({p,net})=>`<button class="btn sm light" data-action="paymentreceipt" data-id="${h(p.id)}">Recibo ${h(store.owners.find(o=>o.id===p.owner_id)?.name||'')} · ${h(fmtDate(p.paid_at))} · ${brl(net)}${creditBadge(ownerLedger(store,p.owner_id,today).credit,brl)}</button>`).join('');
 return buttons?`<h3>Recibos de ${h(labelMonth(receiptMonth))} por data de pagamento</h3><div class="actions">${buttons}</div>`:'';
}
function reportsView(){
 const month=h(labelMonth(archivePeriodId||periodId));
 const topics=[['all','Todos'],['cash','Caixa'],['debts','Cobranças'],['closing','Fechamento'],['solar','Energia solar'],['files','Faturas e recibos']];
 // O mês de recebimento e a competência podem mudar sem tirar a pessoa do assunto escolhido.
 const current=typeof document==='undefined'?null:document.querySelector('.report-center [name="report-topic"]:checked')?.value;
 const selected=topics.some(([key])=>key===current)?current:'all';
 const report=(key,label=REPORTS[key])=>`<button type="button" class="btn outline" data-action="adminreport" data-id="${key}">${h(label)}</button>`;
 const group=(topic,id,title,body,wide=false)=>`<section class="card report-group${wide?' report-wide':''}" data-topic="${topic}" aria-labelledby="report-title-${id}">
 <h3 id="report-title-${id}">${title}</h3>${body}</section>`;
 const defaultMonth=invoiceDefaultMonth();
 return `<section class="report-center" aria-labelledby="report-heading">
 <div class="card report-start"><h2 id="report-heading">Central de relatórios</h2>
 <p>${archivePeriodId?'Histórico':'Competência'} · <strong>${month}</strong>. Para mudar o mês, use o seletor no topo.</p>
 <fieldset><legend>O que você quer consultar?</legend>
 <div class="report-topics">${topics.map(([key,title])=>`<label><input type="radio" name="report-topic" value="${key}" ${selected===key?'checked':''}><span>${title}</span></label>`).join('')}</div></fieldset></div>
 <div class="report-menu">
 ${group('cash','cash','Quanto entrou e saiu do caixa?',`
 <p>Escolha as datas no balancete. As contas em aberto mostram a posição de hoje.</p>
 <button type="button" class="btn primary" data-action="finance-report">Balancete financeiro gerencial</button>
 <button type="button" class="btn outline" data-action="finance-section" data-id="queries">Consultas financeiras</button>
 <button type="button" class="btn outline" data-action="finance-section" data-id="receipts">Recebimentos</button>`)}
 ${group('debts','balances','Quem está em atraso?',`
 <p>A imagem inclui apenas atrasos. Confira se o destinatário pode receber dados individuais.</p>
 ${debtImageButton()}${report('overdue')}${report('debts','Abatimentos e saldos por competência')}${report('billing')}`)}
 ${group('debts','person','Qual é o saldo de um responsável?',`
 <label class="field" for="report-owner">Responsável pelo pagamento<select id="report-owner"><option value="">Escolha o nome</option>${orderedOwners().map(o=>`<option value="${h(o.id)}">${h(o.name)}</option>`).join('')}</select></label>
 ${report('statement','Abrir extrato individual')}<p>O extrato reúne todo o histórico. Envie apenas ao responsável autorizado.</p>`)}
 ${group('closing','summary','O que posso mostrar ao grupo?',`
 <p>O resumo coletivo de ${month} não identifica devedores.</p>${report('collective')}
 <label class="field" for="report-identification">Identificação no resumo por lote<select id="report-identification"><option value="lot" ${reportIncludeNames?'':'selected'}>Só o lote</option><option value="name" ${reportIncludeNames?'selected':''}>Lote e nome</option></select></label>
 <p class="report-private">Com nomes, use apenas na conferência administrativa.</p>
 ${report('worksheetMobile','Abrir resumo mensal por lote')}`)}
 ${group('closing','totals','Como conferir o fechamento?',`
 <p>${month} · Planilhas de uso administrativo.</p>
 ${report('worksheetCompact')}${report('worksheet','Planilha completa do mês')}${report('reconciliation','Conferir os totais distribuídos')}
 ${archivePeriodId?'':`<button type="button" class="btn outline" data-action="monthlyreport" data-id="${h(periodId)}">Memória de cálculo e rateios</button>`}`)}
 ${group('closing','costs','Como os custos foram divididos?',`
 <p>Leituras e rateios de ${month}.</p>
 ${report('readings')}${report('energycheck','Energia e iluminação')}${report('watercheck','Água e rateio da bomba')}${report('caretakercheck','Despesas do caseiro')}${report('provisions')}${report('expenses')}`)}
 ${group('solar','solar','Como estão as cotas de energia solar?',`
 <p>A imagem mostra a posição atual por lote, sem nomes. A conferência identifica cada responsável.</p>
 ${solarPhoneButton()}${report('solar')}`)}
 ${group('files','paid','Quais faturas receberam pagamentos?',`
 <p>Confira os pagamentos das faturas de ${month}, mesmo quando o dinheiro entrou em outro mês.</p>
 ${report('receiptsByPeriod')}`)}
 ${group('files','receipts','Quem pagou no mês?',`
 <p>Escolha o mês em que o dinheiro entrou para consultar pagamentos e recibos.</p>
 ${receiptMonthControl()}${report('receipts')}
 <div id="invoice-receipts">${receiptButtons()||'<p>Não há recibos disponíveis neste mês.</p>'}</div>`,true)}
 ${group('files','invoices','Onde estão as faturas e os comprovantes?',`
 <p>Escolha a competência da fatura. Confira o lote antes de enviar cada documento.</p>
 <label class="field" for="invoice-export-month">Competência das faturas<select id="invoice-export-month">${defaultMonth?'':'<option value="" selected disabled>Selecione a competência</option>'}${invoiceExportMonths().map(month=>`<option value="${h(month)}" ${month===defaultMonth?'selected':''}>${h(labelMonth(month))}</option>`).join('')}${DEMO?'':archiveOptions({h,labelMonth})}</select></label>
 ${DEMO?'':`<label class="field" for="invoice-export-group">Lote(s)<select id="invoice-export-group"><option value="">Todos os lotes</option>${lotOptions(orderedOwners().map(o=>ownLots(o.id).map(l=>l.number)),h)}</select></label>`}
 <p id="invoice-export-help">O ZIP contém PDFs individuais. Envie a cada responsável somente a sua fatura.</p>
 <div id="invoice-export-results">${invoiceExportRows(defaultMonth)}</div>`,true)}
 </div>${archivePeriodId?'':'<div data-topic="closing" class="report-readiness">'+readinessView()+'</div>'}</section>`;
}

function settingsView(){const c=store.payment_config?.[0]||{};return `${privateImportView()}<section class="card"><h2>Recebimento por Pix</h2><p class="muted">O Pix Copia e Cola é gerado com o saldo total atualizado, incluindo débitos anteriores e abatendo pagamentos registrados. Verifique a titularidade da chave antes de liberar o pagamento.</p>
 <form id="pix-form"><div class="form-grid">${field('pix_key','Chave Pix do condomínio',c.pix_key||'')}${field('pix_name','Nome do recebedor (até 25 letras)',c.pix_name||'')}${field('pix_city','Cidade do recebedor',c.pix_city||'')}
 <div class="field full"><label><input type="checkbox" name="pix_enabled" ${c.pix_enabled?'checked':''}> Confirmo que a chave pertence ao recebedor correto e autorizo gerar os códigos Pix.</label></div></div><button class="btn primary" type="submit" style="margin-top:17px">Salvar configurações</button></form></section>
 ${latePanel(store.late_fees,{h,fmtDate})}
 <section class="card" id="identidade-pontal"><h2>Identidade visual</h2>
 <p>Consulte as orientações de uso ou baixe as marcas para documentos, avisos e materiais do condomínio.</p>
 <div class="actions"><a class="btn light" href="assets/identidade/Manual_Pontal_da_Serra.pdf" target="_blank" rel="noopener">Manual de identidade visual (PDF)</a><a class="btn outline" href="assets/identidade/Marcas_Pontal_da_Serra.zip" download>Baixar marcas (ZIP)</a></div>
 <details class="icon-archive"><summary>Histórico do ícone</summary><div>
 <figure><img width="72" height="72" src="assets/icon-192-v0314.png" alt="Tucunaré em fundo escuro"><figcaption>Versão inicial</figcaption></figure>
 <figure><img width="72" height="72" src="assets/icon-192-v0399.png" alt="Tucunaré em fundo marfim"><figcaption>1ª revisão</figcaption></figure>
 <figure><img width="72" height="72" src="assets/identidade/pontal-lago.webp" alt="Tucunaré sobre as águas da Serra da Mesa"><figcaption>Abertura</figcaption></figure>
 </div><p>O ícone claro é o padrão desde a versão 0.3.99. O tucunaré sobre o lago é a arte de abertura e pode ser usado como ícone pessoal no iPhone.</p>
 <a class="btn outline" href="lago.html" target="_blank" rel="noopener">Usar o ícone do lago no iPhone</a></details></section>
 <section class="card"><h2>Instalação e atualização</h2><p>Os moradores recebem o endereço do aplicativo e seu convite individual. Podem instalar na tela inicial pelo navegador.</p><div class="actions"><a class="btn light" href="instalar.html" target="_blank" rel="noopener">Abrir guia do morador</a><button class="btn light" data-action="checkupdate">Verificar atualização</button><button class="btn light" data-action="installapp">Instalar aplicativo</button></div></section><section class="card"><h2>Segurança e usuários</h2><p>A visão do condômino funciona com contas individuais do Supabase, vinculadas ao UID do usuário no cadastro. As regras de segurança também são aplicadas no banco de dados, não apenas na interface.</p>
 <p class="note">Não coloque chaves privadas nem tokens de WhatsApp no GitHub. A chave pública do Supabase pode ficar no arquivo config.js; as chaves de serviço devem ser guardadas apenas no Supabase.</p></section>`}
async function loadMemberCard(){
 memberCard=null;memberCardError='';
 if(DEMO){memberCard={full_name:'ASSOCIADO DE EXEMPLO',cpf:'52998224725',birth_date:'1985-06-15',phone:'61911112222',address:{street:'Rua das Águas',number:'25',district:'Centro',city:'Niquelândia',uf:'GO',cep:'76420000'},lots:[{number:'4'},{number:'5'}],number:'PDS-DEMONSTRACAO',relationship:'responsible',issued_on:todayISO()};return;}
 if(!remoteUser||profileRequired||!profileComplete(myProfile)||(accountIsAdmin&&!hasOwnArea))return;
 try{
  const {data,error}=await sb.rpc('pontal_my_member_card');
  if(error)throw Error(['42883','PGRST202'].includes(error.code)?'A carteirinha aguarda a atualização do aplicativo no banco.':error.message);
  if(!data?.verification_token)throw Error('Não foi possível emitir a carteirinha.');
  memberCard={...data,ranch_name:myRanch?.name||''};
  if(data.photo_path){const {data:photo}=await sb.storage.from(PORTRAITS_BUCKET).createSignedUrl(data.photo_path,900);if(photo?.signedUrl)portraitUrls.set(data.photo_path,photo.signedUrl);}
 }catch(error){memberCardError=error.message||'Não foi possível consultar sua carteirinha. Confira a conexão e tente novamente.';}
}
function portalMemberCard(){
 if(!memberCard)return `<section class="card"><h2>Sua carteirinha</h2><p>${h(memberCardError||'Complete seu cadastro com nome completo, CPF, telefone e foto e confira o vínculo com seus lotes para abrir a carteirinha.')}</p><div class="actions"><button class="btn primary" data-action="membercardretry">Tentar novamente</button>${currentOwnerId?'<button class="btn outline" data-action="personalprofile">Meu cadastro</button>':''}</div></section>`;
 return `<div class="member-card-area">${memberCardHtml(memberCard,{h,photoURL:portraitUrls.get(memberCard.photo_path)||'',demo:DEMO})}<div class="member-card-actions actions"><button class="btn primary" data-action="membercardfull">Abrir carteirinha na horizontal</button><button class="btn primary" data-action="membercardcopy">Copiar CPF</button><button class="btn outline" data-action="personalprofile">Atualizar meu cadastro</button></div><p class="member-card-help">Identificação interna da comunidade. O QR Code confirma o número da carteirinha e o cadastro ativo; a consulta não divulga seus dados pessoais.</p></div>`;
}
function drawMemberCardQR(){
 const canvas=$('#member-card-qrcode'),status=$('#member-card-qrcode-status');
 if(!canvas||!memberCard||DEMO)return;
 if(!window.QRCode?.toCanvas){canvas.hidden=true;status.textContent='QR Code indisponível. Atualize o aplicativo.';return;}
 const code=cardVerificationURL(memberCard.verification_token,location.href);
 window.QRCode.toCanvas(canvas,code,{width:112,margin:2,errorCorrectionLevel:'M',color:{dark:'#123d49',light:'#ffffff'}},error=>{if(error){canvas.hidden=true;status.textContent='QR Code indisponível. Tente novamente.';}});
}
async function showFullMemberCard(){
 if(!memberCard)throw Error('Abra sua própria carteirinha.');
 document.getElementById('member-card-viewer')?.remove();
 const view=document.createElement('section');view.id='member-card-viewer';view.className='member-card-viewer';view.setAttribute('role','dialog');view.setAttribute('aria-modal','true');view.setAttribute('aria-label','Carteirinha na horizontal');
 view.innerHTML=`<button class="member-card-exit" data-action="membercardclose" aria-label="Fechar carteirinha">×</button><div class="member-card-landscape">${memberCardHtml(memberCard,{h,photoURL:portraitUrls.get(memberCard.photo_path)||'',demo:DEMO,qrId:'member-card-full-qr'})}</div>`;
 document.body.append(view);document.body.classList.add('card-viewer-open');view.querySelector('button').focus();
 if(!DEMO&&window.QRCode){const canvas=view.querySelector('[data-member-qr]');window.QRCode.toCanvas(canvas,cardVerificationURL(memberCard.verification_token,location.href),{width:180,margin:3},error=>{if(error)view.querySelector('.member-card-qr-status').textContent='QR indisponível';});}
 try{if(view.requestFullscreen){await view.requestFullscreen();await screen.orientation?.lock?.('landscape');}}catch{}
}
async function closeFullMemberCard(){
 const view=document.getElementById('member-card-viewer');if(!view)return;
 if(document.fullscreenElement===view){try{screen.orientation?.unlock?.();await document.exitFullscreen();}catch{}}
 view.remove();document.body.classList.remove('card-viewer-open');document.querySelector('[data-action=membercardfull]')?.focus();
}
const residentShortcutIcon = path => `<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
const residentNavIcons={
  consumo:residentShortcutIcon('<path stroke-width="3" d="M5 20v-5m7 5V9m7 11V3"/>'),
  solar:residentShortcutIcon('<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>'),
  "inicio": "<svg aria-hidden=\"true\" width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.8\"><path d=\"m2 11 10-8 10 8M5 10v11h5v-7h4v7h5V10\"/></svg>",
  "faturas": "<svg aria-hidden=\"true\" width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.8\"><path d=\"M5 3h14v18l-4-2-3 2-3-2-4 2zM9 8h6m-6 4h5\"/></svg>",
  "avisos": "<svg aria-hidden=\"true\" width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.8\"><path d=\"M3 17c2-2 2-3 2-7a7 7 0 0 1 14 0c0 4 0 5 2 7zM9 20q3 3 6 0\"/></svg>",
  "conecta": "<svg aria-hidden=\"true\" width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.8\"><circle cx=\"9\" cy=\"8\" r=\"3.3\"/><path d=\"M2 21v-2a7 7 0 0 1 14 0v2m0-17a4 4 0 0 1 0 8m3 3q3 1 3 6\"/></svg>",
  "mais": "<svg aria-hidden=\"true\" width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.8\"><rect x=\"3\" y=\"3\" width=\"7\" height=\"7\" rx=\"1.7\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"7\" rx=\"1.7\"/><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1.7\"/><rect x=\"14\" y=\"14\" width=\"7\" height=\"7\" rx=\"1.7\"/></svg>",
  "vida": "<svg aria-hidden=\"true\" width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.8\"><circle cx=\"9\" cy=\"8\" r=\"3.3\"/><path d=\"M2 21v-2a7 7 0 0 1 14 0v2m0-17a4 4 0 0 1 0 8m3 3q3 1 3 6\"/></svg>"
};
Object.assign(residentNavIcons,{
 send:residentShortcutIcon('<path d="m21 3-7 18-4-8-8-3zM10 13 21 3"/>'),
 dashboard:residentNavIcons.inicio,cobrancas:residentNavIcons.faturas,mensagens:residentNavIcons.avisos,leituras:residentNavIcons.consumo,
 financeiro:residentShortcutIcon('<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="12" cy="12" r="3"/>'),
 cadastros:residentShortcutIcon('<circle cx="10" cy="8" r="3"/><path d="M3 21v-3a7 7 0 0 1 14 0v3m0-16a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5"/>'),
 relatorios:residentShortcutIcon('<path d="M5 3h10l4 4v14H5zM8 16v-3m4 3V9m4 7v-5"/>'),
 explicacao:residentShortcutIcon('<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 5m0 3h.01"/>'),
 pagamentos:residentShortcutIcon('<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h3"/>'),
 carteirinha:residentShortcutIcon('<rect x="2" y="4" width="20" height="16" rx="2"/><circle cx="8" cy="10" r="2"/><path d="M4 16c2-4 6-4 8 0m2-7h5m-5 4h5"/>')
});
let backSearch=null,modalOrigin=null,pendingModalOrigin=null,mapTarget='';
function sizeControl(){
 return '<button type="button" class="btn outline size-control" data-action="text-size" aria-label="Ajustar tamanho da letra e tema">A+</button>';
}
function residentMenu(items,compact=false){
 const canInvite=role==='owner'&&release0316&&!DEMO&&workingProfile!=='family'&&ownerships.some(o=>o.owner_id===currentOwnerId&&o.can_manage===true);
 return menu(items,{owner:role==='owner',online:!DEMO,person:role==='owner'&&!!currentOwnerId,canInvite,tech:!DEMO&&technicalArea(),compact,prefs:compact?'':themeMenu()+preferenciasDeToque()+(DEMO?'':filmPreferences())});
}
function servicePage(){
 if(restricted(active)&&(DEMO||!technicalArea()))return '<p>Acesso restrito.</p>';
 if(services.includes(active))return '<section id="community-services" class="card"></section>';
 switch(active){
  case 'despesaspagas':return DEMO?'<p class="card">Consulta disponível na conta online.</p>':'<div id="paid-history"></div>';
  case 'vida':return serviceGrid(life);
  case 'mapalotes':return '<section class="card plan-page community-plan-page"><div class="sect"><h2>Mapa dos lotes</h2><button type="button" data-pontal-back class="btn outline">Voltar</button></div><div id="lot-map-view"></div></section>';
  case 'barco':return (trackAccount()?'<pontal-proa></pontal-proa>':'')+'<div id="navigation-plans"></div><div id="gps-panel"></div>';
  case 'profissionais':return '<div id="professional-directory"></div>';
  case 'documentos':return communityView(store.community_items,adminAllowed(),{h,fmtDate});
  case 'guardados':return '<div class="note vault-note">Só você, na administração técnica, pode abrir estas ferramentas. Consultar uma delas não libera o acesso para outros perfis.</div>'+serviceGrid(reserve);
  case 'regiao':return '<pontal-noticias></pontal-noticias>'+regionLinks();
  case 'diretorio':return '<pontal-resident-directory></pontal-resident-directory>'+(DEMO?'<p>O diretório usa dados protegidos e só funciona na conta técnica conectada.</p>':'');
  case 'conecta':return showConecta()?'<pontal-conecta></pontal-conecta>':'<section class="card"><h2>Rede social guardada</h2><p>Publicações, classificados, fotos, enquetes e presença no rancho. A consulta exige a conta técnica conectada.</p></section>';
 }
}
function residentRelationship(owner){
 if(workingProfile==='family')return 'Simulação · Familiar';
 if(workingProfile)return 'Simulação · Morador';
 if(DEMO)return 'Demonstração';
 const user=remoteUser?.id;
 if(!user)return 'Área do morador';
 if(owner.login_user_id===user)return 'Titular';
 const linked=ownerships.find(g=>g.owner_id===owner.id)?.users?.find(p=>p.user_id===user);
 if(linked?.relationship==='owner')return 'Titular';
 if(linked?.relationship==='co_owner')return 'Coproprietário';
 if(linked?.kinship)return 'Familiar';
 return linked?.relationship==='authorized'?'Pessoa autorizada':'Área do morador';
}
function homeNotices(){
 const day=todayISO(),rows=scopedAnnouncements(day);
 const highlights=rows.filter(a=>noticeState(a,day)==='featured');
 const latest=rows.find(a=>noticeState(a,day)==='ordinary');
 return {
  featured:highlights.map(a=>`<section class="card"><b>Aviso em destaque</b><h2>${h(a.title)}</h2><p>${h(a.body)}</p><small>Destaque até ${fmtDate(a.urgent_until)}</small></section>`).join(''),
  summary:latest?`<button class="card resident-notice" data-action="nav" data-id="avisos"><b>${h(latest.title)}</b><span>${h(latest.body.length>100?latest.body.slice(0,100).trimEnd()+'…':latest.body)}</span></button>`:highlights.length?'':'<p class="card">Nenhum aviso no momento.</p>'
 };
}
function portalHome(){
 const o=store.owners.find(x=>x.id===currentOwnerId);
 if(!o)return claimHtml(remoteUser?.email,h);
 const invoices=allOwnerInvoices(o.id),debts=openDebts(o.id);
 const {balance,nextFees}=ownerLedger(store,o.id,todayISO());
 const review=o.opening_balance_reviewed===false||invoices.some(i=>!i.historical&&revising(i.period_id));
 const single=debts.length===1?debts[0]:null;
 const settled=!review&&!debts.length&&!nextFees&&balance===0&&invoices.length>0;
 const hasReceipts=hasOwnerReceipt(o.id);
 const showReceipts=hasReceipts&&!review&&!debts.length&&!nextFees&&balance<=0;
 const now=todayISO();
 const due=debts.filter(row=>row.due_date&&!row.pending).map(row=>row.due_date).sort();
 const late=due.filter(date=>date<now).length,expires=due.filter(date=>date===now).length;
 const badge=!review&&debts.length?(late?`<span class="bill-late">${late>1?late+' em atraso':'Em atraso'}</span>`:
  expires?`<span class="bill-today">${expires>1?expires+' vencem hoje':'Vence hoje'}</span>`:'<span>Em aberto</span>'):'';
 const directInvoice=single?.id&&!single.opening&&!review;
 const title=review?'Em conferência':single?.period?'Fatura de '+labelMonth(single.period):debts.length||balance>0?'Saldo em aberto':balance<0?'Crédito disponível':nextFees?'Ajuste na próxima fatura':settled?'Tudo em dia':'Aguardando a primeira fatura';
 const total=single?.remaining??Math.abs(balance);
 const first=referenceName(o,remoteUser?.id,memberCard?.full_name).trim().split(/\s+/)[0];
 const name=first===first.toLocaleUpperCase('pt-BR')?first.charAt(0)+first.slice(1).toLocaleLowerCase('pt-BR'):first;
 const lots=ownLots(o.id).slice().sort((a,b)=>compareLots(a.number,b.number)).map(l=>l.number);
 const notices=homeNotices();
 const councilCard=reviewHome(reviewQueue(councilReviews,councilAudits),{h,labelMonth});
 return `<header class="resident-cover"><div><b><img src="assets/icon-192.png" alt="">Pontal da Serra</b>${sizeControl()}</div><h1>Olá, ${h(name)}!</h1><div class="resident-map-line"><strong><small class="resident-link-role">${h(residentRelationship(o))} · </small>${lots.length>1?'Lotes':'Lote'} ${h(lots.join(' e ')||'—')}</strong><button class="btn outline" type="button" data-action="nav" data-id="mapalotes">Mapa dos lotes</button></div>${myRanch?.name?`<p>${h(/^rancho(?:\s|$)/i.test(myRanch.name.trim())?myRanch.name.trim():'Rancho '+myRanch.name.trim())}</p>`:''}</header>
 <div class="resident-stack"><button type="button" class="btn outline" data-resume-install data-action="installapp" ${pendingSetup()?'':'hidden'}>Retomar instalação do Pontal</button>${!workingProfile&&accountIsAdmin&&individualMode?'<button class="btn outline area-switch" data-action="myarea">Voltar à administração</button>':''}<div id="home-featured-notices" style="display:contents">${notices.featured}</div>
 ${councilCard}<section class="card resident-invoice"><div class="resident-heading"><h2>${h(title)}</h2>${badge}</div>${!review&&total?`<b class="resident-amount">${brl(total)}</b>`:''}
 ${nextFees&&!review?'<p>'+(nextFees<0?'Crédito de ':'Encargos de ')+brl(Math.abs(nextFees))+' na próxima fatura. Aguarde a emissão.</p>':''}
 ${debts.length>1&&!review?`<p>${debts.length} faturas em aberto. ${late?'A mais antiga venceu em '+h(fmtDate(due[0]))+'.':due[0]&&!expires?'Próximo vencimento em '+h(fmtDate(due[0]))+'.':'Escolha quais deseja consultar.'}</p>`:''}
 ${review?'<p>A administração está conferindo os valores. Consulte o histórico de faturas abaixo.</p>':''}
 ${single?.due_date&&!review&&!expires?`<p>${single.due_date<now?'Venceu em':'Vence em'} ${h(fmtDate(single.due_date))}</p>`:''}
 <button class="btn primary" data-action="${directInvoice?'invoice':'nav'}" data-id="${directInvoice?h(single.id):showReceipts?'pagamentos':'faturas'}">${showReceipts?'Ver pagamentos e recibos':directInvoice?'Ver fatura e Pix':debts.length>1&&!review?'Escolher faturas':'Consultar faturas'}</button></section>
 ${residentMenu(navItems(),true)}
 <div class="card resident-shortcuts"><button data-action="nav" data-id="consumo">${residentNavIcons.consumo}Água e energia</button><button data-action="nav" data-id="solar">${residentNavIcons.solar}Energia solar</button></div>
 ${!showReceipts&&hasReceipts?'<button type="button" class="btn outline" data-action="nav" data-id="pagamentos">Meus pagamentos e recibos</button>':''}
 <button type="button" class="btn outline" data-action="nav" data-id="despesaspagas">Despesas pagas do condomínio</button>
 <section><div class="sect"><h2>Aviso do condomínio</h2><button class="btn light" data-action="nav" data-id="avisos">Ver todos</button></div>
 <div id="home-latest-notice" style="display:contents">${notices.summary}</div></section>
 <div id="home-features"></div>
 ${currentOwnerId&&!DEMO?'<pontal-official-election-link open-only hidden><a class="btn outline" href="eleicoes.html">Abrir votação</a></pontal-official-election-link>':''}</div>`;
}
function allOwnerInvoices(ownerId){return [...ownerInvoices(ownerId),...visibleHistoricalInvoices(store,ownerId).map(i=>({...i,id:'history:'+i.id,historical:true,current_amount:i.original_amount}))].sort((a,b)=>String(b.due_date||'').localeCompare(String(a.due_date||''))||b.period_id.localeCompare(a.period_id));}
const revising=period=>(store.periods||[]).some(p=>p.id===period&&p.revision_open)||revisionPeriods.includes(period);
function openDebts(ownerId=currentOwnerId){
 return selectableDebts(store,ownerId,ownerLedger(store,ownerId,todayISO())).filter(d=>d.historical||!revising(d.period));
}
function invoiceCardAmount(invoice,row){
 if((row?.paid>0||row?.late)&&row.remaining>0&&(invoice.historical||!revising(invoice.period_id)))return {label:'Saldo da fatura',amount:row.remaining};
 return {label:'Última fatura',amount:row?.charged??invoice.current_amount};
}
function invoiceBadge(row,i,isRevising=revising,day=null){
 if(day&&day>todayISO()&&row?.remaining>0&&(i.historical||!isRevising(i.period_id)))
  return '<div class="invoice-status"><span class="pill">Valor para '+h(fmtDate(day))+'</span></div>';
 return !i.historical&&isRevising(i.period_id)?'<div class="invoice-status"><span class="pill yellow">Em retificação</span></div>':invoiceStatus(row,{h,fmtDate,today:todayISO()});
}
function portalInvoices(){
 const id=currentOwnerId;if(!id)return '<div class="note">Conta não vinculada.</div>';
 const ledger=ownerLedger(store,id,todayISO()),debts=openDebts(id);
 const payment=debts.length?`<div class="sect"><h2>Faturas em aberto</h2><span class="pill">Cada fatura é independente</span></div><p>Escolha uma fatura ou selecione várias para pagar juntas por Pix. Faturas antigas continuam em aberto no próprio mês.</p><form id="select-payment-form"><div class="independent-invoices">${debts.map(d=>`<label class="open-invoice"><input type="checkbox" name="debt_id" value="${h(d.id)}" ${debts.length===1?'checked':''}><span><strong class="open-invoice-amount">${brl(d.remaining)}</strong>${competenceHtml(d.period,d.due_date,{h},d.label)}${d.due_date?invoiceStatus(d,{h,fmtDate,today:todayISO()}):''}<small data-due-breakdown>${d.late?'Encargos em aberto · '+brl(d.late.fees_due):''}</small></span></label>`).join('')}</div>${dateChoice()}<output aria-live="polite"></output><p data-unselected></p><button type="submit" class="btn primary" disabled>Gerar Pix</button></form>`
  :ledger.outstanding>0?'<h2>Faturas em retificação</h2>'
  :`<h2 class="invoice-clear"><svg aria-hidden="true" viewBox="0 0 24 24" width="26" height="26"><circle cx="12" cy="12" r="11" fill="#19734e"/><path d="m6.5 12 3.5 3.5 7.5-7.5" fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Nenhuma fatura em aberto</span></h2>`;
 return `${DEMO?'':'<details hidden id="wa-preference-card" class="card no-print"><summary style="cursor:pointer;font-weight:700">Avisos pelo WhatsApp</summary><div id="wa-preference"></div></details>'}<section class="card">${payment}${ledger.nextFees?'<p class="note">Ajuste por atraso na próxima fatura · <b>'+brl(ledger.nextFees)+'</b>. Consulte a origem em Saldos por mês.</p>':''}<div class="actions receipt-jump"><button class="btn outline" data-action="nav" data-id="pagamentos">Pagamentos e recibos</button></div>${creditBadge(ledger.credit,brl)}</section>
 <section class="card"><h2>Histórico de faturas</h2><div class="independent-invoices">${allOwnerInvoices(id).map(i=>{const row=ledger.rows.find(r=>r.id===i.id),lots=i.snapshot?.lot_numbers||ownLots(id).map(l=>l.number);return `<article class="history-invoice ${row?.remaining>0?'invoice-open':'invoice-paid'}"><div><strong>${brl(invoiceCardAmount(i,row).amount)}</strong>${competenceHtml(i.period_id,i.due_date,{h})}${invoiceBadge(row,i)}${lots.length?`<small>${lots.length>1?'Lotes':'Lote'} ${h(groupKey(lots))}${i.historical?' · Histórico importado':''}</small>`:i.historical?'<small>Histórico importado</small>':''}</div><div class="actions"><button class="btn outline" data-action="invoice" data-id="${h(i.id)}">Abrir fatura</button>${row?.settlement_payment_id&&invoiceHasPaidStamp(row,!i.historical&&revising(i.period_id))?`<button class="btn light" data-action="paymentreceipt" data-id="${h(row.settlement_payment_id)}">Ver recibo de quitação</button>`:''}</div></article>`;}).join('')|| (DEMO?'<p>Ainda não há faturas.</p>':'')}</div>${DEMO?'':archivePanel()}</section><details class="card"><summary>Saldos por mês</summary>${ledgerHtml(ledger,{h,brl,residentData:store})}</details>`;
}
function divisorAgua(month){
 const local=store.periods?.find(p=>p.id===month);
 if(local)return local.water_unit_confirmed?local.water_divisor:null;
 const scale=store.waterUnits?.find(p=>p.period_id===month)||collectiveReports.find(r=>r.period_id===month)?.water;
 return scale?.confirmed?scale.divisor:null;
}
function portalConsumption(){
 const id=currentOwnerId;if(!id)return '<div class="note">Conta ainda não vinculada a um condômino.</div>';
 const readings=store.meter_readings.filter(r=>r.owner_id===id).slice().sort((a,b)=>b.period_id.localeCompare(a.period_id));
 const entry=(r,prefix)=>{const prev=r[prefix+'_prev'],curr=r[prefix+'_curr'];
  return isNum(prev)&&isNum(curr)?{prev:num(prev),curr:num(curr),delta:prefix==='water'?num(curr)-num(prev):round(num(curr)-num(prev))}:null};
 const latest=readings[0];
 const energy=latest?entry(latest,'energy'):null,water=latest?entry(latest,'water'):null;
 const month=latest?h(labelMonth(latest.period_id)):'Sem leitura';
 const waterUse=(value,period)=>h(consumoAgua(value,divisorAgua(period)));
 const invoices=allOwnerInvoices(id);
 const published=(store.community_items||[]).filter(c=>c.period_id&&c.published&&c.context!=='solar'&&c.document_kind==='conta_energia'&&c.document_path);
 const readingMonths=new Set(readings.map(r=>r.period_id));
 const otherBills=published.filter(c=>!readingMonths.has(c.period_id)).sort((a,b)=>b.period_id.localeCompare(a.period_id));
 const cards=readings.map(r=>{
  const invoice=invoices.find(i=>i.period_id===r.period_id&&!i.historical)||invoices.find(i=>i.period_id===r.period_id);
  const bills=published.filter(c=>c.period_id===r.period_id);
  const e=entry(r,'energy'),w=entry(r,'water'),scale=divisorAgua(r.period_id);
  return `<section class="reading-group">
   <h3>${h(labelMonth(r.period_id))}</h3>
   <div class="reading-utilities">
    <dl class="reading-detail">
     <dt>Energia elétrica</dt><dd><strong>${e?`${nf(e.delta)} kWh`:'Leitura incompleta'}</strong></dd>
     ${e?`<dt>Leitura anterior e atual</dt><dd>${nf(e.prev)} → ${nf(e.curr)}</dd>`:''}
    </dl>
    <dl class="reading-detail">
     <dt>Água</dt><dd><strong>${w?waterUse(w.delta,r.period_id):'Leitura incompleta'}</strong></dd>
     <dt>Leitura anterior</dt><dd>${h(leituraAgua(r.water_prev,scale))}</dd>
     <dt>Leitura atual</dt><dd>${h(leituraAgua(r.water_curr,scale))}</dd>
    </dl>
   </div>
   <div class="actions reading-links">
    ${invoice?`<button type="button" class="btn outline" data-action="invoice" data-id="${h(invoice.id)}">Ver minha fatura</button>`:''}
    ${bills.map(c=>`<button type="button" class="btn light" data-action="communitydocument" data-id="${h(c.id)}">Conta de energia do condomínio${bills.length>1?' · '+h(c.title):''}</button>`).join('')}
   </div>
  </section>`;
 }).join('');
 return `<div class="note" style="margin-bottom:16px">O consumo é a diferença entre a leitura atual e a anterior.</div>
 <div class="stats reading-utilities"><div class="metric"><small>Energia elétrica • ${month}</small><div class="num">${energy?`${nf(energy.delta)} kWh`:'—'}</div></div><div class="metric"><small>Água • ${month}</small><div class="num">${water?waterUse(water.delta,latest.period_id):'—'}</div></div></div>
 <section class="card"><div class="sect"><h2>Histórico das minhas leituras</h2><span class="pill">Somente meu cadastro</span></div>
 ${cards||'<p class="empty">Nenhuma leitura disponível.</p>'}</section>
 ${otherBills.length?`<section class="card"><h2>Contas de energia do condomínio</h2><p>Meses sem leitura individual disponível.</p><div class="actions reading-links">${otherBills.map(c=>`<button type="button" class="btn light" data-action="communitydocument" data-id="${h(c.id)}">${h(labelMonth(c.period_id))} · ${h(c.title||'Abrir conta')}</button>`).join('')}</div></section>`:''}${!DEMO?'<div id="ronda-resident"></div>':''}`;
}

function portalPayments(){if(!currentOwnerId)return '<p>Conta não vinculada.</p>';return `<section class="card resident-payments"><h2>Meus pagamentos</h2><p>O recibo fica disponível quando a administração registra o pagamento. O comprovante do banco é outro documento.</p>${paymentHistoryHtml(currentOwnerId)}</section><details class="card"><summary>Consultar saldos por mês</summary>${ledgerHtml(ownerLedger(store,currentOwnerId,todayISO()),{h,brl,residentData:store})}</details>`;}
function portalNotices(){
 if(!currentOwnerId)return '<div class="note">Conta não vinculada.</div>';
 return `<section class="card notice-board">${noticeList(scopedAnnouncements())}</section>`;
}
function reviewAttachment(root){
 const input=root.querySelector('#paid-expense-form [name=receipt],#finance-settlement-form [name=receipt]');
 if(!input)return;
 const panel=document.createElement('section');panel.className='note';panel.hidden=true;
 input.closest('label').after(panel);
 input.onchange=()=>{
  const file=input.files[0];panel.replaceChildren();panel.hidden=!file;if(!file)return;
  const share=input.form.id==='paid-expense-form'||input.form.dataset.public==='yes';
  const name=document.createElement('strong');name.textContent=file.name;panel.append(name);
  const audience=document.createElement('p');audience.textContent=share?'Visível aos condôminos. Confira se o documento está correto e sem dados desnecessários.':'Comprovante de entrada para a administração.';
  panel.append(audience);
  if(['image/jpeg','image/png','image/webp'].includes(file.type)){
   const preview=document.createElement('img');preview.alt='Comprovante selecionado';
   preview.style.cssText='display:block;max-width:100%;max-height:16rem;object-fit:contain';
   const url=URL.createObjectURL(file);
   preview.onload=preview.onerror=()=>URL.revokeObjectURL(url);preview.src=url;panel.append(preview);
  }else if(file.type==='application/pdf'){
   const open=document.createElement('button');open.type='button';open.className='btn outline';open.textContent='Conferir PDF';
   open.onclick=()=>{const url=URL.createObjectURL(file);window.open(url,'_blank','noopener,noreferrer');setTimeout(()=>URL.revokeObjectURL(url),90000);};panel.append(open);
  }
  const choose=document.createElement('button');choose.type='button';choose.className='btn light';choose.textContent='Trocar arquivo';choose.onclick=()=>input.click();panel.append(choose);
 };
}
function showModal(title,body,wide=false){const root=$('#modal-root');if(!root)return;
 if(!root.firstChild){
  const focused=document.activeElement;
  modalOrigin=focused===document.body&&pendingModalOrigin?.isConnected?pendingModalOrigin:focused;
 }
 if(root.firstChild){const pages=document.createDocumentFragment();
  const panel=root.querySelector('.modal');
  if(panel)panel.pontalScroll=panel.scrollTop;
  while(root.firstChild)pages.append(root.firstChild);modalTrail.push(pages);}
 root.innerHTML=`<div class="modal-back" id="modal-back"><div class="modal ${wide?'wide':''}" role="dialog" aria-modal="true"><header><h2>${h(title)}</h2>${backArrow}</header>${body}</div></div>`;modalOpen=true;
 const shell=$('#app .shell');if(shell)shell.inert=true;
 trapDialog(root);
 reviewAttachment(root);
 mountMonthlyPdfs(root);
 const print=root.querySelector('[data-action="print"]');
 if(print&&!root.querySelector('[data-action="reportpdf"]')){
  const source=print.closest('.admin-report')||root.querySelector('.council-audit')||root.querySelector('.modal');
  mountDocumentPdf(print,source,title);
 }
 return root.querySelector('.modal');
}
function hideModal(){modalTrail.length=0;const root=$('#modal-root');if(root)root.innerHTML='';modalOpen=false;
 const shell=$('#app .shell');if(shell)shell.inert=false;
 const previous=modalOrigin;modalOrigin=null;
 if(previous?.isConnected)requestAnimationFrame(()=>{
  if(modalOpen||!previous.isConnected||document.querySelector('dialog[open]'))return;
  previous.focus({preventScroll:true});
  if(previous.matches(':focus-visible'))previous.scrollIntoView({block:'nearest',inline:'nearest'});
 });
}
function documentActions(source,title){
 if(!source.querySelector('.pontal-document-mark')){
  const heading=source.querySelector(':scope > header');
  if(heading&&source.classList.contains('modal'))heading.insertAdjacentHTML('afterend',documentBrand);
  else source.insertAdjacentHTML('afterbegin',documentBrand);
 }
 return pdfActions(()=>documentBytes(reportFromElement(source,title)),pdfFilename('Pontal '+title));
}
function mountDocumentPdf(button,source,title){
 const actions=documentActions(source,title);
 button.replaceWith(actions);
 return actions;
}
function appendDocumentPdf(source,title){
 source.append(documentActions(source,title));
}
function mountMonthlyPdfs(root){
 for(const button of root.querySelectorAll('[data-action="printreport"]')){
  const source=button.closest('.monthly-report');
  mountDocumentPdf(button,source,source.querySelector('h2')?.textContent||'Memória de cálculo do mês');
 }
}
function showTableReport(title,report,prefix=''){
 showModal(title,prefix+adminReportHtml(report,{h,brl})+councilStampsHtml(report.council,h),true);
 const modal=$('#modal-root .modal');
 if(!modal||report.blocked)return;
 const button=modal.querySelector('[data-action="reportpdf"]');
 if(!button)return;
 const name=['Pontal',report.filenamePeriod||report.period,report.kind||report.title,
  report.kind==='worksheetMobile'?(report.includeNames?'com nomes':'somente lotes'):''].filter(Boolean).join(' ');
 const actions=pdfActions(()=>documentBytes(report),pdfFilename(name));
 button.replaceWith(actions);
 modal.querySelector('[data-action="print"]')?.remove();
 if(!adminAllowed())modal.querySelectorAll('[data-action="reportxlsx"],[data-action="reportcsv"]').forEach(button=>button.remove());
}
function showOwnerForm(id){const o=store.owners.find(x=>x.id===id)||{id:uuid(),name:'',whatsapp:'',monthly_fee:null,opening_balance:0,login_user_id:''};showModal(id?'Editar cadastro financeiro':'Novo cadastro financeiro',`<p>${id?'Para consultar CPF, telefone e endereço, volte à ficha e toque no nome da pessoa.':'Depois de salvar, gere um convite na ficha. Cada pessoa preenche os próprios dados pessoais no primeiro acesso.'}</p><form id="owner-form"><input name="id" type="hidden" value="${o.id}"><div class="form-grid two">${field('name','Nome preferido nas listas e cobranças',o.name)}${field('whatsapp','WhatsApp (DDD + número)',o.whatsapp||'')}

 ${field('monthly_fee','Taxa padrão (R$; regras por vigência podem prevalecer)',o.monthly_fee??'','number',false,'min="0" step="0.01"')}
 ${field('opening_balance','Saldo anterior manual (R$; deixe em branco se não houver)',o.opening_balance||'','number',false,'step="0.01"')}<div class="field"><label><input type="checkbox" name="active" ${o.active!==false?'checked':''}> Cadastro ativo para novas cobranças</label></div><div class="field full"><label><input type="checkbox" name="opening_balance_reviewed" ${o.opening_balance_reviewed!==false?'checked':''}> Saldo inicial conferido</label><small>${h(o.opening_balance_source||'')}</small></div><details class="field full"><summary>Vínculo técnico da conta</summary>${field('login_user_id','Identificador da conta (opcional)',o.login_user_id||'')}</details>
</div>
 <div class="note alert" style="margin:15px 0">O saldo inicial deve vir de registros conferidos. O acesso do condômino pode ser vinculado com um convite individual, disponível na ficha em Pessoas. </div>
 <div class="actions"><button class="btn primary" type="submit">Salvar condômino</button>${Number(o.opening_balance)>0?`<button class="btn outline" type="button" data-action="openingbreakdown" data-id="${h(o.id)}">Discriminar meses do saldo anterior</button>`:""}<button class="btn outline" type="button" data-action="closemodal">Cancelar</button></div></form>`)}
function showLotForm(id){const l=store.lots.find(x=>x.id===id)||{id:uuid(),number:'',owner_id:store.owners[0]?.id||'',built:false,solar_opt_in:false};showModal(id?'Editar lote':'Cadastrar lote',`<form id="lot-form"><input name="id" type="hidden" value="${l.id}"><div class="form-grid two">${field('number','Número do lote (ex.: 9-A)',l.number)}${field('monthly_fee','Taxa deste lote (R$; vazio = padrão)',l.monthly_fee??'','number',false,'min="0" step="0.01"')}<div class="field"><label>Responsável pela cobrança</label><select name="owner_id">${orderedOwners().map(o=>`<option value="${o.id}" ${o.id===l.owner_id?'selected':''}>${h(o.name)}</option>`).join('')}</select></div>
 <div class="field"><label><input name="built" type="checkbox" ${l.built?'checked':''}> Há construção / rancho no lote</label></div><div class="field"><label><input name="solar_opt_in" type="checkbox" ${l.solar_opt_in?'checked':''}> Participa do investimento solar</label></div></div>
 <p class="formhelp">A taxa segue as regras vigentes do responsável e do lote. Confira o impacto antes de salvar.</p><div class="actions" style="margin-top:15px"><button class="btn primary" type="submit">Salvar lote</button></div></form>`)}
function showNewMonth(){const recommended=store.periods.length?nextYm([...store.periods].sort((a,b)=>b.id.localeCompare(a.id))[0].id):monthToday();showModal('Abrir novo mês',`<form id="newmonth-form"><div class="field"><label>Competência do novo mês</label><input type="month" required name="id" value="${recommended}"></div>
 <p class="note" style="margin-top:14px">O vencimento é no dia 20 do mês seguinte ao consumo. Se o dia 20 cair no sábado ou domingo, a fatura vence na segunda-feira seguinte. As leituras anteriores serão preenchidas com as últimas leituras atuais disponíveis. Nenhum mês anterior será apagado.</p><button type="submit" class="btn primary" style="margin-top:18px">Criar novo mês</button></form>`)}
function showMembers(id){
 if(!adminAllowed())throw Error('Acesso administrativo necessário.');
 const o=store.owners.find(x=>x.id===id);
 if(!o)return;
 const ctx=peopleContext(),group=household(o,ctx);
 const c=activePeriod()?calcMonth(activePeriod()):null;
 const rule=effectiveRule(store.allocation_rules,o.id,periodId);
 const info=c?`<details><summary>Participação em ${h(labelMonth(periodId))}</summary><dl>${Object.entries(CATEGORIES).map(([key,label])=>{
   const weight=c.allocationGroups[key]?.weights?.[o.id]||0;
   return `<div><dt>${h(label)}</dt><dd>${weight>0?weight+' cota(s)':'Não participa'} · ${!rule||rule.settings?.[key]?.mode==='auto'?'Padrão':'Regra individual'}</dd></div>`;
 }).join('')}</dl></details>`:'';
 if(returnToCard('owner',id))return;
 showModal(group.numbers.length?(group.numbers.length>1?'Lotes ':'Lote ')+group.numbers.join(', '):'Cadastro de pessoas',personFile(group,ctx,info));
 const file=$('#modal-root .person-file'),actor=remoteUser?.id;
 if(file&&!DEMO)mountPersonFields(file,{h,fmtDate,
  valid:()=>adminAllowed()&&actor===remoteUser?.id&&(file.isConnected||modalTrail.some(page=>page.contains(file))),
  load:async(owner,user)=>{
   const result=await sb.rpc('pontal_owner_profile',{p_owner:owner,p_user:user});
   if(result.error)throw result.error;
   return result.data;
  }
 });
}

function showLotAccess(id){const l=store.lots.find(x=>x.id===id);if(!l)return;const other=(store.lot_access||[]).filter(x=>x.lot_id===id);
 showModal('Coproprietários do lote '+l.number,`<p class="note">Um lote tem um responsável financeiro principal. Outros condôminos autorizados podem consultar a identificação do lote, mas não veem cobranças de terceiros.</p>
 ${other.map(a=>{const person=store.owners.find(o=>o.id===a.owner_id);return `<div class="balance-row"><span class="owner-identity">${userPortrait(person?.login_user_id)}${h(person?.name||'')}</span><button class="btn sm red" data-action="removelotaccess" data-id="${id}" data-owner="${a.owner_id}">Remover</button></div>`;}).join('')}
 <form id="lotaccess-form"><input type="hidden" name="lot_id" value="${id}"><div class="field" style="margin:12px 0"><label>Acrescentar coproprietário cadastrado</label><select name="owner_id" required><option value="">Escolha a pessoa</option>${store.owners.filter(o=>o.id!==l.owner_id&&!other.some(a=>a.owner_id===o.id)).map(o=>`<option value="${o.id}">${h(o.name)}</option>`).join('')}</select></div><button class="btn primary" type="submit">Adicionar acesso ao lote</button></form>`);
}
function paymentTargetOptions(ownerId){return openDebts(ownerId).map(d=>`<option value="${h(d.id)}">${h(d.period?labelMonth(d.period):d.label)} · ${h(d.due_date?fmtDate(d.due_date):'—')} · ${brl(d.remaining)}</option>`).join('');}
function paymentRequestOptions(ownerId){return '<option value="">Sem solicitação identificada</option>'+[...(store.payment_requests||[])].filter(r=>r.owner_id===ownerId).sort((a,b)=>b.created_at.localeCompare(a.created_at)).map(r=>`<option value="${h(r.id)}">${h(r.code)} · ${brl(r.amount)}</option>`).join('');}
function paymentPeriodOptions(ownerId){
 const months=[...new Set(openDebts(ownerId).map(d=>d.period).filter(validMonth))].sort().reverse();
 return '<option value="">Escolha o mês</option>'+months.map(month=>`<option value="${month}">${h(labelMonth(month))}</option>`).join('');
}
function receiptDistribution(form,amount,ownerId){
 const box=form.querySelector('[data-solar-box]'),check=box.querySelector('#include-solar'),input=box.querySelector('#solar-portion');
 const person=(store.solar_participants||[]).find(p=>p.owner_id===ownerId);
 const stats=person&&solarBalance(person,store.solar_transactions||[]);
 if(box.dataset.owner!==ownerId||!stats||stats.balance<=0){
  check.checked=false;box.dataset.owner=ownerId;input.value='';
 }
 box.hidden=!(stats?.balance>0);
 input.disabled=!check.checked;input.required=check.checked;input.parentElement.hidden=!check.checked;
 if(box.hidden)return {amount:0};
 box.querySelector('strong').textContent='Saldo da cota · '+brl(stats.balance);
 input.max=stats.balance;
 if(!check.checked){input.value='';return {amount:0};}
 if(!input.value&&!input.matches(':focus'))input.value=stats.balance.toFixed(2);
 const part=asMoney(input.value);
 if(!part||part<0||part>stats.balance||!input.validity.valid)throw Error('Informe uma parcela de até '+brl(stats.balance)+'.');
 if(part>=amount)throw Error('Reserve parte do depósito para o condomínio. Para um pagamento só de energia solar, use o controle de Energia solar.');
 return {amount:part,participant:person.id,expected:stats.balance,due:stats.due,left:round(stats.balance-part)};
}
function receiptPreview(form){
 const view=form.querySelector('[data-receipt-preview]'),owner=form.elements.owner_id.value,total=asMoney(form.elements.amount.value);
 if(!view)return;
 view.replaceChildren();
 try{
  const solar=receiptDistribution(form,total,owner);
  if(!owner)return;
  const current=ownerLedger(store,owner,todayISO()).credit;
  if(!(total>0)){view.innerHTML=creditBadge(current,brl);return;}
  const request=(store.payment_requests||[]).find(r=>r.id===form.elements.payment_request_id.value);
  const payment={owner_id:owner,id:form.dataset.entryId||(form.dataset.entryId=uuid()),paid_at:form.elements.paid_at.value||todayISO(),amount:round(total-solar.amount),
   debt_targets:request?request.debt_targets:[...form.elements.debt_targets.selectedOptions].map(x=>x.value)};
  const preview=paymentAllocationPreview(store,payment,todayISO());
  const line=(label,value)=>`<div class="balance-row"><span>${h(label)}</span><b>${brl(value)}</b></div>`;
  view.innerHTML=`<div class="receipt-preview"><strong>Confira o destino de ${brl(total)}</strong>
   ${preview.rows.map(r=>line((r.period?labelMonth(r.period):r.label)+(r.remaining?' · parcial':' · saldo zerado'),r.amount)).join('')}
   ${solar.amount?line('Energia solar · '+(solar.left?'restam '+brl(solar.left):'cota quitada'),solar.amount):''}
   ${line('Crédito deste recebimento',preview.unallocated)}
   ${preview.outstanding?line('Faturas ainda em aberto',preview.outstanding):''}
   ${creditBadge(preview.credit,brl,'Crédito disponível após a baixa')}</div>`;
 }catch(e){view.textContent=e.message;}
}
function updatePaymentReference(form){
 const ownerId=form.elements.owner_id.value;
 const selected=new Set([...form.elements.debt_targets.selectedOptions].map(o=>o.value));
 const months=[...new Set(openDebts(ownerId).filter(d=>selected.has(d.id)&&validMonth(d.period)).map(d=>d.period))].sort();
 const method=form.elements.method.selectedOptions[0]?.textContent||'Pagamento';
 const box=form.querySelector('#payment-specific');
 if(box){
  const request=form.elements.payment_request_id;
  form.querySelector('#payment-request-box').hidden=request.options.length<=1;
  const targets=form.elements.debt_targets;
  box.hidden=!targets.options.length||!!request.value;
  const info=form.querySelector('#payment-info');
  info.textContent=!ownerId?'Escolha o titular para ver as faturas em aberto.':
   request.value?'O recebimento seguirá a seleção do Pix. Confira os dados antes de confirmar.':
   selected.size?(selected.size===1?'Uma fatura selecionada.':'Selecionadas '+selected.size+' faturas.')+' O excedente fica como crédito.':
   targets.options.length?'Sem escolher uma fatura, o valor abate primeiro os débitos mais antigos.':'Nenhuma fatura disponível para seleção. Confira a destinação antes de confirmar.';
 }
 const reference=form.elements.reference,previous=reference.dataset.generated||'';
 const note=previous&&reference.value.startsWith(previous)?reference.value.slice(previous.length).replace(/^ · /,'').trim():reference.value.trim();
 const generated=months.length?method+' referente '+(months.length===1?'competência ':'às competências ')+months.map(m=>m.split('-').reverse().join('/')).join(', '):'';
 reference.value=[generated,note].filter(Boolean).join(' · ');
 reference.dataset.generated=generated;
 receiptPreview(form);
}
async function openWaReceipt(wa){
 assertAdmin();await validateProof(wa.file);assertAdmin();
 if(!wa.payment)return showPaymentForm(wa);
 const {data,error}=await sb.storage.from('payment-proofs').list(wa.payment);
 if(error)throw Error('Não foi possível verificar o anexo. O pagamento já foi registrado.');
 assertAdmin();
 if(!data.some(x=>x.name==='banco')){
  if(!confirm('Concluir o anexo do WhatsApp ao pagamento já registrado?'))return;
  await saveBankProof(sb,wa.payment,wa.file);
 }
 await wa.finish().catch(()=>message('Anexo salvo. Confira o atendimento no WhatsApp.'));
 assertAdmin();showPaymentReceipt(wa.payment);
}
function showPaymentForm(waProof=null){
 const ownerId='';
 assertAdmin();
 showModal('Registrar recebimento',`<form id="payment-form"><div class="form-grid two"><div class="field full"><label for="payment-owner">Titular do recebimento</label><select name="owner_id" id="payment-owner" required><option value="" disabled selected>Escolha o titular</option>${orderedOwners().map(o=>`<option value="${o.id}">${h(o.name)}</option>`).join('')}</select></div>${field('paid_at','Data efetiva do recebimento',todayISO(),'date')}${field('amount','Valor efetivamente recebido (R$)','','number',false,'required min="0.01" step="0.01"')}<div class="field"><label>Forma de pagamento</label><select name="method"><option value="pix">Pix</option><option value="transferencia">Transferência</option><option value="dinheiro">Dinheiro</option><option value="outro">Outro</option></select></div>${field('reference','Descrição / referência','')}${!DEMO&&store.late_fees?.version===2?'<label class="field full">ID da transação Pix (se disponível)<input name="bank_id" maxlength="32" autocomplete="off" autocapitalize="off" spellcheck="false"><small>Use o identificador de 32 caracteres do extrato para impedir o registro do mesmo Pix duas vezes.</small></label>':''}<div class="field full"><label for="payment-period">Competência da fatura</label><select id="payment-period">${paymentPeriodOptions(ownerId)}</select></div><div id="payment-request-box" class="field full" hidden><label for="payment-request">Pix escolhido pelo condômino</label><select name="payment_request_id" id="payment-request">${paymentRequestOptions(ownerId)}</select></div><div class="field full receipt-solar" data-solar-box hidden><label><input type="checkbox" id="include-solar"> Incluir energia solar</label><strong></strong><label hidden>Parcela de energia solar (R$)<input type="number" inputmode="decimal" id="solar-portion" min="0.01" step="0.01" disabled><small>O saldo já vem preenchido. Para pagar só uma parte, altere o valor.</small></label></div><div class="field full"><div id="payment-info" aria-live="polite">Escolha o titular para ver as faturas em aberto.</div>
 <details id="payment-specific" hidden><summary>Escolher faturas específicas</summary><label for="payment-targets">Faturas para a baixa</label><select name="debt_targets" id="payment-targets" multiple size="5">${paymentTargetOptions(ownerId)}</select><small>Ao escolher faturas, só elas recebem o abatimento. Se sobrar valor, ele fica como crédito.</small></details></div><div class="field full" data-receipt-preview aria-live="polite"></div>${DEMO?'':proofField()+'<button hidden type="button" id="clear-bank-proof" class="btn light">Retirar arquivo</button>'}</div><button class="btn primary" type="submit">Confirmar recebimento conferido</button></form>`,true);
 $('#payment-form').addEventListener('input',e=>receiptPreview(e.currentTarget));
 const input=$('#payment-form #bank-proof'),clear=$('#clear-bank-proof');
 if(waProof&&input){
  const form=input.form,box=input.closest('.field'),owner=form.elements.owner_id;
  form.waProof=waProof;
  const match=Array.from(owner.options).some(o=>o.value&&o.value===waProof.owner);
  if(match){owner.value=waProof.owner;owner.dispatchEvent(new Event('change',{bubbles:true}));}
  const note=document.createElement('p');
  note.textContent=(match?'Titular sugerido pelo telefone. Confira e altere se necessário.':'Escolha o titular, mesmo quando outra pessoa pagou.')+' Confira o depósito no extrato.'+(waProof.review?' Após salvar, confira também o pedido na caixa do WhatsApp.':'');
  owner.after(note);
  const label=document.createElement('strong');label.textContent='Comprovante do WhatsApp';
  const caption=document.createElement('p');caption.textContent=waProof.caption||'';caption.style.overflowWrap='anywhere';
  box.replaceChildren(label,caption);
  if(waProof.file.type==='application/pdf'){
   const view=document.createElement('button');view.type='button';view.className='btn light';view.textContent='Ver PDF';
   view.onclick=()=>{assertAdmin();const url=URL.createObjectURL(waProof.file);window.open(url,'_blank','noopener');setTimeout(()=>URL.revokeObjectURL(url),60000);};
   box.append(view);
  }else{
   const image=document.createElement('img');image.alt='Comprovante recebido';image.style.maxWidth='100%';
   const url=URL.createObjectURL(waProof.file);image.onload=image.onerror=()=>URL.revokeObjectURL(url);image.src=url;box.append(image);
  }
 }else if(input&&clear){
  input.onchange=()=>{clear.hidden=!input.files.length;};
  clear.onclick=()=>{input.value='';clear.hidden=true;};
 }
}
function showExpenseForm(){const p=activePeriod();showModal('Lançar despesa ou taxa extra',`<form id="expense-form"><div class="form-grid two"><div class="field full"><label>Descrição clara da cobrança</label><input name="title" placeholder="Ex.: Conserto da porteira / Taxa de manutenção" required maxlength="140"></div>
 <div class="field"><label>Natureza</label><select name="kind"><option value="expense">Despesa extra</option><option value="fee">Taxa extra</option></select></div>
 ${field('amount','Valor total para ratear (R$)','', 'number',false,'required min="0.01" step="0.01"')}
 <div class="field"><label>Quando cobrar?</label><select id="expense-repeat" name="repeat"><option value="once">Uma vez</option><option value="range">Valor mensal durante vários meses</option><option value="installments">Dividir o valor total em parcelas mensais</option></select></div>
 ${field('start_period','Primeiro mês de cobrança',periodId,'month')}
 <div class="field" id="expense-end-wrap" hidden>${field('end_period','Último mês de cobrança',periodId,'month')}</div>
 <div class="field"><label>Quem participa do rateio?</label><select name="scope"><option value="built">Somente titulares com construção</option><option value="all">Todos os titulares</option><option value="lot">Por lote</option><option value="selected">Responsáveis selecionados</option></select></div><div class="field full"><label>Destinatários, para rateio selecionado</label><select name="target_owner_ids" multiple size="4">${orderedOwners().map(o=>`<option value="${o.id}">${h(o.name)}</option>`).join('')}</select></div>
 <div class="field full"><label>Foto ou PDF do comprovante (opcional, até 5 MB)</label><input type="file" name="receipt" accept="image/jpeg,image/png,image/webp,application/pdf"><div class="formhelp">Na versão demonstrativa: fotos de até 350 KB. Com banco online: armazenamento privado.</div></div>
 <div class="field full"><label>Observações</label><textarea name="notes" placeholder="Ex.: despesa aprovada na assembleia de ..."></textarea></div></div>
 <div class="actions" style="margin-top:14px"><button class="btn primary" type="submit">Salvar despesa / taxa</button></div></form>`,true)}
function showPayoutForm(){showModal('Registrar pagamento ao caseiro — férias ou 13º',`<form id="payout-form"><div class="form-grid two">
 <div class="field"><label>Tipo</label><select name="type"><option value="13">Décimo terceiro salário</option><option value="vacation">Férias e adicional de 1/3</option></select></div>
 ${field('paid_at','Data efetiva do pagamento',todayISO(),'date')}
 ${field('amount','Valor pago ao funcionário (R$)','', 'number',false,'required min="0.01" step="0.01"')}
 ${field('period_id','Competência do controle',periodId,'month')}
 <div class="field full"><label>Comprovante do pagamento (foto ou PDF, opcional)</label><input type="file" name="receipt" accept="image/jpeg,image/png,image/webp,application/pdf"></div>
 <div class="field full"><label>Observações</label><textarea name="notes"></textarea></div></div>
 <p class="mini">Valor e data aparecem em Despesas pagas. O comprovante trabalhista fica restrito. Para compartilhar uma cópia sem dados pessoais, anexe-a em Despesas pagas.</p><div class="note">Esta baixa consome a reserva já provisionada. Não será lançada outra cobrança dos condôminos por este mesmo pagamento.</div>
 <button class="btn primary" type="submit" style="margin-top:14px">Registrar pagamento e baixar reserva</button></form>`,true)}

function showNoticeForm(){
 assertAdmin();
 const people=orderedOwners().map(o=>{
  const lots=ownLots(o.id).map(l=>l.number);
  const location=lots.length?(lots.length===1?'Lote ':'Lotes ')+lots.join(' / '):'Sem lote';
  return {id:o.id,name:o.name,lots,label:o.name+' · '+location};
 });
 showModal('Novo aviso',`<form id="notice-form">
  <label class="field">Assunto<input name="title" required></label>
  <label class="field">Mensagem<textarea name="body" rows="4" required></textarea></label>
  <label class="field">Público<select name="audience" id="notice-audience">
   <option value="all">Todos os condôminos</option><option value="selected">Somente selecionados</option>
  </select></label>
  <fieldset id="notice-picker" hidden><legend>Escolha os destinatários</legend>
   <label class="field">Buscar por nome ou lote<input type="search" autocomplete="off"></label>
   <div class="notice-options">${people.map(o=>`<label><input type="checkbox" name="target_owner_ids" value="${h(o.id)}"><span>${h(o.label)}</span></label>`).join('')}</div>
   <p data-no-results hidden>Ninguém encontrado. Tente outro nome ou lote.</p>
  </fieldset>
  <label class="field">Publicar a partir de<input name="publish_on" type="date" min="${todayISO()}" value="${todayISO()}" required></label>
  <label class="field">Destaque até (opcional)<input name="urgent_until" type="date" min="${todayISO()}"></label>
  <details class="notice-extra"><summary>Categoria (opcional)</summary>
  <label class="field">Categoria<select name="category">${['geral','convivência','área de banho','porto','obras','financeiro','emergência'].map(x=>`<option>${x}</option>`).join('')}</select></label>
  </details>
  <div class="note">
   <strong data-audience-summary role="status"></strong>
   <details><summary>Conferir destinatários</summary><ul data-audience-list></ul></details>
   <div data-notice-location role="status"></div>
  </div>
  <button class="btn primary" type="submit">Publicar no mural</button>
 </form>`);
 const form=$('#notice-form'),picker=$('#notice-picker'),search=picker.querySelector('[type=search]');
 const choices=[...picker.querySelectorAll('[type=checkbox]')];
 function update(){
  const all=form.elements.audience.value==='all';
  picker.hidden=picker.disabled=all;
  const targets=all?people:people.filter((_,i)=>choices[i].checked);
  const start=form.elements.publish_on.value,until=form.elements.urgent_until.value,day=todayISO();
  const scheduled=start>day,invalid=!!until&&until<start;
  form.elements.publish_on.min=day;
  form.elements.urgent_until.min=start||day;
  form.elements.urgent_until.setCustomValidity(invalid?'Escolha o mesmo dia da publicação ou uma data posterior.':'');
  form.querySelector('[data-audience-summary]').textContent=all?'Todos os condôminos':targets.length===1?'Somente 1 destinatário':targets.length?'Somente '+targets.length+' destinatários':'Selecione pelo menos um destinatário';
  form.querySelector('[data-audience-list]').innerHTML=targets.map(o=>`<li>${h(o.label)}</li>`).join('');
  form.querySelector('[data-audience-list]').closest('details').hidden=!targets.length;
  form.querySelector('[data-notice-location]').textContent=!start||start<day?'Escolha hoje ou uma data futura.':
   invalid?'O destaque não pode terminar antes da publicação.':
   (scheduled?'Visível a partir de '+fmtDate(start)+' (horário de Brasília). ':'Publicação imediata. ')+
   (until?'Em destaque até '+fmtDate(until)+', inclusive. Depois, só no histórico de Avisos. ':'O aviso fica no mural até ser excluído. ')+
   'Sem envio pelo WhatsApp.';
  const submit=form.querySelector('[type=submit]');
  submit.disabled=(!all&&!targets.length)||!start||start<day||invalid;
  const action=scheduled?'Agendar':'Publicar';
  submit.textContent=action+(all?' para todos':targets.length===1?' para 1 destinatário':targets.length?' para '+targets.length+' destinatários':' no mural');
  form.querySelector('.notice-extra summary').textContent=form.elements.category.value==='geral'?'Categoria (opcional)':'Categoria · '+form.elements.category.value;
 }
 search.oninput=()=>{
  choices.forEach((input,i)=>{input.parentElement.hidden=!matchesRecipient(people[i],search.value);});
  picker.querySelector('[data-no-results]').hidden=choices.some(input=>!input.parentElement.hidden);
 };
 search.onkeydown=e=>{if(e.key==='Enter')e.preventDefault();};
 form.addEventListener('change',update);
 form.addEventListener('input',e=>{if(e.target.type==='date')update();});
 update();
}

// BR Code estático com valor definido, padrão EMV/Pix e CRC-16/CCITT-FALSE.
// Pix emitido localmente: não confirma recebimento, nem gera cobrança dinâmica registrada no banco.
function tlv(id,v){return id+String(new TextEncoder().encode(v).length).padStart(2,'0')+v}
function ascii(s,lim){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9 .-]/g,'').trim().toUpperCase().slice(0,lim)}
function pixCode(value,reference="***"){const c=store.payment_config?.[0]||{};if(!c.pix_enabled||!c.pix_key?.trim()||!c.pix_name?.trim()||!c.pix_city?.trim()||num(value)<=0)return '';
 const key=c.pix_key.trim(),me=tlv('00','br.gov.bcb.pix')+tlv('01',key);
 let payload=tlv('00','01')+tlv('01','11')+tlv('26',me)+tlv('52','0000')+tlv('53','986')+tlv('54',num(value).toFixed(2))+tlv('58','BR')+tlv('59',ascii(c.pix_name,25))+tlv('60',ascii(c.pix_city,15))+tlv('62',tlv('05',/^[A-Za-z0-9]{1,25}$/.test(reference)?reference:'***'))+'6304';
 let crc=0xFFFF;const bytes=new TextEncoder().encode(payload);for(const byte of bytes){crc^=byte<<8;for(let i=0;i<8;i++)crc=crc&0x8000?((crc<<1)^0x1021)&0xFFFF:(crc<<1)&0xFFFF}
 return payload+crc.toString(16).toUpperCase().padStart(4,'0');
}
function invoiceRecord(id,source=store){return id.startsWith('history:')?visibleHistoricalInvoices(source).find(x=>x.id===id.slice(8)):source.invoices.find(x=>x.id===id);}
function invoiceHtml(i,historical=false,context=null){
 const source=context?.data||store,isRevising=context?.isRevising||revising;
 const o=source.owners.find(x=>x.id===i.owner_id);if(!o)return '<p>Condômino não encontrado.</p>';
 const id=historical?'history:'+i.id:i.id,ledger=context?.ledger||ownerLedger(source,o.id,todayISO()),row=ledger.rows.find(r=>r.id===id),remaining=Math.max(0,row?.remaining??Number(historical?i.remaining_amount:i.current_amount)),original=historical?i.original_amount:i.current_amount;
 return `<div class="bill" id="fatura-impressao"${historical?' data-invoice-historical':''}><div class="bill-head"><div>${documentMark}<small>ASSOCIAÇÃO DOS CONDÔMINOS · SERRA DA MESA</small><p class="bill-community-address">${h(PONTAL_ADDRESS)}</p><div>Fatura individual</div>${invoiceBadge(row,{...i,historical},isRevising,context?.day)}</div><div>${competenceHtml(i.period_id,i.due_date,{h})}</div></div><div class="bill-body">${ledger.credit?`<p class="note available-credit">Crédito disponível no condomínio em ${fmtDate(todayISO())} · ${brl(ledger.credit)}</p>`:''}${!historical&&isRevising(i.period_id)?'<p class="note alert">Fatura em retificação. Aguarde o novo fechamento para pagar esta competência.</p>':''}
 ${i.snapshot?.manual_billing&&!i.snapshot.manual_billing.consolidated_columns?`<p class="note">Valores lançados manualmente por <strong>${h(i.snapshot.manual_billing.author_label||'Administração')}</strong>.${i.snapshot.revised_at?' Fatura retificada em '+h(fmtDate(i.snapshot.revised_at))+'.':''}</p>`:''}<div class="bill-grid"><div><small>Responsável pela cobrança</small><h3>${h(i.snapshot?.owner_name||o.name)}</h3><p>Lote(s): ${h((i.snapshot?.lot_numbers||ownLots(o.id).map(l=>l.number)).join(', '))}</p></div><div><small>Identificação</small><p>${h(id)}</p></div></div>${historical?'<p class="note">Histórico transcrito da planilha consolidada. Os valores não foram recalculados.</p>':''}<div class="table-wrap"><table><thead><tr><th>Descrição</th><th class="right">Valor</th></tr></thead><tbody>${(i.items||[]).filter(x=>num(x.amount)!==0).map(it=>`<tr><td><b>${h(it.label)}</b><small>${h(detalheLeitura(it))}</small>${!DEMO&&['energy','water'].includes(it.code)?`<button class="btn sm outline no-print" data-action="invoice-photo" data-id="${h(id)}" data-kind="${it.code}">Foto do medidor</button>`:''}</td><td class="amount">${brl(it.amount)}</td></tr>`).join('')}</tbody></table></div><div class="balance-row"><span>Valor original desta fatura</span><strong>${brl(original)}</strong></div>${row?.deferred?'<div class="balance-row"><span>Centavos transferidos para a próxima fatura</span><strong>'+brl(-row.deferred)+'</strong></div>':''}${row?.transferred?'<p class="note">Recebimento aplicado ao principal. Encargos separados para faturamento · '+brl(row.late.forwarded)+'. '+(row.unbilled?'A lançar · '+brl(row.unbilled)+'.':'Já considerados em fatura posterior.')+'</p>':''}${row?.late&&(!row.transferred||row.late.total)?chargeLines(row.late).map(([label,value])=>'<div class="balance-row"><span>'+h(label)+'</span><strong>'+brl(value)+'</strong></div>').join('')+'<p class="note">'+h(lateNote(row.late))+'</p>':''}<div class="balance-row"><span>Abatimentos desta fatura</span><strong>${brl(row?.paid||0)}</strong></div><div class="bill-total"><div><small>Saldo desta fatura</small>${competenceHtml(i.period_id,i.due_date,{h})}</div><strong class="big">${brl(remaining)}</strong></div>${!historical&&num(i.previous_balance_at_issue)!==0?`<details><summary>Informação histórica da emissão anterior</summary><p>Na emissão original foi apresentado saldo anterior de ${brl(i.previous_balance_at_issue)}. Esse valor permanece apenas como registro histórico e é consultado nas faturas próprias, sem nova cobrança nesta fatura.</p></details>`:''}<p class="foot">${context?.day&&!row?.paid_date?'Valor para '+h(fmtDate(context.day))+'. Eventual diferença será ajustada pela data e pelo valor recebidos. ':''}Gerar Pix não confirma recebimento. A administração registra o pagamento após conferir o extrato bancário.</p><div data-invoice-pix hidden></div></div></div>`;
}
async function openBillPhoto(id,kind,button){
 if(!['water','energy'].includes(kind))return;
 const i=invoiceRecord(id);if(!i||(role==='owner'&&i.owner_id!==currentOwnerId))throw Error('Fatura indisponível.');
 const lots=i.snapshot?.lot_numbers||ownLots(i.owner_id).map(l=>l.number);
 await showInvoicePhotos(button,sb,i.period_id,lots,kind);
}
function compareInvoice(i,historical){
 const month=prevYm(i.period_id);
 const previous=allOwnerInvoices(i.owner_id).find(r=>r.period_id===month);
 if(!previous)return '<p>Sem fatura do mês anterior para comparação.</p>';
 const difference=round(Number(historical?i.original_amount:i.current_amount)-Number(previous.current_amount));
 const amounts=items=>{
  const map=new Map();
  for(const item of items||[]){
   const key=item.code||item.label;
   const entry=map.get(key)||{label:item.label,value:0};
   entry.value=round(entry.value+num(item.amount));map.set(key,entry);
  }
  return map;
 };
 const now=amounts(i.items),before=amounts(previous.items);
 const currentTotal=Number(historical?i.original_amount:i.current_amount),previousTotal=Number(previous.current_amount);
 const complete=(map,total)=>map.size>0&&Math.abs([...map.values()].reduce((n,r)=>n+r.value,0)-total)<0.01;
 const knownNow=complete(now,currentTotal),knownBefore=complete(before,previousTotal);
 const rows=[...new Set([...now.keys(),...before.keys()])].map(key=>{
  const cur=now.get(key)?.value??(knownNow?0:null),prev=before.get(key)?.value??(knownBefore?0:null);
  return {key,name:now.get(key)?.label||before.get(key)?.label,cur,prev,delta:cur!=null&&prev!=null?round(cur-prev):null};
 }).filter(r=>r.delta!==0).sort((a,b)=>Math.abs(b.delta||0)-Math.abs(a.delta||0));
 const value=v=>v==null?'Sem detalhe':brl(v);
 const cause=rows.find(r=>r.delta>0)??rows.find(r=>r.delta!=null);
 const reading=i.snapshot?.readings||store.meter_readings.find(r=>r.period_id===i.period_id&&r.owner_id===i.owner_id);
 const photo=cause&&!historical&&!DEMO&&now.has(cause.key)&&['water','energy'].includes(cause.key);
 const detail=cause&&now.has(cause.key)&&(reading||reportFor(i.period_id));
 return `<details class="card no-print"><summary>O que mudou na minha fatura?</summary>
 <p>${difference?'O valor emitido '+(difference>0?'aumentou ':'diminuiu ')+brl(Math.abs(difference)):'O valor emitido ficou igual'} em relação a ${h(labelMonth(month))}.</p>
 ${cause?`<div class="note"><strong>${cause.delta>0?'Maior aumento':'Maior redução'} · ${h(cause.name)} · ${brl(Math.abs(cause.delta))}</strong>
 <p>${h(labelMonth(i.period_id))}</p>
 ${detail?'<button type="button" class="btn outline" data-action="bill-breakdown">Ver leituras e rateio do mês</button>':''}
 ${photo?`<button type="button" class="btn outline" data-action="invoice-photo" data-id="${h(i.id)}" data-kind="${cause.key}">Foto do medidor de ${cause.key==='water'?'água':'energia'}</button>`:''}</div>`:''}
 ${!knownBefore||!knownNow?'<p>O histórico disponível permite comparar os totais. As rubricas sem valor individualizado aparecem como “Sem detalhe”.</p>':''}
 ${rows.length?`<div class="table-wrap"><table><thead><tr><th>Rubrica</th><th>${h(labelMonth(month))}</th><th>${h(labelMonth(i.period_id))}</th><th>Variação</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${h(r.name)}</td><td>${value(r.prev)}</td><td>${value(r.cur)}</td><td>${value(r.delta)}</td></tr>`).join('')}</tbody></table></div>`:''}</details>`;
}
function invoiceReadings(i){
 const reading=i.snapshot?.readings||store.meter_readings.find(r=>r.period_id===i.period_id&&r.owner_id===i.owner_id);
 const divisor=divisorAgua(i.period_id);
 const report=reportFor(i.period_id);
 if(!reading&&!report)return '';
 return `<details class="card no-print" data-bill-details><summary>Leituras e rateios · ${h(labelMonth(i.period_id))}</summary>${reading?`<p>Água · anterior ${leituraAgua(reading.water_prev,divisor)} → atual ${leituraAgua(reading.water_curr,divisor)}</p><p>Energia · anterior ${isNum(reading.energy_prev)?nf(reading.energy_prev)+' kWh':'—'} → atual ${isNum(reading.energy_curr)?nf(reading.energy_curr)+' kWh':'—'}</p>`:''}${report?reportMarkup(report,i.owner_id):''}</details>`;
}
function showInvoice(id){const i=invoiceRecord(id);if(!i)return message('Fatura não encontrada');if(role==='owner'&&i.owner_id!==currentOwnerId)throw Error('Acesso não autorizado');const pdf=`<div class="actions no-print invoice-delivery"><button class="btn outline" data-action="printinvoice" data-id="${h(id)}">${adminAllowed()?'Enviar ou baixar fatura':'Baixar PDF da fatura'}</button></div>`;
 showModal('Fatura individual',invoiceAction(i,id)+(adminAllowed()?pdf:'')+invoiceHtml(i,id.startsWith('history:'))+(adminAllowed()?'':pdf)+(role==='owner'?`<button class="btn outline no-print" data-action="understand-bill" data-id="${h(id)}">Entenda sua fatura</button>`:'')+invoiceReadings(i)+compareInvoice(i,id.startsWith('history:')),true);}
// Mesma solicitação, valor e código Pix para a tela de pagamento e o PDF individual.
async function requestPix(ownerId,selection){
 if(!pixCode(selection.amount))throw Error('A administração precisa configurar a chave Pix antes de gerar o pagamento.');
 let reference='DEMONSTRACAO';
 if(!DEMO){
  const terms=store.late_fees;
  const payOn=selection.payOn||todayISO(),dated=terms?.version===2&&(terms.enabled||terms.scheduled);
  if((terms?.enabled||dated)&&(terms.today!==todayISO()||payOn<terms.today||selection.lines.some(l=>l.late&&l.late.as_of!==payOn)))
   throw Error('A data mudou. Atualize as faturas para conferir o saldo de hoje.');
  if(terms?.enabled&&terms.sync==='failed'&&selection.lines.some(l=>l.late))
   throw Error('IPCA em conferência. Aguarde a administração antes de gerar o Pix em atraso.');
  const lines=terms?.enabled||dated?selection.lines.map(l=>({...l,as_of:terms.today,pay_on:payOn,terms_version:terms.version})):selection.lines;
  const {data,error}=await sb.rpc('pontal_create_payment_request',{p_owner:ownerId,p_targets:selection.targets,p_amount:selection.amount,p_lines:lines});
  if(error)throw Error(error.message);
  reference=data?.code;
  if(!/^[A-Za-z0-9]{1,25}$/.test(reference||''))throw Error('Não foi possível identificar a solicitação Pix. Tente novamente.');
 }
 return {code:pixCode(selection.amount,reference),reference};
}
function invoiceExportMonths(){
 return [...new Set([...store.invoices,...visibleHistoricalInvoices(store)].map(i=>i.period_id).filter(validMonth))].sort().reverse();
}
function invoiceDefaultMonth(){
 const months=invoiceExportMonths(),chosen=archivePeriodId||periodId;
 return months.includes(chosen)?chosen:archivePeriodId?'':months[0]||'';
}
function invoiceExportCandidates(month){
 const historical=visibleHistoricalInvoices(store).filter(i=>i.period_id===month).map(i=>({...i,id:'history:'+i.id,historical:true}));
 return [...monthlyInvoices(month).map(i=>({...i,historical:false})),...historical].sort(compareOwnerRows);
}
function invoiceExportRows(month,group=''){
 const candidates=(month?invoiceExportCandidates(month):[]).filter(i=>!group||groupKey(i.snapshot?.lot_numbers||ownLots(i.owner_id).map(l=>l.number))===group),open=new Map();
 for(const {owner_id} of candidates)if(!open.has(owner_id))open.set(owner_id,new Set(openDebts(owner_id).map(d=>d.id)));
 const count=candidates.filter(i=>open.get(i.owner_id)?.has(i.id)).length;
 return `${group?'':`<div class="actions"><button class="btn primary" data-action="invoicepack" data-id="${h(month)}" ${count?'':'disabled'}>Baixar faturas em aberto (ZIP)${count?' · '+count:''}</button> <button class="btn outline" data-action="invoiceemail" data-id="${h(month)}" ${count?'':'disabled'}>Faturas por e-mail</button></div>`}<div class="table-wrap"><table><thead><tr><th>Responsável</th><th>Lote(s)</th><th>Fatura</th></tr></thead><tbody>${candidates.map(i=>{
  const owner=store.owners.find(o=>o.id===i.owner_id),row=ownerLedger(store,i.owner_id,todayISO()).rows.find(r=>r.id===i.id);
  return `<tr><td>${h(i.snapshot?.owner_name||owner?.name||'Cadastro histórico')}</td><td>${h((i.snapshot?.lot_numbers||ownLots(i.owner_id).map(l=>l.number)).join(' / ')||'—')}</td><td>${invoiceBadge(row,i)}<button class="btn sm light" data-action="invoice" data-id="${h(i.id)}">Abrir fatura</button> ${open.get(i.owner_id)?.has(i.id)?`<button class="btn sm outline" data-action="paydebt" data-id="${h(i.id)}" data-owner="${h(i.owner_id)}">Pix Copia e Cola</button>`:''}</td></tr>`;
 }).join('')||'<tr><td colspan="3">Sem faturas emitidas nesta competência.</td></tr>'}</tbody></table></div>`;
}
const cleanInvoiceText=e=>e?.textContent?.replace(/\s+/g,' ').trim()||'';
async function pdfInvoiceData(bill,invoice,pix,context=null){
 const historical=bill.hasAttribute('data-invoice-historical');
 const id=historical?'history:'+invoice.id:invoice.id;
 const row=(context?.ledger||ownerLedger(store,invoice.owner_id,todayISO())).rows.find(r=>r.id===id);
 const paid=invoiceHasPaidStamp(row,!historical&&(context?.isRevising||revising)(invoice.period_id));
 const {data,error}=DEMO?{data:[]}:await sb.rpc('pontal_invoice_document_details',{
  p_owner:invoice.owner_id,p_payment:paid?row.settlement_payment_id||null:null
 });
 if(error)throw Error('Não foi possível conferir a identificação da fatura. Tente novamente.');
 const details=data?.[0]||{};
 const ranch=details.ranch?.trim();
 const [month,year]=competenceText(invoice.period_id).split(' de ');
 const due=dueParts(invoice.due_date);
 const query=q=>cleanInvoiceText(bill.querySelector(q));
 const all=q=>[...bill.querySelectorAll(q)];
 return {address:query('.bill-community-address'),month,year,
  due:due?`${due.day} de ${due.month.toLocaleLowerCase('pt-BR')} de ${due.year}`:'',
  ranch:ranch&&(/^rancho(?:\s|$)/i.test(ranch)?ranch:'Rancho '+ranch),
  settlement:paid?{date:fmtDate(row.paid_date),signer:details.signer,ink:details.ink,receiptId:details.receipt_id}:null,
  issuedAt:details.issued_at?new Date(details.issued_at):new Date(),
  status:all('.bill-head .invoice-status > *').map(cleanInvoiceText).join(' · '),owner:query('.bill-grid h3'),
  lots:query('.bill-grid > div:first-child p'),identifier:'Identificação: '+query('.bill-grid > div:last-child p'),
  notes:all('.bill-body > .note').map(cleanInvoiceText),
  items:all('.bill tbody tr').map(tr=>({label:cleanInvoiceText(tr.querySelector('b')),detail:cleanInvoiceText(tr.querySelector('small')),amount:cleanInvoiceText(tr.lastElementChild)})),
  totals:[...all('.bill-body > .balance-row').map(r=>({label:cleanInvoiceText(r.firstElementChild),amount:cleanInvoiceText(r.lastElementChild)})),
    {label:'Saldo desta fatura',amount:query('.bill-total .big')}],
  history:all('.bill-body > details p').map(cleanInvoiceText),foot:query('.bill .foot'),pix};
}
async function prepareInvoicePDF(bill,invoice,pix,context=null){
 const lots=invoice.snapshot?.lot_numbers||ownLots(invoice.owner_id).map(l=>l.number);
 const matrix=pix?window.QRCode.create(pix.code,{errorCorrectionLevel:'M'}).modules:undefined;
 return {filename:invoicePdfFilename(invoice.period_id,lots),data:makeInvoicePdf(await pdfInvoiceData(bill,invoice,pix,context),{matrix})};
}
function browserDownload(blob,name){
 const url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
async function invoicePaymentDetails(invoice,id,debt,day=todayISO()){
 if(!debt)return null;
 const payer=store.owners.find(o=>o.id===invoice.owner_id);
 if(!payer||payer.opening_balance_reviewed===false)throw Error('O saldo está em conferência. Aguarde a administração antes de emitir uma fatura com Pix.');
 if(!window.QRCode?.create)throw Error('O QR Code não carregou. Atualize o aplicativo e tente de novo.');
 const selection=selectedPayment([debt],[id]);selection.payOn=day;
 const {code,reference}=await requestPix(invoice.owner_id,selection);
 return {code,reference:'Identificação: '+reference,amount:brl(selection.amount)+' · somente esta fatura',note:quoteNote(selection)};
}
function billForExport(invoice,historical,context=null){
 const t=document.createElement('template');t.innerHTML=invoiceHtml(invoice,historical,context);const bill=t.content.querySelector('.bill');
 if(!bill)throw Error('Fatura indisponível. Confira o cadastro antes de emitir.');
 return bill;
}
async function printInvoice(id,button){
 const modal=button.closest('[role="dialog"]'),historical=id.startsWith('history:');
 if(!modal?.isConnected)return;
 const day=readPayOn(modal),dateField=modal.querySelector('[data-pay-on]');
 if(dateField)dateField.disabled=true;
 const original=button.textContent,actor=remoteUser?.id,access=role,ownerId=currentOwnerId;
 const sameViewer=()=>modal.isConnected&&!collectorScreen&&!registrationGate&&role===access&&currentOwnerId===ownerId&&(DEMO||remoteUser?.id===actor);
 button.textContent='Conferindo saldo…';
 modal.querySelector('[data-invoice-pdf-actions]')?.remove();
 try{
  if(!DEMO){
   if(!navigator.onLine)throw Error('Conecte-se à internet para conferir o saldo antes de emitir.');
   const ok=await load();if(ok===false||!sameViewer())return;
  }
  const invoice=invoiceRecord(id);
  if(!invoice||collectorScreen||!(role==='admin'||role==='owner'&&accessibleOwners().some(o=>o.id===invoice.owner_id)))throw Error('Fatura indisponível. Reabra a fatura para conferir.');
  const context=quoteContext(invoice.owner_id,day);
  const bill=billForExport(invoice,historical,context);
  const pix=await invoicePaymentDetails(invoice,id,quotedDebts(invoice.owner_id,day).find(d=>d.id===id),day);
  if(!sameViewer())return;
  const {filename,data}=await prepareInvoicePDF(bill,invoice,pix,context);
  if(!sameViewer())return;
  modal.querySelector('.bill').replaceWith(bill);
  if(adminAllowed()){
   const name=invoice.snapshot?.owner_name||store.owners.find(o=>o.id===invoice.owner_id)?.name;
   const lots=invoice.snapshot?.lot_numbers||ownLots(invoice.owner_id).map(l=>l.number);
   const info=document.createElement('p');
   const amount=historical?invoice.original_amount:invoice.current_amount;
   info.textContent=[name,lots.length?'Lote(s) '+lots.join(' / '):'',labelMonth(invoice.period_id),isNum(amount)?'Valor emitido de '+brl(amount):''].filter(Boolean).join(' · ')+'. '+billingHint(store.owners.find(o=>o.id===invoice.owner_id));
   const actions=pdfActions(()=>data,filename,{shareLabel:'Enviar fatura'});
   actions.dataset.invoicePdfActions='';
   if(dateField){button.after(actions);actions.prepend(info);}
   else button.replaceWith(info,actions);
   actions.querySelector('button').focus();
   return;
  }
  const actions=pdfActions(()=>data,filename);
  actions.dataset.invoicePdfActions='';
  button.after(actions);
  if(!/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)&&navigator.maxTouchPoints<2)actions.querySelector('a[download]').click();
  message('PDF de uma página pronto para baixar ou imprimir.');
 }finally{if(dateField)dateField.disabled=false;if(button.isConnected)button.textContent=original;}
}
async function downloadInvoicePack(month,button){
 assertAdmin();
 const suffix=invoicePeriodFileTag(month);
 const label=button.textContent;
 try{
  if(!DEMO){
   if(!navigator.onLine)throw Error('Conecte-se à internet para conferir os saldos antes de emitir.');
   const ok=await load();if(ok===false)return;
   assertAdmin();
  }
  const byOwner=new Map(),pending=[];
  for(const entry of invoiceExportCandidates(month)){
   if(!byOwner.has(entry.owner_id))byOwner.set(entry.owner_id,new Map(openDebts(entry.owner_id).map(d=>[d.id,d])));
   const debt=byOwner.get(entry.owner_id).get(entry.id);if(!debt)continue;
   const invoice=invoiceRecord(entry.id);if(invoice)pending.push({id:entry.id,invoice,debt,historical:entry.historical});
  }
  if(!pending.length)throw Error('Não há faturas em aberto para emitir nesta competência.');
  const files=[];
  for(const [k,entry] of pending.entries()){
   button.textContent=`Gerando ${k+1} de ${pending.length}…`;
   if(!button.isConnected)return;
   const {id,invoice,debt,historical}=entry;
   const bill=billForExport(invoice,historical);
   try{files.push(await prepareInvoicePDF(bill,invoice,await invoicePaymentDetails(invoice,id,debt)));}
   catch(error){throw Error('Não foi possível emitir todas as faturas. Confira '+(invoice.snapshot?.owner_name||store.owners.find(o=>o.id===invoice.owner_id)?.name||'o cadastro')+': '+error.message);}
  }
  browserDownload(zipInvoiceFiles(files),'Faturas_Em_Aberto_'+suffix+'.zip');
  message(files.length+' '+(files.length===1?'fatura separada incluída':'faturas separadas incluídas')+' no ZIP.');
 }finally{if(button.isConnected)button.textContent=label;}
}
let invoiceMailSession=null,invoiceMailPlan=null;
const recentInvoiceMail=new Set();
const INVOICE_MAIL_ID='pontal_gmail_oauth_client';
function emailPlanRows(month){
 const out=[], byOwner=new Map();
 for(const entry of invoiceExportCandidates(month)){
  const owner=store.owners.find(o=>o.id===entry.owner_id);
  if(!owner)continue;
  if(!byOwner.has(owner.id))byOwner.set(owner.id,new Map(openDebts(owner.id).map(d=>[d.id,d])));
  const debt=byOwner.get(owner.id).get(entry.id);
  const invoice=debt&&invoiceRecord(entry.id);if(!invoice)continue;
  const recipient=DEMO?{reason:'Modo demonstração: nenhum e-mail é enviado'}:invoiceEmailRecipient(owner,accessOverview.find(a=>a.owner_id===owner.id));
  const lots=invoice.snapshot?.lot_numbers||ownLots(owner.id).map(l=>l.number);
  const filename=invoicePdfFilename(invoice.period_id,lots);
  const name=invoice.snapshot?.owner_name||owner.name, stamp=JSON.stringify([entry.id,recipient.email,debt.remaining,filename,invoice.due_date,invoice.items,invoice.snapshot?.revised_at]);
  out.push({id:entry.id,invoice,historical:entry.historical,debt,name,lots,filename,...recipient,stamp});
 }
 return out;
}
function getInvoiceMailId(){try{return localStorage.getItem(INVOICE_MAIL_ID)||'';}catch{return '';}}
function renderInvoiceMail(plan){
 const ready=plan.rows.filter(r=>r.email),missing=plan.rows.filter(r=>!r.email);
 const flags=plan.selected;
 const sender=invoiceMailSession?.expires>Date.now()?invoiceMailSession.email:'';
 const active = plan.prepared?.length;
 const prev = plan.sample||plan.prepared?.[0]||ready.find(x=>flags.has(x.id))||ready[0];
 const length=ready.filter(x=>flags.has(x.id)).length;
 showModal('Faturas por e-mail',`<p><strong>${h(labelMonth(plan.month))}</strong> · Uma mensagem por responsável e apenas o PDF da própria fatura. Ninguém recebe a lista nem o ZIP.</p>
 <p>${ready.length} com e-mail confirmado · ${missing.length} sem destinatário confirmado.</p>
 ${ready.length?`<div class="table-wrap"><table><thead><tr><th>Incluir</th><th>Responsável e e-mail</th><th>Anexo / saldo</th></tr></thead><tbody>${ready.map(r=>`<tr><td><input type="checkbox" data-invoice-mail-id="${h(r.id)}" aria-label="Incluir ${h(r.name)}" ${flags.has(r.id)?'checked':''}></td><td>${h(r.name)}<small>${h(r.email)}</small></td><td>${h(r.filename)}<small>${brl(r.debt.remaining)}${recentInvoiceMail.has(r.stamp)?' · já encaminhada nesta sessão':''}</small></td></tr>`).join('')}</tbody></table></div>`:'<p class="note">Não há destinatários com e-mail confirmado para esta competência.</p>'}
 ${missing.length?`<details ${!ready.length?'open':''}><summary>Sem destinatário confirmado (${missing.length})</summary><ul>${missing.map(r=>`<li>${h(r.name)}${r.lots?.length?' · Lote(s) '+h(r.lots.join(' e ')):''}: ${h(r.reason)}</li>`).join('')}</ul><p>Essas faturas não serão enviadas. Você ainda pode baixar cada PDF ou usar o ZIP da competência.</p></details>`:''}
 ${prev?`<details open><summary>Modelo da mensagem individual</summary><p><strong>Assunto:</strong> ${h(invoiceEmailLetter(plan.month,prev).subject)}</p><p style="white-space:pre-line">${h(invoiceEmailLetter(plan.month,prev).body)}</p><small>O nome e o anexo mudam para cada destinatário.</small></details>`:''}
 ${plan.results?.length?`<div class="note" role="status"><strong>Resultado do envio</strong><ul>${plan.results.map(r=>`<li>${h(r.name)} · ${h(r.email)}: ${h(r.label)}</li>`).join('')}</ul></div>`:''}
 <p class="muted">${sender?'Remetente: '+h(sender):'Para enviar diretamente, conecte a conta Gmail do responsável. O app não pede sua senha.'}</p>
 ${!DEMO?`<details><summary>Configurar remetente Gmail</summary><label>Identificador de cliente OAuth do Google <input id="invoice-gmail-id" value="${h(getInvoiceMailId())}" placeholder="…apps.googleusercontent.com" autocomplete="off"></label><p class="mini">Configure um cliente Web no Google Cloud, libere a origem do Pontal e ative a Gmail API. Informe somente o identificador público, nunca a chave secreta.</p><button class="btn outline" data-action="invoice-mail-connect">Conectar Gmail</button>${sender?' <button class="btn light" data-action="invoice-mail-disconnect">Desconectar</button>':''}</details>`:''}
 <div class="actions"><button class="btn outline" data-action="invoice-mail-prepare" ${length?'':'disabled'}>Gerar anexos para revisão${length?' · '+length:''}</button>
 ${active?`<button class="btn light" data-action="invoice-mail-drafts">Baixar rascunhos (.eml)</button> <button class="btn primary" data-action="invoice-mail-send" ${sender&&!DEMO?'':'disabled'}>Confirmar envio de ${plan.prepared.length} e-mail(s)</button>`:''}</div>
 ${active?`<div class="note">Anexos prontos para revisão: <ul>${plan.prepared.map(x=>`<li><button class="btn sm light" data-action="invoice-mail-pdf" data-id="${h(x.id)}">${h(x.filename)}</button> para ${h(x.email)}</li>`).join('')}</ul></div>`:''}`,true);
}
function invoiceEmailLetter(month,row){
 return {subject:'Fatura do Pontal da Serra | '+labelMonth(month),body:'Olá, '+row.name+'.\n\nSegue, em anexo, sua fatura do Pontal da Serra referente a '+labelMonth(month)+'. O PDF traz o saldo atualizado e o QR Code Pix. Se já fez o pagamento, não pague novamente.\n\nAdministração do Pontal da Serra'};
}
async function openInvoiceEmail(month){
 assertAdmin();invoicePeriodFileTag(month);
 if(!DEMO){
  if(!navigator.onLine)throw Error('Conecte-se para consultar os e-mails confirmados.');
  const ok=await load();if(ok===false)return;assertAdmin();
 }
 const rows=emailPlanRows(month);
 invoiceMailPlan={month,rows,selected:new Set(rows.filter(r=>r.email&&!recentInvoiceMail.has(r.stamp)).map(r=>r.id))};
 renderInvoiceMail(invoiceMailPlan);
}
async function prepareInvoiceEmail(plan,button){
 const selected=plan.rows.filter(r=>r.email&&plan.selected.has(r.id));
 if(!selected.length)throw Error('Selecione pelo menos um destinatário com e-mail confirmado.');
 button.textContent='Conferindo faturas…';
 if(!DEMO){const ok=await load();if(ok===false)return;assertAdmin();}
 const confirmed=new Map(emailPlanRows(plan.month).map(r=>[r.id,r]));
 if(selected.some(r=>confirmed.get(r.id)?.stamp!==r.stamp))throw Error('Um contato, saldo ou fatura mudou. Reabra a lista e revise os dados.');
 const out=[];
 for(const [i,prior] of selected.entries()){
  if(!button.isConnected||plan!==invoiceMailPlan)return;
  button.textContent=`Gerando anexo ${i+1} de ${selected.length}…`;
  const r=confirmed.get(prior.id),pdf=await prepareInvoicePDF(billForExport(r.invoice,r.historical),r.invoice,await invoicePaymentDetails(r.invoice,r.id,r.debt));
  out.push({...r,...invoiceEmailLetter(plan.month,r),pdf:pdf.data});
 }
 if(!button.isConnected||plan!==invoiceMailPlan)return;
 plan.prepared=out;renderInvoiceMail(plan);
}
async function connectInvoiceMailUi(){
 const input=$('#invoice-gmail-id'),dialog=input?.closest('[role=dialog]'),plan=invoiceMailPlan;
 const clientId=input?.value.trim();
 if(!isGmailClientId(clientId))throw Error('Informe o identificador do cliente OAuth do Google.');
 try{localStorage.setItem(INVOICE_MAIL_ID,clientId);}catch{}
 invoiceMailSession=await connectInvoiceGmail(clientId);
 if(dialog?.isConnected&&plan===invoiceMailPlan)renderInvoiceMail(plan);
}
async function dispatchInvoiceEmails(plan,button){
 const prepared=plan?.prepared??[];
 if(!prepared.length||DEMO||!invoiceMailSession||invoiceMailSession.expires<=Date.now()+15000)throw Error('Revise os anexos e conecte um remetente Gmail válido.');
 if(!confirm(`Enviar ${prepared.length} e-mail(s) individuais da conta ${invoiceMailSession.email}? Cada destinatário receberá apenas sua própria fatura.`))return;
 const ok=await load();if(ok===false)return;assertAdmin();
 const confirmed=new Map(emailPlanRows(plan.month).map(r=>[r.id,r]));
 if(prepared.some(r=>confirmed.get(r.id)?.stamp!==r.stamp))throw Error('Um contato, saldo ou fatura mudou. Reabra a lista para gerar anexos atualizados.');
 const results=[];
 for(const [i,row] of prepared.entries()){
  if(!button.isConnected||plan!==invoiceMailPlan)break;
  if(recentInvoiceMail.has(row.stamp)){results.push({...row,label:'Já encaminhada nesta sessão'});continue;}
  button.textContent=`Enviando ${i+1} de ${prepared.length}…`;
  const result=await sendInvoiceGmail(invoiceMailSession,row);
  results.push({...row,label:result.label});
  // Não tenta de novo automaticamente quando o provedor pode ter recebido.
  if(result.state==='sent'||result.state==='uncertain'){recentInvoiceMail.add(row.stamp);plan.selected.delete(row.id);}
  if(result.state!=='sent')break;
 }
 plan.prepared=null;plan.results=results.map(({name,email,label})=>({name,email,label}));
 if(button.isConnected&&plan===invoiceMailPlan)renderInvoiceMail(plan);
}
function bindPixSelection(form){
 if(!form)return;
 const owner=currentOwnerId,debts=openDebts(owner),inputs=[...form.querySelectorAll('[name=debt_id]')];
 const key='pontal.pix.selection.'+(remoteUser?.id||'demo')+'.'+owner;
 // Só os identificadores nesta sessão. Sempre recalcular os saldos atuais.
 let previous;
 try{previous=JSON.parse(sessionStorage.getItem(key));}catch{}
 if(Array.isArray(previous))for(const box of inputs)box.checked=previous.includes(box.value);
 function update(){
  const ids=inputs.filter(el=>el.checked).map(el=>el.value);
  let selected;
  try{
   const choices=form.querySelector('[data-pay-on]')?quotedDebts(owner,readPayOn(form)):debts;
   for(const input of inputs){
    const choice=choices.find(d=>d.id===input.value);
    if(!choice)continue;
    const label=input.closest('label');
    label.querySelector('.open-invoice-amount').textContent=brl(choice.remaining);
    const breakdown=label.querySelector('[data-due-breakdown]');
    if(breakdown)breakdown.textContent=choice.late?'Encargos em aberto · '+brl(choice.late.fees_due):'';
   }
   selected=ids.length?selectedPayment(choices,ids):null;
  }catch(error){form.querySelector('output').textContent=error.message;form.querySelector('[type=submit]').disabled=true;return;}
  const rest=debts.filter(d=>!ids.includes(d.id));
  const amount=selected?.amount||0;
  form.querySelector('output').textContent=ids.length+' '+(ids.length===1?'fatura':'faturas')+' · '+brl(amount);
  form.querySelector('[data-unselected]').textContent=rest.length?'Fora deste Pix: '+rest.map(d=>d.period?labelMonth(d.period):d.label).join(', ')+'.':'';
  const button=form.querySelector('[type=submit]');
  button.disabled=!ids.length;
  button.textContent=selected?'Gerar Pix de '+brl(amount):'Selecione uma fatura';
  try{sessionStorage.setItem(key,JSON.stringify(ids));}catch{}
 }
 form.onchange=update;update();
}
function invoiceAction(i,id){
 const historical=id.startsWith('history:');
 const row=ownerLedger(store,i.owner_id,todayISO()).rows.find(r=>r.id===id);
 if(!row||(!historical&&revising(i.period_id)))return '';
 const payer=store.owners.find(o=>o.id===i.owner_id);
 if(!payer)return '';
 const receipt=row.settlement_payment_id&&invoiceHasPaidStamp(row);
 if(!receipt&&!(row.remaining>0))return '';
 return `<section class="invoice-action no-print">${competenceHtml(i.period_id,i.due_date,{h})}
 ${receipt?`<button class="btn primary" data-action="paymentreceipt" data-id="${h(row.settlement_payment_id)}">Ver recibo de quitação</button>`:
 payer.opening_balance_reviewed===false?'<p>Saldo em conferência pela administração.</p>':
 `<strong data-bill-amount>Saldo desta fatura · ${brl(row.remaining)}</strong>${dateChoice()}
 <button class="btn primary" data-action="paydebt" data-id="${h(id)}" data-owner="${h(i.owner_id)}">Gerar Pix de ${brl(row.remaining)}</button>
 <small>Somente esta fatura. Para juntar meses, escolha as faturas em Faturas.</small>`}</section>`;
}
async function pixAction(el){
 const root=el.closest('.payment-selection'),code=root.querySelector('.pixtext').textContent;
 const status=root.querySelector('[data-pix-status]');
 if(el.dataset.action==='share-pix'){
  try{await navigator.share({text:code});}catch(e){if(e.name!=='AbortError')status.textContent='Use Copiar código Pix para enviar.';}
  return;
 }
 try{await navigator.clipboard.writeText(code);status.textContent='Código Pix copiado. Cole em Pix Copia e Cola no aplicativo do banco.';}
 catch{
  root.querySelector('details').open=true;
  const range=document.createRange();range.selectNodeContents(root.querySelector('.pixtext'));
  const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
  status.textContent='O navegador não permitiu a cópia automática. Copie o texto selecionado.';
 }
}
// A consulta lê o saldo oficial. Retornar do banco não comprova pagamento.
function bindPixReview(panel,ownerId,selection,valid){
 const check=panel.querySelector('[data-check-balance]'),note=panel.querySelector('[data-review-result]');
 check.onclick=async()=>{
  if(check.disabled||!panel.isConnected)return;
  check.disabled=true;note.textContent='Consultando a administração…';
  try{
   if(!valid()||!DEMO&&await load()===false)return;
   if(!panel.isConnected)return;
   const payer=store.owners.find(o=>o.id===ownerId);
   if(!valid()||!payer||payer.opening_balance_reviewed===false||registrationGate||profileRequired||identityRequired||ranchRequired||collectorScreen||
      role==='owner'&&!accessibleOwners().some(o=>o.id===ownerId)){
    hideModal();render();return;
   }
   const current=quotedDebts(ownerId,selection.payOn||todayISO());
   const same=selection.lines.every(line=>current.some(d=>d.id===line.id&&round(d.remaining)===line.amount));
   if(same){
    note.textContent='Saldo ainda em aberto. Se já pagou, aguarde a baixa pela administração. Não repita o pagamento.';
   }else{
    // Não deixar um código antigo acessível na pilha de janelas.
    hideModal();render();
    showModal('Saldo atualizado',`<p>O saldo mudou. Desconsidere o código anterior. Consulte a situação de cada fatura antes de pagar.</p>
     <div class="actions"><button class="btn primary" data-action="closemodal">Voltar à consulta</button></div>`);
   }
  }catch{if(panel.isConnected)note.textContent='Não foi possível consultar agora. Confira sua conexão. Se já pagou, não pague novamente.';}
  finally{check.disabled=false;}
 };
}
async function generateSelectedPayment(ids,ownerId=currentOwnerId,day=todayISO()){
 const actor=remoteUser?.id,mode=role,valid=()=>actor===remoteUser?.id&&role===mode&&(mode!=='owner'||ownerId===currentOwnerId);
 if(!valid()||(role==='owner'&&!accessibleOwners().some(o=>o.id===ownerId)))throw Error('Cadastro não autorizado.');
 const expected=selectedPayment(quotedDebts(ownerId,day),ids);
 if(!DEMO){const ok=await load();if(ok===false)return;}
 if(!valid()||registrationGate||profileRequired||identityRequired||ranchRequired||collectorScreen)return;
 const owner=store.owners.find(o=>o.id===ownerId);
 if(!owner||owner.opening_balance_reviewed===false)throw Error('O saldo está em conferência. Aguarde a administração.');
 const selection=selectedPayment(quotedDebts(ownerId,day),ids);
 selection.payOn=day;
 if(selection.lines.some((l,i)=>l.amount!==expected.lines[i].amount))throw Error('O saldo mudou. Atualize as faturas e confira os valores antes de gerar o Pix.');
 const {code,reference}=await requestPix(ownerId,selection);
 if(!valid())return;
 showModal('Pix gerado',`<div class="payment-selection"><h2>${brl(selection.amount)}</h2>
 ${selection.lines.map(l=>`<div class="balance-row"><div>${competenceHtml(l.period,l.due_date,{h},l.label)}${l.late?'<small>Inclui '+brl(l.late.fees_due)+' de encargos em aberto em '+h(fmtDate(l.late.as_of))+'.</small>':''}</div><b>${brl(l.amount)}</b></div>`).join('')}
 <p>${h(quoteNote(selection))}</p><p>O recibo aparece após a conferência do pagamento pela administração.</p>
 <button class="btn primary" data-action="copy-pix">Copiar código Pix</button>
 <div class="note" role="status" data-pix-status></div>
 <button class="btn outline" type="button" data-check-balance>Voltei do banco · Consultar saldo</button>
 <div role="status" data-review-result></div>
 <details><summary>Ver código</summary><p class="pixtext">${h(code)}</p></details>
 <canvas id="pix-qrcode" aria-label="QR Code Pix"></canvas>
 ${navigator.share?'<button class="btn outline" data-action="share-pix">Compartilhar código Pix</button>':`<a class="btn outline" href="https://wa.me/?text=${encodeURIComponent(code)}" target="_blank" rel="noopener noreferrer">Enviar código pelo WhatsApp</a>`}
 <small>Identificação para conferência · ${h(reference)}</small></div>`,true);
 bindPixReview($('#modal-root .payment-selection'),ownerId,selection,valid);
 window.QRCode?.toCanvas?.($('#pix-qrcode'),code,{width:190,margin:2},error=>{if(error)message('Use o Pix Copia e Cola.');});
}
function paymentMessage(o){if(o.opening_balance_reviewed===false)return 'Cadastro em conferência pela administração. Aguarde a emissão da fatura.';const debts=openDebts(o.id);return `Olá, ${billingContact(o).name}!\n\n*CONDOMÍNIO PONTAL DA SERRA*\n${debts.map(d=>`• ${brl(d.remaining)} — ${d.period?labelMonth(d.period):d.label}${d.due_date?' · vencimento '+fmtDate(d.due_date):''}`).join('\n')||'Nenhuma fatura em aberto.'}\n\nNo aplicativo, escolha uma fatura ou selecione várias para gerar o Pix: https://pontalserra.github.io/condominio-serra-da-mesa/\n\nAdministração do condomínio.`}
function billingContact(o){
 const group=ownerships.find(g=>g.owner_id===o.id);
 if(!group&&!DEMO)return {name:'Atualize os dados de cobrança',phone:''};
 const id=group?.billing_user_id||o.login_user_id;
 const user=group?.users?.find(u=>u.user_id===id);
 const delegate=id&&id!==o.login_user_id;
 if(delegate&&!user)return {name:'Confira o representante em Pessoas',phone:''};
 return {name:referenceName(o,id,user?.full_name),phone:user?.phone||(!delegate&&o.whatsapp)||''};
}
function billingHint(o){
 if(!o||!billingPhone(o))return 'Confira o contato de cobrança em Pessoas antes de compartilhar.';
 const contact=billingContact(o);
 return 'Confira a conversa antes de enviar. Contato de cobrança · '+contact.name+' · '+contact.phone+'.';
}
function billingPhone(o){
 if(o.opening_balance_reviewed===false)return '';
 const phone=String(billingContact(o).phone).replace(/\D/g,'');
 if(/^\d{10,11}$/.test(phone))return '55'+phone;
 return /^55\d{10,11}$/.test(phone)?phone:'';
}
function waLink(o){
 const dest=billingPhone(o);
 return dest?`https://wa.me/${dest}?text=${encodeURIComponent(paymentMessage(o))}`:null;
}
function saveCSV(name,rows){const content='\uFEFF'+rows.map(csvLine).join('\r\n');const blob=new Blob([content],{type:'text/csv;charset=utf-8'});const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function exportData(type){if(type==='aggregate'&&store.owners.some(o=>o.active!==false&&o.opening_balance_reviewed===false))throw Error('Confira os saldos de abertura antes de divulgar o balancete coletivo.');const s=monthSummary(),p=activePeriod();if(type==='aggregate')return saveCSV(`Pontal_Serra_Balancete_${periodId}.csv`,[['PONTAL DA SERRA - BALANCETE COLETIVO',labelMonth(periodId)],['Faturas emitidas',monthlyInvoices().length],['Total cobrado',round(s.billed)],['Mês dos recebimentos',receiptMonth],['Recebimentos registrados pela data do pagamento',round(s.received)],['Saldo total em aberto',round(s.debt)],['Data de vencimento',p?.due_date],['Caseiro — salário',p?.caretaker],['Iluminação pública — diferença de medidores',p?calcMonth(p).lightingCost:0],['Provisão 13º',p?monthlyProvisions(p.caretaker).thirteenth:0],['Provisão férias + 1/3',p?monthlyProvisions(p.caretaker).vacation:0],['Despesas e taxas extras',sum(activeExpenses(periodId),e=>e.amount)]]);
 const rows=[['Proprietário','Lotes','Total da competência','Saldo anterior na emissão','Pagamentos totais registrados','Saldo atual','WhatsApp'],...orderedOwners().map(o=>{const i=monthlyInvoices().find(i=>i.owner_id===o.id);return[o.name,ownLots(o.id).map(l=>l.number).join('/'),round(i?.current_amount),round(i?.previous_balance_at_issue),round(totalPayments(o.id)),round(ownerBalance(o.id)),o.whatsapp||'']})];saveCSV(`Pontal_Serra_Controle_Administrativo_${periodId}.csv`,rows)}
function getForm(form){return Object.fromEntries(new FormData(form).entries())}
function reportFor(month){
 const published=collectiveReports.find(r=>r.period_id===month);if(published)return published;
 const preview=store.month_explanations?.find(x=>x.period_id===month&&x.owner_id===currentOwnerId);if(preview&&!adminAllowed())return {...preview.report,published_at:preview.published_at};
 if(DEMO||adminAllowed()){const p=store.periods.find(p=>p.id===month);if(p)return p.financial_snapshot?.transparency||monthlyReport(p,calcMonth(p));}
 return null;
}
function reportMarkup(report,ownerId=currentOwnerId){
 const period=report.period_id;
 const invoice=store.invoices.find(i=>i.period_id===period&&i.owner_id===ownerId)
  ||store.month_explanations?.find(x=>x.period_id===period&&x.owner_id===ownerId)?.own_calculation
  ||(DEMO&&report.status!=='closed'?draftInvoice(period,ownerId):null);
 const manualBilling=invoice?.snapshot?.manual_billing||store.periods?.find(p=>p.id===period)?.manual_billing
  ||store.invoices.find(i=>i.period_id===period&&i.snapshot?.manual_billing)?.snapshot.manual_billing;
 const reading=store.meter_readings.find(x=>x.owner_id===ownerId&&x.period_id===period);
 return reportHtml(report,invoice,{h,brl,nf,fmtDate,labelMonth,reading,manualBilling});
}
function draftInvoice(month,ownerId){const p=store.periods.find(p=>p.id===month);if(!p)return null;const c=calcMonth(p),r=c.result.find(r=>r.owner.id===ownerId);return r?{items:r.items,current_amount:r.total,snapshot:{previous_debts_at_issue:ownerLedger(store,r.owner.id,todayISO(),prevYm(periodId)),readings:store.meter_readings.find(x=>x.owner_id===ownerId&&x.period_id===month)||null,allocation_rules:Object.fromEntries(Object.entries(c.allocationGroups).map(([key,g])=>[key,{weight:g.weights[ownerId]||0}]))}}:null;}
function portalExplanation(){
 if(!currentOwnerId)return '<div class="note">Vincule seu convite para consultar os demonstrativos.</div>';
 const existingMonths=DEMO?store.periods.map(p=>p.id):collectiveReports.filter(r=>ownerInvoices(currentOwnerId).some(i=>i.period_id===r.period_id)).map(r=>r.period_id);
 const months=[...new Set([...allOwnerInvoices(currentOwnerId).map(i=>i.period_id),...existingMonths,...(store.month_explanations||[]).filter(x=>x.owner_id===currentOwnerId).map(x=>x.period_id),...store.community_items.filter(c=>c.published&&c.period_id).map(c=>c.period_id)])];
 const chosen=months.includes(periodId)?periodId:months.slice().sort().at(-1),report=reportFor(chosen);
 const bill=allOwnerInvoices(currentOwnerId).find(i=>i.period_id===chosen);
 return `<section class="card no-print"><h2>Entenda sua fatura</h2><p>Escolha a competência para acompanhar a conta geral, a bomba, o caseiro e os critérios de sua cobrança.</p>${months.length?`<label for="explanation-period">Competência</label><select id="explanation-period" class="btn outline">${months.slice().sort().reverse().map(m=>`<option value="${m}" ${m===chosen?'selected':''}>${h(labelMonth(m))}</option>`).join('')}</select>`:''}</section>${monthlyDocumentsHtml(store.community_items,chosen||periodId,false,{h,fmtDate})}<div data-invoice-explanation>${bill?compareInvoice(bill,bill.historical):''}${report?`<div data-bill-details tabindex="-1">${reportMarkup(report)}</div>`:`${bill?invoiceReadings(bill):''}`+`<div class="note">${h(reportLoadError||'A administração ainda não publicou a explicação deste mês. Ela pode disponibilizar uma prévia antes do fechamento. Após qualquer alteração nos custos, a prévia precisa ser publicada novamente. Suas leituras continuam disponíveis em Consumo.')}</div>`}</div>`;
}
function showMonthlyReport(month){const report=reportFor(month);if(!report)throw Error('Não há demonstrativo disponível para esta competência.');const owner=adminAllowed()?$('#report-owner')?.value:currentOwnerId;showModal('Memória de cálculo do mês',(owner?creditBadge(ownerLedger(store,owner,todayISO()).credit,brl):'')+reportMarkup(report,owner||null),true);}
function showAdminReport(kind){if(!adminAllowed())throw Error('Acesso administrativo necessário');if(!REPORTS[kind])throw Error('Relatório inválido');const owner=$('#report-owner')?.value;if(kind==='statement'&&!owner)throw Error('Selecione o responsável no campo abaixo dos relatórios.');const built=adminReport(store,kind,kind==='receipts'?receiptMonth:archivePeriodId||periodId,todayISO(),owner,{includeNames:kind==='worksheetMobile'&&reportIncludeNames});openedReport={...(kind==='worksheetMobile'?built:sortedReport(built)),kind};showTableReport(openedReport.title,openedReport,kind==='worksheetMobile'?'':sortControl());}

function currentFinancialOverview(){
 const today=todayISO(),range=financeRange||{from:today.slice(0,7)+'-01',to:today};
 return financialOverview(store,range,today);
}
function findFinancialEntry(id){
 const entry=currentFinancialOverview().entries.find(row=>row.id===id);
 if(!entry)throw Error('Conta financeira não encontrada.');
 return entry;
}
async function openFinancialAction(action,id,kind){
 if(!adminAllowed())throw Error('Acesso administrativo necessário.');
 const ui={h,brl,fmtDate,today:todayISO()};
 switch(action){
  case 'finance-fund-new':
  case 'finance-fund-reverse':{
   assertAdmin();
   const undo=action==='finance-fund-reverse';
   showModal(undo?'Estornar movimento':'Ajustar reserva',fundForm(store,undo?kind:id,undo?id:null,ui));
   return;
  }
  case 'finance-opening':{
   assertAdmin();
   if(ui.today<startDate)throw Error('Aguarde a virada em 01/01/2027.');
   const previous=latestOpening(store);
   showModal(previous?'Corrigir saldo inicial':'Abertura em 01/01/2027',openingForm(previous,ui,bankPreview(store,ui.today)));
   return;
  }
  case 'finance-section':
   if(!financialSections.some(([key])=>key===id))return;
   archivePeriodId=null;financeSection=id;active='financeiro';render();return;
  case 'finance-report':{
   // A Central de relatórios usa a competência escolhida; no Caixa usa o intervalo visível.
   const today=ui.today,form=active==='financeiro'?$('#finance-range-form'):null;
   const range=form?getForm(form):financialReportRange(archivePeriodId||periodId,today);
   const {from,to}=range;
   openedReport=null;
   showModal('Balancete financeiro gerencial',`<form id="finance-report-form">
    <p>Escolha o período das entradas e saídas. A posição das contas em aberto é de <strong>${h(fmtDate(today))}</strong>, não do fim do período.</p>
    <div class="form-grid two"><label class="field">De<input type="date" name="from" value="${h(from)}" max="${h(today)}" required></label>
    <label class="field">Até<input type="date" name="to" value="${h(to)}" max="${h(today)}" required></label></div>
    <button class="btn primary" type="submit">Gerar balancete</button></form>`);
   return;
  }
  case 'finance-entry':{
   const entry=findFinancialEntry(id);
   showModal(entry.description,financialEntryDetails(entry,ui));return;
  }
  case 'finance-receipt':await openReceipt('finance',id);return;
 }
 assertAdmin();
 switch(action){
  case 'finance-due':{
   const entry=findFinancialEntry(id);
   if(entry.direction!=='payable'||entry.cancelled_at)throw Error('Conta a pagar indisponível.');
   showModal('Alterar vencimento',`<form id="finance-due-form" data-id="${h(id)}" data-previous="${h(entry.due_on)}"><p>${h(entry.description)}</p><label class="field">Novo vencimento<input name="due_on" type="date" value="${h(entry.due_on)}" min="${h(entry.issued_on)}" required></label><button class="btn primary" type="submit">Salvar vencimento</button></form>`);
   return;
  }
  case 'finance-paid-dismiss':{
   const review=$('#paid-expense-review');
   if(review&&!review.dataset.saving)hideModal();
   return;
  }
  case 'finance-paid-expense':
   showModal('Registrar despesa paga',paidExpenseForm(ui));return;
  case 'finance-new':
   if(!['payable','receivable'].includes(id))return;
   showModal(id==='payable'?'Nova conta a pagar':'Nova conta a receber',financialEntryForm(id,store.finance_suppliers,ui));return;
  case 'finance-inline-supplier':{
   const parent=$('#finance-entry-form');if(!parent?.elements.supplier_id)return;
   const popup=showModal('Cadastrar fornecedor',financialSupplierForm(null,h));
   popup.querySelector('form').returnToEntry=parent;
   return;
  }
  case 'finance-supplier':{
   const supplier=id?store.finance_suppliers.find(row=>row.id===id):null;
   if(id&&!supplier)throw Error('Fornecedor não encontrado.');
   showModal(supplier?'Editar fornecedor':'Novo fornecedor',financialSupplierForm(supplier,h));return;
  }
  case 'finance-settle':{
   const entry=findFinancialEntry(id);
   if(!entry.balance)throw Error('Esta conta já está encerrada.');
   showModal(entry.direction==='payable'?'Registrar pagamento':'Registrar recebimento',financialSettlementForm(entry,ui));return;
  }
  case 'finance-correct':{
   if(!['entry','settlement'].includes(kind))return;
   const title=kind==='entry'?'Cancelar conta':'Estornar baixa';
   showModal(title,`<form id="finance-correction-form" data-id="${h(id)}" data-kind="${h(kind)}">
    <label class="field">Motivo<textarea name="reason" required minlength="5" maxlength="500"></textarea></label>
    <button class="btn primary" type="submit">${title}</button></form>`);return;
  }
 }
}
async function saveFinancialSupplier(form){
 const fields=getForm(form),name=fields.name.trim();
 if(name.length<2)throw Error('Informe o nome do fornecedor.');
 if(store.finance_suppliers.some(row=>row.id!==form.dataset.id&&row.name.toLocaleLowerCase('pt-BR')===name.toLocaleLowerCase('pt-BR')))
  throw Error('Já existe um fornecedor com esse nome.');
 const saved=await saveRow('finance_suppliers',{id:form.dataset.id||(form.dataset.entryId||=uuid()),name,contact:fields.contact.trim(),active:form.elements.active?.checked??true});
 const parent=form.returnToEntry;
 if(parent&&form.isConnected&&modalTrail.at(-1)?.contains(parent)){
  if(!store.finance_suppliers.some(s=>s.id===saved.id))store.finance_suppliers.push(saved);
  await goBack();
  const select=parent.elements.supplier_id;
  select.add(new Option(saved.name,saved.id,false,true));select.focus();
  message('Fornecedor selecionado. Continue preenchendo a conta.');return;
 }
 hideModal();await refresh();message('Fornecedor salvo.');
}
// Releia só as informações usadas na conferência. Uma conta pode ter sido
// paga em outro aparelho desde a abertura do Caixa. Não troque a tela em edição.
async function paidExpenseLedger(){
 if(DEMO)return store;
 async function rows(table,columns){
  const result=[];
  for(let offset=0;;offset+=500){
   const {data,error}=await sb.from(table).select(columns).order('id').range(offset,offset+499);
   if(error||!data)throw Error('Não foi possível conferir as contas. Tente novamente antes de salvar.');
   result.push(...data);
   if(data.length<500)return result;
  }
 }
 const [finance_entries,finance_settlements,finance_suppliers]=await Promise.all([
  rows('finance_entries','id,direction,description,category,supplier_id,issued_on,due_on,amount,cancelled_at'),
  rows('finance_settlements','id,entry_id,settled_on,amount,reference,reversed_at'),
  rows('finance_suppliers','id,name')
 ]);
 return {finance_entries,finance_settlements,finance_suppliers};
}
async function savePaidExpense(form,review,choice){
 assertAdmin();
 const fields=getForm(form),today=todayISO(),actor=remoteUser?.id;
 if(review&&review.expenseActor!==actor)throw Error('Sessão alterada.');
 const description=fields.description.trim(),category=fields.category.trim();
 const amount=asMoney(fields.amount),date=fields.settled_on,file=form.elements.receipt.files[0];
 if(description.length<3||category.length<2||!(amount>0)||!validFinancialRange(date,date,today))
  throw Error('Confira o que foi pago, o valor e a data.');
 const draft={description,category,amount,date};
 const check=()=>{
  assertAdmin();
  if(!(review||form).isConnected||actor!==remoteUser?.id||registrationGate)throw Error('Sessão alterada.');
  if(file!==form.elements.receipt.files[0]||Object.keys(fields).some(k=>k!=='receipt'&&form.elements[k].value!==fields[k]))
   throw Error('Os dados mudaram. Confira antes de salvar.');
 };
 const ledger=await paidExpenseLedger();
 check();
 const entries=financialEntries(ledger,today);
 // Se só a resposta se perdeu, não envie de novo nem crie outra conta.
 if(form.dataset.entryId&&ledger.finance_settlements.some(p=>p.id===form.dataset.entryId)){
  if(form.expenseAttempt!==JSON.stringify(draft)||form.financeReceipt?.file!==file)
   throw Error('O pagamento anterior já consta no Caixa. Confira o histórico antes de alterar os dados.');
  hideModal();await refresh();
  message('A tentativa anterior já consta no Caixa. Confira o histórico. Nenhuma nova saída foi registrada.');
  return;
 }
 const matches=paidExpenseMatches(entries,draft,today);
 const summary=matches.length?paidExpenseReview(matches,draft,{h,brl,fmtDate,today}):'';
 if(!review&&summary){
  const dialog=showModal('Possível despesa repetida',`<form id="paid-expense-review" style="overflow-wrap:anywhere">${summary}</form>`);
  const panel=dialog.querySelector('#paid-expense-review');
  panel.expenseSource=form;
  panel.expenseActor=actor;
  panel.expenseSummary=summary;
  return;
 }
 let settle;
 if(review){
  if(review.expenseSummary!==summary){
   if(!summary){await goBack();message('As contas mudaram. Confira a despesa e salve novamente.');return;}
   review.innerHTML=review.expenseSummary=summary;
   review.closest('.modal').scrollTop=0;trapDialog($('#modal-root'));
   message('As contas mudaram. Confira novamente antes de salvar.');return;
  }
  if(choice?.name==='settle'){
   const found=matches.find(m=>m.entry.id===choice.value&&m.canSettle);
   if(!found)throw Error('Confira a conta e o saldo disponível.');
   settle=found.entry;
  }else if(choice?.name!=='newExpense')throw Error('Escolha como registrar a despesa.');
 }
 // O envio do arquivo pode demorar. Antes da baixa, confira novamente o Caixa.
 // O comprovante fica associado ao mesmo formulário e não é enviado duas vezes.
 if(!DEMO&&file?.size&&(!form.financeReceipt?.document||form.financeReceipt.file!==file)){
  await financeReceipt(form,file,true);
  check();
  return savePaidExpense(form,review,choice);
 }
 form.expenseAttempt=JSON.stringify(draft);
 if(settle)return settleFinancialEntry(form,settle,check);
 const id=form.dataset.entryId||=uuid();
 const receipt=await financeReceipt(form,file,true);
 check();
 if(DEMO){
  const entry={id,direction:'payable',description,category,amount,issued_on:date,due_on:date};
  const settlement={id,entry_id:id,settled_on:date,amount,reference:'',...receipt};
  const next={...store,finance_entries:[...(store.finance_entries||[]),entry],
   finance_settlements:[...(store.finance_settlements||[]),settlement]};
  if(!store.finance_entries?.some(row=>row.id===id)){
   localStorage.setItem(LS,JSON.stringify(next));
   Object.assign(store,next);
  }
 }else{
  const {error}=await sb.rpc('pontal_finance_paid_expense',{p_id:id,p_description:description,
   p_category:category,p_date:date,p_amount:amount,p_receipt_path:receipt.receipt_path,p_receipt_name:receipt.receipt_name});
  if(error)throw Error(error.message);
 }
 hideModal();
 await refresh();
 message('Pagamento registrado. Para incluir outros documentos, abra Despesas pagas.');
}
async function saveFinancialEntry(form){
 const fields=getForm(form),direction=form.dataset.direction,today=todayISO();
 const description=fields.description.trim(),category=fields.category.trim(),amount=asMoney(fields.amount);
 if(!['payable','receivable'].includes(direction)||description.length<3||category.length<2||!(amount>0)||
    !validFinancialRange(fields.issued_on,fields.issued_on,today)||!fields.due_on||fields.due_on<fields.issued_on)
  throw Error('Confira a descrição, a categoria, o valor e as datas da conta.');
 const row={id:form.dataset.entryId||=uuid(),direction,description,category,amount,
  supplier_id:direction==='payable'?fields.supplier_id||null:null,issued_on:fields.issued_on,due_on:fields.due_on};
 if(DEMO)await saveRow('finance_entries',row);
 else{
  const {error}=await sb.from('finance_entries').upsert(row,{onConflict:'id',ignoreDuplicates:true});
  if(error)throw Error(error.message);
 }
 hideModal();await refresh();message('Conta lançada.');
}
async function financeReceipt(form,file,shared){
 if(!form.financeReceipt||form.financeReceipt.file!==file)form.financeReceipt={file};
 const receipt=form.financeReceipt;
 return receipt.document??=await prepareReceipt(file,shared,receipt);
}
async function settleFinancialEntry(form,entry=findFinancialEntry(form.dataset.entry),check=assertAdmin){
 assertAdmin();
 const fields=getForm(form),amount=asMoney(fields.amount),reference=(fields.reference||'').trim();
 if(!(amount>0)||Math.round(amount*100)>entry.balance||!validFinancialRange(entry.issued_on,fields.settled_on,todayISO()))
  throw Error('Confira a data e o valor da baixa.');
 const id=form.dataset.entryId||=uuid(),file=form.elements.receipt.files[0];
 const {receipt_path,receipt_name}=await financeReceipt(form,file,entry.direction==='payable');
 check();
 if(DEMO){
  const row={id,entry_id:entry.id,settled_on:fields.settled_on,amount,reference,receipt_path,receipt_name};
  const list=store.finance_settlements||[];
  if(!list.some(item=>item.id===id)){
   const next=[...list,row];
   localStorage.setItem(LS,JSON.stringify({...store,finance_settlements:next}));
   store.finance_settlements=next;
  }
 }
 else{
  const {error}=await sb.rpc('pontal_finance_settle',{p_id:id,p_entry:entry.id,p_date:fields.settled_on,
   p_amount:amount,p_reference:reference,p_receipt_path:receipt_path,p_receipt_name:receipt_name});
  if(error)throw Error(error.message);
 }
 hideModal();await refresh();await openFinancialAction('finance-entry',entry.id);message('Baixa registrada.');
}
async function correctFinancialEntry(form){
 const {id,kind}=form.dataset,reason=getForm(form).reason.trim();
 const settlement=kind==='settlement'?store.finance_settlements.find(row=>row.id===id):null;
 if(reason.length<5||!['entry','settlement'].includes(kind)||(kind==='settlement'&&!settlement))throw Error('Confira o motivo da correção.');
 const parent=findFinancialEntry(settlement?.entry_id||id);
 if(DEMO){
  if(kind==='entry'&&parent.settled>0)throw Error('Corrija as baixas ativas antes de cancelar a conta.');
  const at=new Date().toISOString();
  if(settlement)await saveRow('finance_settlements',{id,reversed_at:at,reversal_reason:reason});
  else await saveRow('finance_entries',{id,cancelled_at:at,cancellation_reason:reason});
 }else{
  const {error}=await sb.rpc('pontal_finance_cancel',{p_kind:kind,p_id:id,p_reason:reason});
  if(error)throw Error(error.message);
 }
 hideModal();await refresh();await openFinancialAction('finance-entry',parent.id);message('Correção registrada.');
}

function downloadText(name,text,type='text/plain;charset=utf-8'){const u=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
// O recibo é um documento único. Não usa o gerador genérico de relatórios.
async function preparePaymentReceipt(context,authorized){
 const {data,ledger,payment:p,isRevising}=context,owner=data.owners.find(o=>o.id===p.owner_id);
 const net=receiptNet(data,p,todayISO()),solar=solarPortion(data,p,todayISO()),lots=ownLots(p.owner_id).map(l=>l.number);
 const rows=paymentReceiptInvoices(ledger,p.id,isRevising);
 if(net<=0)return {owner,lots,net,rows,cancelled:true};
 const allocations=ledger.allocations.filter(x=>x.payment_id===p.id),amounts=new Map();
 for(const entry of allocations)amounts.set(entry.debt_id,(amounts.get(entry.debt_id)||0)+Math.round(entry.amount*100));
 const unapplied=Math.max(0,Math.round(net*100)-Math.round((solar?.amount||0)*100)-[...amounts.values()].reduce((sum,v)=>sum+v,0))/100;
 const lines=[...amounts].map(([id,cents])=>{
  const row=ledger.rows.find(x=>x.id===id);
  return {label:row?.period?labelMonth(row.period):row?.label||'Saldo anterior',amount:brl(cents/100)};
 });
 if(unapplied>0)lines.push({label:'Crédito não utilizado neste recebimento',amount:brl(unapplied)});
 const forwarded=allocations.reduce((n,a)=>n+Math.round(100*(a.nextFees||0)),0)/100;
 const reserve=forwarded?'Encargos de atraso separados para cobrança em fatura posterior · '+brl(forwarded)+'. Este recibo confirma somente o valor recebido.':'';
 const pages=[];let unsigned=false;
 for(const row of rows){
  if(!authorized())throw Error('Sessão alterada.');
  const invoice=invoiceRecord(row.id,data);
  if(!invoice||invoice.owner_id!==p.owner_id)throw Error('Fatura indisponível.');
  const pdf=await pdfInvoiceData(billForExport(invoice,row.historical,context),invoice,null,context);
  if(!authorized()||!pdf.settlement||(!DEMO&&pdf.settlement.receiptId!==p.id))throw Error('Não foi possível confirmar a quitação.');
  unsigned||=!pdf.settlement.signer;
  pages.push({data:pdf});
 }
 // Confirmar cada baixa como antes e só então reunir os itens em um documento.
 let summary;
 if(solar||unapplied||amounts.size>1){
  const first=pages[0]?.data.settlement;
  const settlement=first&&pages.every(({data})=>data.settlement?.signer===first.signer&&data.settlement?.date===first.date)?first:null;
  summary=singleReceipt(context,{brl,fmtDate,labelMonth,address:PONTAL_ADDRESS,lots,rows,settlement,reserve,today:todayISO()});
  pages.splice(0,pages.length,{data:summary});
 }else if(pages.length){
  const first=pages[0].data;
  if(reserve)first.notes=[...(first.notes||[]),reserve];
  if(rows.length!==1||Math.round(net*100)!==Math.round((rows[0].charged??rows[0].original)*100)||amounts.size!==1||unapplied||Math.round(p.amount*100)!==Math.round(net*100)){
   const details=['Valor líquido deste recebimento: '+brl(net),...lines.map(line=>line.label+': '+line.amount)];
   if(Math.round(p.amount*100)!==Math.round(net*100))details.unshift('Valor originalmente recebido: '+brl(p.amount));
   first.history=[...(first.history||[]),...details];
  }
 }else{
  // Parcial, crédito ou saldo transferido: o mesmo padrão visual, sem carimbo de quitação indevido.
  const itemRows=lines.length?lines:[{label:'Valor registrado',amount:brl(net)}];
  const adjustments=(data.payment_adjustments||[]).filter(e=>e.payment_id===p.id&&e.effective_on<=todayISO());
  pages.push({data:{title:'Recibo de recebimento',address:PONTAL_ADDRESS,owner:owner?.name||'Cadastro histórico',
   lots:lots.length?'Lote(s): '+lots.join(', '):'',identifier:'Identificador do recebimento: '+p.id,
   status:'Recebimento registrado — sem quitação integral de fatura',
   notes:['Recebido em '+fmtDate(p.paid_at)+' · '+p.method,...(reserve?[reserve]:[]), ...(p.reference?[p.reference]:[])],items:itemRows,
   totals:[{label:'Valor originalmente recebido',amount:brl(p.amount)},{label:'Valor líquido do recebimento',amount:brl(net)}],
   history:adjustments.map(e=>(e.kind==='refund'?'Devolução':'Cancelamento')+' de '+brl(e.amount)+' em '+fmtDate(e.effective_on)),
   issuedAt:new Date(),foot:'Este recibo não declara quitação integral de fatura.'}});
 }
 const only=!summary&&rows.length===1&&invoiceRecord(rows[0].id,data);
 const filename=only?invoicePdfFilename(only.period_id,only.snapshot?.lot_numbers||lots).replace(/^Fatura/,'Recibo'):
  pdfFilename('Recibo Pontal '+p.paid_at+' '+p.id);
 return {owner,lots,net,rows,summary,unsigned,filename,reserve,bytes:makeInvoiceBundle(pages)};
}
function receiptShell(justRecorded){
 return showModal('Recibo',`
  <section data-payment-receipt aria-live="polite"><p role="status">Conferindo o recebimento…</p></section>
  ${adminAllowed()&&justRecorded?'<div class="actions no-print">'+debtImageButton('Gerar relatório atualizado de inadimplência')+'</div>':''}`,true)?.querySelector('[data-payment-receipt]');
}
function applyReceiptSnapshot(context){
 const {data,payment}=context,id=payment.owner_id;
 const invoiceIds=new Set([...store.invoices.filter(i=>i.owner_id===id),...data.invoices].map(i=>i.id));
 for(const name of ['owners','invoices','payments','payment_adjustments','historical_invoices','historical_payment_links','invoice_deferrals']){
  const belongs=name==='owners'?r=>r.id===id:name==='invoice_deferrals'?r=>invoiceIds.has(r.id):r=>r.owner_id===id;
  store[name]=[...(store[name]||[]).filter(r=>!belongs(r)),...data[name]];
 }
}
async function mountPaymentReceipt(host,id,justRecorded,proofFailed){
 const actor=remoteUser?.id,initialRole=role,initialOwner=currentOwnerId;
 const authorized=()=>!!host?.isConnected&&!collectorScreen&&!registrationGate&&
  (DEMO||!!actor&&remoteUser?.id===actor)&&role===initialRole&&currentOwnerId===initialOwner&&
  (adminAllowed()||role==='owner'&&!!initialOwner);
 host.innerHTML='<p role="status">Conferindo o recebimento…</p>';
 try{
  if(!authorized())return;
  let context;
  if(DEMO){
   const p=store.payments.find(row=>row.id===id);
   if(!p||(!adminAllowed()&&p.owner_id!==currentOwnerId))throw Error('Recebimento não autorizado.');
   context={payment:p,data:store,isRevising:revising};
  }else{
   if(!navigator.onLine)throw Error('Conexão indisponível.');
   const fresh=await fetchReceiptContext(sb,id,{ownerId:adminAllowed()?null:initialOwner,admin:adminAllowed()});
   context={...fresh,isRevising:period=>fresh.revisions.includes(period)};
  }
  if(!authorized()||!adminAllowed()&&context.payment.owner_id!==initialOwner)return;
  if(!DEMO&&store.late_fees)context.data.late_fees=await readLateTerms(sb);
  if(!authorized())return;
  context.ledger=receiptLedger(context.data,context.payment,todayISO());
  const result=await preparePaymentReceipt(context,authorized);
  if(!authorized())return;
  if(justRecorded){
   // Atualiza a tela de origem apenas com os dados desse titular. Não consulta
   // contas a pagar, despesas ou qualquer outro módulo para liberar o recibo.
   if(!DEMO)applyReceiptSnapshot(context);
   hideModal();render();host=receiptShell(justRecorded);
   if(!authorized())return;
  }
  const p=context.payment,available=context.ledger.currentCredit??context.ledger.credit,competencies=result.rows.map(row=>labelMonth(row.period)).join(' · ');
  host.innerHTML=`
   <p><strong>${h(result.owner?.name||'Cadastro histórico')}</strong>${result.lots.length?' · Lote(s) '+h(result.lots.join(', ')):''}</p>
   <p>${result.cancelled?'Recebimento integralmente cancelado ou devolvido.':competencies?'Quitação: '+h(competencies):'Recebimento registrado, sem quitação integral de fatura.'}</p>
   <div class="balance-row"><span>${result.cancelled?'Valor líquido':'Recebido em '+h(fmtDate(p.paid_at))}</span><strong>${brl(result.net)}</strong></div>
   ${result.summary?`<div class="receipt-preview">${[...result.summary.items,...result.summary.totals].map(item=>`<div class="balance-row"><span>${h(item.label)}</span><b>${h(item.amount)}</b></div>`).join('')}
    <span class="available-credit">Saldo credor deste recebimento <strong>${h(result.summary.credit)}</strong></span></div>`:''}
   ${!result.cancelled&&result.summary?.credit!==brl(available)?(available?creditBadge(available,brl):result.summary?'<p>Crédito disponível hoje · '+brl(0)+'</p>':''):''}
   ${result.reserve?'<p class="note">'+h(result.reserve)+'</p>':''}
   ${result.unsigned?'<p class="mini muted">Assinatura não cadastrada para este recebimento.</p>':''}`;
  if(result.bytes)host.append(pdfActions(()=>result.bytes,result.filename,{shareLabel:'Enviar recibo pelo WhatsApp'}));
  if(adminAllowed()&&!DEMO){
   const details=document.createElement('details');details.className='card no-print';details.open=proofFailed;
   details.innerHTML='<summary>Comprovante bancário</summary><div data-bank-proof></div>';
   host.append(details);
   let mounted=false;const mount=()=>{
    if(mounted||!details.open||!authorized())return;mounted=true;
    void mountBankProof(details.querySelector('[data-bank-proof]'),{sb,id,assertAdmin,failed:proofFailed,
     confirmText:'Anexar ao recebimento de '+brl(p.amount)+' de '+(result.owner?.name||'cadastro histórico')+' em '+fmtDate(p.paid_at)+'? O arquivo ficará restrito à administração.'});
   };
   details.addEventListener('toggle',mount);mount();
  }
 }catch(error){
  if(!authorized())return;
  host.innerHTML='<p role="alert">'+(justRecorded?'Pagamento registrado. Não repita a baixa. ':'')+'Não foi possível emitir o recibo. Confira a conexão e tente novamente.</p><button class="btn primary" type="button">Tentar novamente</button>';
  host.querySelector('button').onclick=()=>{void mountPaymentReceipt(host,id,justRecorded,proofFailed);};
 }
}
function showPaymentReceipt(id,justRecorded=false,proofFailed=false){
 if(!id||collectorScreen||registrationGate||(!adminAllowed()&&(role!=='owner'||!currentOwnerId)))throw Error('Recebimento não autorizado.');
 const host=receiptShell(justRecorded);
 if(host)void mountPaymentReceipt(host,id,justRecorded,proofFailed);
}
function readinessView(){const p=activePeriod(),c=p?calcMonth(p):null,pix=store.payment_config?.[0],pending=store.owners.filter(o=>o.active!==false&&o.opening_balance_reviewed===false).length,checks=[
 ['Banco atualizado',!missingFeatures.length,missingFeatures.length?'Atualização do Supabase pendente.':'Estrutura conferida pelo aplicativo.'],
 ['Cadastros e lotes',store.owners.length>0&&store.lots.length>0,`${store.owners.length} responsáveis e ${store.lots.length} lotes; confira a importação e eventuais exemplos antigos.`],
 ['Saldos de abertura',pending===0,`${pending} responsável(is) com saldo inicial a conferir.`],
 ['Medidores e regras do mês',!!c&&!c.errors.length,c?.errors.length?c.errors.slice(0,4).join(' '):'Sem bloqueios de cálculo identificados.'],
 ['Datas de leitura',!!p&&['general_reading_date','pump_reading_date','caretaker_reading_date','next_reading_date'].every(k=>p[k]),'Registre datas gerais, da bomba, do caseiro e próxima leitura. Não são inventadas na importação.'],
 ['Recebimento por Pix',!!(pix?.pix_enabled&&pix.pix_key&&pix.pix_name&&pix.pix_city),'Confira chave e titular; teste o código no banco antes de divulgar.'],
 ['Faturas do mês',p?.status==='closed'&&monthlyInvoices().length>0,p?.status==='closed'?'Mês encerrado e faturas disponíveis.':'Confira cada fatura antes de encerrar o mês.'],
 ['Conta real de condômino e e-mail',null,'Testar no site publicado: cadastro, confirmação de e-mail, convite, recuperação de senha e isolamento de dados.'],
 ['Backup e publicação',null,'Guardar cópia do banco e do código; aplicar a migração; publicar e conferir a versão no endereço real.'],
 ['WhatsApp automático',null,'Consulte Enviar faturas → Acompanhar WhatsApp para verificar a situação dos envios automáticos.']];
 return `<section class="card"><h2>Preparação para começar a usar</h2><p>Verificações locais e tarefas que exigem teste no ambiente real. “Teste externo” não significa concluído.</p><div class="table-wrap"><table><thead><tr><th>Verificação</th><th>Situação</th><th>Próxima ação</th></tr></thead><tbody>${checks.map(([label,ok,detail])=>`<tr><td>${h(label)}</td><td><span class="pill ${ok===true?'green':'yellow'}">${ok===true?'Conferido no aplicativo':ok===null?'Teste externo':'Pendente'}</span></td><td>${h(detail)}</td></tr>`).join('')}</tbody></table></div><p><a href="ROTEIRO_DE_ENTRADA_EM_USO.md" target="_blank" rel="noopener">Abrir roteiro completo de entrada em uso</a></p></section>`;
}
function fail(e){console.error(e);message('Não foi possível concluir: '+(e?.message||e))}
async function closeMonth(){assertAdmin();const p=activePeriod();if(!p||p.status==='closed')return;
 if(!DEMO&&store.late_fees?.version===2){
  const policy=await readLateTerms(sb);assertAdmin();
  if(policy.enabled&&policy.sync==='failed')throw Error('Confira a atualização do IPCA antes de fechar o mês.');
  if(JSON.stringify(policy)!==JSON.stringify(store.late_fees)||activePeriod()?.id!==p.id)throw Error('Atualize as faturas antes de fechar. A competência, a data ou o IPCA mudou.');
 }
 const c=calcMonth(p);if(c.errors.length)throw Error(c.errors.join(' '));
 const targets=c.manual?c.result:c.result.filter(r=>r.lots.length||r.total>0);
 if(targets.some(r=>approvedInvoices.get(r.owner.id)!==approvalKey(r)))throw Error('Confira e aprove cada fatura antes de fechar.');
 if(store.invoices.some(i=>i.period_id>periodId||(i.period_id===periodId&&!p.revision_open)))throw Error('Existem faturas neste mês ou em mês posterior. Recarregue e confira o histórico.');
 if(!release0316)throw Error('Atualize o banco para a versão 0.3.16 antes de emitir faturas.');
 if(!DEMO){
  await reloadCouncilReviews();
  if(!councilCanClose(currentCouncilReview(p,councilReviews)))throw Error('Envie a versão atual ao Conselho Fiscal e aguarde duas aprovações.');
 }
 if(!confirm('Emitir '+targets.length+' fatura(s) de '+labelMonth(periodId)+' no total de '+brl(sum(targets,r=>r.total))+' com vencimento em '+fmtDate(p.due_date)+'?'))return;
 const issued=new Date().toISOString(), rows=targets.map(r=>({id:(p.revision_open?monthlyInvoices().find(i=>i.owner_id===r.owner.id)?.id:null)||uuid(),period_id:periodId,owner_id:r.owner.id,due_date:p.due_date,items:r.items,current_amount:r.total,previous_balance_at_issue:0,issued_at:issued,snapshot:{previous_debts_at_issue:ownerLedger(store,r.owner.id,todayISO(),prevYm(periodId)),readings:store.meter_readings.find(x=>x.owner_id===r.owner.id&&x.period_id===periodId)||null,owner_name:r.owner.name,lot_numbers:r.lots.map(l=>l.number),provisions:c.provisions,allocation_rules:Object.fromEntries(Object.entries(c.allocationGroups).map(([key,group])=>[key,{weight:group.weights[r.owner.id]||0,quotas:group.quotas,count:group.count,decision:group.decisions[r.owner.id]}])),approved_by:remoteUser?.id||'DEMO',...(c.manual?{manual_billing:{author_label:p.manual_billing.author_label}}:{})}}));
 const snapshot={transparency:monthlyReport({...p,status:'closed',closed_at:issued},c),allocations:c.allocationSnapshot,provisions:c.provisions,lightingCost:c.lightingCost,energyDifference:c.energyDifference,rate:c.rate,water_divisor:p.water_divisor,version:VERSION};
 if(DEMO){store.invoices=store.invoices.filter(i=>i.period_id!==p.id).concat(rows);Object.assign(p,{status:'closed',closed_at:issued,revision_open:false,financial_snapshot:snapshot});saveDemo()}
 else{const {error}=await sb.rpc(c.manual?'pontal_close_manual_month':governance.available?'pontal_close_reviewed_month':'pontal_close_month',{p_period:periodId,p_invoices:rows,p_summary:snapshot,p_source:sourceSnapshot()});if(error)throw Error(error.message)}
 await refresh();message('Mês fechado e faturas emitidas. Para compartilhar, toque em Enviar faturas no Fechamento.');
}
async function newMonth(form){assertAdmin();const data=getForm(form),id=data.id;if(!validMonth(id))throw Error('Mês inválido');if(store.periods.some(p=>p.id===id))throw Error('Esse mês já existe');
 const previous=[...store.periods].filter(p=>p.id<id).sort((a,b)=>b.id.localeCompare(a.id))[0];
 const p={id,due_date:due(id),status:'draft',energy_rate:num(previous?.energy_rate)||0,general_prev:num(previous?.general_curr),general_curr:num(previous?.general_curr),general_invoice:0,pump_prev:num(previous?.pump_curr),pump_curr:num(previous?.pump_curr),pump_invoice:0,pump_inside_general:previous?.pump_inside_general??true,water_unit_confirmed:false,caretaker_salary_in_fee:previous?.caretaker_salary_in_fee??false,caretaker_energy_prev:num(previous?.caretaker_energy_curr),caretaker_energy_curr:0,caretaker_water_prev:num(previous?.caretaker_water_curr),caretaker_water_curr:0,review_flags:[],water_divisor:num(previous?.water_divisor)||1000,caretaker:num(previous?.caretaker),lighting:0,provision:0,extra_amount:0,extra_scope:'built',solar_per_lot:0,notes:''};
 await saveRow('periods',p);
 const readings=store.owners.map(o=>{const r=store.meter_readings.filter(x=>x.owner_id===o.id&&x.period_id<id).sort((a,b)=>b.period_id.localeCompare(a.period_id))[0];return {id:uuid(),period_id:id,owner_id:o.id,energy_prev:r?.energy_curr??null,energy_curr:null,water_prev:r?.water_curr??null,water_curr:null}});
 await saveMany('meter_readings',readings,'period_id,owner_id');periodId=id;hideModal();await refresh();message('Novo mês criado com leituras anteriores preenchidas.');
}
async function saveReadings(form){
 assertAdmin();const p=activePeriod();
 if(!p||form.dataset.period!==p.id||p.status==='closed')throw Error('Abra as leituras de uma competência em rascunho.');
 const fields=getForm(form),row={due_date:draftDueDate(p,fields.due_date),general_reading_date:fields.general_reading_date||null,
  next_reading_date:fields.next_reading_date||null,notes:fields.notes};
 for(const key of periodColumns.filter(key=>key!=='caretaker')){
  row[key]=fields[key]===''&&key==='water_divisor'?p.water_divisor:num(fields[key]);
  if(!Number.isFinite(row[key])||row[key]<0)throw Error('Confira os valores das leituras gerais.');
 }
 row.pump_reading_date=row.caretaker_reading_date=row.general_reading_date;
 row.pump_inside_general=form.elements.pump_inside_general.checked;
 row.water_unit_confirmed=form.elements.water_unit_confirmed.checked;
 row.review_flags=(p.review_flags||[]).map(flag=>({...flag,resolved:form.elements['review_'+flag.id]?.checked===true}));
 row.lighting=form.elements.replace_legacy.checked?0:p.lighting;
 row.provision=form.elements.replace_legacy.checked?0:p.provision;
 if(row.water_divisor<=0||row.general_curr<row.general_prev||row.pump_curr<row.pump_prev||
    row.caretaker_energy_curr<row.caretaker_energy_prev||row.caretaker_water_curr<row.caretaker_water_prev)
  throw Error('Confira o divisor da água e se as leituras atuais são iguais ou maiores que as anteriores.');
 const readings=store.owners.map(o=>{
  const cells=[...form.querySelectorAll(`[data-owner="${o.id}"]`)];
  const values=Object.fromEntries(cells.map(x=>[x.dataset.col,x.value===''?null:Number(x.value)]));
  for(const meter of ['energy','water'])if(values[meter+'_curr']!=null&&values[meter+'_prev']!=null&&values[meter+'_curr']<values[meter+'_prev'])
   throw Error('Leitura atual de '+o.name+' menor que a anterior.');
  return {id:activeReadings(o.id)?.id||uuid(),period_id:p.id,owner_id:o.id,...values};
 });
 if(DEMO){await saveRow('periods',{...p,...row});await saveMany('meter_readings',readings,'period_id,owner_id');}
 else{const {error}=await sb.rpc('pontal_save_period_readings',{p_period:p.id,p_inputs:row,p_readings:readings});if(error)throw Error(error.message);}
 if(form.dataset.returnGuide===p.id)active='cobrancas';
 if(form.dataset.returnDashboard===p.id)active='dashboard';
 await refresh();message('Leituras e dados do período salvos.');
}
async function submitForm(e){const form=e.target;if(!form.getAttribute('id'))return;
 e.preventDefault();const button=form.querySelector('[type=submit]');if(form.dataset.saving)return;form.dataset.saving='1';if(button)button.disabled=true;try{
 if(form.id==='alert-edit'){
  if(!technicalArea())throw Error('Acesso exclusivo do perfil técnico.');
  const d=getForm(form);
  const {error}=await sb.rpc('pontal_alertas_editar',{
   p_id:form.dataset.itemId,p_title:d.title,p_body:d.body,p_mode:d.mode||null,
   p_date:d.date||null,p_audience:d.audience||null,p_whatsapp:d.whatsapp==='on'
  });
  if(error)throw Error(error.message);
  hideModal();await alertPanel();message('Alteração salva.');return;
 }
 if(['alert-popup','alert-reminder'].includes(form.id)){
  if(!technicalArea())throw Error('Acesso exclusivo do perfil técnico.');
  const d=getForm(form),popup=form.id==='alert-popup',all=popup&&d.recipient==='all';
  if(all&&!confirm('Enviar este aviso para todos os cadastrados?'))return;
  const {error}=await sb.rpc('pontal_alertas_criar',{p_id:form.dataset.itemId||=uuid(),p_title:d.title,p_body:d.body,p_mode:popup?'popup':d.mode,p_date:popup?null:d.date,p_audience:popup?(all?'all':'account'):d.audience,p_account:popup&&!all?d.recipient:null,p_whatsapp:!popup&&d.whatsapp==='on'});
  if(error)throw Error(error.message);hideModal();await alertPanel();message(popup?'Aviso enviado.':'Lembrete salvo.');return;
 }
 if(form.id==='guide-receipt'){
  assertAdmin();const id=form.dataset.id,row=activeExpenses(periodId).find(e=>e.id===id);
  if(!row||row.receipt_name)throw Error('Confira a despesa novamente.');
  const receipt=await prepareReceipt(form.elements.document.files[0]);if(!receipt.receipt_path)throw Error('Escolha um comprovante.');
  if(DEMO){Object.assign(row,receipt);saveDemo();}
  else{const result=await sb.from('expenses').update(receipt).eq('id',id).is('receipt_path',null).select('id').maybeSingle();
   if(result.error||!result.data){await sb.storage.from('expense-receipts').remove([receipt.receipt_path]);throw Error('Não foi possível anexar. Reabra a despesa.');}}
  hideModal();await refresh();return;
 }
 if(form.id==='owner-roles-form'){
  assertAdmin();
  const d=getForm(form),ownerId=form.dataset.owner;
  const summary=representativeSummary(store.owners.find(o=>o.id===ownerId),ownerships.find(o=>o.owner_id===ownerId),d,ownLots(ownerId).map(l=>l.number));
  if(!summary){message('Nenhum representante foi alterado.');return;}
  if(!confirm(summary))return;
  const {error}=await sb.rpc('pontal_set_owner_roles',{p_owner:ownerId,p_billing:d.billing_user_id||null,p_voting:d.voting_user_id||null});
  if(error)throw Error(error.message);
  await returnAfterRegistryEdit();message('Representantes atualizados para as próximas consultas.');return;
 }
 if(form.id==='select-payment-form'){await generateSelectedPayment([...form.querySelectorAll('[name=debt_id]:checked')].map(x=>x.value),currentOwnerId,readPayOn(form));return;}
 if(form.id==='profile-edit-request-form'){
  if(profileOwner().id!==form.dataset.owner)throw Error('Cadastro não autorizado.');
  const {error}=await sb.rpc('pontal_request_profile_edit',{p_owner:form.dataset.owner,p_reason:getForm(form).reason});
  if(error)throw Error(error.message);
  if(modalTrail.length)await goBack();else hideModal();await showPersonalProfile();message('Pedido enviado à administração.');return;
 }
 if(form.id==='ranch-form'){await saveRanch(form);return;}
 if(form.id==='identity-documents-form'){await saveIdentityDocuments(form);return;}
 if(form.id==='personal-profile-form'){await savePersonalProfile(form);return;}
 if(form.id==='household-invite-form'){await issueHouseholdInvite(form);return;}
 if(form.getAttribute('id')==='governance-form'){await saveGovernance(form);return;}
 if(form.id==='navigation-depart-form'){await saveNavigation(form);return;}
 if(form.id==='referral-form'){await saveReferral(form);return;}
 if(form.id==='caretaker-account-form'){await changeCaretaker('set',getForm(form).email);return;}
 if(form.id==='caretaker-profile-form'){
  assertCaretakerAccess();await saveCaretakerProfile(sb,form);await showCaretakerAccount();message('Identificação do caseiro salva.');return;
 }
 assertAdmin();switch(form.getAttribute('id')){
  case 'fund-form':{
   const fields=getForm(form),undo=form.dataset.reverse;
   fields.fund=form.dataset.fund;
   if(undo)fields.kind='reverse';
   const {row,params}=fundOperation(store,fields,todayISO(),undo||(form.dataset.entryId||=uuid()));
   checkBankDivision(store,row,todayISO());
   if(!confirm(reservePreview(store,row,todayISO(),brl)))return;
   if(DEMO)await saveRow('finance_fund_movements',row);
   else{
    const {error}=await sb.rpc('pontal_fund_record',params);
    if(error)throw Error(error.message);
   }
   hideModal();await refresh();message(undo?'Movimento estornado.':'Divisão da conta atualizada.');break;
  }
  case 'bank-opening-form':{
   const values=openingValues(getForm(form),latestOpening(store),todayISO());
   if(DEMO)await saveRow('finance_openings',{id:uuid(),...values,created_at:new Date().toISOString(),starts_on:startDate});
   else{
    const {error}=await sb.from('finance_openings').insert(values);
    if(error)throw Error(error.code==='23505'?'Já existe outra versão da abertura. Atualize o Caixa antes de continuar.':error.message);
   }
   hideModal();await refresh();message('Abertura registrada.');break;
  }
  case 'bank-preview-form':{
   const output=$('#preview-difference');
   output.textContent='';
   output.textContent=comparePreview(store,todayISO(),getForm(form),brl);
   output.insertAdjacentHTML('beforeend',bankDay(store,getForm(form).until,todayISO(),{brl,h,fmtDate}));
   form.oninput=()=>{output.textContent='';};
   delete form.dataset.pontalEdited;
   break;
  }
  case 'bank-compare-form':{
   const today=todayISO(),until=getForm(form).until;
   if(!validFinancialRange(startDate,until,today))throw Error('Confira a data do extrato.');
   const {bank}=financialOverview(store,{from:startDate,to:until},today);
   const delta=Math.round(Number(getForm(form).statement)*100)-bank.closing;
   delete form.dataset.pontalEdited;
   $('#bank-difference').textContent=delta?'Extrato menos saldo calculado em '+fmtDate(until)+': '+brl(delta/100)+'. Confira os lançamentos antes de ajustar.':'Os saldos coincidem. Confira também os movimentos do extrato.';
   $('#bank-difference').insertAdjacentHTML('beforeend',bankDay(store,until,today,{brl,h,fmtDate}));
   form.oninput=()=>{$('#bank-difference').textContent='';};
   break;
  }
  case 'cash-year-form':{
   openedReport=annualCashReport(store,getForm(form).year,todayISO());
   delete form.dataset.pontalEdited;
   showTableReport(openedReport.title,openedReport);
   break;
  }
  case 'finance-report-form':{
   const {from,to}=getForm(form),today=todayISO();
   if(!validFinancialRange(from,to,today))throw Error('Informe um período válido até hoje.');
   const overview=financialOverview(store,{from,to},today);
   openedReport={...financialAccountabilityReport(overview),filenamePeriod:from+'_a_'+to};
   delete form.dataset.pontalEdited;
   showTableReport(openedReport.title,openedReport);
   break;
  }
  case 'finance-range-form':{
   const {from,to}=getForm(form);
   if(!validFinancialRange(from,to,todayISO()))throw Error('Informe um período válido até hoje.');
   financeRange={from,to};render();break;
  }
  case 'finance-due-form':{
   assertAdmin();
   const entry=findFinancialEntry(form.dataset.id),date=getForm(form).due_on;
   if(entry.direction!=='payable'||entry.cancelled_at||!date||date<entry.issued_on)throw Error('Confira a conta e o vencimento.');
   if(DEMO)await saveRow('finance_entries',{id:entry.id,due_on:date});
   else {const {error}=await sb.rpc('pontal_finance_due_date',{p_id:entry.id,p_previous:form.dataset.previous,p_due:date});if(error)throw Error(error.message);}
   hideModal();await refresh();message('Vencimento atualizado.');break;
  }
  case 'paid-expense-form':await savePaidExpense(form);break;
  case 'paid-expense-review':await savePaidExpense(form.expenseSource,form,e.submitter);break;
  case 'finance-entry-form':await saveFinancialEntry(form);break;
  case 'finance-supplier-form':await saveFinancialSupplier(form);break;
  case 'finance-settlement-form':await settleFinancialEntry(form);break;
  case 'finance-correction-form':await correctFinancialEntry(form);break;
  case 'manual-billing-form':await saveManualBilling(form);break;
  case 'note-form':await saveNote(form);break;
  case 'reopen-form':await reopenMonth(form);break;
  case 'community-form':await saveCommunity(form);break;
  case 'caretaker-salary-form':{const p=activePeriod();const d=getForm(form),salary=asMoney(d.caretaker);
   if(!p||p.id!==form.dataset.period||p.status==='closed'||salary<0)throw Error('Confira a competência e o salário-base.');
   if(DEMO)await saveRow('periods',{...p,caretaker:salary,caretaker_salary_in_fee:form.elements.included.checked});
   else{const {error}=await sb.from('periods').update({caretaker:salary,caretaker_salary_in_fee:form.elements.included.checked}).eq('id',p.id).eq('status','draft').select('id').single();if(error)throw Error(error.message);}
   if(guideReturn&&guideMonth===p.id){active='cobrancas';guideReturn=false;}
   await refresh();message('Salário do caseiro salvo.');break}
  case 'expense-form':{const d=getForm(form);if(!d.title?.trim())throw Error('Descreva a despesa ou taxa');if(num(d.amount)<=0)throw Error('Informe valor maior que zero');
    d.end_period=d.repeat==='once'?d.start_period:d.end_period;if(!validMonth(d.start_period)||!validMonth(d.end_period))throw Error('Competência inválida');if(d.scope==='selected'&&!Array.from(form.elements.target_owner_ids.selectedOptions).length)throw Error('Selecione destinatários');if(d.end_period<d.start_period)throw Error('Último mês anterior ao primeiro.');
    if(store.periods.some(p=>p.status==='closed'&&p.id>=d.start_period&&p.id<=d.end_period))throw Error('Há mês já fechado no intervalo. Lance essa despesa somente em competências ainda abertas.');
    const receipt=await prepareReceipt(form.elements.receipt.files[0]);
    await saveRow('expenses',{id:form.dataset.entryId||(form.dataset.entryId=uuid()),title:d.title.trim(),kind:d.kind,amount:asMoney(d.amount),start_period:d.start_period,end_period:d.end_period,scope:d.scope,mode:d.repeat==='installments'?'installments':'monthly',target_owner_ids:Array.from(form.elements.target_owner_ids.selectedOptions).map(x=>x.value),notes:d.notes||'',...receipt,created_at:new Date().toISOString()});hideModal();await refresh();message('Cobrança extraordinária cadastrada.');break}
  case 'payout-form':{const d=getForm(form);if(num(d.amount)<=0)throw Error('Informe valor maior que zero');if(!d.paid_at||!validMonth(d.period_id))throw Error('Informe data e competência válidas');
    const receipt=await prepareReceipt(form.elements.receipt.files[0]);await saveRow('employee_payouts',{id:form.dataset.entryId||(form.dataset.entryId=uuid()),type:d.type,amount:asMoney(d.amount),paid_at:d.paid_at,period_id:d.period_id,notes:d.notes||'',...receipt,created_at:new Date().toISOString()});hideModal();await refresh();message('Pagamento de férias/13º registrado na reserva.');break}
  case 'newmonth-form':await newMonth(form);break;
  case 'readings-form':await saveReadings(form);break;
  case 'owner-form':{const d=getForm(form);if(!d.name?.trim())throw Error('Informe o nome');d.whatsapp=String(d.whatsapp||'').replace(/\D/g,'');d.monthly_fee=d.monthly_fee===''?null:asMoney(d.monthly_fee);if(d.monthly_fee!==null&&d.monthly_fee<0)throw Error('Taxa negativa');d.opening_balance=asMoney(d.opening_balance);if(d.opening_balance!==asMoney(store.owners.find(o=>o.id===d.id)?.opening_balance)){d.opening_balance_source='Saldo informado manualmente pelo síndico em '+todayISO();d.opening_breakdown=[];}d.is_syndic=store.owners.find(o=>o.id===d.id)?.is_syndic??false;d.active=form.elements.active.checked;d.opening_balance_reviewed=form.elements.opening_balance_reviewed.checked;d.login_user_id=d.login_user_id.trim()||null;
     await saveRegistryRecord('owners',d);break}
  case 'lot-form':{const d=getForm(form);if(!d.number.trim())throw Error('Informe o lote');d.number=normalizeLot(d.number);d.monthly_fee=d.monthly_fee===''?null:asMoney(d.monthly_fee);d.built=form.elements.built.checked;d.solar_opt_in=form.elements.solar_opt_in.checked;
     await saveRegistryRecord('lots',d);break}
  case 'payment-adjust-form':await submitPaymentAdjustment(form);break;
  case 'opening-breakdown-form':await submitOpeningBreakdown(form);break;
  case 'payment-form':{const titular=store.owners.find(o=>o.id===form.elements.owner_id.value);if(!titular)throw Error('Escolha o titular do recebimento.');updatePaymentReference(form);const d=getForm(form);if(asMoney(d.amount)<=0)throw Error('Valor precisa ser positivo');if(!d.paid_at||d.paid_at>todayISO())throw Error('Informe uma data de recebimento até hoje');d.id=form.dataset.entryId||(form.dataset.entryId=uuid());d.amount=asMoney(d.amount);const requestId=d.payment_request_id||null,request=(store.payment_requests||[]).find(r=>r.id===requestId);d.debt_targets=request?request.debt_targets:[...form.elements.debt_targets.selectedOptions].map(x=>x.value);d.payment_request_id=requestId;
   if(request&&request.owner_id!==titular.id)throw Error('A solicitação pertence a outro titular.');
   const wa=form.waProof,proof=wa?.file||form.querySelector('#bank-proof')?.files[0];
   if(proof)await validateProof(proof);
   if(!form.isConnected)return;
   assertAdmin();
   const lots=ownLots(titular.id).map(l=>l.number).join(', ');
   if(!DEMO&&store.late_fees?.enabled){
    const terms=await readLateTerms(sb);
    if(!form.isConnected)return;
    assertAdmin();
    if(JSON.stringify(terms)!==JSON.stringify(store.late_fees)||terms.today!==todayISO())throw Error('A data ou os índices mudaram. Atualize antes da baixa.');
   }
   const bankId=d.bank_id?.trim()||'';delete d.bank_id;
   if(bankId&&(d.method!=='pix'||!/^[a-zA-Z0-9]{32}$/.test(bankId)))throw Error('Confira o ID da transação Pix no extrato. Informe os 32 caracteres.');
   if(!bankId&&store.payments.some(p=>p.owner_id===titular.id&&p.paid_at===d.paid_at&&Number(p.amount)===d.amount&&p.id!==d.id)&&
    !confirm('Já existe um recebimento do mesmo valor para este titular nesta data. Confira o extrato. São dois depósitos diferentes?'))return;
   const solar=receiptDistribution(form,d.amount,d.owner_id);
   const preview=paymentAllocationPreview(store,{...d,amount:round(d.amount-solar.amount)},todayISO());
   const lines=preview.rows.map(row=>'- '+(row.period?labelMonth(row.period):row.label)+': '+brl(row.amount)+' de abatimento'+(row.fees?' ('+brl(row.fees)+' de encargos e '+brl(row.principal)+' de principal)':''));
   const forwarded=round(preview.rows.reduce((n,a)=>n+(a.nextFees||0),0));
   if(forwarded)lines.push('Encargos para a próxima fatura · '+brl(forwarded));
   if(solar.amount)lines.push('Energia solar · '+brl(solar.amount)+(solar.left?' · restam '+brl(solar.left):' · cota quitada'));
   const allocationText=(lines.length?lines.join('\n'):'Nenhuma fatura receberá abatimento com os dados carregados.')+
     (preview.unallocated>0?'\nCrédito deste recebimento · '+brl(preview.unallocated):'');
   if(!confirm('Registrar '+brl(d.amount)+' para '+titular.name+'?\nLotes: '+(lots||'sem lote')+' · '+fmtDate(d.paid_at)+
     '\n\nPrevisão de abatimento pelo saldo atual:\n'+allocationText+
     '\nCrédito disponível após a baixa · '+brl(preview.credit)+'\nPosição líquida prevista: '+brl(Math.abs(preview.balance))+(preview.balance<0?' de crédito':preview.balance>0?' em aberto':forwarded?' · principal pago, encargos a faturar':' · em dia')+
     '\nConfira o titular, o depósito e as competências antes de confirmar.'+
     (wa?'\nO comprovante do WhatsApp será anexado.':proof?'\nAnexar o comprovante bancário selecionado a este recebimento.':'')))return;
   if(DEMO){
    if(solar.amount){
     const id=uuid();
     (store.payment_adjustments??=[]).push({id,payment_id:d.id,owner_id:d.owner_id,kind:'solar',amount:solar.amount,effective_on:d.paid_at,solar_balance_after:solar.left,solar_quota:solar.due,reason:'Energia solar'});
     store.solar_transactions.push({id,participant_id:solar.participant,kind:'payment',source_key:'recebimento:'+d.id,amount:solar.amount,paid_at:d.paid_at});
    }
    await saveRow('payments',d);
   }else{const {error}=await sb.rpc(solar.amount?'pontal_record_split_payment':bankId?'pontal_payment_with_id':wa?'pontal_record_wa_payment':'pontal_record_payment',{...(solar.amount?{p_solar:solar.amount,p_expected:solar.expected,p_participant:solar.participant,p_bank_id:bankId||null,p_event:wa?.id||null}:bankId?{p_bank_id:bankId,p_event:wa?.id||null}:wa?{p_event:wa.id}:{}),p_id:d.id,p_owner:d.owner_id,p_date:d.paid_at,p_amount:d.amount,p_method:d.method,p_reference:d.reference,p_targets:d.debt_targets,p_request:requestId});if(error)throw Error(error.message);}
   // Falha no arquivo não desfaz o crédito e nunca repete a RPC financeira.
   hideModal();
   let proofFailed=false;
   if(proof){
    try{assertAdmin();await saveBankProof(sb,d.id,proof);}
    catch{proofFailed=true;}
    if(wa&&!proofFailed)await wa.finish().catch(()=>message('Pagamento e anexo salvos. Confira o atendimento no WhatsApp.'));
   }
   if(solar.amount&&!DEMO&&adminAllowed()){
    try{
     const {data,error}=await sb.from('solar_transactions').select('*').eq('participant_id',solar.participant);
     if(!error&&data&&adminAllowed())store.solar_transactions=[...store.solar_transactions.filter(t=>t.participant_id!==solar.participant),...data];
     else throw Error();
    }catch{message('Recebimento gravado. Atualize a tela para ver o saldo solar.');}
   }
   showPaymentReceipt(d.id,true,proofFailed);
   break;
  }
  case 'access-invite-form':{const d=getForm(form);await issueAccessInvite(d.owner_id,d.recipient_label);break}
  case 'member-form':{const d=getForm(form);if(!/^[0-9a-f-]{36}$/i.test(d.user_id))throw Error('UID inválido');if(DEMO){store.owner_members.push({owner_id:d.owner_id,user_id:d.user_id});saveDemo()}else{const {error}=await sb.from('owner_members').insert(d);if(error)throw Error(error.message)}await returnAfterRegistryEdit();message('Acesso adicional autorizado.');break}
  case 'lotaccess-form':{const d=getForm(form);if(!d.owner_id)throw Error('Selecione um coproprietário');
   const lot=store.lots.find(l=>l.id===d.lot_id),owner=store.owners.find(o=>o.id===d.owner_id);
   if(!owner||!lot||owner.id===lot.owner_id)throw Error('Confira o lote e o coproprietário.');
   if(!confirm('Autorizar '+owner.name+' a consultar o lote '+lot.number+'?\nEsse acesso não cria cobrança separada e não dá acesso às faturas do outro titular.'))return;
   if(DEMO){store.lot_access.push(d);saveDemo()}else{const {error}=await sb.from('lot_access').insert(d);if(error)throw Error(error.message)}await returnAfterRegistryEdit();message('Coproprietário autorizado.');break}
  case 'notice-form':{
   assertAdmin();
   const d=getForm(form),title=d.title.trim(),body=d.body.trim();
   if(!title||!body)throw Error('Preencha o assunto e a mensagem.');
   const targets=d.audience==='selected'?[...new Set(new FormData(form).getAll('target_owner_ids'))]:[];
   const day=todayISO(),scheduled=d.publish_on>day;
   if(!d.publish_on||d.publish_on<day)throw Error('Escolha hoje ou uma data futura para a publicação.');
   if(d.urgent_until&&d.urgent_until<d.publish_on)throw Error('O destaque não pode terminar antes da publicação.');
   const prompt=noticeConfirmation(title,d.audience,targets,store.owners,ownLots,
    scheduled?fmtDate(d.publish_on):'',d.urgent_until?fmtDate(d.urgent_until):'');
   if(!confirm(prompt))return;
   const row={id:form.dataset.entryId||=uuid(),title,body,publish_on:d.publish_on,urgent_until:d.urgent_until||null,category:d.category,
    audience:d.audience,target_owner_ids:targets,created_at:new Date().toISOString()};
   await saveRow('announcements',row);
   hideModal();active='mensagens';await refresh();message(scheduled?'Aviso agendado para '+fmtDate(d.publish_on)+'.':'Aviso publicado no mural.');break;
  }
  case 'allocation-rule-form':await saveAllocationRule(form);break;case 'redeem-invite-form':await redeemInvite(form);break;case 'financiallink-form':await saveFinancialLink(form);break;case 'feerule-form':await saveFeeRule(form);break;case 'solar-addendum-form':await saveSolarAddendum(form);break;case 'solarparticipant-form':await saveSolarParticipant(form);break;case 'solartransaction-form':await saveSolarTransaction(form);break;case 'pix-form':{const d=getForm(form);d.pix_enabled=form.elements.pix_enabled.checked;
    if(d.pix_enabled&&(!d.pix_key||!d.pix_name||!d.pix_city))throw Error('Preencha chave, nome e cidade antes de ativar o Pix');await saveRow('payment_config',{id:1,...d});await refresh();message('Configurações de Pix atualizadas.');break}
 }
 }catch(err){fail(err)}finally{delete form.dataset.saving;if(button)button.disabled=false}
}
function normalizeLot(s){const v=String(s).toUpperCase().replace(/\s+/g,'').replace(/^(\d+)([AB])$/,'$1-$2');return v}
function importXlsx(){
 const period=periodId,actor=remoteUser?.id,profile=workingProfile,source=active;
 function checkContext(){
  assertAdmin();
  if(DEMO||!actor||!accountIsAdmin||actor!==remoteUser?.id||profile!==workingProfile||source!==active)
   throw Error('Volte à área administrativa e selecione a planilha novamente.');
  if(archivePeriodId||periodId!==period||activePeriod()?.status!=='draft')throw Error('Selecione uma competência em rascunho e confira o mês da planilha.');
  if(dirtyForm($('#app .shell')))throw Error('Salve as alterações em tela antes de importar.');
 }
 checkContext();
 const input=document.createElement('input');input.type='file';input.accept='.xlsx,.xls';
 input.addEventListener('change',async()=>{
  const file=input.files?.[0];if(!file)return;
  try{
   checkContext();
   const xlsx=await loadSheets();
   const book=xlsx.read(await file.arrayBuffer(),{type:'array',cellDates:true});
   const rows=readMonthlyBook(book,xlsx,period);
   const original=await importState(sb,period);
   checkContext();
   const plan=planReadings(rows,original,file.name,uuid);
   const dialog=showModal('Conferir importação de leituras',readingsPreview(plan,h),true);
   const form=dialog.querySelector('[data-reading-import]'),submit=form.querySelector('[type=submit]');
   form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(!submit||submit.disabled||!form.reportValidity())return;
    const status=form.querySelector('[data-import-status]');
    const cancel=form.querySelector('[data-action=closemodal]');
    form.dataset.saving='1';submit.disabled=true;cancel.disabled=true;
    status.textContent='Reconferindo os valores antes de gravar…';
    try{
     await commitReadings(sb,plan,original,()=>{
      checkContext();
      if(!dialog.isConnected)throw Error('A prévia foi encerrada.');
     });
     hideModal();await refresh();message('Linhas conferidas importadas para '+labelMonth(period)+'.');
    }catch(error){
     if(!dialog.isConnected){fail(Error('Confira as leituras e recarregue a página antes de tentar novamente.'));return;}
     status.textContent=error.message+' A importação foi interrompida. Confira os dados antes de repetir, pois algumas linhas podem ter sido gravadas.';
     cancel.disabled=false;cancel.textContent='Fechar';delete form.dataset.saving;
     status.setAttribute('role','alert');
    }
   });
  }catch(error){fail(error);}
 });
 input.click();
}
function downloadNoticeQueue(id){const a=store.announcements.find(x=>x.id===id);if(!a||noticeState(a,todayISO())==='scheduled')return;const text=`*PONTAL DA SERRA — ${a.title.toUpperCase()}*\n\n${a.body}\n\nAdministração do condomínio.`;
 const owners=orderedOwners().filter(o=>a.audience==='all'||(a.target_owner_ids||[]).includes(o.id));
 const rows=[['Condômino','WhatsApp','Assunto','Texto preparado','Link WhatsApp'],...owners.map(o=>{const d=String(o.whatsapp||'').replace(/\D/g,'');const f=d.startsWith('55')?d:'55'+d;return[o.name,o.whatsapp,a.title,text,d.length>=10?`https://wa.me/${f}?text=${encodeURIComponent(text)}`:'SEM NÚMERO']})];
 saveCSV(`Pontal_Serra_Comunicado_${a.category}_${Date.now()}.csv`,rows);message('Lista de destinatários e mensagens preparada. O envio assistido é individual.');}
function downloadWhatsappQueue(){const rows=[['Proprietário','Lotes','Destinatário da cobrança','WhatsApp','Saldo','Mensagem pronta','Link para abrir conversa'],...orderedOwners().filter(o=>ownerBalance(o.id)>.009).map(o=>[o.name,ownLots(o.id).map(l=>l.number).join('/'),billingContact(o).name,billingContact(o).phone,round(ownerBalance(o.id)),paymentMessage(o),waLink(o)||''])];saveCSV(`Pontal_Serra_WhatsApp_${periodId}.csv`,rows)}
async function copyText(s){try{await navigator.clipboard.writeText(s);message('Copiado!')}catch{message('Não foi possível copiar pelo navegador.') }}
function copyGroup(){if(store.owners.some(o=>o.active!==false&&o.opening_balance_reviewed===false))throw Error('Confira os saldos de abertura antes de divulgar o balancete coletivo.');const s=monthSummary();copyText(`*PONTAL DA SERRA — BALANCETE ${labelMonth(periodId).toUpperCase()}*\n\nFaturas emitidas: ${monthlyInvoices().length}\nTotal cobrado no período: ${brl(s.billed)}\nRecebido em ${labelMonth(receiptMonth)} (data do pagamento): ${brl(s.received)}\nSaldo total em aberto: ${brl(s.debt)}\n\nPara consultar faturas pessoais, acesse o aplicativo com seu usuário e senha.\nAdministração.`)}
async function scanCouncil(){
 const screen=$('#council-board');
 const latest=reviewQueue(councilReviews,councilAudits).map(g=>g.versions[0]).filter(r=>r.can_audit&&!councilAudits.has(r.id));
 let failed=0;
 for(const r of latest){
  if(!screen?.isConnected)return;
  try{
   const {data,error}=await sb.rpc('pontal_get_council_audit',{p_id:r.id});if(error)throw error;
   if(!screen.isConnected)return;
   councilAudits.set(r.id,auditSummary(buildCouncilAudit(data)));
  }catch{failed++;}
 }
 if(screen?.isConnected){render();$('#council-board')?.scrollIntoView();message(failed?failed+' competência(s) ainda sem conferência. Tente novamente.':'Conferência atualizada.');}
}
async function clickHandler(e){const el=e.target.closest('[data-action]');if(!el)return;const action=el.dataset.action,id=el.dataset.id;
 if(registrationGate&&action!=='logout')return;
 if(el.dataset.busy)return;
 // Desativar temporariamente o botão tira dele o foco do teclado.
 if(!modalOpen&&el===document.activeElement)pendingModalOrigin=el;
 el.dataset.busy='1';const oldDisabled=el.disabled;if('disabled' in el)el.disabled=true;try{
 if(action==='solar-phone')return await openSolarPhone();
 if(action.startsWith('wa-')){
  assertAdmin();if(DEMO)return;
  const actor=remoteUser?.id;
  return await waAction(action,id,{sb,showModal,openProof:openWaReceipt,technical:technicalArea(),h,brl,message,entries:store.finance_entries||[],
   stillAdmin:()=>adminAllowed()&&actor===remoteUser?.id,
   openPayable:()=>openFinancialAction('finance-new','payable')});
 }
 if(action==='alert-panel'){await alertPanel();return;}
 if(action==='alert-edit'){await alertPanel(id);return;}
 if(action==='alert-toggle'){
  if(!technicalArea())return;
  const {error}=await sb.rpc('pontal_alertas_ativar',{p_id:id,p_enabled:el.dataset.enabled==='true'});
  if(error)throw Error(error.message);hideModal();await alertPanel();return;
 }
 if(action.startsWith('note')&&!technicalArea())return;
 if(action==='notice-remove'){
  assertAdmin();
  const notice=store.announcements.find(row=>row.id===id);
  if(!notice||!confirm('Excluir do mural o aviso “'+notice.title+'”? Mensagens já enviadas pelo WhatsApp serão mantidas.'))return;
  if(DEMO)await deleteRow('announcements',id);
  else {const {error}=await sb.from('announcements').delete().eq('id',id).select('id').single();if(error)throw Error(error.message);}
  await refresh();message('Aviso excluído do mural.');return;
 }
 if(action==='conecta-directory'&&showConecta()){active='diretorio';render();const panel=document.querySelector('pontal-resident-directory details');if(panel)panel.open=true;return;}

 if(action==='theme-options'||action==='text-size'){
  const options=action==='text-size'?preferenciaDeLetras()+themeMenu():themeMenu()+preferenciaDeLetras();
  showModal('Letra e tema',options+'<button class="btn primary" data-action="closemodal">Concluir</button>');return;
 }
 if(action==='nav'){
  if(restricted(id)&&(DEMO||!technicalArea()))return;
  guideReturn=false;
  if(id==='mapalotes')mapTarget=el.dataset.lot||'';
  if($('#resident-search')&&lastPage&&id!==active)lastPage.search={term:$('#resident-search')?.value||'',top:window.scrollY};
 }
 if(action==='council-scan'){if(!DEMO)await scanCouncil();return;}
 if(action==='guide-salary'){
  assertAdmin();guideMonth=periodId;guideStep=3;guideReturn=true;
  registrySection='caretaker';active='cadastros';render();
  $('#caretaker-salary-form [name="caretaker"]')?.focus();return;
 }
 if(action==='guide-field'){
  assertAdmin();if(active!=='cobrancas')return;
  active='leituras';render();const f=$('#readings-form');
  const input=id?[...f.querySelectorAll('[data-owner]')].find(i=>i.dataset.owner===id&&i.dataset.col===el.dataset.col):f.elements.namedItem(el.dataset.col);
  f.dataset.returnGuide=periodId;
  if(input){const inside=input.closest('details');if(inside)inside.open=true;input.focus();input.scrollIntoView({block:'center'});}
  return;
 }
 if(action==='guide-settings'||action==='guide-council'){
  assertAdmin();guideReturn=true;active=action==='guide-council'?'gestao':'ajustes';render();return;
 }
 if(action==='guide-return'){assertAdmin();guideReturn=false;active='cobrancas';render();return;}
 if(action==='receipt-guide'){await openReceipt('expense',id);return;}
 if(action==='guide-receipt'){assertAdmin();const expense=activeExpenses(periodId).find(r=>r.id===id);if(!expense||expense.receipt_name)return;
  showModal('Anexar comprovante',`<p>${h(expense.title)}</p><form id="guide-receipt" data-id="${h(id)}"><label>Foto ou PDF<input type="file" name="document" accept="image/jpeg,image/png,image/webp,application/pdf" required></label><button type="submit" class="btn primary">Salvar comprovante</button></form>`);return;
 }
 if(action==='manage-features'){
  showModal('Destaques da tela inicial','<div id="feature-manager">Carregando…</div>',true);
  await manageFeatures($('#feature-manager'),{sb,h,labels:areaNames,fmtDate,onSaved:refreshHomeFeatures});return;
 }
 if(action==='bill-breakdown'){
  const scope=el.closest('[role=dialog]')||el.closest('[data-invoice-explanation]');
  const details=scope?.querySelector('[data-bill-details]');
  if(details){
   if(details.tagName==='DETAILS')details.open=true;
   (details.querySelector(':scope > summary')||details).focus({preventScroll:true});
   details.scrollIntoView({block:'start'});
  }
  return;
 }
 if(action==='understand-bill'){
  const bill=invoiceRecord(id);if(role!=='owner'||bill?.owner_id!==currentOwnerId)throw Error('Fatura indisponível.');
  hideModal();periodId=bill.period_id;active='explicacao';render();return;
 }
 if(action==='invoice-photo'){await openBillPhoto(id,el.dataset.kind,el);return;}
 if(action==='ownroles'){showOwnerRoles(id);return;}
 if(action==='profileauthorize'){await authorizeProfileEdit(el.dataset.owner,id);return;}
 if(action==='admin-bills'){openAdminBills();return;}
 if(action==='assist-prepare'){await prepareAssistedBills(el);return;}
 if(action==='copy-pix'||action==='share-pix')return await pixAction(el);
 if(action==='paydebt'){await generateSelectedPayment([id],el.dataset.owner,readPayOn(el.closest('[role=dialog]')));return;}
 if(action==='profile-exit'){await exitWorkingProfile();return;}
 if(action==='profile-preview'){await openWorkingProfile(id);return;}
 if(action==='support-diagnostics'){await showTechnicalDiagnostics();return;}
 if(action==='syndic-preview'){await openWorkingProfile('syndic');return;}
 if(['usage-report','usage-history','usage-stop'].includes(action)){
  if(!technicalArea()||DEMO)return;
  if(action==='usage-history'){
   const offset=Math.max(0,Number(el.dataset.offset)||0);
   const {data,error}=await sb.rpc('pontal_app_usage_report',{p_user:id,p_offset:offset});
   if(error)throw Error('Não foi possível abrir o histórico.');
   const title='Histórico de '+el.dataset.name;
   showModal(title,usageHistoryHtml(data.events,id,el.dataset.name,offset,h),true);
   appendDocumentPdf($('#modal-root .modal'),title);
   return;
  }
  if(action==='usage-stop'){
   if(!confirm('Encerrar a coleta de uso agora?'))return;
   const {error}=await sb.rpc('pontal_stop_app_usage');
   if(error)throw Error('Não foi possível encerrar o acompanhamento.');
  }
  await showSupportUsage();
  return;
 }
 if(action==='support-access'||action==='support-usage'){
  if(!technicalArea())return;
  if(action==='support-access')showSupportAccess();else await showSupportUsage();
  return;
 }
 if(action==='dashboard-query'||action==='closing-alerts'){
  if(!adminAllowed()||active!=='dashboard'||archivePeriodId||collectorScreen)return;
  if(action==='closing-alerts'){
   const alerts=$('#closing-alerts');
   if(alerts){alerts.closest('.management-month').open=true;alerts.open=true;alerts.querySelector('summary').focus();alerts.scrollIntoView({block:'center'});}
   return;
  }
  const status=el.dataset.status;
  if(!['payable','receivable','owners'].includes(id)||!['today','overdue','next7'].includes(status))return;
  financeSection='queries';active='financeiro';render({source:id,status});
  const query=$('.cash-query.from-dashboard');
  if(query){const heading=query.querySelector('#cash-results h2');heading.tabIndex=-1;heading.focus({preventScroll:true});query.scrollIntoView({block:'start'});}
  return;
 }
 if(action==='fix-reading'){
  assertAdmin();
  const p=activePeriod();
  if(active!=='dashboard'||!p||p.status==='closed')return;
  active='leituras';render();
  const form=$('#readings-form'),input=[...form.querySelectorAll('[data-owner]')].find(i=>i.dataset.owner===id&&i.dataset.col===el.dataset.col);
  if(input){form.dataset.returnDashboard=p.id;input.focus();input.scrollIntoView({block:'center'});}
  return;
 }
 if(action==='personalprofile'){await showPersonalProfile();return;}
 if(action==='membercardfull'){await showFullMemberCard();return;}
 if(action==='membercardclose'){await closeFullMemberCard();return;}
 if(action==='membercardretry'){await loadMemberCard();render();return;}
 if(action==='membercardcopy'){
  if(role!=='owner'||!memberCard)throw Error('Abra sua própria carteirinha para copiar o CPF.');
  await copyText(formatCPF(memberCard.cpf));return;
 }
 if(action==='primary-invite'){primaryInvite(id);return;}
 if(action==='linked-invite'){assertAdmin();await showHouseholdInvite(id);return;}
 if(action==='householdinvite'){await showHouseholdInvite();return;}
 if(action==='cadastro-lote'){showRegistryLot(id);return;}
 if(action==='cadastro-extrato'){showRegistryAccount(id);return;}
 if(action==='members'&&el.closest('dialog.owner-debt-dialog'))el.closest('dialog').close();
 if(action==='profiledata'){await showOwnerProfile(el.dataset.owner,id);return;}
 if(action==='setprimary'){await setPrimaryAccount(el.dataset.owner,id);return;}
 if(action==='govstatuteapprove'){await recordStatuteVote(id,'yes');return;}
 if(action.startsWith('gov')){await showGovernanceForm(action,id);return;}
 if(action==='solar-addendum'){showSolarAddendum();return;}
 if(action==='edit-ranch'){if(role!=='owner'||!currentOwnerId)throw Error('Abra seu cadastro pessoal.');showModal('Nome do rancho',ranchForm());return;}
 if(action==='lot-map-mode'){assertAdmin();lotMapMode=!lotMapMode;render();$('#app [data-action="lot-map-mode"]')?.focus();return;}
 if(action==='registry-section'){
  assertAdmin();registrySection=id;active='cadastros';render();
  if(id==='caretaker')$('#caretaker-salary')?.focus();
  return;
 }
 if(action.startsWith('finance-')){await openFinancialAction(action,id,el.dataset.kind);return;}
 if(action==='navigation-depart'){
  const {contacts}=await readNavigation(true);
  await loadPortraitUrls(contacts.map(p=>p.photo_path));
  showModal('Registrar saída',navigationForm(contacts,{h,portrait:p=>personPortrait(p,true)}));
  return;
 }
 if(action==='navigation-opt'){
  await navigationRpc('opt_in',{p_enabled:id==='on'});await loadNavigation();return;
 }
 if(action==='navigation-return'){
  if(!confirm('Confirmar que você já voltou do passeio de barco?'))return;
  if(!trackAccount()){await navigationRpc('return',{p_id:id});await loadNavigation();message('Volta confirmada.');return;}
  await track.init();await track.finish(id);return;
 }
 if(action==='manual-billing'){showManualBilling();return;}
 if(action==='manual-reset'){if(confirm('Voltar ao cálculo automático e retirar a planilha manual salva?'))await resetManualBilling();return;}
 if(action==='caretaker-account'){await showCaretakerAccount();return;}
 if(action==='caretaker-revoke'){if(confirm('Revogar a conta do caseiro?'))await changeCaretaker('revoke');return;}
 if(action==='referral-new'){if(referralsEnabled){showModal('Indicar profissional',referralForm());const form=$('#referral-form');if(form&&navigator.contacts?.select){const button=document.createElement('button');button.type='button';button.className='btn outline';button.textContent='Escolher contato do celular';form.prepend(button);button.addEventListener('click',async()=>{try{const properties=await navigator.contacts.getProperties();const fields=['name','tel'].filter(p=>properties.includes(p));if(!fields.length)throw Error('Contato indisponível');const [contact]=await navigator.contacts.select(fields,{multiple:false});if(contact){if(contact.name?.[0])form.elements.name.value=contact.name[0].slice(0,100);if(contact.tel?.[0])form.elements.phone.value=contact.tel[0].slice(0,24);}}catch{message('Não foi possível escolher um contato. Preencha os campos manualmente.');}});}}return;}
 if(action==='referral-remove'){if(confirm('Retirar esta indicação?'))await removeReferral(id);return;}
 if(action==='myarea'){if(workingProfile)await exitWorkingProfile();else await switchMyArea();return;}
 if(action==='rondacenter'){await showRonda();return;}
 if(action==='rondasignup'){renderRondaSignup();return;}
 const readActions=['nav','closemodal','invoice','printinvoice','copy','toggle','logout','ownerchoose','solarstatement','signupview','loginview','checkupdate','installapp','phone-already','finish-setup','monthlyreport','paymentreceipt','adminreport','reportcsv','reportxlsx','passkeylogin','security','passkeyregister','passkeyremove','communitydocument'];if(!readActions.includes(action))assertAdmin();switch(action){case 'notes':showNotes();break;case 'notenew':showNoteForm();break;case 'noteedit':showNoteForm(id);break;case 'notecopyall':{const pending=pendingNotesText(ownNotes());if(pending)await copyText(pending);break;}case 'notecopy':{const n=ownNotes().find(n=>n.id===id);if(!n)throw Error('Anotação não encontrada.');await copyText(noteText(n));break;}case 'notedelete':if(confirm('Excluir esta anotação?')){if(!ownNotes().some(n=>n.id===id))throw Error('Anotação não encontrada.');await deleteRow('improvement_notes',id);await refresh();showNotes();}break;case 'viewarchive':showArchive(id);break;case 'security':await showSecurity();break;case 'passkeylogin':await passkeyLogin();break;case 'passkeyregister':await activatePasskey();break;case 'passkeyremove':if(confirm('Remover esta chave? Você continuará podendo entrar com sua senha.')){await removePasskey(sb,id);await showSecurity();}break;case 'solardocument':showCommunityForm(null,null,'solar');break;case 'monthdocument':showCommunityForm(null,el.dataset.month);break;case 'communitynew':showCommunityForm();break;case 'communityedit':showCommunityForm(id);break;case 'communitydocument':await openCommunityDocument(id);break;case 'publishexplanation':await publishExplanations();break;
 case 'removehomologation':await removeHomologation();break;
 case 'simulatemonth':showSimulation();break;case 'reopenmonth':showReopen();break;case 'checkupdate':await updates.check();break;case 'phone-already':rememberInstall();if(pendingSetup())finishSetupDialog();else hideModal();break;
 case 'finish-setup':if(installedHere||phoneStandalone()){setPendingSetup(false);hideModal();message('Boas-vindas ao Pontal!');}break;
 case 'installapp':if($('#modal-root'))await startPhoneInstall(phonePlatform());else showInstallInstructions();break;case 'monthlyreport':showMonthlyReport(id);break;case 'adminreport':showAdminReport(id);break;case 'debt-image':await openDebtImage();break;case 'reportxlsx':if(!adminAllowed())throw Error('Acesso administrativo necessário');if(openedReport&&!openedReport.blocked){await loadSheets();const bytes=writePontalWorkbook(reportWorkbook(openedReport,window.XLSX),window.XLSX);downloadText('Pontal_'+(openedReport.filenamePeriod||openedReport.period)+'_'+openedReport.kind+'.xlsx',bytes,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');}break;case 'reportcsv':if(!adminAllowed())throw Error('Acesso administrativo necessário');if(openedReport&&!openedReport.blocked)downloadText('Pontal_'+(openedReport.filenamePeriod||openedReport.period)+'_'+openedReport.kind+'.csv',reportCSV(openedReport),'text/csv;charset=utf-8');break;case 'paymentreceipt':showPaymentReceipt(id);break;case 'nav':if(!['dashboard','cobrancas','relatorios','envios'].includes(id))archivePeriodId=null;if(id==='financeiro'&&active!=='financeiro')financeSection='summary';active=id;if(id==='carteirinha')await loadMemberCard();render();window.scrollTo(0,0);if(id==='carteirinha'&&memberCard)await showFullMemberCard();break;case 'reviewinvoice':reviewInvoice(id);break;case 'approveinvoice':await approveInvoice(id);break;case 'allocationrule':showAllocationRule(id,el.dataset.rule);break;case 'privateimport':preparePrivateImport();break;case 'privatecommit':await commitPrivateImport();break;case 'accessinvite':await showAccessInviteForm(id);break;case 'refreshaccess':if(el.dataset.owner)hideModal();await reloadAccessData(true);if(el.dataset.owner&&adminAllowed())showMembers(el.dataset.owner);break;case 'revokeinvite':if(confirm('Revogar este convite ainda não utilizado?')){const {error}=await sb.rpc('pontal_revoke_invite',{p_invite:id});if(error)throw Error(error.message);hideModal();await reloadAccessData(true);}break;case 'signupview':renderSignup();break;case 'loginview':renderLogin();break;case 'financiallink':showFinancialLink(id);break;case 'feerule':showFeeRule(id);break;case 'solarnew':showSolarParticipant();break;case 'solarpayment':showSolarTransaction(id);break;case 'solarcancel':showSolarCorrection(id);break;case 'solarstatement':showSolarStatement(id);break;case 'solarimport':if(DEMO)throw Error('A importação de dados reais exige o banco autenticado.');importSolar();break;case 'solarcommit':await commitSolarImport();break;case 'ownerchoose':if(!accessibleOwners().some(o=>o.id===id))throw Error('Cadastro não autorizado');currentOwnerId=id;if(individualMode)rememberedPersonalOwner=id;render();break;case 'newmonth':showNewMonth();break;case 'ownernew':showOwnerForm();break;case 'owneredit':showOwnerForm(id);break;case 'members':showMembers(id);break;case 'lotaccess':showLotAccess(id);break;case 'lotnew':showLotForm();break;case 'lotedit':showLotForm(id);break;case 'paymentnew':showPaymentForm();break;case 'paymentadjust':showPaymentAdjustment(id);break;case 'openingbreakdown':showOpeningBreakdown(id);break;case 'newexpense':showExpenseForm();break;case 'newpayout':showPayoutForm();break;case 'receipt':await openReceipt(el.dataset.kind,id);break;case 'noticenew':showNoticeForm();break;case 'removemember':if(!confirm('Retirar o acesso adicional?'))break;if(DEMO){store.owner_members=store.owner_members.filter(m=>!(m.owner_id===el.dataset.owner&&m.user_id===id));saveDemo()}else{const {error}=await sb.from('owner_members').delete().match({owner_id:el.dataset.owner,user_id:id});if(error)throw Error(error.message)}await returnAfterRegistryEdit();break;case 'removelotaccess':if(!confirm('Retirar o acesso ao lote?'))break;if(DEMO){store.lot_access=store.lot_access.filter(m=>!(m.lot_id===id&&m.owner_id===el.dataset.owner));saveDemo()}else{const {error}=await sb.from('lot_access').delete().match({lot_id:id,owner_id:el.dataset.owner});if(error)throw Error(error.message)}await returnAfterRegistryEdit();break;case 'closemodal':if(allowLeave()){if(el.closest('#lot-form,#owner-form')&&modalTrail.length)await goBack();else hideModal();}break;case 'closemonth':await closeMonth();break;case 'invoice':showInvoice(id);break;case 'printinvoice':await printInvoice(id,el);break;case 'invoicepack':await downloadInvoicePack(id,el);break;case 'invoiceemail':await openInvoiceEmail(id);break;
 case 'invoice-mail-prepare':{const label=el.textContent;try{await prepareInvoiceEmail(invoiceMailPlan,el);}finally{if(el.isConnected)el.textContent=label;}break;}
 case 'invoice-mail-connect':await connectInvoiceMailUi();break;
 case 'invoice-mail-disconnect':invoiceMailSession=null;renderInvoiceMail(invoiceMailPlan);break;
 case 'invoice-mail-pdf':{const r=invoiceMailPlan?.prepared?.find(r=>r.id===id);if(r)browserDownload(new Blob([r.pdf],{type:'application/pdf'}),r.filename);break;}
 case 'invoice-mail-drafts':{const files=(invoiceMailPlan?.prepared||[]).map(r=>({filename:r.filename.replace(/\.pdf$/,'.eml'),data:new TextEncoder().encode(invoiceEmailMime({...r,unsent:true}))}));if(files.length)browserDownload(zipInvoiceFiles(files),'Rascunhos_Faturas_'+invoicePeriodFileTag(invoiceMailPlan.month)+'.zip');break;}
 case 'invoice-mail-send':{const label=el.textContent;try{await dispatchInvoiceEmails(invoiceMailPlan,el);}finally{if(el.isConnected)el.textContent=label;}break;}
case 'copy':await copyText(el.dataset.text);break;case 'whatsapp':{
  assertAdmin();
  const o=store.owners.find(o=>o.id===id);
  if(!o||el.dataset.contact!==JSON.stringify(billingContact(o))){
   render();message('Os dados de cobrança mudaram. Confira o novo destinatário antes de continuar.');break;
  }
  const url=waLink(o);
  if(url)window.open(url,'_blank','noopener');else message('Confira o telefone em Pessoas.');
  break;
 }
 case 'export':exportData(el.dataset.type);break;case 'copygroup':copyGroup();break;case 'downloadwa':downloadWhatsappQueue();break;case 'noticewa':downloadNoticeQueue(id);break;case 'importxlsx':if(DEMO)throw Error('A importação de planilhas reais exige o banco autenticado. A demonstração utiliza somente exemplos fictícios.');importXlsx();break;
 case 'toggle':if(!DEMO)throw Error('Alternância disponível somente na demonstração.');archivePeriodId=null;role=role==='admin'?'owner':'admin';if(role==='owner'){currentOwnerId=store.owners[0]?.id;active='inicio'}else active='dashboard';render();break;
 case 'logout':await signOutCurrent();break;
 }}catch(err){fail(err)}finally{
  if(pendingModalOrigin===el)pendingModalOrigin=null;
  delete el.dataset.busy;if('disabled' in el)el.disabled=oldDisabled;
 }
}
function authLayout(content,guided=false){$('#app').innerHTML=`<div class="login"><div class="login-art"><div class="login-brand">PONTAL DA SERRA</div><img class="login-lake" src="assets/identidade/pontal-lago.webp" alt="Símbolo do Tucunaré sobre o lago da Serra da Mesa" width="360" height="360"><div><h1>Seu condomínio, em dia.</h1><p>Água, energia, faturas e avisos. Cada responsável consulta seus próprios dados.</p></div><small>Serra da Mesa · Niquelândia / Goiás</small></div><div class="login-form"><div class="login-box"><div class="auth-brand">${documentMark}</div><p class="login-community-address">${h(PONTAL_ADDRESS)}</p>${content}${guided?'':'<p><a href="instalar.html" target="_blank" rel="noopener">Como instalar e criar meu acesso</a></p>'}</div></div></div>`;}
function renderLogin(error='',email=''){track.reset();authLayout(`<div class="eyebrow">Acesso reservado</div><h2>Entre na sua conta</h2><p class="muted">Use seu e-mail e sua senha.</p>${error?`<div class="note alert">${h(error)}</div>`:''}<form id="login-form"><div class="field"><label for="login-email">E-mail</label><input id="login-email" type="email" name="email" value="${h(email)}" required autocomplete="username"></div><div class="field"><label for="login-password">Senha</label><input id="login-password" type="password" name="password" required autocomplete="current-password"></div><button class="btn primary" type="submit">Entrar</button></form><p><a href="recuperar-acesso.html">Esqueci minha senha</a></p>${supportsPasskeys()?'<p><button class="btn outline" data-action="passkeylogin">Entrar com digital, Face ID ou PIN</button><small>Se já ativado neste aparelho.</small></p>':''}<p><button class="btn light" data-action="signupview">Primeiro acesso — criar minha conta</button></p><p><button class="btn light" data-action="rondasignup">Sou responsável pelas leituras</button></p>`);}
function guidePage(html){
 authLayout(`<div class="guided-entry">${html}</div>`,true);
 window.scrollTo(0,0);
}
function nextHeading(heading,text){
 heading.textContent=text;
 heading.focus({preventScroll:true});
 window.scrollTo(0,0);
}
function stepError(form,text){
 const notice=form.querySelector('[data-step-error]');
 notice.hidden=!text;notice.textContent=text;
 if(text)notice.scrollIntoView({block:'nearest'});
}
function renderSignup(){
 guidePage(signupHtml());
 const form=$('#signup-form');
 form.querySelector('[data-existing-login]').onclick=()=>resumeLogin(form.elements.email.value.trim());
 setupCredentials(form,'Agora crie sua senha');
}
function setupCredentials(form,title,startAtPassword=false){
 const email=form.querySelector('[data-email-step]'),password=form.querySelector('[data-password-step]');
 const heading=$('.guided-entry h2'),initial=heading.textContent;
 const setStep=second=>{
  email.hidden=second;password.hidden=!second;
  password.querySelectorAll('input').forEach(el=>el.disabled=!second);
  nextHeading(heading,second?title:initial);
  stepError(form,'');
  const alternative=form.querySelector('[data-existing-account]');if(alternative)alternative.hidden=true;
 };
 form.previousStep=()=>{if(password.hidden)return false;setStep(false);return true;};
 form.addEventListener('submit',event=>{
  if(!password.hidden)return;
  event.preventDefault();event.stopPropagation();
  if(form.elements.invite&&!validInviteCode(form.elements.invite.value)){
   stepError(form,'Abra o link do convite individual que recebeu da administração. O código será preenchido para você.');return;
  }
  setStep(true);
 });
 setStep(startAtPassword);
}
function confirmationPage(email){
 guidePage(`<h2>Confirme seu e-mail</h2>
 <p>Procure a mensagem de confirmação em <strong>${h(email)}</strong>.</p>
 <p>Abra a mensagem e toque no link para confirmar seu e-mail. Se ela ainda não apareceu, confira a pasta de spam.</p>
 <p>Depois de confirmar, volte aqui para continuar o cadastro. Se você já tinha uma conta confirmada, use a senha dessa conta.</p>
 <button type="button" id="confirmed-email" class="btn primary">Continuar cadastro</button>`);
 const button=$('#confirmed-email');
 button.onclick=async()=>{
  button.disabled=true;
  try{
   const {data:{session}}=await sb.auth.getSession();
   if(session&&session.user.email?.toLowerCase()===email.toLowerCase())await refresh();
   else resumeLogin(email);
  }catch(error){message(error.message);}finally{button.disabled=false;}
 };
}
function resumeLogin(expected=''){
 guidePage(`<h2 tabindex="-1">Digite seu e-mail novamente</h2>
 <form id="login-form" data-resume>
 <div data-email-step><p>Use o mesmo e-mail que você informou ao criar a conta.</p>
 <div class="field"><label for="return-email">Seu e-mail</label><input id="return-email" type="email" name="email" value="${h(expected)}" autocomplete="username" autocapitalize="none" required></div></div>
 <div data-password-step hidden><p>${expected?`E-mail: <strong>${h(maskEmail(expected))}</strong>. `:''}Digite a senha que você criou para entrar no Pontal.</p>
 <div class="field"><label for="return-password">Sua senha do Pontal</label><input id="return-password" name="password" type="password" autocomplete="current-password" required></div><p><a href="recuperar-acesso.html">Esqueci minha senha</a></p></div>
 <p class="note alert" role="alert" data-step-error hidden></p>
 <button type="submit" class="btn primary">Continuar</button></form>`);
 const form=$('#login-form');
 if(expected)form.addEventListener('submit',event=>{
  if(form.elements.email.value.trim().toLowerCase()===expected.toLowerCase())return;
  event.preventDefault();event.stopImmediatePropagation();
  stepError(form,'Confira o e-mail. Use o mesmo endereço que recebeu a confirmação.');
 });
 setupCredentials(form,'Agora digite sua senha',!!expected);
}
async function playEntry(menuReady){
 if(DEMO||!remoteUser)return;
 await showTucunare('entrada',{menuReady});
}
async function loadWithEntry(){
 // O vídeo e a sessão carregam em paralelo. A tela só pode aparecer com os dados prontos.
 let film,notify,ok=false;
 const menuReady=new Promise(resolve=>{notify=resolve;});
 try{ok=await load(()=>{film=playEntry(menuReady);});}
 finally{notify(ok!==false);}
 if(film)await film;
 return ok;
}
async function afterSignIn(){
 const ok=await loadWithEntry();
 if(ok===false)return;
 void appUsage.record('login');
 render();
 invitePhone();
}
async function login(e){
 e.preventDefault();const f=e.target,b=f.querySelector('[type=submit]');b.disabled=true;
 try{
  const {error}=await sb.auth.signInWithPassword({email:f.elements.email.value.trim(),password:f.elements.password.value});
  if(error)throw Error(error.code==='email_not_confirmed'?'Abra seu e-mail e toque no link de confirmação antes de continuar.':'Confira o e-mail e a senha que você criou para o Pontal.');
  await afterSignIn();
 }catch(error){
  if(f.hasAttribute('data-resume'))stepError(f,error.message);
  else renderLogin(error.message,f.elements.email.value.trim());
 }finally{b.disabled=false;}
}
async function signup(e){
 e.preventDefault();const form=e.target,button=form.querySelector('[type=submit]');
 if(button.disabled)return;
 button.disabled=true;stepError(form,'');
 try{
  const result=await createAccount(sb,form,new URL('index.html',location.href).href);
  if(result.session){
   remoteUser=result.session.user;
   try{await redeem(sb,result.code);}
   catch(error){
    guidePage(claimHtml(remoteUser.email,h,result.code)+'<p class="note alert" role="alert">'+h(error.message)+'</p>');
    return;
   }
   active='inicio';
   if(await loadWithEntry()!==false)render();
  }else confirmationPage(form.elements.email.value.trim());
 }catch(error){stepError(form,error.message);if(error.accountOptions)form.querySelector('[data-existing-account]').hidden=false;}finally{button.disabled=false;}
}
async function redeemInvite(form){const button=form.querySelector('[type=submit]');if(form.dataset.saving)return;form.dataset.saving='1';button.disabled=true;try{await redeem(sb,form.elements.invite.value);await openProfileAfterInvite();}finally{delete form.dataset.saving;button.disabled=false;}}
function profileOwner(){
 if(role!=='owner'&&!profileRequired)throw Error('Abra Minha área para editar seu cadastro.');
 const own=store.owners.filter(o=>o.active!==false&&(o.login_user_id===remoteUser?.id||store.owner_members.some(m=>m.owner_id===o.id&&m.user_id===remoteUser?.id)));
 const owner=own.find(o=>o.id===currentOwnerId)||own[0];
 if(!owner)throw Error('Vincule o convite ao seu cadastro primeiro.');
 return owner;
}

async function showPersonalProfile(){
 const owner=profileOwner(),actor=remoteUser?.id,scope=role,selected=currentOwnerId,area=active,
  working=workingProfile,origin=$('#modal-root .modal'),shell=$('.shell');
 const valid=()=>remoteUser?.id===actor&&role===scope&&selected===currentOwnerId&&active===area&&workingProfile===working&&
   origin===$('#modal-root .modal')&&shell===$('.shell')&&profileOwner()?.id===owner.id;
 const principal=DEMO||owner.login_user_id===remoteUser?.id;
 const result=DEMO?{data:{}}:await sb.rpc('pontal_my_profile');
 if(!valid())return;
 if(result.error)throw Error('A atualização do cadastro ainda não está disponível.');
 const profile=result.data||{};
 const info=ownerships.find(o=>o.owner_id===owner.id);
 const linked=linkedPeopleHtml(info?.users?.filter(p=>p.user_id!==remoteUser?.id));
 const myLots=permittedLots(owner.id).map(l=>'Lote '+h(l.number)).join(' · ');
 const ranch=role==='owner'&&!DEMO?`<p>Rancho: ${h(myRanch?.name||'Sem nome específico')}</p><p><button class="btn outline" data-action="edit-ranch">Alterar nome do rancho</button></p>`:'';
 const invite=workingProfile!=='family'&&info?.can_manage&&!DEMO?'<p class="actions"><button class="btn outline" data-action="householdinvite">Adicionar pessoa autorizada / coproprietário</button></p>':'';
 if(!DEMO&&profileComplete(profile)&&(!accountIsAdmin||individualMode)){
  if(!release0316){
   showModal('Meu cadastro','<p>Alterações cadastrais estarão disponíveis após a atualização do sistema.</p>'+invite);
   return;
  }
  const {data:edit,error}=await sb.rpc('pontal_profile_edit_info',{p_owner:owner.id});
  if(!valid())return;
  if(error)throw Error(error.message);
  if(edit.status!=='approved'){
   const request=edit.status==='requested'
    ?`<p class="note">Aguardando autorização · Pedido de ${fmtDate(edit.requested_at)}. ${h(edit.reason)}</p>`
    :`<form id="profile-edit-request-form" data-owner="${h(owner.id)}"><div class="field"><label for="profile-edit-reason">O que precisa ser alterado?</label><textarea name="reason" id="profile-edit-reason" required minlength="3" maxlength="500"></textarea></div><button class="btn primary" type="submit">Solicitar autorização</button></form>`;
   showModal('Meu cadastro',`<p><strong>${h(registryName(profile.full_name))}</strong></p><p>${myLots}</p>${personalFields(profile,{h,fmtDate})}<p>As alterações precisam de autorização do síndico ou do técnico.</p>${request}${ranch}${linked}${invite}`);
   return;
  }
 }
 if(profile.photo_path){const {data:link}=await sb.storage.from(PORTRAITS_BUCKET).createSignedUrl(profile.photo_path,900);if(!valid())return;if(link?.signedUrl)portraitUrls.set(profile.photo_path,link.signedUrl);}
 const form=profileForm(profile,{h,principal,demo:DEMO,lots:permittedLots(owner.id).map(l=>l.number),
   defaultPhone:principal?owner.whatsapp:'',ownership:ownerships.find(o=>o.owner_id===owner.id)});
 showModal('Meu cadastro',form+ranch+linked+invite);
 const opened=$('#personal-profile-form');
 opened.dataset.owner=owner.id;
 if(profile.photo_path)opened.dataset.currentPhoto=profile.photo_path;
 bindPortrait(opened);bindAddress(opened);
 showProfilePhoto(opened,profile);
}

async function openProfileAfterInvite(){
 active='inicio';
 await refresh();

}

async function savePersonalProfile(form){
 const owner=profileOwner();
 if(form.dataset.owner!==owner.id)throw Error('Abra o cadastro novamente.');
 const d=getForm(form),oldPhoto=form.dataset.currentPhoto;
 const errors=profileErrors(d);if(errors.length)throw Error(errors.join(' '));
 const photo=d.camera_photo?.size?d.camera_photo:d.gallery_photo;
 if(form.elements.camera_photo&&!photo?.size&&!oldPhoto){
   form.querySelector('#profile-photo-status').textContent='Tire uma selfie ou escolha uma foto para salvar o cadastro.';
   form.querySelector('#profile-take-photo').focus();
   return;
 }
 const picture=photo?.size?await compressPortrait(photo):null;
 if(DEMO){hideModal();message('Demonstração concluída. Dados pessoais não foram gravados.');return;}
 let newPhoto=null;
 const bucket=sb.storage.from(PORTRAITS_BUCKET);
 if(picture){
   const path=remoteUser.id+'/'+uuid()+'.jpg';
   const {error}=await bucket.upload(path,picture,{contentType:'image/jpeg',upsert:false});
   if(error)throw Error('Não consegui enviar a foto. Tente novamente.');
   newPhoto=path;
 }
 const {error}=await sb.rpc('pontal_save_profile_full',{
   p_owner:owner.id,p_name:d.full_name,p_cpf:d.cpf,p_phone:d.phone,p_photo:newPhoto,p_birth_date:d.birth_date,p_address:addressFromForm(d),p_ownership:owner.login_user_id===remoteUser.id?{has_coowners:d.has_coowners==='yes',coowners:d.coowner_name?[{name:d.coowner_name,phone:d.coowner_phone}]:[],billing_user_id:d.billing_user_id||null,voting_user_id:d.voting_user_id||null}:null
 });
 if(error){
   if(newPhoto)await bucket.remove([newPhoto]).catch(()=>{});
   throw Error(error.message);
 }
 if(newPhoto&&oldPhoto)await bucket.remove([oldPhoto]).catch(()=>{});
 const completing=profileRequired;if(!completing&&active==='mapalotes'){await returnAfterRegistryEdit();message('Cadastro atualizado.');return;}hideModal();if(accountIsAdmin&&profileRequired)individualMode=true;active=profileRequired?'inicio':'carteirinha';await refresh();if(completing&&!profileRequired&&!identityRequired&&!ranchRequired)return installAfterSignup();if(active==='carteirinha'&&role==='owner'&&memberCard&&!identityRequired&&!ranchRequired)await showFullMemberCard();message(identityRequired?'Dados salvos. Agora envie seu documento.':ranchRequired?'Dados salvos. Agora informe o nome do rancho.':'Cadastro atualizado.');
}

function renderRequiredIdentity(){
 guidePage(`<div class="eyebrow">Cadastro · Documento de identificação</div><h2>Seu documento de identificação</h2><p>Para confirmar a identidade no cadastro do condomínio, envie a frente e o verso da identidade, sem cortar as bordas.</p>${ranchRequired?'<p class="mini">Em seguida, informe o nome do rancho ou marque que ele não tem nome.</p>':''}
 ${identityForm(ranchRequired?'Enviar documento':'Gravar')}<div class="actions">${accountIsAdmin?'<button class="btn light" data-action="myarea">Voltar à administração</button>':''}<button class="btn light" data-action="logout">Sair da conta</button></div>`);
 bindIdentity($('#identity-documents-form'));
 scheduleEntryAlerts(300);
}
async function saveIdentityDocuments(form){
 if(DEMO||!identityRequired||!remoteUser)throw Error('Abra seu cadastro para enviar o documento.');
 const images=form.imagesReady;
 if(!images?.length||!form.elements.both.checked)throw Error('Confira a frente e o verso do documento.');
 const batch=uuid(),prefix=remoteUser.id+'/'+batch;
 const paths=[prefix+'-frente.jpg',prefix+'-verso.jpg'].slice(0,images.length);
 const bucket=sb.storage.from(IDENTITY_BUCKET);
 let identity;
 try{
  for(const [index,path] of paths.entries()){
   const {error}=await bucket.upload(path,images[index],{contentType:'image/jpeg',upsert:false});
   if(error)throw Error('Não consegui enviar as fotos. Tente novamente.');
  }
  const {data,error}=images.length===1?await sb.rpc('pontal_identity_combined',{p_batch:batch,p_both:true}):await sb.rpc('pontal_save_identity_documents',{p_batch:batch});
  if(error)throw Error(error.message);
  identity=data;
 }catch(error){
  await bucket.remove(paths).catch(()=>{});
  throw error;
 }
 if(identity.front!==paths[0])await bucket.remove(paths).catch(()=>{});
 active='inicio';await refresh();if(ranchRequired)message('Documento gravado. Agora informe o nome do rancho.');else installAfterSignup();
}

function ranchForm(){
 return `<form id="ranch-form"><label class="field">Nome do rancho<input name="ranch_name" maxlength="100" value="${h(myRanch?.name||'')}"></label>
 <p><label><input type="checkbox" name="no_ranch_name" ${myRanch?.no_name?'checked':''}> Meu rancho não tem nome específico</label></p>
 <button class="btn primary" type="submit">${ranchRequired?'Gravar':'Salvar'}</button></form>`;
}
function renderRequiredRanch(){
 guidePage(`<div class="eyebrow">Cadastro · Rancho</div><h2>Nome do seu rancho</h2><p>Informe o nome que deve aparecer no seu painel e na sua carteirinha.</p>${ranchForm()}
 <div class="actions">${accountIsAdmin?'<button class="btn light" data-action="myarea">Voltar à administração</button>':''}<button class="btn light" data-action="logout">Sair da conta</button></div>`);
 scheduleEntryAlerts(300);
}
async function saveRanch(form){
 if(DEMO||role!=='owner'||(!currentOwnerId&&!registrationGate?.ranch))throw Error('Abra seu cadastro pessoal.');
 const name=form.elements.ranch_name.value.trim(),none=form.elements.no_ranch_name.checked;
 if(!none&&!name)throw Error('Informe o nome do rancho ou marque que ele não tem nome específico.');
 const {error}=await sb.rpc('pontal_save_ranch',{p_name:none?null:name,p_no_name:none});
 if(error)throw Error(error.message);
 const completing=ranchRequired;if(completing)active='inicio';hideModal();await refresh();if(completing)installAfterSignup();else message('Nome do rancho salvo.');
}

function showOwnerRoles(ownerId){
 assertAdmin();
 const info=ownerships.find(o=>o.owner_id===ownerId),owner=store.owners.find(o=>o.id===ownerId);
 if(!owner||!info?.can_manage||!info.users?.length)throw Error('É preciso ter uma conta confirmada.');
 const users=[...info.users].sort((a,b)=>String(a.full_name).localeCompare(String(b.full_name),'pt-BR'));
 const choice=(kind,label)=>{
  const selected=info[kind+'_user_id']||'';
  const fallback=users.find(u=>u.user_id===owner.login_user_id);
  const keep=selected&&!users.some(u=>u.user_id===selected);
  return `<label class="field">${label}<select name="${kind}_user_id">
   <option value="">${fallback?'Padrão · '+h(registryName(fallback.full_name)):'Sem representante definido'}</option>
   ${keep?'<option selected disabled value="pending">Vínculo pendente · escolha outra conta</option>':''}
   ${users.map(u=>`<option value="${h(u.user_id)}" ${selected===u.user_id?'selected':''}>${h(registryName(u.full_name))}</option>`).join('')}</select></label>`;
 };
 showModal('Cobrança e votação',`<form id="owner-roles-form" data-owner="${h(ownerId)}"><p>${h(owner.name)}</p>
 ${choice('billing','Contato de cobrança')}${choice('voting','Representante para votação')}
 <p>As duas funções podem ficar com a mesma pessoa. A escolha mantém a responsabilidade financeira e as votações já abertas.</p>
 <button class="btn primary" type="submit">Salvar representantes</button></form>`);
}

function invitationOwner(id){
 if(!id)return profileOwner();
 assertAdmin();
 const owner=store.owners.find(o=>o.id===id&&o.active!==false);
 if(!owner)throw Error('Cadastro indisponível.');
 return owner;
}
function confirmInvitation(owner,name,label,phone=''){
 const invites=adminAllowed()?accessOverview.find(row=>row.owner_id===owner.id)?.invites||[]:[];
 const group=ownerships.find(row=>row.owner_id===owner.id);
 const lots=ownLots(owner.id).map(l=>l.number+(l.independent?' (casa independente)':''));
 return confirm(inviteSummary({owner,name,label,phone,invites,lots,group}));
}
async function showHouseholdInvite(adminId=''){
 const owner=invitationOwner(adminId);
 if(DEMO||workingProfile==='family'||!ownerships.find(o=>o.owner_id===owner.id)?.can_manage)throw Error('Uma conta de proprietário pode gerar convites.');
 if(!release0316)throw Error('A emissão de convites será retomada após atualizar o banco.');
 const {data:slots,error}=await sb.rpc('pontal_household_invite_slots',{p_owner:owner.id});
 if(error)throw Error(error.message);
 if(!adminId&&!slots.available){
  showModal('Limite de convites atingido','<p>Há quatro vagas ocupadas por contas vinculadas ou por convites em validade. Um convite que vencer sem uso libera a vaga. Para rever as contas vinculadas, fale com a administração.</p>');
  return;
 }
 showModal('Convite individual',`<form id="household-invite-form" data-admin-owner="${h(adminId)}"><strong>${h(owner.name)}</strong>
   <p>Informe os dados para enviar o convite. Depois de aceitar, cada pessoa preenche o próprio cadastro com os dados pessoais, foto do rosto e identidade. O convite já informa o que separar.</p>
   ${adminId?'':`<p class="note">Vagas de convite disponíveis: ${slots.available} de ${slots.limit}.</p>`}
   <div class="field"><label for="invite-full-name">Nome da pessoa</label>
    <input id="invite-full-name" name="full_name" autocomplete="off" required minlength="3" maxlength="100"></div>
   <div class="field"><label for="invite-phone">Telefone com DDD</label>
    <input id="invite-phone" name="phone" type="tel" autocomplete="off" maxlength="24" required></div>
   ${householdInviteFields()}
   <button class="btn primary" type="submit">Gerar convite</button></form>`);
}

async function issueHouseholdInvite(form){
 const owner=invitationOwner(form.dataset.adminOwner),d=getForm(form);
 if(DEMO||workingProfile==='family'||!ownerships.find(o=>o.owner_id===owner.id)?.can_manage)throw Error('Uma conta de proprietário pode gerar convites.');
 const {label,relationship,kinship}=householdInviteRelationship(d.relationship,d.kinship);
 const phone=d.phone.replace(/\D/g,'').replace(/^55(?=\d{10,11}$)/,'');
 if(!/^\d{10,11}$/.test(phone))throw Error('Informe um telefone com DDD.');
 const name=d.full_name.trim(),actor=remoteUser?.id;
 if(name.length<3)throw Error('Informe o nome da pessoa convidada.');
 if(!confirmInvitation(owner,name,label,phone))return;
 const token=newInvite(),hash=await inviteHash(token);
 if(!form.isConnected||remoteUser?.id!==actor||registrationGate||invitationOwner(form.dataset.adminOwner).id!==owner.id)throw Error('Reabra o convite para conferir o cadastro.');
 const {error}=await sb.rpc('pontal_issue_member_invite',{p_owner:owner.id,p_token_hash:hash,p_recipient_label:name,p_phone:phone,p_relationship:relationship,p_kinship:kinship});
 if(error)throw Error(error.message);
 if(!form.isConnected||remoteUser?.id!==actor||registrationGate)return;
 const formatted=token.match(/.{1,8}/g).join('-');
 const invite=invitationText(owner.name,name,new URL('index.html',location.href).href,new URL('instalar.html',location.href).href,formatted);
 const destination='https://wa.me/55'+phone+'?text='+encodeURIComponent(invite);
 showModal('Convite para '+name,`<p>Vínculo <strong>${h(label)}</strong>${kinship?' · '+h(kinship):''}</p><p>Compartilhe o convite em particular. Ele vale por 30 dias.</p><div class="actions">
   <a class="btn primary" href="${h(destination)}" target="_blank" rel="noopener">Abrir WhatsApp</a>
   <button class="btn outline" data-action="copy" data-text="${h(invite)}">Copiar convite</button></div>`);
 if(form.dataset.adminOwner)await reloadAccessData(false);
}

function askRegistrationCorrection(card,update){
 assertAdmin();
 const actor=remoteUser?.id;
 if(!actor||actor===card.id||workingProfile||DEMO||registrationGate||collectorScreen||card.waiting)return;
 requestCorrection({card,h,showModal,back:goBack,send:async(args,form)=>{
  const valid=()=>form.isConnected&&actor===remoteUser?.id&&!workingProfile&&adminAllowed()&&!registrationGate&&!collectorScreen;
  if(!valid())throw Error('Reabra a ficha.');
  assertAdmin();
  const {data,error}=await sb.rpc('pontal_pedir_correcao',args);
  if(error||!data)throw Error(error?.message||'Não foi possível confirmar o pedido. Reabra a conferência.');
  if(!valid())return;
  hideModal();
  if(update)update(data);
  else if($('#registration-notice'))void mountRegistrationReview($('#registration-notice'));
  message('Pedido enviado. Acompanhe em Aguardando correção.');
 }});
}

// Na entrada, só totais. Documentos ficam restritos à conferência solicitada.
async function mountRegistrationReview(host){
 const session=remoteUser?.id;
 const valid=()=>host?.isConnected&&session&&session===remoteUser?.id&&adminAllowed()&&!workingProfile&&!DEMO;
 if(!valid())return;
 const request=async(args={})=>{
  assertAdmin();
  const {data,error}=await sb.rpc('pontal_conferir_cadastros',args);
  if(error||!data)throw Error(error?.message||'Não foi possível verificar os cadastros.');
  return data;
 };
 // A consulta ordena as correções recebidas e os novos cadastros antes dos pedidos em aberto.
 let waiting=false;
 function banner({total,missing,waiting:pending=0,corrected=0}){
  if(!valid())return;
  host.replaceChildren();host.hidden=!total;
  if(!total)return;
  const count=total-pending;
  const line=(tag,content)=>{
   const row=document.createElement('div'),el=document.createElement(tag);
   el.textContent=content;row.append(el);host.append(row);return el;
  };
  const action=(label,style,index,tracking)=>{
   const btn=line('button',label);btn.type='button';btn.className='btn '+style;
   btn.onclick=()=>open(index,tracking);
  };
  if(count){
   action('Conferir cadastros ('+count+')','primary',0,false);
   if(corrected)line('strong',corrected===1?'1 correção recebida.':corrected+' correções recebidas.');
  }else line('strong','Nenhum cadastro para conferir agora.');
  if(pending)action('Aguardando correção ('+pending+')','outline',count,true);
  if(missing)line('span',missing===1?'1 cadastro sem identidade anexada.':missing+' cadastros sem identidade anexada.');
 }
 async function open(index,tracking,done=null,saved=null){
  if(!valid()||waiting)return;
  waiting=true;
  let panelOpened=false;
  try{
   const result=saved||await request({p_index:index,...(done?{p_done:done.id,p_rev:done.revision}:{})});
   if(!valid())return;
   banner(result);
   if(done)hideModal();
   const {card:c,total,waiting:pending=0}=result;
   const count=total-pending, start=tracking?count:0, size=tracking?pending:count;
   if(!tracking&&!count){message('Nenhum cadastro para conferir agora.');return;}
   if(!c||Boolean(c.waiting)!==tracking||index<start||index>=start+size){
    message('A lista mudou. Consulte a tela inicial.');return;
   }
   const position=index-start;
   const doc=c.document;
   const decide=async(action,snapshot=null)=>{
    assertAdmin();
    const {data,error}=await sb.rpc('pontal_decidir_correcao',{p_account:c.id,p_rev:c.revision,p_action:action,p_snapshot:snapshot});
    if(error||!data)throw Error(error?.message||'Não foi possível consultar a correção. Reabra a lista.');
    return data;
   };
   const detail=tracking?await decide('consultar'):null;
   if(!valid())return;
   const eligible=Boolean(doc&&detail?.can_approve);
   const fields=[['Nome',registryName(c.full_name)],['Nascimento',c.birth_date&&fmtDate(c.birth_date)],['CPF',c.cpf],['Telefone',c.phone],['Endereço',profileAddressText(c.address)],['Rancho',c.ranch||'Etapa pendente']];
   showModal((tracking?'Aguardando correção':'Conferência')+' · '+(position+1)+' de '+size,`<section id="review-registration" class="no-print" style="overflow-wrap:anywhere">
    ${!tracking&&c.guidance?'<div class="note fix-note"><strong>Pedido anterior</strong><div>'+h(c.guidance)+'</div>'+(c.response?'<strong>Resposta do morador</strong><div>'+h(c.response)+'</div>':'')+'</div>':''}
    ${tracking?'<div class="note fix-note"><strong>Correção solicitada ao morador</strong><div>'+h(detail.reason)+'</div></div>':''}
    <div class="actions" id="review-actions">${size>1?'<button type="button" class="btn outline" id="review-next">Ver próximo</button>':''}
    ${!tracking&&c.id!==session?'<button type="button" class="btn outline" id="review-ask">Pedir correção</button>':''}
    ${c.id!==session?'<button type="button" class="btn outline" id="review-edit">Editar dados</button>':''}
    ${tracking?'<button type="button" class="btn outline" id="review-keep">Manter para correção</button>':''}
    ${eligible?'<button type="button" class="btn primary" id="review-approve" disabled>Aprovar cadastro</button>':''}
    ${doc&&!c.waiting?'<button type="button" class="btn primary" id="review-confirm" disabled>Conferi os dados</button>':''}</div>
    <p role="status">${tracking?(eligible?'Confira os dados e as imagens antes de dispensar a correção.':'O morador precisa concluir as etapas obrigatórias do cadastro antes da aprovação.'):c.corrected?'Correção recebida. Confira novamente os dados e o documento.':doc?'Compare os dados com as imagens. Se algo estiver errado, toque em Pedir correção.':'Cadastro incompleto. Falta anexar a frente e o verso da identidade.'}</p>
    <div style="display:flex;gap:12px;flex-wrap:wrap"><div id="review-portrait"></div><div style="flex:1;min-width:145px">${fields.map(([k,v])=>'<strong>'+k+'</strong> · '+h(v||'Não informado')+'<br>').join('')}</div></div>
    <div id="review-editor"></div>
    <div id="review-sides" class="form-grid two"></div></section>`,true);
   const panel=$('#review-registration'),confirmBtn=$('#review-confirm'),next=$('#review-next');
   const live=()=>valid()&&panel?.isConnected;
   const ask=$('#review-ask');
   if(ask)ask.onclick=()=>{if(live()&&!waiting)askRegistrationCorrection(c,banner);};
   if(next)next.onclick=()=>{if(live()&&!waiting){hideModal();void open(start+(position+1)%size,tracking);}};
   if(confirmBtn)confirmBtn.onclick=()=>{if(live()&&!waiting&&confirm('Confirmar que os dados conferem com a identidade? A pendência será encerrada para a administração.'))void open(position===size-1?0:index,false,c);};
   const keep=$('#review-keep'),approve=$('#review-approve');
   const edit=$('#review-edit');
   if(edit)edit.onclick=()=>{
    if(!live()||waiting)return;
    const actions=$('#review-actions'),editor=$('#review-editor');
    actions.hidden=true;actions.style.display='none';
    mountReviewEditor(editor,c,async changes=>{
     if(!live()||waiting)return;
     assertAdmin();
     waiting=true;
     let response;
     try{
      response=await sb.rpc('pontal_editar_conferencia',{p_account:c.id,p_rev:c.revision,p_changes:changes,p_snapshot:detail?.snapshot??null});
     }finally{waiting=false;}
     if(response.error||!response.data?.card)throw Error(response.error?.message||'Não foi possível confirmar a alteração. Reabra a ficha.');
     if(!valid())return;
     const updated=response.data;
     banner(updated);
     if(!live())return;
     hideModal();
     message(updated.resolved?'Dados salvos. Correção atendida. Confira a ficha atualizada.':'Dados salvos. Confira a ficha atualizada.');
     await open(updated.position,updated.card.waiting,null,updated);
    },()=>{editor.replaceChildren();actions.hidden=false;actions.style.display='';edit.focus();});
   };
   let photosReady=false;
   const resolve=async action=>{
    if(!live()||waiting)return;
    const approving=action==='aprovar';
    if(approving&&(!eligible||!photosReady||!confirm('Aprovar o cadastro de '+c.full_name+' como está? O pedido de correção será encerrado e o acesso será liberado.')))return;
    waiting=true;
    for(const btn of [approve,keep,next,edit])if(btn)btn.disabled=true;
    try{
     const updated=await decide(action,detail.snapshot);
     if(valid())banner(updated);
     if(live())hideModal();
     if(valid())message(approving?'Cadastro aprovado. Pedido encerrado.':'Correção mantida. O morador continua com o mesmo aviso.');
    }catch(err){
     if(live()){
      panel.querySelector('[role=status]').textContent=err.message;
      if(next)next.disabled=false;
      keep.disabled=false;
      if(edit)edit.disabled=false;
      if(approve)approve.disabled=!photosReady;
     }
    }finally{waiting=false;}
   };
   if(keep)keep.onclick=()=>resolve('manter');
   if(approve)approve.onclick=()=>resolve('aprovar');
   const photo=async(folder,path,alt,portrait=false)=>{
    if(!path)throw Error('Foto ausente');
    const {data,error}=await sb.storage.from(folder).download(path);
    if(!live())return;
    if(error||!data?.size)throw Error('Foto indisponível');
    const url=URL.createObjectURL(data),img=document.createElement('img');
    img.alt=alt;img.style.cssText=portrait?'width:95px;max-width:100%':'width:100%;min-width:0';
    try{img.src=url;await img.decode();if(live())return img;}finally{URL.revokeObjectURL(url);}
   };
   panelOpened=true;waiting=false;
   try{
    const pictures=await Promise.all([photo(PORTRAITS_BUCKET,c.portrait,'Selfie',true),
     ...(doc?[photo(IDENTITY_BUCKET,doc.front,doc.combined?'Frente e verso':'Frente'),...(doc.combined?[]:[photo(IDENTITY_BUCKET,doc.back,'Verso')])]:[])]);
    if(!live())return;
    panel.querySelector('#review-portrait').append(pictures[0]);
    panel.querySelector('#review-sides').append(...pictures.slice(1));
    photosReady=true;
    if(approve&&!waiting)approve.disabled=false;
    if(confirmBtn)confirmBtn.disabled=false;
   }catch{if(live())panel.querySelector('[role=status]').textContent=c.waiting?'Aguardando correção pelo titular. Algumas fotos estão indisponíveis.':'Não foi possível abrir todas as fotos. A conferência continua pendente.';}
  }catch(e){if(valid())message(e.message);}
  finally{if(!panelOpened)waiting=false;}
 }
 try{banner(await request());}catch{if(valid()){host.hidden=false;host.textContent='Não foi possível consultar as conferências. Atualize a página.';}}
}

function mountReviewEditor(host,card,save,cancel){
 const fields=[['full_name','Nome completo','maxlength="160"'],['cpf','CPF','inputmode="numeric" maxlength="18"'],['phone','Telefone com DDD','type="tel" maxlength="24"']];
 host.innerHTML=`<form id="review-edit-form" autocomplete="off">
  <h3>Editar dados</h3>
  <div class="form-grid">${fields.map(([key,label,attrs])=>`<div class="field"><label for="review-${key}">${label}</label><input id="review-${key}" name="${key}" ${attrs} value="${h(card[key])}" required autocomplete="off"></div>`).join('')}</div>
  ${addressForm(card,{h})}
  <p class="note">Salvar atualiza a ficha e registra a alteração no histórico. A aprovação é separada.</p>
  <p role="alert"></p>
  <div class="actions"><button class="btn primary" type="submit">Salvar correções</button><button type="button" class="btn outline" data-cancel>Cancelar</button></div></form>`;
 const form=host.querySelector('form'),error=form.querySelector('[role=alert]');
 for(const el of form.querySelectorAll('[autocomplete]'))el.autocomplete='off';
 bindAddress(form);
 form.querySelector('[data-cancel]').onclick=cancel;
 const read=()=>{
  const d=getForm(form),a=addressFromForm(d);
  a.cep=a.cep.replace(/\D/g,'');
  return {full_name:d.full_name.trim().replace(/\s+/g,' ').toUpperCase(),cpf:d.cpf.replace(/\D/g,''),
    phone:d.phone.replace(/\D/g,'').replace(/^55(?=\d{10,11}$)/,''),birth_date:d.birth_date,address:a};
 };
 const original=read();
 const description={full_name:'Nome',cpf:'CPF',phone:'Telefone',birth_date:'Nascimento',address:'Endereço'};
 const display=(key,value)=>key==='birth_date'?fmtDate(value):key==='address'?profileAddressText(value):value;
 form.onsubmit=async e=>{
  e.preventDefault();e.stopPropagation();
  if(form.dataset.saving)return;
  error.textContent='';
  const data=read(),issues=profileErrors(data);
  if(issues.length){error.textContent=issues[0];return;}
  const changes={},lines=[];
  for(const key of Object.keys(description)){
   if(JSON.stringify(data[key])===JSON.stringify(original[key]))continue;
   changes[key]=data[key];
   lines.push(description[key]+'\n'+display(key,original[key])+' → '+display(key,data[key]));
  }
  if(!lines.length){error.textContent='Nenhuma alteração para salvar.';return;}
  if(!confirm('Salvar estas correções no cadastro de '+card.full_name+'?\n\n'+lines.join('\n\n')+
   (card.waiting&&(changes.full_name||changes.birth_date)?'\n\nSe atender ao pedido de nome ou nascimento, a correção encerrará esse bloqueio.':'')))return;
  form.dataset.saving='1';
  const controls=[...form.elements].filter(el=>!el.disabled);
  for(const el of controls)el.disabled=true;
  try{await save(changes);}
  catch(err){error.textContent=err.message||'Não foi possível salvar. Confira a conexão.';}
  finally{delete form.dataset.saving;for(const el of controls)el.disabled=false;}
 };
 host.scrollIntoView({block:'start'});
}

function profileAddressText(address){
 if(!address)return '';
 return [address.street,address.number,address.complement,address.district,address.city,address.uf,address.cep].filter(Boolean).join(', ');
}

const registrationFields={name:'Titular',whatsapp:'WhatsApp',login_user_id:'Conta principal',
 billing_contact_user_id:'Contato de cobrança',voting_contact_user_id:'Representante para votação',
 has_coowners:'Há coproprietários',full_name:'Nome completo',cpf:'CPF',phone:'Telefone',birth_date:'Nascimento',address:'Endereço'};

async function showOwnerProfile(ownerId,userId){
 assertAdmin();
 const actor=remoteUser?.id,origin=$('#modal-root')?.firstChild;
 if(DEMO)throw Error('Dados pessoais não são gravados na demonstração.');
 const [profileResult,editResult,identityResult,target]=await Promise.all([
  sb.rpc('pontal_owner_profile',{p_owner:ownerId,p_user:userId}),
  release0316?sb.rpc('pontal_profile_edit_info',{p_owner:ownerId,p_user:userId}):null,
  sb.rpc('pontal_identity_documents',{p_user:userId}),
  actor!==userId?sb.rpc('pontal_ficha_conferencia',{p_owner:ownerId,p_user:userId}):null
 ]);
 if(profileResult.error||editResult?.error)throw Error((profileResult.error||editResult.error).message);
 const profile=profileResult.data||{},edit=editResult?.data;
 let photo='';
 if(profile.photo_path){
  const {data:link}=await sb.storage.from(PORTRAITS_BUCKET).createSignedUrl(profile.photo_path,60);
  if(link?.signedUrl)photo=`<img class="profile-portrait" src="${h(link.signedUrl)}" alt="Foto 3×4 do responsável" width="120" height="160">`;
 }
 let identityLinks='';
 if(identityResult.data){
  const {front,back,combined}=identityResult.data;
  const {data:links}=await sb.storage.from(IDENTITY_BUCKET).createSignedUrls(combined?[front]:[front,back],60);
  identityLinks=`<div class="actions">${(links||[]).filter(link=>link.signedUrl).map(link=>`<a class="btn outline" href="${h(link.signedUrl)}" target="_blank" rel="noopener noreferrer">Documento · ${combined?'Frente e verso':link.path===front?'Frente':'Verso'}</a>`).join('')}</div>`;
 }else if(!identityResult.error&&profile.full_name){identityLinks='<p>Carteira de identidade pendente.</p>';}
 const people=ownerships.find(o=>o.owner_id===ownerId)?.users||[];
 const value=(key,v)=>{
  if(key.endsWith('_user_id'))return v?(people.find(p=>p.user_id===v)?.full_name||v):'Conta principal';
  if(key==='address')return profileAddressText(v)||'Não informado';
  if(key==='birth_date'&&v)return fmtDate(v);
  return typeof v==='boolean'?(v?'Sim':'Não'):v||'Não informado';
 };
 const history=edit?.history.map(row=>`<li><strong>${h(fmtDate(row.changed_at))}</strong><ul>${Object.entries(row.before_data).map(([key,v])=>`<li>${h(registrationFields[key])} · ${h(value(key,v))} → ${h(value(key,row.after_data[key]))}</li>`).join('')}</ul></li>`).join('');
 const status=edit?.status==='approved'
  ?`<p class="note">Alteração autorizada em ${fmtDate(edit.approved_at)}. Válida para um salvamento.</p>`
  :edit?`${edit.reason?`<p class="note"><strong>Pedido de ${fmtDate(edit.requested_at)}</strong><br>${h(edit.reason)}</p>`:''}<button class="btn primary" data-action="profileauthorize" data-owner="${h(ownerId)}" data-id="${h(userId)}">Autorizar uma alteração</button>`:'';
 if(actor!==remoteUser?.id||!adminAllowed()||origin!==$('#modal-root')?.firstChild)return;
 const review=target?.data;
 const editable=actor!==userId&&review?.revision&&profile.updated_at&&review.updated_at===profile.updated_at;
 const canAsk=actor!==userId&&review?.request_revision&&!review.waiting&&profile.updated_at&&review.updated_at===profile.updated_at;
 const askButton=canAsk?'<button type="button" class="btn outline" data-profile-ask>Pedir correção</button>':
  review?.waiting?'<p class="note">Aguardando correção do morador.</p>':'';
 const correction=editable?'<button type="button" class="btn primary" data-profile-correct>Editar dados em conferência</button><div data-file-editor></div>':
  target?.error?'<p role="status">Edição da conferência indisponível. Consulte a autorização de alteração.</p>':'';
 const panel=showModal('Dados cadastrais',`${profile.full_name?`<p><strong>${h(registryName(profile.full_name))}</strong></p>${personalFields(profile,{h,fmtDate})}${photo}${identityLinks}${askButton}${correction}`:'<p>Esta pessoa ainda não preencheu o cadastro.</p>'}${status}${edit?`<h3>Histórico cadastral</h3>${history?`<ul>${history}</ul>`:'<p>Nenhuma alteração registrada.</p>'}`:''}`,true);
 const ask=panel?.querySelector('[data-profile-ask]');
 if(ask)ask.onclick=()=>{
  if(actor!==remoteUser?.id||!panel.isConnected||!canAsk||panel.querySelector('#review-edit-form'))return;
  askRegistrationCorrection({id:userId,revision:review.request_revision,full_name:profile.full_name,document:identityResult.data});
 };
 const editButton=panel?.querySelector('[data-profile-correct]');
 if(editButton)editButton.onclick=async()=>{
  const valid=()=>panel.isConnected&&actor===remoteUser?.id&&adminAllowed()&&!registrationGate&&!collectorScreen;
  if(!valid()||editButton.disabled)return;
  const editor=panel.querySelector('[data-file-editor]');
  const cancel=()=>{editor.replaceChildren();if(ask)ask.disabled=false;editButton.disabled=false;editButton.focus();};
  editButton.disabled=true;if(ask)ask.disabled=true;
  try{
   assertAdmin();
   let snapshot=null;
   if(review.waiting){
    const result=await sb.rpc('pontal_decidir_correcao',{p_account:userId,p_rev:review.revision,p_action:'consultar',p_snapshot:null});
    if(result.error||!result.data?.snapshot)throw Error('Reabra a conferência para consultar a correção atual.');
    snapshot=result.data.snapshot;
   }
   if(!valid())return;
   mountReviewEditor(editor,{...profile,waiting:review.waiting},async changes=>{
    if(!valid())throw Error('Reabra a ficha.');
    assertAdmin();
    const result=await sb.rpc('pontal_editar_conferencia',{p_account:userId,p_rev:review.revision,p_changes:changes,p_snapshot:snapshot});
    if(result.error)throw Error(result.error.message);
    if(!valid())return;
    await returnAfterRegistryEdit();
    if(adminAllowed()&&actor===remoteUser?.id)await showOwnerProfile(ownerId,userId);
    message('Dados atualizados. A aprovação continua separada.');
   },cancel);
  }catch(error){if(valid()){cancel();fail(error);}}
 };

}

async function authorizeProfileEdit(ownerId,userId){
 assertAdmin();
 const {error}=await sb.rpc('pontal_authorize_profile_edit',{p_owner:ownerId,p_user:userId});
 if(error)throw Error(error.message);
 await returnAfterRegistryEdit();if(adminAllowed())await showOwnerProfile(ownerId,userId);message('Uma alteração foi autorizada para esta conta.');
}

async function setPrimaryAccount(ownerId,userId){
 assertAdmin();
 if(DEMO)throw Error('Use uma conta confirmada no aplicativo online.');
 if(!confirm('Confirmar esta pessoa como responsável pelo cadastro?'))return;
 const {error}=await sb.rpc('pontal_set_primary_account',{p_owner:ownerId,p_user:userId});
 if(error)throw Error(error.message);
 await refresh();showMembers(ownerId);message('Conta do responsável definida.');
}


function showAccessInviteForm(ownerId){
 assertAdmin();
 const owner=store.owners.find(o=>o.id===ownerId&&o.active!==false);
 if(!owner)throw Error('Selecione um cadastro ativo.');
 if(owner.login_user_id)return showHouseholdInvite(ownerId);
 showModal('Quem vai receber o convite?',`<p>${h(owner.name)}</p><div class="file-buttons"><button class="btn primary" data-action="primary-invite" data-id="${h(ownerId)}">Responsável pelo cadastro</button><button class="btn outline" data-action="linked-invite" data-id="${h(ownerId)}">Coproprietário, familiar ou autorizado</button></div>`);
}
function primaryInvite(ownerId){assertAdmin();const o=store.owners.find(o=>o.id===ownerId);if(!o)throw Error('Cadastro não encontrado');showModal('Convite individual — '+o.name,`<form id="access-invite-form"><input type="hidden" name="owner_id" value="${h(o.id)}"><div class="field"><label for="primary-recipient">Nome da pessoa que receberá o convite</label><input id="primary-recipient" name="recipient_label" maxlength="100" required placeholder="Nome do responsável pelo cadastro"></div><p class="note">Cada pessoa recebe um convite próprio. O novo convite não cancela o de outra pessoa da mesma casa. O texto contém os passos de cadastro e instalação no iPhone e Android.</p><button class="btn primary" type="submit">Gerar convite com instruções</button></form>`);}
async function issueAccessInvite(ownerId,recipientLabel=''){
 assertAdmin();
 if(DEMO)throw Error('Convites reais são criados após conectar o banco.');
 const owner=invitationOwner(ownerId),actor=remoteUser?.id;
 if(owner.login_user_id)throw Error('Já há um responsável vinculado. Reabra a ficha para convidar outra pessoa.');
 if(!confirmInvitation(owner,recipientLabel,'Responsável pelo cadastro'))return;
 const token=newInvite(),hash=await inviteHash(token);
 assertAdmin();
 if(remoteUser?.id!==actor||registrationGate||!$('#access-invite-form')?.isConnected)throw Error('Reabra o convite para conferir o cadastro.');
 const {error}=await sb.rpc('pontal_issue_personal_invite',{p_owner:ownerId,p_token_hash:hash,p_recipient_label:recipientLabel.trim()});
 if(error)throw Error(error.message);
 if(remoteUser?.id!==actor||!adminAllowed()||registrationGate)return;
 const formatted=token.match(/.{1,8}/g).join('-'),text=invitationText(owner.name,recipientLabel,new URL('index.html',location.href).href,new URL('instalar.html',location.href).href,formatted);showModal('Convite para '+recipientLabel,`<p>Copie e entregue somente à pessoa indicada. Guarde o código antes de fechar esta janela.</p><textarea readonly rows="17" class="invite-copy">${h(text)}</textarea><button class="btn primary" data-action="copy" data-text="${h(text)}">Copiar convite e instruções</button>`,true);await reloadAccessData(false);}
async function reloadAccessData(manual=false){if(DEMO){if(manual)message('Demonstração: vínculos locais.');return;}if(!adminAllowed()||accessLoading)return;accessLoading=true;try{const actor=remoteUser?.id;
 const [members,access,groups,directory]=await Promise.all([sb.from('owner_members').select('*'),sb.rpc('pontal_access_overview'),sb.rpc('pontal_my_ownerships'),sb.rpc('pontal_people_directory')]);
 if(!adminAllowed()||actor!==remoteUser?.id)return;
 if(!groups.error)ownerships=groups.data||[];
 peopleDirectory=directory.error?null:directory.data;
 if(members.error||access.error)throw Error('Não foi possível atualizar os vínculos. Confira a atualização do banco.');store.owner_members=members.data||[];accessOverview=access.data||[];accessLoadedAt=new Date().toISOString();await loadPortraits();if(!modalOpen&&!document.querySelector('form[data-dirty="true"]'))render();if(manual)message('Acessos consultados no servidor.');}finally{accessLoading=false;}}

function showSimulation(){assertAdmin();const p=activePeriod();if(!p)throw Error('Selecione uma competência.');showModal('Simular fechamento',simulationHtml(p,calcMonth(p),{h,brl}),true);}
function reopenHistoryHtml(month){const events=(store.month_reopen_events||[]).filter(e=>e.period_id===month);return !events.length?'':`<section class="card"><h2>Histórico de reaberturas</h2>${events.map(e=>`<div class="balance-row"><div><b>${h(fmtDate(e.reopened_at))}</b><p>${h(e.reason)}</p></div><div><span>${e.old_invoices.length} faturas arquivadas</span><button class="btn sm outline" data-action="viewarchive" data-id="${h(e.id)}">Consultar arquivo</button></div></div>`).join('')}<p class="mini muted">O histórico preserva cópias das faturas de cada fechamento.</p></section>`;}
function showArchive(id){assertAdmin();const e=store.month_reopen_events.find(e=>e.id===id);if(!e)throw Error('Arquivo de fechamento não encontrado.');showModal('Faturas arquivadas',`<article class="admin-report">${documentBrand}<h2>Fechamento anterior — ${h(e.period_id)}</h2><div class="note alert"><b>ARQUIVADO — não utilizar para pagamento.</b> Este arquivo guarda o teor das faturas antes da retificação. Consulte o saldo atual em Faturas.</div><p>Motivo: ${h(e.reason)}</p>${e.old_invoices.map(i=>`<details><summary>${h(i.snapshot?.owner_name||store.owners.find(o=>o.id===i.owner_id)?.name||'Responsável histórico')} — ${brl(i.current_amount)}</summary>${documentBrand}<div class="table-wrap"><table><tbody>${(i.items||[]).map(x=>`<tr><td>${h(x.label)}<small>${h(detalheLeitura(x))}</small></td><td>${brl(x.amount)}</td></tr>`).join('')}</tbody></table></div><p>Saldo anterior na emissão: ${brl(i.previous_balance_at_issue)}. Identificador arquivado: ${h(i.id)}</p></details>`).join('')}</article>`,true);}
function showReopen(){assertAdmin();const p=activePeriod(),errors=reopeningBlockers(store,p,{retainInvoices:true});showModal('Reabrir mês',`<h3>${h(labelMonth(periodId))}</h3>${errors.length?`<div class="note alert"><ul>${errors.map(e=>`<li>${h(e)}</li>`).join('')}</ul></div>`:`<p>O mês voltará ao rascunho. Os pagamentos permanecem na mesma fatura. A versão anterior fica no histórico e o Pix desta competência fica indisponível até o novo fechamento. O novo saldo refletirá somente a diferença após os abatimentos.</p><form id="reopen-form"><div class="field"><label>Motivo da reabertura</label><textarea name="reason" minlength="10" maxlength="1000" required></textarea></div><label><input name="acknowledge" type="checkbox" required> Entendi que faturas já baixadas ou encaminhadas manualmente precisam ser substituídas e que os destinatários devem ser avisados.</label><div class="actions"><button class="btn primary" type="submit">Confirmar reabertura</button></div></form>`}`);}
async function reopenMonth(form){assertAdmin();const p=activePeriod(),reason=form.elements.reason.value.trim();if(reason.length<10||reason.length>1000||!form.elements.acknowledge.checked)throw Error('Informe o motivo e confirme a ciência sobre as faturas anteriores.');const errors=reopeningBlockers(store,p,{retainInvoices:true});if(errors.length)throw Error(errors.join(' '));
 if(DEMO){store.month_reopen_events.push({id:uuid(),period_id:p.id,reason,reopened_by:'DEMO',reopened_at:new Date().toISOString(),old_period:structuredClone(p),old_invoices:structuredClone(monthlyInvoices())});Object.assign(p,{status:'draft',closed_at:null,revision_open:true});saveDemo();}
 else{const {data,error}=await sb.rpc('pontal_reopen_revisable_month',{p_period:p.id,p_reason:reason});if(error)throw Error(error.message);if(!data?.ok)throw Error('O servidor não confirmou a reabertura.');}
 hideModal();await refresh();showManualBilling();message('Mês reaberto. Os pagamentos continuam vinculados.');}

async function showSecurity(){
 if(DEMO){showModal('Digital / Face ID',`<p>Na conta online, você poderá cadastrar uma chave de acesso usando a confirmação do próprio aparelho. Esta demonstração não cria credenciais reais.</p>`);return;}
 if(!remoteUser)throw Error('Entre na sua conta para ativar uma chave de acesso.');
 let keys=[],problem='';try{keys=await listPasskeys(sb);}catch(e){problem=e.message;}
 showModal('Segurança da minha conta',`<h3>${h(remoteUser.email)}</h3><p>Uma chave de acesso permite entrar com digital, Face ID ou PIN, conforme o aparelho. O aplicativo não recebe sua biometria. A senha e a recuperação por e-mail continuam disponíveis.</p>${problem?`<div class="note alert">${h(problem)}</div>`:''}${keys.map(k=>`<div class="security-key"><div><b>${h(k.friendly_name||'Chave de acesso')}</b><div class="mini muted">Criada em ${h(fmtDate(k.created_at))}</div></div><button class="btn sm outline" data-action="passkeyremove" data-id="${h(k.id)}">Remover chave</button></div>`).join('')||(!problem?'<p>Nenhuma chave cadastrada.</p>':'')}<div class="actions">${supportsPasskeys()&&!problem?'<button class="btn primary" data-action="passkeyregister">Ativar acesso com este aparelho</button>':''}</div>${!supportsPasskeys()?'<p class="note">Este navegador não oferece suporte à chave de acesso. Continue usando e-mail e senha.</p>':''}<p class="mini muted">A chave pertence à sua conta; não concede permissões adicionais nem vincula outro lote. A sincronização entre aparelhos depende do gerenciador de chaves que você escolher.</p>`);
}
async function passkeyLogin(){if(DEMO||!supportsPasskeys())throw Error('Use o navegador compatível e a conta online para entrar com uma chave.');try{await signInPasskey(sb);await afterSignIn();}catch(e){renderLogin(e.message);}}
async function activatePasskey(){if(DEMO||!remoteUser||!supportsPasskeys())throw Error('Entre na sua conta em um aparelho compatível.');await registerPasskey(sb);await showSecurity();message('Chave de acesso cadastrada. Na próxima entrada você pode escolher Entrar com digital, Face ID ou PIN.');}

function showCommunityForm(id,month=null,context='condominio'){assertAdmin();const c=store.community_items.find(c=>c.id===id)||{period_id:month,document_kind:month?'conta_energia':'geral',context};showModal(id?'Editar informação':'Publicar no Vida no Pontal',`<form id="community-form" data-entry-id="${h(c.id||uuid())}"><div class="field"><label>Área da publicação</label><select name="context"><option value="condominio" ${c.context!=='solar'?'selected':''}>Condomínio / documentos do mês</option><option value="solar" ${c.context==='solar'?'selected':''}>Investimento solar — notas e comprovantes</option></select></div><div class="form-grid">${field('title','Título',c.title||'','text',false,'required maxlength="160"')}<div class="field"><label>Categoria</label><select name="category">${Object.entries(COMMUNITY_CATEGORIES).map(([value,label])=>`<option value="${value}" ${c.category===value?'selected':''}>${h(label)}</option>`).join('')}</select></div><div class="field"><label>Competência do documento</label><select name="period_id"><option value="">Documento geral, sem mês</option>${store.periods.slice().sort((a,b)=>b.id.localeCompare(a.id)).map(p=>`<option value="${p.id}" ${c.period_id===p.id?'selected':''}>${h(labelMonth(p.id))}</option>`).join('')}</select></div><div class="field"><label>Tipo de documento</label><select name="document_kind">${Object.entries(DOCUMENT_KINDS).map(([v,l])=>`<option value="${v}" ${c.document_kind===v?'selected':''}>${h(l)}</option>`).join('')}</select></div>${field('event_date','Data do evento, se houver',c.event_date||'','date')}${field('url','Endereço externo, se houver',c.url||'','url')}</div><div class="field"><label>Texto / orientações</label><textarea name="body" maxlength="12000" rows="6">${h(c.body||'')}</textarea></div><div class="field"><label>Documento PDF ou imagem — até 5 MB</label><input type="file" name="document" accept="application/pdf,image/jpeg,image/png,image/webp"></div>${c.document_name?`<p>Anexo atual: ${h(c.document_name)}. Um novo arquivo substituirá o anexo exibido.</p><label><input type="checkbox" name="remove_document"> Retirar o anexo desta publicação</label>`:''}<p><label><input type="checkbox" name="published" ${c.lot_map_layout?'disabled':''} ${c.published!==false?'checked':''}> Disponibilizar a todos os condôminos cadastrados</label></p><button class="btn primary" type="submit">Salvar informação</button></form>`,true);}
async function saveCommunity(form){assertAdmin();const d=getForm(form),old=store.community_items.find(c=>c.id===form.dataset.entryId)||{},row={id:form.dataset.entryId,title:d.title.trim(),category:d.category,context:d.context||'condominio',body:d.body||'',url:(d.url||'').trim(),event_date:d.event_date||null,period_id:d.period_id||null,document_kind:d.document_kind||'geral',published:form.elements.published.checked,updated_at:new Date().toISOString(),document_path:old.document_path||null,document_name:old.document_name||null};const errors=communityErrors(row);if(errors.length)throw Error(errors.join(' '));if(form.elements.remove_document?.checked){row.document_path=null;row.document_name=null;}
 const file=form.elements.document.files[0];if(file){if(!['application/pdf','image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024)throw Error('Use PDF ou imagem de até 5 MB.');if(DEMO){if(file.size>350*1024)throw Error('Na demonstração, limite de 350 KB.');row.document_path=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});}else{row.document_path='documentos/'+uuid()+'_'+(file.name.replace(/[^a-z0-9_.-]/gi,'_').slice(-100)||'documento');const {error}=await sb.storage.from('condominium-documents').upload(row.document_path,file,{contentType:file.type,upsert:false});if(error)throw Error('Não foi possível anexar o documento: '+error.message);}row.document_name=file.name;}
 await saveRow('community_items',row);hideModal();await refresh();message(row.published?'Informação publicada para os condôminos.':'Rascunho salvo; visível somente à administração.');}
function currentScreen(){
 const actor=remoteUser?.id,profile=role,person=currentOwnerId,page=active,shell=$('#app .shell');
 return ()=>!!actor&&actor===remoteUser?.id&&role===profile&&person===currentOwnerId&&page===active&&
  shell?.isConnected&&!registrationGate&&!collectorScreen;
}
async function openCommunityDocument(id){const c=store.community_items.find(c=>c.id===id);if(!c?.document_path||(!adminAllowed()&&!c.published))throw Error('Documento indisponível.');if(DEMO){const a=document.createElement('a');a.href=c.document_path;a.download=c.document_name||'documento';a.click();return;}const current=currentScreen();
 const {data,error}=await sb.storage.from('condominium-documents').createSignedUrl(c.document_path,90);
 if(!current()||!store.community_items.some(item=>item.id===id&&item.document_path===c.document_path&&(adminAllowed()||item.published)))return;
 if(error)throw Error('Não foi possível abrir o documento.');showModal('Abrir documento',`<p>${h(c.document_name)}</p><a class="btn primary" href="${h(data.signedUrl)}" target="_blank" rel="noopener noreferrer">Abrir / baixar documento</a><p class="mini muted">O link é temporário. Se expirar, abra novamente o documento pelo aplicativo.</p>`);}
async function signOutCurrent(){
 track.reset();stopActiveCamera();
 if(!sb)return;
 invitedHere=false;if(!registrationGate)await appUsage.logout();
 peopleDirectory=null;workingProfile=null;receiptOwnerFilter='';receiptPaidMonth='';receiptBillMonth='';showReceiptReversals=false;invoiceMailSession=null;invoiceMailPlan=null;recentInvoiceMail.clear();revisionPeriods=[];referralsEnabled=false;rememberedPersonalOwner=null;if(remoteUser)await forgetRonda(remoteUser.id).catch(()=>{});const result=await sb.auth.signOut({scope:'local'});if(result.error)throw Error(result.error.message);registrationGate=null;clearSignup();window.dispatchEvent(new Event('pontal-signout'));residentAfterRonda=false;rondaPermissions=null;collectorScreen=false;remoteUser=null;currentOwnerId=null;accessOverview=[];accessLoadedAt='';myProfile={};ownerships=[];memberCard=null;memberCardError='';portraitUrls.clear();portraitUrlExpirations.clear();portraitProfiles=[];profileRequired=false;collectiveReports=[];openedReport=null;reportLoadError='';store={};governance={};councilReviews=[];individualMode=false;accountIsAdmin=false;hasOwnArea=false;hideModal();renderLogin();
 lastPage=null;pageTrail.length=0;approvedInvoices.clear();councilAudits.clear();
 void showTucunare('saida');
}
function stopActiveCamera(){
 const cancel=document.querySelector('.ronda-camera-host')?.parentElement?.querySelector('[data-ronda=cancel]');
 cancel?.click();
}
function allowLeave(){
 const scope=document.querySelector('#modal-root .modal')||document.querySelector('#app')||document;
 if(scope.querySelector('form[data-saving="1"],form[data-saving="true"]')){message('Aguarde o salvamento.');return false;}
 return !dirtyForm(scope)||confirm('Há alterações ainda não salvas. Deseja sair desta tela?');
}
async function goBack(){
 if($('.guided-entry form')?.previousStep?.())return true;
 const dialog=[...document.querySelectorAll('dialog[open]:not(.pontal-exit)')].pop();
 if(dialog){dialog.close();return true;}
 if(registrationGate)return false;
 if(document.getElementById('member-card-viewer')){closeFullMemberCard();return true;}
 const sub=document.querySelector('#ronda-collector [data-ronda="cancel"]');if(sub){sub.click();return true;}
 if(modalOpen&&$('#modal-root .modal')){
  if(modalTrail.length){$('#modal-root').replaceChildren(modalTrail.pop());restoreDialog($('#modal-root'));}else hideModal();
  return true;
 }
 if(active!=='mapalotes'&&lotMapMode&&document.querySelector('.plan-page')){
  lotMapMode=false;render();$('#app [data-action="lot-map-mode"]')?.focus();return true;
 }
 if(document.querySelector('#ronda-collector')){const exit=document.querySelector('#ronda-collector [data-ronda=back]');if(exit){exit.click();return true;}return false;}
 const community=$('#community-services');if(community?.pontalBack?.())return true;
 if(guideReturn){guideReturn=false;active='cobrancas';lastPage=null;render();return true;}
 if(!document.querySelector('.shell')){
  if(!remoteUser&&document.querySelector('#signup-form,#ronda-signup-form')){renderLogin();return true;}
  return false;
 }
 if(!workingProfile&&!individualMode&&active===(role==='admin'?'dashboard':'inicio')){pageTrail.length=0;return false;}
 const previous=pageTrail.pop();
 if(previous){
  active=previous.active;financeSection=previous.financeSection;backSearch=previous.search||null;
  if(previous.registry!=null)registrySection=previous.registry;
  periodId=previous.period;archivePeriodId=previous.archive||null;lastPage=null;render();return true;
 }
 if(workingProfile){await exitWorkingProfile();return true;}
 if(individualMode){await switchMyArea();return true;}
 const home=role==='admin'?'dashboard':'inicio';if(active!==home){active=home;lastPage=null;render();return true;}return false;
}
// A virada do dia atualiza só o mural e os cartões, sem fechar formulários.
let noticeDay=todayISO(),noticeFetch=null;
function redrawNotices(){
 const featured=$('#home-featured-notices'),latest=$('#home-latest-notice');
 if(featured&&latest){
  const notices=homeNotices();
  featured.innerHTML=notices.featured;
  latest.innerHTML=notices.summary;
 }
 const board=$('.notice-board');
 if(board)board.outerHTML=adminAllowed()?announcementsView():portalNotices();
}
async function refreshNoticeDay(){
 const day=todayISO();
 if(day===noticeDay||document.hidden||registrationGate||collectorScreen||!store.announcements||noticeFetch)return;
 redrawNotices();
 // No modo de demonstração os agendados já estão na memória.
 if(DEMO){noticeDay=day;return;}
 if(!navigator.onLine||!remoteUser)return;
 const model=store,actor=remoteUser.id,personal=individualMode;
 noticeFetch=model;
 try{
  let rows=[];
  if(personal){
   const {data,error}=await sb.rpc('pontal_my_area');
   if(error)throw error;
   rows=data?.announcements||[];
  }else{
   for(let offset=0;;offset+=500){
    const {data,error}=await sb.from('announcements').select('*').order('id').range(offset,offset+499);
    if(error)throw error;
    rows.push(...data);
    if(data.length<500)break;
   }
  }
  if(model!==store||actor!==remoteUser?.id||personal!==individualMode)return;
  store.announcements=rows;
  noticeDay=day;
  redrawNotices();
 }catch{console.warn('Não foi possível atualizar os avisos. Nova tentativa automática.');}
 finally{noticeFetch=null;}
}
let featureDay='';
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){appUsage.background();return;}
 if($('.resident-shell')&&!profileRequired&&!identityRequired&&!ranchRequired)void appUsage.record(active,{screen:true});
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!registrationGate)refreshHomeFeatures();});
document.addEventListener('visibilitychange',refreshNoticeDay);
window.addEventListener('pageshow',refreshNoticeDay);
window.addEventListener('online',refreshNoticeDay);
document.addEventListener('visibilitychange',checkRegistrationStatus);
window.addEventListener('online',checkRegistrationStatus);
window.setInterval(checkRegistrationStatus,60000);
setInterval(()=>{
 const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date());
 if(featureDay&&featureDay!==day&&!document.hidden)refreshHomeFeatures();featureDay=day;
 if(day!==noticeDay)void refreshNoticeDay();
},30000);
watchEdits();
installNavigation({back:goBack,signOut:signOutCurrent,signedIn:()=>!!remoteUser,confirmLeave:allowLeave});
async function boot(){try{
 void updates.start();
 if(!DEMO){const mod=await import('./vendor/supabase.js');sb=mod.createClient(CONFIG.supabaseUrl,CONFIG.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,experimental:{passkey:true}}})}
 if(!DEMO)sb.auth.onAuthStateChange?.((event,session)=>{
  if(event==='SIGNED_OUT'||remoteUser&&session?.user?.id!==remoteUser.id){trackSessionClosed=true;track.reset();clearOfflineAccount();}
 });
 const directLink=location.hash&&!signupCallback&&location.hash!=='#ronda';
 const ok=await (directLink?load():loadWithEntry());if(ok!==false){
  render();if(!registrationGate&&location.hash==='#ronda'&&!collectorScreen&&!profileRequired&&rondaPermissions?.manager)await showRonda();else invitePhone();}document.addEventListener('click',clickHandler);document.addEventListener('submit',e=>{if(e.target.id==='login-form'){login(e);return}if(e.target.id==='signup-form'){signup(e);return}if(e.target.id==='ronda-signup-form'){signupCollector(e);return}if(e.target.id==='redeem-invite-form'){e.preventDefault();redeemInvite(e.target).catch(fail);return}submitForm(e)});
 document.addEventListener('change',e=>{
  if(e.target.form?.id==='navigation-depart-form'){
   const f=e.target.form,enabled=f.elements.gps.checked;
   if(!enabled)f.elements.gpsMode.value='private';
   const sharing=enabled&&f.elements.gpsMode.value!=='private';
   f.querySelector('[data-gps-options]').hidden=!enabled;
   f.querySelector('[data-gps-consent]').hidden=!sharing;
   if(sharing)f.querySelector('.navigation-contacts').open=true;
  }
  if(e.target.matches?.('[data-pay-on],[name=assist-id]'))updateDatedBill(e.target);
 if(e.target.form?.id==='readings-form'&&e.target.name==='due_date'){
  const date=draftDueDate(activePeriod(),e.target.value);
  if(date!==e.target.value){e.target.value=date;message('Vencimento ajustado para segunda-feira, '+fmtDate(date)+'.');}
 }
 if(e.target.id==='assist-owner'){if(adminAllowed())renderAssistedBills();return;}
 if(['receipt-owner-filter','receipt-show-reversals','receipt-paid-month','receipt-bill-month'].includes(e.target.id)){if(!adminAllowed())return;
 receiptPaidMonth=$('#receipt-paid-month')?.value||'';receiptBillMonth=$('#receipt-bill-month')?.value||'';receiptOwnerFilter=$('#receipt-owner-filter')?.value||'';showReceiptReversals=$('#receipt-show-reversals')?.checked===true;const host=$('#receipt-filter-results');if(host){host.innerHTML=paymentHistoryHtml(receiptOwnerFilter||null,true);}return;}
  if(e.target.form?.id==='household-invite-form'&&e.target.name==='relationship'){
   const form=e.target.form,family=e.target.value==='family';
   form.querySelector('#invite-kinship-field').hidden=!family;
   form.elements.kinship.disabled=!family;
   form.elements.kinship.required=family;
   form.querySelector('[type=submit]').textContent='Gerar convite · '+householdInviteLabel(e.target.value);
   return;
  }
  if(e.target.matches('[data-invoice-mail-id]')){const p=invoiceMailPlan;if(!p)return;if(e.target.checked)p.selected.add(e.target.dataset.invoiceMailId);else p.selected.delete(e.target.dataset.invoiceMailId);p.prepared=null;renderInvoiceMail(p);return;}
 if(e.target.id==='invoice-gmail-id'&&isGmailClientId(e.target.value.trim()))preloadInvoiceGmail().catch(()=>{});
 if(['invoice-export-month','invoice-export-group'].includes(e.target.id)){refreshInvoiceLookup();return;}
 if(e.target.id==='report-identification'){reportIncludeNames=e.target.value==='name';return;}if(e.target.id==='receipt-month'){if(!validMonth(e.target.value)){message('Escolha um mês válido.');return;}if(document.querySelector('form[data-dirty="true"]')){e.target.value=receiptMonth;message('Salve o formulário antes de mudar o mês dos recebimentos.');return;}receiptMonth=e.target.value;const report=openedReport?.kind;render();if(modalOpen&&report==='receipts')showAdminReport('receipts');return;}if(e.target.name==='has_coowners'){const box=e.target.form.querySelector('.coowner-entry');if(box)box.hidden=e.target.value!=='yes';return;}if(e.target.id==='payment-owner'){const f=e.target.form;f.querySelector('#payment-specific').open=false;f.elements.payment_request_id.innerHTML=paymentRequestOptions(e.target.value);f.elements.debt_targets.innerHTML=paymentTargetOptions(e.target.value);f.elements.debt_targets.disabled=false;f.querySelector('#payment-period').innerHTML=paymentPeriodOptions(e.target.value);f.querySelector('#payment-period').disabled=false;updatePaymentReference(f);return;}if(e.target.id==='payment-request'){const f=e.target.form,r=(store.payment_requests||[]).find(r=>r.id===e.target.value);f.elements.debt_targets.disabled=!!r;for(const option of f.elements.debt_targets.options)option.selected=!!r?.debt_targets.includes(option.value);
 const period=f.querySelector('#payment-period');period.value='';period.disabled=!!r;updatePaymentReference(f);return;}
 if(e.target.id==='payment-period'){
  const f=e.target.form,matched=new Set(openDebts(f.elements.owner_id.value).filter(d=>e.target.value&&d.period===e.target.value).map(d=>d.id));
  for(const option of f.elements.debt_targets.options)option.selected=matched.has(option.value);
  updatePaymentReference(f);return;
 }
 if(e.target.form?.id==='payment-form'&&['method','debt_targets'].includes(e.target.name)){
  if(e.target.name==='debt_targets')e.target.form.querySelector('#payment-period').value='';
  updatePaymentReference(e.target.form);return;
 }if(e.target.matches('[data-sort-mode]')){if(document.querySelector('form[data-dirty="true"]')){e.target.value=sortMode;message('Salve o formulário antes de mudar a ordenação.');return;}sortMode=e.target.value==='lot'?'lot':'name';localStorage.setItem('pontal_sort',sortMode);const kind=openedReport?.kind,reportOwner=$('#report-owner')?.value;render();if(reportOwner&&$('#report-owner'))$('#report-owner').value=reportOwner;if(modalOpen&&kind==='prestacao_financeira')openFinancialAction('finance-report');else if(modalOpen&&kind)showAdminReport(kind);return;}if(e.target.id==='explanation-period'){periodId=e.target.value;render()}if(e.target.id==='period-select'){
  const selected=e.target.value;
  if(selected.startsWith('history:')){
   archivePeriodId=selected.slice(8);
   if(!['envios','relatorios'].includes(active))active='cobrancas';
  }else{archivePeriodId=null;periodId=selected;}
  render();
 }if(e.target.id==='expense-repeat'){const w=$('#expense-end-wrap');if(w)w.hidden=e.target.value==='once'}});
 document.addEventListener('input',e=>{if(e.target.matches('[data-meter-reading],#readings-form [name=water_unit_confirmed],#readings-form [name=water_divisor]'))showReadingTotals(e.target.form);if(['person-search','debt-finder'].includes(e.target.id)){
  const container=e.target.closest('.registry-directory,.registry-debt-list');if(!container)return;
  const text=searchable(e.target.value);let count=0;
  for(const row of container.querySelectorAll('.registry-list [data-finder]')){
   row.hidden=!matchesPerson(row.dataset,text);if(!row.hidden)count++;
  }
  container.querySelector('#person-empty,#debt-empty').hidden=count>0;
 }
 if(e.target.matches('[data-owner-filter]')){const text=e.target.value.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{Diacritic}/gu,'');for(const row of e.target.closest('section').querySelectorAll('tbody tr'))row.hidden=!row.textContent.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{Diacritic}/gu,'').includes(text);}});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')){if(document.getElementById('member-card-viewer'))closeFullMemberCard();else if(modalOpen&&allowLeave())goBack();}});
 window.setInterval(()=>{if(document.visibilityState==='visible'&&!modalOpen)loadNavigation().catch(()=>{});},60000);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&!modalOpen)loadNavigation().catch(()=>{});});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&['cadastros','ajustes'].includes(active)&&!modalOpen)reloadAccessData(false).catch(()=>{});});
 watchTucunareReturn(()=>{
  if(track.busy||!phoneStandalone()||!remoteUser||location.hash||registrationGate||modalOpen||dirtyForm()||
     document.querySelector('dialog[open],.ronda-camera-host,form[data-saving],#member-card-viewer'))return;
  void playEntry();
 });
 }catch(err){console.error(err);$('#app').innerHTML=`<div class="login-form" style="min-height:100vh"><div class="card"><h2>Não foi possível abrir o aplicativo</h2><p>${h(err.message)}</p><p>Se for fazer leituras, abra o Pontal com internet neste mesmo ícone e aguarde a confirmação da ronda.</p><button class="btn primary" id="retry-app">Tentar novamente</button></div></div>`;$('#retry-app').onclick=()=>location.reload();}}
async function switchMyArea(){
 if(!accountIsAdmin||!hasOwnArea)throw Error('Conta individual sem vínculo.');
 const previous={individualMode,active,currentOwnerId};
 archivePeriodId=null;individualMode=!individualMode;
 active=individualMode?'inicio':'dashboard';
 if(individualMode)currentOwnerId=rememberedPersonalOwner;
 try{
  await refresh();
  if(individualMode){rememberedPersonalOwner=currentOwnerId;invitePhone();}
 }catch(error){
  ({individualMode,active,currentOwnerId}=previous);
  await refresh();throw error;
 }
}


async function showRonda(){
 if(individualMode)return;
 if(DEMO){await openCollector();return;}
 if(!rondaPermissions)throw Error('A ronda depende da atualização do banco para '+VERSION+'.');
 if(rondaPermissions.manager){
  showModal('Ronda de leituras','<div id="ronda-admin" aria-live="polite">Carregando a ronda…</div>',true);
  try{
   await mountRondaAdmin($('#ronda-admin'),{sb,period:adminAllowed()?periodId:null,divisorAgua,
    onCollect:()=>openCollector({expectedPeriod:adminAllowed()?periodId:null}),onApplied:async()=>{await refresh();message('Leituras aplicadas ao rascunho.');}});
  }catch(error){const host=$('#ronda-admin');if(host)host.textContent=error.message;}
 }else if(rondaPermissions.collector){await openCollector();}
}
async function openCollector({offline,standalone=false,expectedPeriod=null}={}){
 if(standalone)$('#app').innerHTML='<div id="ronda-collector">Preparando ronda…</div>';
 else showModal('Coleta em campo','<div id="ronda-collector">Preparando ronda…</div>',true);
 const host=$('#ronda-collector');
 if(standalone&&!offline)scheduleEntryAlerts();
 try{
  await mountCollector(host,{sb,user:offline?.user||remoteUser?.id||'demo-pontal',access:rondaPermissions,offline,expectedPeriod,demo:DEMO,appVersion:VERSION,account:savedAccount,
   onBack:offline?()=>location.reload():workingProfile==='caretaker'?exitWorkingProfile:!standalone?()=>hideModal():hasOwnArea&&!offline?async()=>{residentAfterRonda=true;await refresh();}:null,
   onLogout:standalone&&!DEMO?async()=>{await forgetRonda(offline?.user||remoteUser.id).catch(()=>{});const {error}=await sb.auth.signOut({scope:'local'});if(error)throw error;collectorScreen=false;remoteUser=null;residentAfterRonda=false;renderLogin();void showTucunare('saida');}:null});
 }catch(error){if(workingProfile==='caretaker')throw error;host.textContent=error.message;}
}
function renderRondaSignup(){
 authLayout('<h2>Conta para fazer leituras</h2><p>Crie uma conta com o seu e-mail. Depois da confirmação, o síndico ou o técnico poderá autorizar a coleta.</p><form id="ronda-signup-form"><label class="field">E-mail<input name="email" type="email" autocomplete="email" required></label><label class="field">Crie sua senha<input name="password" type="password" autocomplete="new-password" required></label><label class="field">Confirme a senha<input name="confirmation" type="password" autocomplete="new-password" required></label><button class="btn primary" type="submit">Criar conta</button></form><button class="btn light" data-action="loginview">Já tenho conta</button>');
}
async function signupCollector(e){
 e.preventDefault();
 const form=e.target, button=form.querySelector('[type="submit"]'), d=getForm(form);
 if(button.disabled)return;
 button.disabled=true;
 try{
  const errors=passwordErrors(d.password,d.confirmation);if(errors.length)throw Error(errors.join(' '));
  const {data,error}=await sb.auth.signUp({email:d.email.trim(),password:d.password,options:{emailRedirectTo:new URL('index.html',location.href).href}});
  if(error)throw Error(passwordServiceMessage(error)||(error.status===429?'Muitas solicitações. Tente mais tarde.':'Não foi possível criar a conta. Se já tiver cadastro use o login.'));
  if(data.session){if(await loadWithEntry()!==false)render();return;}
  authLayout('<h2>Confira seu e-mail</h2><p>Depois de confirmar, informe ao síndico ou ao técnico o e-mail da conta para receber a autorização de coleta.</p><button class="btn primary" data-action="loginview">Voltar à tela de entrada</button>');
 }catch(error){message(error.message);}finally{button.disabled=false;}
}

function renderGovernance(){
 const data={...governance,reviews:councilReviews};
 const opts={h,fmtDate,brl,today:todayISO(),admin:adminAllowed(),demo:DEMO,available:data.available};
 const groups=reviewQueue(data.reviews||[],councilAudits);
 const group=ownerships.find(g=>g.owner_id===currentOwnerId);
 const represented=role==='owner'&&!!group?.voting_user_id&&!!remoteUser?.id&&group.voting_user_id!==remoteUser.id;
 return governanceView(active,data,{...opts,represented,board:reviewBoard(groups,opts),councilFirst:groups[0]?.canDecide});
}

async function showGovernanceForm(action,id){
 if(!governance.available)throw Error('Consulte este registro pelo acesso individual ou administrativo.');
 if(action==='govreview'){
   const review=councilReviews.find(r=>r.id===id);
   if(!review)throw Error('Planilha indisponível para esta conta.');
   openedReport={...review.worksheet,kind:'worksheet',council:councilApprovalDocument(review)};
   showTableReport(review.closed?'Fechamento aprovado pelo Conselho Fiscal':'Planilha enviada ao Conselho',openedReport);
   return;
 }
 if(action==='govaudit'||action==='govauditdemo'){
   let payload;
   if(action==='govauditdemo'){
     if(!DEMO||!adminAllowed())throw Error('Exemplo disponível apenas na demonstração.');
     const today=todayISO();
     const demoSource={...store,owners:store.owners.map(owner=>{
       const lots=financialLots(store,owner.id);
       return lots.length===1&&lots[0].built?{...owner,monthly_fee:50}:owner;
     })};
     payload={period_id:periodId,captured_on:today,source:demoSource,worksheet:adminReport(demoSource,'worksheet',periodId,today)};
   }else{
     if(DEMO||!councilReviews.some(review=>review.id===id&&review.can_audit))throw Error('Conferência indisponível para esta conta.');
     const current=currentScreen();
     const {data,error}=await sb.rpc('pontal_get_council_audit',{p_id:id});
     if(!current()||!councilReviews.some(review=>review.id===id&&review.can_audit))return;
     if(error)throw Error(error.message);
     payload=data;
   }
   const audit=buildCouncilAudit(payload);
   if(id&&action==='govaudit'){
     councilAudits.set(id,auditSummary(audit));
     const board=$('#council-board');
     if(board)refreshCouncilActions(board,reviewQueue(councilReviews,councilAudits),id,h);
   }
   showModal('Conferência dos cálculos',councilAuditHtml(audit,{h,brl})+
    '<button class="btn primary no-print" data-action="print">Gerar PDF da conferência</button>',true);
   return;
 }
 if(!['govvote','govreviewdecision','govstatutedecline'].includes(action))assertAdmin();
 if(action==='govreviewsubmit'){
   if(DEMO)throw Error('O envio ao Conselho exige contas autenticadas no banco de homologação.');
   const period=activePeriod();
   if(!period||period.status!=='draft')throw Error('Selecione um mês em rascunho.');
   const calculation=calcMonth(period);
   if(calculation.errors.length)throw Error(calculation.errors.join(' '));
   if(!confirm('Enviar a planilha de '+labelMonth(periodId)+' ao Conselho Fiscal?'))return;
   const worksheet=adminReport(store,'worksheet',periodId,todayISO());
   const {error}=await sb.rpc('pontal_submit_council_review',{p_period:periodId,p_source:sourceSnapshot(),p_worksheet:worksheet});
   if(error)throw Error(error.message);
   await reloadCouncilReviews();render();message('Planilha enviada ao Conselho Fiscal.');
   return;
 }
 const titles={govopen:id==='statute'?'Aceitação do Estatuto':id==='poll'?'Publicar enquete':'Apresentar projeto',
   govterm:'Cadastrar mandato',govstatutedecline:'Não aprovo o Estatuto',govvote:'Registrar manifestação',govassisted:'Registrar manifestação de outro meio',govclose:'Apurar resultado',govcash:'Demonstrativo mensal',govreviewdecision:'Decisão do Conselho'};
 if(!titles[action])return;
 let subject=id;
 if(action==='govcash'){
   if(!activePeriod())throw Error('Selecione a competência para divulgar o demonstrativo.');
   const today=todayISO(),from=periodId+'-01';
   if(from>today)throw Error('Este mês ainda não começou.');
   const last=new Date(nextYm(periodId)+'-01T00:00:00Z');
   last.setUTCDate(0);
   const to=last.toISOString().slice(0,10);
   const overview=financialOverview(store,{from,to:to>today?today:to},today);
   const previous=governance.cash_reports?.find(r=>r.period_id===periodId);
   if(previous)throw Error('Já existe um demonstrativo publicado para este mês.');
   if(from>=startDate&&!overview.bank)throw Error('Registre a abertura em Caixa → Controles → Conta bancária.');
   subject={period_id:periodId,opening:overview.bank?overview.bank.initial/100:'',
    receipts:(overview.bank?.incoming??overview.incoming)/100,paid:(overview.bank?.outgoing??overview.outgoing)/100,
    unified:!!overview.bank};
 }
 if(action==='govreviewdecision')subject=reviewDecisionContext(councilReviews,councilAudits,id);
 if(['govvote','govassisted','govclose'].includes(action)){
   const [entry,owner]=id.split(':');
   const item=governance.deliberations?.find(d=>d.id===entry);
   if(!item)throw Error('Registro indisponível.');
   subject={item,owner};
 }
 let accounts=[],syndicLots=[];
 if(action==='govterm'){
   assertAdmin();
   accounts=DEMO?orderedOwners().filter(o=>o.active!==false).map(o=>({id:o.id,label:o.name})):await managementCandidates(sb);
   if(active!=='gestao'||!adminAllowed())return;
   const eligible=new Map(accounts.map(person=>[person.id,person]));
   syndicLots=syndicAccountLots().map(lot=>({...lot,accounts:lot.accounts.map(a=>eligible.get(a.id)).filter(Boolean)})).filter(lot=>lot.accounts.length);
   if(id==='council'?accounts.length<3:!syndicLots.length)throw Error('Cadastros insuficientes. Confira o nome completo, o CPF e os vínculos em Pessoas.');
 }
 const dialog=showModal(titles[action],governanceForm(action,subject,{h,accounts,syndicLots,terms:governance.terms,today:todayISO()}),true);
 if(action==='govreviewdecision'&&dialog)bindReviewDecision(dialog.querySelector('#governance-form'));
}

function syndicAccountLots(){
 const confirmedByOwner=new Map(accessOverview.map(row=>[row.owner_id,(row.users||[]).filter(user=>user.confirmed)]));
 const accountsByLot=new Map();
 for(const owner of orderedOwners().filter(o=>o.active!==false)){
   const users=DEMO?[{user_id:owner.id,name:owner.name}]:confirmedByOwner.get(owner.id)||[];
   for(const lot of permittedLots(owner.id)){
     const accounts=accountsByLot.get(lot.id)||new Map();
     for(const user of users)accounts.set(user.user_id,{id:user.user_id,label:user.name||user.email});
     if(accounts.size)accountsByLot.set(lot.id,accounts);
   }
 }
 return store.lots.filter(lot=>accountsByLot.has(lot.id))
   .sort((a,b)=>a.number.localeCompare(b.number,'pt-BR',{numeric:true}))
   .map(lot=>({id:lot.id,number:lot.number,accounts:[...accountsByLot.get(lot.id).values()]}));
}

async function reloadCouncilReviews(){
 const {data,error}=await sb.rpc('pontal_council_review_list');
 if(error)throw Error(error.message);
 councilReviews=data||[];
}

let statuteVotePending=false;
async function recordStatuteVote(entry,vote,reason=''){
 if(!governance.available)throw Error('Votação indisponível nesta área.');
 if(statuteVotePending)return;
 const item=governance.deliberations?.find(d=>d.id===entry&&d.kind==='statute'&&!d.closed_at);
 const seat=statuteSeat(item,DEMO);
 if(!seat||seat.receipt||Date.parse(item.ends_at)<=Date.now())throw Error('Votação indisponível para sua conta.');
 if(vote==='no'&&!reason.trim())throw Error('Escreva a justificativa do voto contrário.');
 statuteVotePending=true;
 try{
   if(DEMO){
     demoGovernance(governance,[], 'ballot',{entry,owner:seat.owner_id,vote,reason});
     saveDemo();
   }else{
     const {data:receipt,error}=await sb.rpc('pontal_record_ballot',{
       p_entry:entry,p_owner:seat.owner_id,p_vote:vote,p_reason:reason,p_evidence:null
     });
     if(error)throw Error(error.message);
     Object.assign(seat,{receipt,vote});
   }
   hideModal();render();message('Voto registrado.');
 }finally{statuteVotePending=false;}
}

async function saveGovernance(form){
 if(!governance.available)throw Error('Registro indisponível nesta área.');
 const operation=form.dataset.operation, d=getForm(form);
 if(operation==='statute-decline'){await recordStatuteVote(d.entry,'no',d.reason);return;}
 if(!['ballot','review'].includes(operation)||d.evidence)assertAdmin();
 if(operation==='review'){
   const subject=reviewDecisionContext(councilReviews,councilAudits,d.entry);
   d.note=(d.note||'').trim();
   if(!confirm(reviewDecisionPrompt(subject,d,form.dataset)))return;
 }
 const item=governance.deliberations?.find(e=>e.id===d.entry);
 if(operation==='ballot'&&item?.kind==='statute'&&d.vote==='no'&&!d.reason.trim())throw Error('Escreva a justificativa para não aceitar o Estatuto.');
 if(operation==='open')d.ends_at+=':00-03:00';
 if(operation==='term'){Object.assign(d,termDates(d.start_year));delete d.start_year;validateTerm(d,governance.terms||[]);}
 if(operation==='term'&&d.kind==='syndic'){
   const [lotId,accountId]=(d.syndic_link||'').split(':');
   const lot=syndicAccountLots().find(candidate=>candidate.id===lotId&&candidate.accounts.some(account=>account.id===accountId));
   if(!lot)throw Error('Selecione uma conta confirmada vinculada ao lote do síndico.');
   delete d.syndic_link;
   d.syndic_lot_id=lotId;
   d.syndic_account_id=accountId;
   if(DEMO){d.syndic_lot_number=lot.number;d.syndic=lot.accounts.find(a=>a.id===accountId).label;}
 }
 if(operation==='term'){
   const people=(d.kind==='syndic'?['syndic_link']:['account_1','account_2','account_3'])
    .map(name=>form.elements.namedItem(name).selectedOptions[0]?.textContent.trim()).join('\n');
   const period=fmtDate(d.starts_on)+' a '+fmtDate(termLastDay(d.ends_on));
   if(!confirm(['Registrar o mandato de '+(d.kind==='syndic'?'síndico':'Conselho Fiscal')+'?',people,period,'Ata · '+d.minutes_ref].join('\n')))return;
 }
 if(operation==='close'){
   if(!item||item.closed_at)throw Error('Esta proposta não está disponível para apuração. Atualize a lista.');
   if(!confirm(['Encerrar e disponibilizar o resultado aos moradores?',item.title,'Ata · '+(d.minutes||'Sem referência'),d.effective?'Vigência prevista · '+fmtDate(d.effective):'','A votação será encerrada.'].filter(Boolean).join('\n')))return;
 }
 if(DEMO&&operation==='term'&&d.kind==='council'){
   for(const n of [1,2,3])d['member_'+n]=store.owners.find(o=>o.id===d['account_'+n])?.name;
 }
 if(DEMO){
   demoGovernance(governance,orderedOwners().filter(o=>o.active!==false&&permittedLots(o.id).length),operation,d);
   saveDemo();
 }else{
   const commands={
     open:['pontal_open_deliberation',{p_data:d}],
     term:['pontal_record_term',{p_data:d}],
     cash:['pontal_publish_cash_report',{p_data:d}],
     review:['pontal_council_review_decision',{p_id:d.entry,p_decision:d.decision,p_note:d.note}],
     ballot:['pontal_record_ballot',{p_entry:d.entry,p_owner:d.owner,p_vote:d.vote,p_reason:d.reason,p_evidence:d.evidence||null}],
     close:['pontal_close_deliberation',{p_entry:d.entry,p_minutes:d.minutes||null,p_effective:d.effective||null}]
   };
   const [name,args]=commands[operation];
   const {error}=await sb.rpc(name,args);
   if(error)throw Error(error.message);
   const {data,error:readError}=await sb.rpc('pontal_governance_read');
   if(readError)throw Error(readError.message);
   governance={...data,available:true};
   if(operation==='review')await reloadCouncilReviews();
 }
 hideModal();render();
 if(operation==='review'){
  message(d.decision==='approve'?'Sua aprovação foi registrada nesta versão.':'Sua solicitação de ajuste foi registrada nesta versão.');
 }else message(operation==='close'?'Resultado guardado.':'Registro salvo.');
}

function accessibleOwners(){
 if(DEMO||adminAllowed())return orderedOwners();
 const memberIds=new Set(store.owner_members.filter(m=>m.user_id===remoteUser?.id).map(m=>m.owner_id));
 return orderedOwners().filter(o=>o.login_user_id===remoteUser?.id||memberIds.has(o.id));
}
function ownerSelector(){
 if(role!=='owner')return '';
 const owners=accessibleOwners();if(owners.length<2)return '';
 return `<div class="actions owner-selector" aria-label="Escolher cadastro">${owners.map(o=>`<button class="btn ${o.id===currentOwnerId?'primary':'light'}" data-action="ownerchoose" data-id="${o.id}">${h(o.name)}</button>`).join('')}</div>`;
}
function sourceSnapshot(){
 const tables=['owners','lots','periods','meter_readings','invoices','invoice_deferrals','payments','payment_adjustments','historical_invoices','historical_payment_links','expenses','financial_links','fee_rules','solar_participants','allocation_rules'];
 const sources=Object.fromEntries(tables.map(t=>[t,[...store[t]].sort((a,b)=>String(a.id).localeCompare(String(b.id))).map(row=>Object.fromEntries(Object.entries(row).filter(([k])=>!['created_at','closed_at','issued_at','updated_at'].includes(k))))]));
 if(store.roundMonthlyInvoices)sources.roundMonthlyInvoices=true;
 return sources;
}
function approvalKey(row){return JSON.stringify([activePeriod(),row.items,row.row,row.lots.map(l=>l.number),row.owner,ownerBalance(row.owner.id)])}
function reviewInvoice(id){
 assertAdmin();const p=activePeriod(),r=p&&calcMonth(p).result.find(r=>r.owner.id===id);if(!r)return;
 showModal('Conferência individual da fatura',`<h3>${h(r.owner.name)} — ${h(r.lots.map(l=>l.number).join(' / '))}</h3>${ledgerHtml(ownerLedger(store,id,todayISO(),prevYm(periodId)),{h,brl})}${Number(r.owner.opening_balance)>0?`<button class="btn outline" data-action="openingbreakdown" data-id="${h(id)}">Discriminar meses do saldo inicial</button>`:""}<div class="table-wrap"><table><thead><tr><th>Descrição</th><th class="right">Valor</th></tr></thead><tbody>${r.items.filter(i=>i.amount).map(i=>`<tr><td>${h(i.label)}<div class="mini muted">${h(detalheLeitura(i))}</div></td><td class="amount">${brl(i.amount)}</td></tr>`).join('')}</tbody></table></div><div class="balance-row"><b>Total do mês</b><b>${brl(r.total)}</b></div><div class="balance-row"><span>Saldo anterior / crédito</span><b>${brl(ownerBalance(id))}</b></div>${r.owner.opening_balance_reviewed===false?`<div class="pending-note"><p>${h(r.owner.opening_balance_source||'Saldo importado da planilha anterior.')}</p><label><input id="review-opening" type="checkbox"> Conferi este saldo e os pagamentos posteriores à planilha</label></div>`:''}<div class="actions"><button class="btn primary" data-action="approveinvoice" data-id="${id}">Conferi esta fatura</button></div><p class="mini muted">A conferência será solicitada novamente se os dados forem alterados ou recarregados.</p>`,true);
}
async function approveInvoice(id){assertAdmin();const owner=store.owners.find(o=>o.id===id);if(owner?.opening_balance_reviewed===false){if(!$('#review-opening')?.checked)throw Error('Confira e marque o saldo de abertura antes de aprovar.');const saved=await saveRow('owners',{...owner,opening_balance_reviewed:true});Object.assign(owner,saved);}const r=calcMonth(activePeriod()).result.find(r=>r.owner.id===id);if(r)approvedInvoices.set(id,approvalKey(r));hideModal();render()}
function showFinancialLink(lotId){
 assertAdmin();const lot=store.lots.find(l=>l.id===lotId);if(!lot)return;
 const existing=store.financial_links.filter(l=>l.lot_id===lotId);
 showModal('Outra casa independente no lote '+lot.number,`<p>Use este vínculo somente para outra casa com responsabilidade financeira separada. O acesso de coproprietário à mesma casa continua em Coproprietários.</p>${existing.map(l=>`<div class="balance-row"><b>${h(store.owners.find(o=>o.id===l.owner_id)?.name)}</b><span>${brl(l.monthly_fee)} / mês</span></div>`).join('')}<form id="financiallink-form"><input type="hidden" name="lot_id" value="${lotId}"><div class="field"><label>Responsável pela casa independente</label><select name="owner_id" required><option value="">Escolha o responsável</option>${orderedOwners().filter(o=>o.id!==lot.owner_id&&!existing.some(l=>l.owner_id===o.id)).map(o=>`<option value="${o.id}">${h(o.name)}</option>`).join('')}</select></div>${field('monthly_fee','Taxa aprovada para esta casa (R$)','','number',false,'required min="0" step="0.01"')}<div class="field"><label><input name="built" type="checkbox" checked> Casa construída, participante do rateio comum</label></div><button class="btn primary" type="submit">Vincular responsabilidade separada</button></form>`);
}
async function saveFinancialLink(form){
 assertAdmin();
 const d=getForm(form);if(!d.owner_id)throw Error('Selecione outro responsável');if(!isNum(d.monthly_fee)||num(d.monthly_fee)<0)throw Error('Defina a taxa aprovada');
 const lot=store.lots.find(l=>l.id===d.lot_id),owner=store.owners.find(o=>o.id===d.owner_id);
 if(!lot||!owner||lot.owner_id===owner.id||store.financial_links.some(l=>l.lot_id===lot.id&&l.owner_id===owner.id))throw Error('Confira o lote e o responsável pela outra casa.');
 if(!confirm('Vincular casa independente no lote '+lot.number+' a '+owner.name+'?\nTaxa cadastrada de '+brl(d.monthly_fee)+' por mês.\n'+(form.elements.built.checked?'Casa construída.':'Sem construção.')+'\nEste vínculo tem cobrança separada.'))return;
 await saveRow('financial_links',{id:form.dataset.entryId||(form.dataset.entryId=uuid()),lot_id:d.lot_id,owner_id:d.owner_id,built:form.elements.built.checked,monthly_fee:asMoney(d.monthly_fee)});
 await returnAfterRegistryEdit();message('Responsabilidade independente vinculada.');
}
function showFeeRule(ownerId){
 assertAdmin();const o=store.owners.find(o=>o.id===ownerId);if(!o)return;
 showModal('Taxa por vigência — '+o.name,`<p>A taxa será aplicada somente nas competências do intervalo. Faturas já emitidas permanecem com os valores originais.</p>${store.fee_rules.filter(r=>r.owner_id===ownerId).map(r=>`<div class="balance-row"><span>${h(r.start_period)} a ${h(r.end_period||'sem término')}</span><b>${brl(r.amount)}</b></div>`).join('')}<form id="feerule-form"><input type="hidden" name="owner_id" value="${ownerId}">${field('amount','Valor mensal aprovado (R$)',feeDue(o),'number',false,'required min="0" step="0.01"')}${field('start_period','Primeira competência',periodId,'month',false,'required')}${field('end_period','Última competência (opcional)','','month')}${field('reason','Motivo / deliberação','')}<button class="btn primary" type="submit">Salvar regra de taxa</button></form>`);
}
async function saveFeeRule(form){
 const d=getForm(form);if(!validMonth(d.start_period)||(d.end_period&&!validMonth(d.end_period))||(d.end_period&&d.end_period<d.start_period)||!isNum(d.amount)||num(d.amount)<0)throw Error('Confira valores e vigência.');
 const end=d.end_period||'9999-12';
 if(store.periods.some(p=>p.status==='closed'&&p.id>=d.start_period&&p.id<=end))throw Error('O intervalo inclui competência fechada.');
 if(store.fee_rules.some(r=>r.owner_id===d.owner_id&&r.start_period<=end&&(!r.end_period||r.end_period>=d.start_period)))throw Error('Já existe regra no intervalo. Use intervalos sem sobreposição.');
 const rule={id:form.dataset.entryId||(form.dataset.entryId=uuid()),owner_id:d.owner_id,amount:asMoney(d.amount),start_period:d.start_period,end_period:d.end_period||null,reason:d.reason};
 if(!confirm(rulePreview(store,rule,'fee_rules',periodId,brl)))return;
 await saveRow('fee_rules',rule);hideModal();await refresh();message('Taxa por vigência cadastrada.');
}
function solarPerson(p){
 const person=store.owners.find(o=>o.id===p.owner_id);
 const lots=(p.lot_ids||[]).map(id=>store.lots.find(l=>l.id===id)?.number||'Vínculo histórico');
 return [person?.name||'Responsável',lots.length?'Lote(s) '+lots.join(' / '):'Lotes a conferir'].join(' · ');
}
function confirmSolar(row){
 const p=store.solar_participants.find(p=>p.id===row.participant_id);
 if(!p)throw Error('Confira o participante do investimento.');
 const before=solarBalance(p,store.solar_transactions),after=solarBalance(p,[...store.solar_transactions,row]);
 const balance=s=>s.balance<0?'Crédito de '+brl(-s.balance):s.balance===0?'Quitado':'A pagar '+brl(s.balance);
 return confirm([solarPerson(p),solarKindLabels[row.kind]+' · '+brl(row.amount)+' em '+fmtDate(row.paid_at),
  'Cota · '+brl(before.due)+' → '+brl(after.due),'Pago · '+brl(before.paid)+' → '+brl(after.paid),
  balance(before)+' → '+balance(after),row.reference,'Confirmar este lançamento?'].join('\n'));
}
function solarView(receiptsOnly=false){
 if(role==='owner'&&!currentOwnerId)return '<div class="note">Conta não vinculada.</div>';
 const participants=store.solar_participants.filter(p=>adminAllowed()||p.owner_id===currentOwnerId).sort(compareOwnerRows);
 const stats=participants.map(p=>solarBalance(p,store.solar_transactions));
 const mine=role==='owner'&&!receiptsOnly?`<section class="card"><h2>Minha cota</h2>
  ${stats.map((s,i)=>`<p><strong>${h(solarPerson(participants[i]))}</strong></p>
   <p>Cota ajustada · ${brl(s.due)}<br>Pago · ${brl(s.paid)}</p>
   <p><strong>${s.balance<0?'Crédito · '+brl(-s.balance):s.balance>0?'Falta pagar · '+brl(s.balance):'Cota quitada'}</strong></p>
   <button class="btn outline" data-action="solarstatement" data-id="${h(participants[i].id)}">Conferir meu extrato</button>`).join('')||'<p>Nenhuma cota vinculada a este cadastro.</p>'}
  </section>`:'';
 return `${mine}${solarPhoneButton()}${receiptsOnly?'':`<div class="sect" data-solar-overview-anchor><p>Uma cota por responsável participante, incluindo seus vários lotes. Duas casas independentes de responsáveis diferentes podem ter duas participações no mesmo lote.</p>${adminAllowed()?'<div class="actions"><button class="btn primary" data-action="solarnew">＋ Participante</button><button class="btn light" data-action="solarimport">Importar Excel conferido</button><button class="btn outline" data-action="solar-addendum">Lançar adendo</button></div>':''}</div>`}${store.solar_transactions.some(t=>t.source_reported&&participants.some(p=>p.id===t.participant_id))?'<div class="pending-note" style="margin-bottom:16px">Há valores informados na planilha de origem. Os saldos são calculados pelos lançamentos registrados e estão sujeitos à conferência pela administração.</div>':''}<div class="stats"><div class="metric"><small>Cotas e ajustes</small><div class="num">${brl(sum(stats,x=>x.due))}</div></div><div class="metric green"><small>Recebimentos registrados</small><div class="num">${brl(sum(stats,x=>x.paid))}</div></div><div class="metric gold"><small>Pendente</small><div class="num">${brl(sum(stats,x=>Math.max(0,x.balance)))}</div></div><div class="metric"><small>Créditos</small><div class="num">${brl(sum(stats,x=>Math.max(0,-x.balance)))}</div></div></div><section class="card"><h2>${adminAllowed()?'Participantes do investimento':'Minha participação'}</h2><div class="table-wrap solar-investment"><table><thead><tr><th>Responsável / lotes</th><th class="right">Cota ajustada</th><th class="right">Recebido</th><th class="right">Saldo devedor / crédito (−)</th><th></th></tr></thead><tbody>${participants.map((p,i)=>`<tr><td><b>${h(store.owners.find(o=>o.id===p.owner_id)?.name||'Responsável')}</b><div class="mini muted">${p.lot_ids?.length>1?'Lotes':'Lote'} ${h((p.lot_ids||[]).map(id=>store.lots.find(l=>l.id===id)?.number||'Vínculo histórico').join(' / '))}</div>${creditBadge(ownerLedger(store,p.owner_id,todayISO()).credit,brl,'Crédito no condomínio')}</td><td class="amount">${brl(stats[i].due)}</td><td class="amount">${brl(stats[i].paid)}</td><td class="amount"><strong>${brl(stats[i].balance)}</strong><div><span class="pill ${stats[i].balance>0?'red':'green'}">${stats[i].balance>0?'Em aberto':stats[i].balance<0?'Pago · com crédito':'Pago'}</span></div></td><td><button class="btn sm light" data-action="solarstatement" data-id="${p.id}">Extrato</button>${adminAllowed()?` <button class="btn sm primary" data-action="solarpayment" data-id="${p.id}">${receiptsOnly?'Registrar recebimento':'Lançamento'}</button>`:''}</td></tr>`).join('')||'<tr><td colspan="5" class="empty">Nenhuma participação cadastrada.</td></tr>'}</tbody></table></div></section><div class="note">O investimento tem controle próprio. Seus recebimentos não quitam taxas ordinárias. Para evitar cobrança duplicada, não lance a mesma cota também no campo solar legado do fechamento mensal.</div>${receiptsOnly?'':investmentDocumentsHtml(store.community_items,adminAllowed(),{h,fmtDate})}`;
}
function solarAddendumParticipants(){
 return store.solar_participants.filter(p=>store.owners.some(o=>o.id===p.owner_id&&o.active!==false)).sort((a,b)=>a.id.localeCompare(b.id));
}
function showSolarAddendum(){
 assertAdmin();const people=solarAddendumParticipants();
 if(!people.length)throw Error('Cadastre os participantes ativos do projeto solar primeiro.');
 showModal('Lançar adendo de Energia Solar',`<p>O valor adicional será dividido em ${people.length} cotas dos participantes ativos. Cada responsável tem uma cota por participação cadastrada.</p>
 <form id="solar-addendum-form">
 ${field('amount','Valor adicional (R$)','','number',false,'required min="0.01" step="0.01"')}
 ${field('date','Data do adendo',todayISO(),'date',false,'required')}
 <label class="field">Motivo ou referência<textarea name="reason" maxlength="240" required></textarea></label>
 <output id="solar-addendum-preview"></output>
 <p><button class="btn primary" type="submit">Registrar e ratear adendo</button></p></form>`);
 const form=$('#solar-addendum-form');
 form.elements.amount.addEventListener('input',()=>{
  const cents=Math.round(Number(form.elements.amount.value)*100),base=Math.floor(cents/people.length),extra=cents%people.length;
  $('#solar-addendum-preview').textContent=cents>0?`${brl(base/100)} por cota${extra?`, com ajuste de 1 centavo em ${extra} cota(s)`:''}.`:'';
 });
 form.addendumParticipants=people.map(p=>p.id);
}
async function saveSolarAddendum(form){
 const d=getForm(form),amount=asMoney(d.amount);
 if(amount<=0||!d.date||d.date>todayISO()||!d.reason.trim())throw Error('Informe o valor, a data e o motivo do adendo.');
 const id=form.dataset.entryId||(form.dataset.entryId=uuid());
 if(DEMO){
  const cents=Math.round(amount*100),ids=form.addendumParticipants,base=Math.floor(cents/ids.length),extra=cents%ids.length;
  ids.forEach((participant_id,i)=>{const part=base+Number(i<extra);if(part)store.solar_transactions.push({id:uuid(),participant_id,amount:part/100,kind:'adjustment',paid_at:d.date,reference:'Adendo: '+d.reason,source_key:'adendo:'+id+':'+participant_id});});
  saveDemo();
 }else{
  const {error}=await sb.rpc('pontal_register_solar_addendum',{p_id:id,p_amount:amount,p_date:d.date,p_reason:d.reason,p_participants:form.addendumParticipants});
  if(error)throw Error(error.message);
 }
 hideModal();await refresh();message('Adendo registrado e rateado.');
}
function showSolarParticipant(){
 assertAdmin();const available=orderedOwners().filter(o=>!store.solar_participants.some(p=>p.owner_id===o.id));
 showModal('Cadastrar participante de energia solar',`<form id="solarparticipant-form"><div class="field"><label>Responsável pela cota</label><select name="owner_id" required>${available.map(o=>`<option value="${o.id}">${h(o.name)} — ${h(ownLots(o.id).map(l=>l.number).join('/'))}</option>`).join('')}</select></div>${field('quota','Cota total acordada (R$)','','number',false,'required min="0.01" step="0.01"')}<p>Os lotes vinculados ao responsável serão registrados juntos em uma única participação.</p><button class="btn primary" type="submit">Cadastrar uma cota</button></form>`);
}
async function saveSolarParticipant(form){
 const d=getForm(form);if(!d.owner_id||asMoney(d.quota)<=0)throw Error('Confira participante e cota');if(store.solar_participants.some(p=>p.owner_id===d.owner_id))throw Error('Este responsável já tem uma participação.');
 await saveRow('solar_participants',{id:form.dataset.entryId||(form.dataset.entryId=uuid()),owner_id:d.owner_id,quota:asMoney(d.quota),lot_ids:ownLots(d.owner_id).map(l=>l.id)});hideModal();await refresh();message('Uma cota cadastrada para o responsável.');
}
function showSolarTransaction(id){
 assertAdmin();const p=store.solar_participants.find(p=>p.id===id);if(!p)return;
 showModal('Lançamento no investimento solar',`<form id="solartransaction-form"><p><strong>${h(solarPerson(p))}</strong></p><input type="hidden" name="participant_id" value="${id}"><div class="field"><label>Natureza</label><select name="kind"><option value="payment">Pagamento confirmado</option><option value="refund">Devolução</option><option value="adjustment">Ajuste da cota (positivo ou negativo)</option></select></div>${field('amount','Valor (R$; negativo somente para ajuste)','','number',false,'required step="0.01"')}${field('paid_at','Data do lançamento',todayISO(),'date',false,'required')}${field('reference','Referência bancária / motivo','','text',false,'required')}<div class="field"><label>Comprovante privado (opcional)</label><input name="receipt" type="file" accept="image/jpeg,image/png,image/webp,application/pdf"></div><button class="btn primary" type="submit">Registrar lançamento</button></form>`);
}
function showSolarCorrection(id){
 assertAdmin();
 const original=solarVisibleTransactions(store.solar_transactions,todayISO()).find(t=>t.id===id&&t.kind==='payment');
 if(!original)throw Error('Recebimento não encontrado.');
 showModal('Corrigir recebimento de energia solar',`<form id="solartransaction-form" data-original="${h(id)}">
  <p>Valor do lançamento ${brl(original.amount)} em ${fmtDate(original.paid_at)}.</p>
  ${field('reference','Justificativa para a auditoria','','text',false,'required')}
  <button class="btn primary" type="submit">Cancelar lançamento por erro</button></form>`);
}
async function saveSolarTransaction(form){
 const d=getForm(form);
 if(form.dataset.original){
  assertAdmin();
  const original=solarVisibleTransactions(store.solar_transactions,todayISO()).find(t=>t.id===form.dataset.original&&t.kind==='payment');
  if(!original||!d.reference?.trim())throw Error('Confira o lançamento original e a justificativa.');
  if(!confirmSolar({participant_id:original.participant_id,kind:'reversal',amount:original.amount,paid_at:todayISO(),reference:d.reference.trim()}))return;
  await saveRow('solar_transactions',{id:form.dataset.entryId||=uuid(),participant_id:original.participant_id,kind:'reversal',
   amount:original.amount,paid_at:todayISO(),reference:d.reference.trim(),source_key:'cancel:'+original.id});
  hideModal();await refresh();message('Lançamento cancelado.');return;
 }
 const amount=asMoney(d.amount);if(!['payment','refund','adjustment'].includes(d.kind)||!amount||(d.kind!=='adjustment'&&amount<0)||!d.reference?.trim()||!d.paid_at||d.paid_at>todayISO())throw Error('Confira valor, data e referência.');
 const id=form.dataset.entryId||(form.dataset.entryId=uuid());
 if(store.solar_transactions.some(t=>t.participant_id===d.participant_id&&t.reference===d.reference.trim()&&t.kind===d.kind))throw Error('Referência já registrada para esse participante e natureza.');
 if(!confirmSolar({participant_id:d.participant_id,kind:d.kind,amount,paid_at:d.paid_at,reference:d.reference.trim()}))return;
 const receipt=await prepareReceipt(form.elements.receipt.files[0]);
 await saveRow('solar_transactions',{id,participant_id:d.participant_id,kind:d.kind,amount,paid_at:d.paid_at,reference:d.reference.trim(),source_key:'manual:'+id,...receipt});hideModal();await refresh();message('Lançamento registrado no investimento.');
}
const solarKindLabels={payment:'Pagamento',refund:'Devolução',adjustment:'Ajuste de cota',reversal:'Estorno'};
function showSolarStatement(id){
 const p=store.solar_participants.find(p=>p.id===id);if(!p||(!adminAllowed()&&p.owner_id!==currentOwnerId))throw Error('Participação não autorizada.');
 const stats=solarBalance(p,store.solar_transactions),labels=solarKindLabels;
 const records=store.solar_transactions.filter(t=>t.participant_id===id);
 const audit=adminAllowed()?records.filter(t=>t.kind==='reversal'):[];
 const archived=audit.length?`<details class="no-print"><summary>Consultar auditoria dos cancelamentos</summary>${audit.map(t=>`<p>${fmtDate(t.paid_at)} · ${brl(t.amount)} · ${h(t.reference)}</p>`).join('')}</details>`:'';
 showModal('Extrato individual — Energia solar',`<h3>${h(store.owners.find(o=>o.id===p.owner_id)?.name)}</h3>${creditBadge(ownerLedger(store,p.owner_id,todayISO()).credit,brl,'Crédito no condomínio')}<div class="balance-row"><span>Cota ajustada / recebimentos registrados / saldo</span><b>${brl(stats.due)} / ${brl(stats.paid)} / ${brl(stats.balance)}</b></div><div class="table-wrap"><table><thead><tr><th>Data</th><th>Natureza</th><th>Referência</th><th class="right">Valor</th></tr></thead><tbody>${solarVisibleTransactions(records).sort((a,b)=>a.paid_at.localeCompare(b.paid_at)||a.id.localeCompare(b.id)).map(t=>`<tr><td>${fmtDate(t.paid_at)}</td><td>${h(labels[t.kind])}</td><td>${h(t.reference)}${t.source_reported?'<div class="mini muted">Informado na planilha de origem</div>':''}${adminAllowed()?receiptLabel(t):''}${t.source_key?.startsWith('recebimento:')?`<button class="btn sm outline no-print" data-action="paymentreceipt" data-id="${h(t.source_key.slice(12))}">Recibo único</button>`:adminAllowed()&&t.kind==='payment'?`<button class="btn sm outline no-print" data-action="solarcancel" data-id="${h(t.id)}">Corrigir lançamento</button>`:''}</td><td class="amount">${brl(t.amount)}</td></tr>`).join('')||'<tr><td colspan="4">Sem lançamentos.</td></tr>'}</tbody></table></div>${archived}<button class="btn light no-print" data-action="print">Imprimir / salvar PDF</button>`,true);
}
function importSolar(){
 assertAdmin();const input=document.createElement('input');input.type='file';input.accept='.xlsx';input.addEventListener('change',async()=>{try{
 const file=input.files?.[0];if(!file)return;await loadSheets();
 const wb=window.XLSX.read(await file.arrayBuffer(),{type:'array',cellDates:false});
 if(!wb.Sheets.Participantes||!wb.Sheets.Lancamentos)throw Error('Use o modelo com abas Participantes e Lancamentos, incluído no pacote. Confira os dados originais antes de adaptar.');
 const ps=window.XLSX.utils.sheet_to_json(wb.Sheets.Participantes,{defval:''}),ts=window.XLSX.utils.sheet_to_json(wb.Sheets.Lancamentos,{defval:''});
 const errors=[],participants=[],transactions=[],map=new Map(),keys=new Set();
 for(const [i,row] of ps.entries()){
  const ownerId=String(row.owner_id).trim(),owner=store.owners.find(o=>o.id===ownerId),quota=asMoney(row.quota);
  if(!owner||quota<=0||map.has(ownerId)){errors.push('Participantes linha '+(i+2)+': responsável inexistente, repetido ou cota inválida.');continue}
  const old=store.solar_participants.find(p=>p.owner_id===ownerId);
  if(old&&asMoney(old.quota)!==quota)errors.push(owner.name+': cota difere do cadastro. Use ajuste explícito.');
  const p=old||{id:uuid(),owner_id:ownerId,quota,lot_ids:ownLots(ownerId).map(l=>l.id)};map.set(ownerId,p);if(!old)participants.push(p);
 }
 for(const [i,row] of ts.entries()){
  const p=map.get(String(row.owner_id).trim())||store.solar_participants.find(p=>p.owner_id===String(row.owner_id).trim());
  const source=String(row.source_key||'').trim(),kind=String(row.kind||'payment').trim(),amount=asMoney(row.amount),date=String(row.paid_at||'').trim(),reference=String(row.reference||'').trim();
  if(!p||!source||keys.has(source)||!['payment','refund','reversal','adjustment'].includes(kind)||!amount||(kind!=='adjustment'&&amount<0)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||date>todayISO()||!reference){errors.push('Lancamentos linha '+(i+2)+': confira responsável, chave única, data ISO, valor e referência.');continue}
  keys.add(source);const old=store.solar_transactions.find(t=>t.source_key===source);
  const rowData={participant_id:p.id,kind,amount,paid_at:date,reference,source_key:source};
  if(old){if(Object.entries(rowData).some(([k,v])=>String(old[k])!==String(v)))errors.push('Chave '+source+' já existe com dados diferentes.');continue}
  transactions.push({id:uuid(),...rowData});
 }
 if(!ps.length&&!ts.length)errors.push('Planilha sem registros.');
 pendingImport=errors.length?null:{participants,transactions};
 showModal('Conferência da importação solar',`<p>${h(file.name)}</p>${errors.length?`<div class="note alert">${errors.map(e=>`<p>${h(e)}</p>`).join('')}</div>`:`<p>${participants.length} ${participants.length===1?'nova participação':'novas participações'} · ${transactions.length} ${transactions.length===1?'novo lançamento':'novos lançamentos'} · ${ts.length-transactions.length} ${ts.length-transactions.length===1?'já importado':'já importados'}.</p>
 ${participants.length?`<h3>Novas cotas</h3><ul>${participants.map(p=>`<li>${h(solarPerson(p))} · ${brl(p.quota)}${transactions.some(t=>t.participant_id===p.id)?'':' · Sem lançamento novo'}</li>`).join('')}</ul>`:''}<div class="table-wrap"><table><thead><tr><th>Responsável</th><th>Data / natureza</th><th>Referência</th><th>Valor</th></tr></thead><tbody>${transactions.map(t=>`<tr><td>${h(store.owners.find(o=>o.id===[...participants,...store.solar_participants].find(p=>p.id===t.participant_id)?.owner_id)?.name)}</td><td>${fmtDate(t.paid_at)} · ${h(solarKindLabels[t.kind])}</td><td>${h(t.reference)}</td><td>${brl(t.amount)}</td></tr>`).join('')}</tbody></table></div><p>Confira ${brl(sum(transactions.filter(t=>t.kind==='payment'),t=>t.amount))} em pagamentos novos com os comprovantes e a planilha original.</p><button class="btn primary" data-action="solarcommit">Confirmar importação conferida</button>`}`,true);
 }catch(e){pendingImport=null;fail(e)}});input.click();
}
async function commitSolarImport(){
 assertAdmin();if(!pendingImport)throw Error('Prepare e confira a importação primeiro.');const payload=pendingImport;
 if(DEMO){store.solar_participants.push(...payload.participants.filter(p=>!store.solar_participants.some(x=>x.owner_id===p.owner_id)));store.solar_transactions.push(...payload.transactions.filter(t=>!store.solar_transactions.some(x=>x.source_key===t.source_key)));saveDemo()}
 else{const {error}=await sb.rpc('pontal_import_solar',{p_participants:payload.participants,p_transactions:payload.transactions});if(error)throw Error(error.message)}
 pendingImport=null;hideModal();await refresh();message('Importação concluída sem repetir lançamentos.');
}

function configApi(){return {store,periodId,activePeriod,orderedOwners,ownLots,h,brl,nf,calcMonth,feeDue,field,nextYm};}
function allocationRulesView(){return allocationPanel(configApi());}
function allocationGroupSummary(calc){return groupSummary(configApi(),calc);}
function showAllocationRule(ownerId,ruleId){assertAdmin();const current=effectiveRule(store.allocation_rules,ownerId,periodId);if(!ruleId&&current?.start_period===periodId)ruleId=current.id;const view=ruleForm(configApi(),ownerId,ruleId);showModal(view.title,view.body,true);}
async function saveAllocationRule(form){assertAdmin();const rule=parseRuleForm(form,configApi());if(!confirm(rulePreview(store,rule,'allocation_rules',periodId,brl)))return;await saveRow('allocation_rules',rule);if(guideReturn&&!modalTrail.length){active='cobrancas';guideReturn=false;}await returnAfterRegistryEdit();message('Regra salva. Participantes, cotas e prévias atualizados.');}

let pendingPrivateImport=null;
function privateImportView(){return `<section class="card"><h2>Importar dados reais</h2><p>Selecione o arquivo privado preparado a partir das planilhas. Os dados são enviados somente ao banco autenticado; não inclua esse arquivo nos arquivos públicos do site.</p><button class="btn primary" data-action="privateimport">Selecionar importação privada</button>${(store.import_batches||[]).map(batch=>`<details style="margin-top:14px"><summary>Importação registrada — ${h(batch.source_name)}</summary><ul>${(batch.report?.notes||[]).map(note=>`<li>${h(note)}</li>`).join('')}</ul></details>`).join('')}</section>`;}
function preparePrivateImport(){assertAdmin();if(DEMO)throw Error('Dados reais devem ser importados no banco autenticado. Use a demonstração apenas com exemplos fictícios.');const input=document.createElement('input');input.type='file';input.accept='.json';input.addEventListener('change',async()=>{try{const file=input.files?.[0];if(!file)return;if(file.size>10485760)throw Error('Arquivo maior que10MB.');pendingPrivateImport=validatePayload(JSON.parse(await file.text()));showModal('Conferência da importação privada',importPreview(pendingPrivateImport,h,brl),true);}catch(e){pendingPrivateImport=null;fail(e);}});input.click();}
async function commitPrivateImport(){assertAdmin();if(!pendingPrivateImport)throw Error('Selecione o arquivo privado e confira a prévia.');const payload=pendingPrivateImport;const {data,error}=await sb.rpc('pontal_import_real_data',{p_payload:payload});if(error)throw Error(error.message);if(!data?.ok)throw Error('A importação não foi confirmada pelo banco.');pendingPrivateImport=null;hideModal();await refresh();message(data.already_imported?'Este arquivo já foi importado; nenhum lançamento repetido.':'Dados reais importados em rascunho. Confira os saldos e as pendências do mês.');}

boot();

function ownNotes(){return (store.improvement_notes||[]).filter(n=>n.user_id===(remoteUser?.id||'DEMO'));}
async function syncNoteResults(){
 for(const {note,changes} of noteReleaseUpdates(ownNotes())){
  if(DEMO){await saveRow('improvement_notes',{...note,...changes});continue;}
  const {data,error}=await sb.from('improvement_notes').update(changes).eq('id',note.id)
   .eq('user_id',note.user_id).eq('updated_at',note.updated_at).select().maybeSingle();
  if(error){console.error('Atualização das melhorias:',error.message);continue;}
  if(data)Object.assign(note,data);
 }
}
function showNotes(){assertAdmin();bindNoteFilters(showModal('Minhas melhorias',notesHtml(ownNotes(),{h,fmtDate}),true),remoteUser?.id||'DEMO');}
function showNoteForm(id){assertAdmin();const n=id?ownNotes().find(n=>n.id===id):{status:'pending',app_version:VERSION,context:titleOf(active)};if(!n)throw Error('Anotação não encontrada.');showModal(id?'Editar melhoria':'Nova melhoria',`<form id="note-form" data-entry-id="${h(n.id||uuid())}"><div class="field"><label>Título</label><input name="title" required maxlength="160" value="${h(n.title)}"></div><div class="field"><label>Problema encontrado</label><textarea name="problem" rows="4" required maxlength="6000">${h(n.problem)}</textarea></div><div class="field"><label>Alteração desejada / objetivo</label><textarea name="suggestion" rows="4" maxlength="6000">${h(n.suggestion)}</textarea></div><div class="form-grid"><div class="field"><label>Situação</label><select name="status">${Object.entries(NOTE_STATUS).map(([v,l])=>`<option value="${v}" ${n.status===v?'selected':''}>${h(l)}</option>`).join('')}</select></div>${field('context','Tela em que ocorreu',n.context||'')}${field('app_version','Versão em uso no registro',n.app_version||VERSION)}${field('resolved_version','Versão da conclusão, se concluída',n.resolved_version||'')}</div><div class="field"><label>Resultado / motivo da pendência</label><textarea name="resolution" maxlength="6000">${h(n.resolution)}</textarea></div><p class="note">Use o identificador incluído no texto copiado para vincular a melhoria à versão em que for implementada.</p><div class="actions"><button class="btn primary" type="submit">Salvar melhoria</button><button class="btn light" type="button" data-action="notes">Voltar às minhas melhorias</button></div></form>`,true);}
async function saveNote(form){assertAdmin();if(!technicalArea())throw Error('Acesso exclusivo do perfil técnico.');const row={id:form.dataset.entryId,user_id:remoteUser?.id||'DEMO',...getForm(form),updated_at:new Date().toISOString()};for(const key of ['title','problem','suggestion','resolution','resolved_version','context','app_version'])row[key]=(row[key]||'').trim();const errors=noteErrors(row);if(errors.length)throw Error(errors.join(' '));if(DEMO&&!ownNotes().some(n=>n.id===row.id)){store.lastImprovementNumber=Math.max(store.lastImprovementNumber||0,...ownNotes().map(n=>n.note_number||0))+1;row.note_number=store.lastImprovementNumber;}await saveRow('improvement_notes',row);hideModal();await refresh();showNotes();message('Melhoria salva na sua conta.');}

async function publishExplanations(){
 assertAdmin();const p=activePeriod();if(!p||p.status!=='draft')throw Error('Selecione um mês em rascunho.');
 const c=calcMonth(p),report={...monthlyReport(p,c),pending:c.errors.length?['Há '+c.errors.length+' pendência(s) de conferência. Os valores são provisórios e não devem ser pagos com base nesta prévia.']:[]},rows=c.result.filter(r=>r.owner.active!==false&&(r.lots.length||r.total>0)).map(r=>({owner_id:r.owner.id,calculation:draftInvoice(p.id,r.owner.id)}));
 if(!confirm('Disponibilizar a explicação PROVISÓRIA de '+labelMonth(p.id)+' para os condôminos? Não gera faturas e não autoriza pagamento.'+(c.errors.length?' Há pendências de conferência: os valores poderão mudar.':'')))return;
 if(DEMO){store.month_explanations=rows.map(r=>({id:uuid(),period_id:p.id,owner_id:r.owner_id,report,own_calculation:r.calculation,published_at:new Date().toISOString()}));saveDemo();}
 else{const {error}=await sb.rpc('pontal_publish_explanations',{p_period:p.id,p_report:report,p_items:rows,p_source:sourceSnapshot()});if(error)throw Error(error.message);}
 await refresh();message('Explicação provisória disponibilizada. Nenhuma fatura foi emitida.');
}
async function removeHomologation(){
 assertAdmin();if(!confirm('Excluir somente o cadastro fictício Teste de Homologação e o lote TESTE-01? Se houver vínculos, a exclusão será bloqueada.'))return;
 if(DEMO)throw Error('Este teste pertence ao banco de produção, não à demonstração.');
 const {error}=await sb.rpc('pontal_remove_homologation');if(error)throw Error(error.message);await refresh();message('Cadastro fictício excluído. Dados reais preservados.');
}

function showPaymentAdjustment(id){assertAdmin();const p=store.payments.find(p=>p.id===id);if(!p)throw Error('Pagamento não encontrado');const net=paymentNet(store,p,todayISO());if(net<=0)throw Error('Este pagamento já foi integralmente estornado');
 showModal('Cancelar pagamento / registrar devolução',`<form id="payment-adjust-form" data-payment="${h(id)}" data-entry-id="${uuid()}"><p>Depósito original: ${brl(p.amount)} · valor líquido disponível: ${brl(net)}</p>${solarPortion(store,p,todayISO())?`<p class="note">O cancelamento integral também estorna ${brl(solarPortion(store,p,todayISO()).amount)} da energia solar. A devolução parcial usa apenas o valor do condomínio.</p>`:''}<p class="note">O registro original será mantido. Cancelamento corrige um lançamento. Devolução registra dinheiro efetivamente devolvido; a transferência bancária é feita pelo síndico.</p><div class="field"><label>Operação</label><select name="kind" required><option value="" selected>Selecione a operação</option><option value="cancel">Corrigir erro de lançamento</option><option value="refund">Registrar dinheiro devolvido ao condômino</option></select></div>${field('amount','Valor do estorno / devolução (R$)',net,'number',false,'required min="0.01" step="0.01" max="'+net+'"')}${field('effective_on','Data',todayISO(),'date',false,'required')}<div class="field"><label>Justificativa obrigatória</label><textarea name="reason" required maxlength="4000"></textarea></div>${field('reference','Referência ou comprovante da devolução (obrigatório para devolução)','')}<label><input name="confirmed" type="checkbox" required> Conferi o valor e o efeito nos saldos por mês.</label><button class="btn primary" type="submit">Confirmar registro justificado</button></form>`,true);
}
async function submitPaymentAdjustment(form){assertAdmin();const d=getForm(form),p=store.payments.find(p=>p.id===form.dataset.payment),amount=asMoney(d.amount),remaining=p?paymentNet(store,p,todayISO()):0;
 if(!p||!['cancel','refund'].includes(d.kind)||!d.reason.trim()||amount<=0||amount>remaining||!d.effective_on||d.effective_on<p.paid_at||d.effective_on>todayISO())throw Error('Confira pagamento, valor, data e justificativa');
 if(d.kind==='cancel'&&amount!==remaining)throw Error('Cancelamento deve estornar todo o valor líquido. Para devolução parcial, selecione Devolução.');
 if(d.kind==='refund'&&!d.reference.trim())throw Error('Informe a referência da devolução efetiva');
 if(DEMO){
  const solar=solarPortion(store,p,todayISO());
  if(solar&&d.kind==='cancel'){
   if(store.payment_adjustments.some(a=>a.payment_id===p.id&&a.kind==='refund'))throw Error('Já houve uma devolução deste depósito.');
   const row=store.solar_transactions.find(t=>t.id===solar.id);
   store.solar_transactions.push({id:form.dataset.entryId,participant_id:row.participant_id,paid_at:d.effective_on,amount:row.amount,kind:'reversal',reference:d.reason,source_key:'cancel:'+solar.id});
  }
  store.payment_adjustments??=[];if(!store.payment_adjustments.some(e=>e.id===form.dataset.entryId))store.payment_adjustments.push({id:form.dataset.entryId,payment_id:p.id,owner_id:p.owner_id,kind:d.kind,amount,effective_on:d.effective_on,reason:d.reason.trim(),reference:d.reference.trim(),created_by:'DEMO',created_at:new Date().toISOString()});store.month_explanations=[];saveDemo();}
 else {const {error}=await sb.rpc('pontal_adjust_payment',{p_id:form.dataset.entryId,p_payment:p.id,p_kind:d.kind,p_amount:amount,p_date:d.effective_on,p_reason:d.reason,p_reference:d.reference});if(error)throw Error(error.message);}
 hideModal();await refresh();message('Ajuste registrado. Saldos por mês atualizados, com os débitos mais antigos primeiro.');
}
function showOpeningBreakdown(id){assertAdmin();const o=store.owners.find(o=>o.id===id);if(!o)throw Error('Responsável não encontrado');
 const parts=o.opening_breakdown||[],rows=Array.from({length:Math.max(12,parts.length)},(_,i)=>parts[i]||{});
 showModal('Discriminar saldo inicial por mês',`<form id="opening-breakdown-form" data-owner="${h(id)}"><p>${h(o.name)} · saldo inicial a discriminar: <strong>${brl(o.opening_balance)}</strong></p><p>Use a planilha ou os documentos de origem. Preencha apenas os meses efetivamente identificados; a soma deve coincidir com o saldo inicial.</p><div class="table-wrap"><table><thead><tr><th>Competência</th><th>Valor devido originalmente nesse mês</th></tr></thead><tbody>${rows.map((r,i)=>`<tr><td><input type="month" name="period_${i}" value="${h(r.period||'')}"></td><td><input type="number" min="0.01" step="0.01" name="amount_${i}" value="${h(r.amount??'')}"></td></tr>`).join('')}</tbody></table></div><div class="field"><label>Fonte e justificativa da conferência</label><textarea name="reason" required>${h(o.opening_breakdown_note||'')}</textarea></div><button class="btn primary" type="submit">Salvar composição conferida</button></form>`,true);
}
async function submitOpeningBreakdown(form){assertAdmin();const d=getForm(form),parts=[];for(let i=0;Object.hasOwn(d,'period_'+i);i++){const period=d['period_'+i],value=d['amount_'+i];if(!period&&!value)continue;if(!validMonth(period)||!isNum(value)||num(value)<=0)throw Error('Confira mês e valor de cada linha');parts.push({period,amount:asMoney(value)});}
 const o=store.owners.find(o=>o.id===form.dataset.owner),first=ownerInvoices(o.id)[0]?.period_id;if(!parts.length||new Set(parts.map(p=>p.period)).size!==parts.length||parts.some(p=>first&&p.period>=first)||asMoney(sum(parts,p=>p.amount))!==asMoney(o.opening_balance)||!d.reason.trim())throw Error('A composição deve somar o saldo inicial, com meses distintos anteriores à primeira fatura e fonte informada');
 if(DEMO){o.opening_breakdown=parts;o.opening_breakdown_note=d.reason;saveDemo();}else{const {error}=await sb.rpc('pontal_set_opening_breakdown',{p_owner:o.id,p_parts:parts,p_reason:d.reason});if(error)throw Error(error.message);}
 await returnAfterRegistryEdit();message('Composição do saldo inicial registrada.');
}

async function loadPortraits() {
 portraitUrls.clear();portraitUrlExpirations.clear();portraitProfiles=[];
 if(DEMO)return;
 if(role==='admin'){
   const {data,error}=await sb.rpc('pontal_admin_portraits');
   if(error){if(!missingFeatures.includes('fotos e cadastro 0.3.12'))missingFeatures.push('fotos e cadastro 0.3.12');}
   else portraitProfiles=data||[];
 }
 await loadPortraitUrls([
  myProfile.photo_path,
  ...portraitProfiles.map(p=>p.photo_path),
  ...ownerships.flatMap(group=>(group.users||[]).map(p=>p.photo_path)),
 ]);
}
async function loadPortraitUrls(paths) {
 if(DEMO)return;
 const now=Date.now();
 const needed=[...new Set(paths.filter(path=>path&&!(portraitUrlExpirations.get(path)>now)))];
 if(!needed.length)return;
 const {data,error}=await sb.storage.from(PORTRAITS_BUCKET).createSignedUrls(needed,900);
 if(error)return;
 for(const row of data||[]){
  if(!row.signedUrl)continue;
  portraitUrls.set(row.path,row.signedUrl);
  portraitUrlExpirations.set(row.path,now+14*60*1000);
 }
}
function personPortrait(profile,compact=false) {
 const src=portraitUrls.get(profile?.photo_path);
 return src?`<img class="profile-portrait portrait-thumb${compact?' portrait-small':''}" src="${h(src)}" alt="" width="${compact?28:45}" height="${compact?36:60}" loading="lazy" referrerpolicy="no-referrer">`
  :compact?'<span class="portrait-small portrait-empty" aria-hidden="true">♙</span>':`<span class="portrait-placeholder mini">${profile?.photo_path?'Foto indisponível':'Foto pendente'}</span>`;
}
function registryPhoto(userId){
 if(!userId)return '';
 const profile=portraitProfiles.find(p=>p.user_id===userId);
 const path=profile?.photo_path||ownerships.flatMap(group=>group.users||[]).find(p=>p.user_id===userId)?.photo_path;
 const src=portraitUrls.get(path);
 return src?`<img class="registry-photo" src="${h(src)}" width="30" height="30" loading="lazy" alt="" referrerpolicy="no-referrer">`:'';
}
function userPortrait(userId) {
 const profile=userId===remoteUser?.id?myProfile:portraitProfiles.find(p=>p.user_id===userId);
 return personPortrait(profile);
}
function linkedPeopleHtml(people=[],showContact=false) {
 if(!people.length)return '';
 return `<section><h3>Pessoas vinculadas</h3><ul class="linked-people">${people.map(p=>`<li class="owner-identity">${personPortrait(p,true)}<span>${h(registryName(p.full_name))}<small>${h(p.relationship==='owner'?'Titular':p.relationship==='co_owner'?'Coproprietário':p.kinship?'Familiar — '+p.kinship:'Agregado / indicado')}</small>${showContact?`<small>${p.is_minor===true?'Menor de idade':p.list_whatsapp?'WhatsApp '+h(p.list_whatsapp):'—'}</small>`:''}</span></li>`).join('')}</ul></section>`;
}
function showProfilePhoto(form,profile) {
 const holder=form.querySelector('.profile-current-photo');
 const src=portraitUrls.get(profile.photo_path);
 if(holder)holder.innerHTML=src?`<img class="profile-portrait" src="${h(src)}" alt="Sua foto cadastrada" width="90" height="120">`:profile.photo_path?'<p class="mini muted">Foto cadastrada. Reabra a tela para renovar a visualização.</p>':'';
}
// Mantém os campos no mesmo formulário até o envio, sem gravar cadastros parciais.
function guideProfile(form){
 const heading=$('#profile-step-title'),button=form.querySelector('[type=submit]');
 const steps=[
  ['Seus dados pessoais',':scope > .field,:scope > p:not([data-step-error])'],
  ['Onde você mora?','.profile-address'],
  ['Quem é dono do lote?','.profile-ownership'],
  ['Sua foto e conferência','.profile-current-photo,.profile-photo,.profile-review']
 ].map(([title,selector])=>({title,fields:[...form.querySelectorAll(selector)]})).filter(step=>step.fields.length);
 let current=0;
 const show=i=>{
  current=i;
  steps.forEach((step,index)=>step.fields.forEach(field=>field.hidden=index!==i));
  $('#profile-step-count').textContent=`Cadastro · Dados pessoais · ${i+1} de ${steps.length}`;
  const note=$('#profile-next-steps');if(note)note.hidden=i!==0;
  nextHeading(heading,steps[i].title);stepError(form,'');
  button.textContent=i===steps.length-1?'Gravar':'Continuar';
 };
 form.showField=input=>{const i=steps.findIndex(s=>s.fields.some(field=>field.contains(input)));if(i>=0)show(i);};
 form.previousStep=()=>{if(!current)return false;show(current-1);return true;};
 form.noValidate=true;
 form.addEventListener('submit',event=>{
  const stop=()=>{event.preventDefault();event.stopPropagation();};
  const data=getForm(form);
  for(let i=0;i<=current;i++){
   const invalid=steps[i].fields.flatMap(group=>[...group.querySelectorAll('input,select')]).find(input=>!input.checkValidity());
   if(invalid){stop();if(i!==current)show(i);invalid.reportValidity();return;}
   const errors=i===0?personalErrors(data):i===1?addressErrors(addressFromForm(data),data.birth_date):[];
   if(errors.length){stop();show(i);stepError(form,errors[0]);return;}
  }
  if(current<steps.length-1){stop();show(current+1);}
 });
 show(0);
}
function renderRequiredProfile() {
 const owner=profileOwner(),principal=owner.login_user_id===remoteUser?.id;
 guidePage(`<div class="eyebrow" id="profile-step-count"></div><h2 id="profile-step-title" tabindex="-1">Seus dados pessoais</h2><p id="profile-next-steps" class="note">Depois dos dados pessoais e da foto, o Pontal vai orientar o envio do documento e o nome do rancho, quando necessários.</p>${profileForm(myProfile,{h,principal,demo:false,lots:permittedLots(owner.id).map(l=>l.number),defaultPhone:principal?owner.whatsapp:'',ownership:ownerships.find(o=>o.owner_id===owner.id)})}<p><button class="btn light" data-action="logout">Sair da conta</button></p>`);
 const form=$('#personal-profile-form');form.dataset.owner=owner.id;
 if(myProfile.photo_path)form.dataset.currentPhoto=myProfile.photo_path;
 form.querySelector('[type=submit]').insertAdjacentHTML('beforebegin','<p data-step-error role="alert" class="note alert" hidden></p>');
 bindPortrait(form);bindAddress(form);showProfilePhoto(form,myProfile);guideProfile(form);
}

function showManualBilling(){
 assertAdmin();
 const period=activePeriod();
 if(!period||period.status!=='draft')throw Error('Selecione uma competência em rascunho.');
 showModal('Planilha de valores manuais',manualForm(store,period,{h,brl,labelMonth,ledger:id=>ownerLedger(store,id,todayISO())}),true);
 const form=$('#manual-billing-form');repaintManualTotals(form,brl);
 form.addEventListener('input',()=>repaintManualTotals(form,brl));
}
async function saveManualBilling(form){
 assertAdmin();
 const period=activePeriod();
 if(period?.status!=='draft'||form.dataset.period!==period.id)throw Error('A competência mudou. Reabra a planilha.');
 const rows=collectManualRows(form),reason=form.elements.reason.value.trim();
 if(reason.length<10)throw Error('Informe o motivo e a fonte dos valores.');
 if(DEMO){period.manual_billing={rows,reason,author:'DEMO',author_label:'DEMONSTRAÇÃO'};saveDemo();}
 else{const {error}=await sb.rpc('pontal_save_manual_billing',{p_month:period.id,p_rows:rows,p_reason:reason});if(error)throw Error(error.message);}
 hideModal();await refresh();message('Planilha manual salva. Confira as faturas antes de emitir.');
}
async function resetManualBilling(){
 assertAdmin();
 const period=activePeriod();
 if(!period||period.status!=='draft'||period.revision_open)throw Error('A retificação usa a planilha manual.');
 if(DEMO){period.manual_billing=null;saveDemo();}
 else{const {error}=await sb.rpc('pontal_save_manual_billing',{p_month:period.id,p_rows:null,p_reason:null});if(error)throw Error(error.message);}
 hideModal();await refresh();
}
function assertCaretakerAccess(){
 if(!rondaPermissions?.manager||DEMO)throw Error('O cadastro do caseiro exige conta administrativa online.');
}
async function showCaretakerAccount(){
 assertCaretakerAccess();
 const {data:profile,error}=await sb.rpc('pontal_caretaker_identification');
 if(error)throw Error(error.message);
 void loadCaretakerCard(profile);
 const signupUrl=new URL('index.html#cadastro-leituras',location.href).href;
 const identification=await caretakerProfileForm(sb,profile,h);
 showModal('Identificação e conta do caseiro',`<h3>Identificação do caseiro</h3>
 <p>Você pode salvar o nome agora e acrescentar a foto e o documento depois.</p>${identification}
 <hr class="divider"><h3>Conta para a ronda</h3>
 <p>${profile.user_id?'Conta ativa · '+h(profile.email):'Vincule o e-mail depois que o caseiro criar e confirmar a conta de leituras.'}</p>
 <form id="caretaker-account-form"><label class="field">E-mail da conta<input type="email" name="email" required value="${h(profile.email)}"></label>
 <div class="actions"><button class="btn primary" type="submit">Vincular conta do caseiro</button>
 ${profile.user_id?'<button class="btn outline" type="button" data-action="caretaker-revoke">Revogar vínculo</button>':''}
 <button class="btn outline" type="button" data-action="copy" data-text="${h(signupUrl)}">Copiar link de cadastro</button></div></form>`);
}
async function changeCaretaker(action,email=null){
 assertCaretakerAccess();
 const {error}=await sb.rpc('pontal_caretaker_account',{p_action:action,p_email:email});
 if(error)throw Error(error.message);
 await showCaretakerAccount();message(action==='set'?'Conta vinculada.':'Vínculo revogado.');
}

async function loadDirectory(){
 const host=$('#professional-directory');if(!host)return;
 referralsEnabled=DEMO||adminAllowed()||!!currentOwnerId;
 const viewer=remoteUser?.id,subject=currentOwnerId,profile=role,request=Symbol();
 host.directoryRequest=request;
 const valid=()=>host.isConnected&&host.directoryRequest===request&&viewer===remoteUser?.id&&currentOwnerId===subject&&profile===role;
 const items=[],seen=new Set(),pageSize=50;
 const ui={h,admin:adminAllowed(),user:viewer||'DEMO',enabled:referralsEnabled};
 host.innerHTML=directoryHtml([],ui);
 const form=host.querySelector('[data-directory-filters]'),list=host.querySelector('[data-directory-items]'),status=host.querySelector('[data-directory-status]'),more=host.querySelector('[data-directory-more]');
 let offset=0,finished=false;
 const norm=x=>String(x||'').toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
 function filter(){
  const [term,area]=['trade','area'].map(k=>norm(form.elements[k].value));
  let total=0;
  Array.from(list.children).forEach((el,i)=>{
   const r=items[i];el.hidden=!(norm([r.trade,r.name].join(' ')).includes(term)&&norm(r.area).includes(area));if(!el.hidden)total++;
  });
  status.textContent=(total?total+(total===1?' indicação':' indicações'):'Nenhuma indicação encontrada')+(finished?'.':' entre as já carregadas. Consulte as anteriores abaixo.');
 }
 form.oninput=filter;form.onsubmit=e=>{e.preventDefault();e.stopPropagation();filter();};
 form.onreset=event=>{event.preventDefault();form.elements.trade.value='';form.elements.area.value='';filter();form.elements.trade.focus();};
 async function next(){
  if(!valid()||more.disabled||finished)return;
  more.disabled=true;status.textContent='Consultando indicações…';
  try{
   const {data,error}=!DEMO&&referralsEnabled
    ?await sb.from('pontal_professional_referrals').select('*').order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+pageSize)
    :{data:(store.professionalReferrals||[]).slice(offset,offset+pageSize+1)};
   if(!valid())return;
   if(error)throw error;
   const batch=(data||[]).slice(0,pageSize).filter(r=>!seen.has(r.id)&&seen.add(r.id));
   const holder=document.createElement('div');
   holder.innerHTML=directoryHtml(batch,{...ui,onlyItems:true});
   mountVidaComments(holder,{sb:DEMO?null:sb,user:ui.user,admin:ui.admin,h});
   items.push(...batch);list.append(...holder.childNodes);offset+=pageSize;
   finished=(data||[]).length<=pageSize;more.hidden=finished;filter();
  }catch{if(valid()){status.textContent='Não foi possível consultar as indicações.';more.hidden=false;more.textContent='Tentar novamente';}}
  finally{more.disabled=false;}
 }
 more.onclick=next;await next();
}
async function saveReferral(form){
 if(!referralsEnabled||(!DEMO&&!remoteUser))throw Error('Acesso de morador necessário.');
 const d=getForm(form),phone=d.phone.replace(/\D/g,'');
 if(!/^\d{10,13}$/.test(phone)||!form.elements.consent.checked)throw Error('Informe o telefone com DDD e confirme a autorização.');
 const row={id:uuid(),name:d.name.trim(),trade:d.trade.trim(),phone,area:d.area.trim(),notes:d.notes.trim(),consent:true};
 if(DEMO){(store.professionalReferrals||=[]).unshift({...row,created_by:'DEMO'});saveDemo();}
 else{const {error}=await sb.from('pontal_professional_referrals').insert(row);if(error)throw Error(error.message);}
 hideModal();await loadDirectory();message('Indicação publicada para os moradores.');
}
async function removeReferral(id){
 if(!referralsEnabled)throw Error('Ação indisponível.');
 if(DEMO){store.professionalReferrals=(store.professionalReferrals||[]).filter(r=>r.id!==id);removeDemoComments('referral',id);saveDemo();}
 else{const {error}=await sb.from('pontal_professional_referrals').delete().eq('id',id);if(error)throw Error(error.message);}
 await loadDirectory();
}

async function navigationRpc(action,args){
 const {data,error}=await sb.rpc('pontal_navigation_'+action,args);
 if(error)throw Error(error.message);
 return data;
}
async function readNavigation(contacts=false){
 if(DEMO)return {plans:(store.navigationPlans||[]).map(p=>({...p,late:!p.returned_at&&Date.parse(p.expected_at)<=Date.now()})),contacts:[]};
 return navigationRpc('read',{p_contacts:contacts});
}
async function loadNavigation(){
 if(registrationGate)return;
 const plans=$('#navigation-plans'),alert=$('#navigation-alert');
 if(!plans&&!alert&&!track.activeId)return;
 const seq=++navigationRead,owner=trackAccount();
 if(owner){await track.init();track.render();}
 try{
  const result=await readNavigation();
  if(seq!==navigationRead||owner!==trackAccount())return;
  if(owner){
   await track.reconcile(result.plans);
   if(plans?.isConnected)void track.readShared();
  }
  if(plans?.isConnected){
   await loadPortraitUrls(result.plans.flatMap(p=>[p.photo_path,...(p.recipients||[]).map(u=>u.photo_path)]));
   if(!plans.isConnected||seq!==navigationRead||owner!==trackAccount())return;
   const markup=navigationView(result,{h,demo:DEMO,portrait:p=>personPortrait(p,true)});
   if(plans.navigationMarkup!==markup){plans.innerHTML=markup;plans.navigationMarkup=markup;}
  }
  if(alert?.isConnected){
   const mine=result.plans.find(p=>p.mine&&!p.returned_at);
   alert.innerHTML=mine?`<div class="card"><b>Saída de barco</b><p>Volta prevista · ${h(adminTime(mine.expected_at))}</p><button class="btn primary" data-action="navigation-return" data-id="${h(mine.id)}">Já voltei</button></div>`:'';
   if(mine&&track.activeId===mine.id&&!track.busy)alert.innerHTML+='<button class="btn outline" data-action="nav" data-id="barco">Abrir minha trilha</button>';
   if(result.plans.some(p=>p.late&&!p.mine))alert.innerHTML+='<div class="note alert"><strong>Há uma volta de barco sem confirmação.</strong> <button class="btn sm outline" data-action="nav" data-id="barco">Ver plano</button></div>';
  }

 }catch(error){
  if(plans?.isConnected&&!plans.navigationMarkup){
   plans.innerHTML='<section class="card"><p>Sem acesso ao plano neste momento.</p>'+(track.activeId?`<button class="btn primary" data-action="navigation-return" data-id="${h(track.activeId)}">Já voltei</button>`:'')+'</section>';
  }
  throw error;
 }
}
async function saveNavigation(form){
 const d=getForm(form),expected=d.expected_at+'-03:00',contacts=new FormData(form).getAll('contact');
 if(!Number.isFinite(Date.parse(expected))||Date.parse(expected)<=Date.now())throw Error('Confira a previsão de volta.');
 const gps=form.elements.gps.checked,mode=gps?d.gpsMode:'private',owner=trackAccount();
 if(gps&&!owner)throw Error('Use seu próprio perfil para gravar a trilha.');
 if(mode!=='private'&&!contacts.length){form.querySelector('.navigation-contacts').open=true;throw Error('Escolha quem avisar ou selecione “Somente eu”.');}
 let id;
 if(gps)await track.init();
 if(DEMO){
  if((store.navigationPlans||[]).some(p=>p.mine&&!p.returned_at))throw Error('Confirme a volta anterior.');
  id=uuid();
  (store.navigationPlans||=[]).unshift({id,mine:true,vessel:d.vessel.trim(),destination:d.destination.trim(),aboard:Number(d.aboard),departed_at:new Date().toISOString(),expected_at:expected});
  saveDemo();
 }else id=await navigationRpc('depart',{p_vessel:d.vessel,p_destination:d.destination,p_aboard:Number(d.aboard),p_expected_at:expected,p_contacts:contacts});
 navigationRead++;
 hideModal();
 if(gps&&owner===trackAccount())await track.start({id,destination:d.destination,expected_at:expected},mode);
 message('Saída registrada.');
 await loadNavigation().catch(()=>message('Saída registrada. Aguarde a atualização do plano.'));
}
