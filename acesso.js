/* O vínculo financeiro só é criado no servidor após resgatar convite privado. */
import {codeFromInviteLink,normalizeInvite,validInviteCode} from './convite-link.js';
export {normalizeInvite};

const inviteStorage='pontal.invite.pending';
let tabInvite='';

function pendingInvite(){
 try{return tabInvite||validInviteCode(window.sessionStorage.getItem(inviteStorage));}
 catch{return tabInvite;}
}

function setPendingInvite(code){
 tabInvite=code;
 try{
  if(code)window.sessionStorage.setItem(inviteStorage,code);
  else window.sessionStorage.removeItem(inviteStorage);
 }catch{/* O convite segue disponível na memória da aba. */}
}

function captureInviteLink(){
 if(typeof window==='undefined')return;
 const url=new URL(window.location.href),hash=new URLSearchParams(url.hash.slice(1));
 if(!hash.has('convite'))return;
 const code=codeFromInviteLink(url.hash);
 if(code)setPendingInvite(code);
 url.hash=hash.has('primeiro-acesso')?'primeiro-acesso':'';
 window.history.replaceState(window.history.state,'',url.href);
}
captureInviteLink();
export function newInvite(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');}
export async function inviteHash(value){const data=new TextEncoder().encode(normalizeInvite(value));return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('');}
export function signupErrors(email,password,confirmation,code){const errors=[];if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email||''))errors.push('Informe um e-mail válido.');if(password.length<12)errors.push('Use uma senha com pelo menos 12 caracteres.');if(password!==confirmation)errors.push('A confirmação da senha é diferente.');if(!/^[a-f0-9]{64}$/.test(normalizeInvite(code)))errors.push('Confira o código de convite enviado pelo síndico.');return errors;}
const signupTimers=new WeakMap();

export function signupWait(error){
 const detail=String(error.message||'');
 const emailLimit=error.code==='over_email_send_rate_limit'||/^email rate limit exceeded\.?$/i.test(detail);
 if(!emailLimit&&error.status!==429)return null;
 const seconds=Number(detail.match(/(?:request this after|try again in) (\d+) seconds?\b/i)?.[1]);
 if(Number.isSafeInteger(seconds)&&seconds>0){
  return {seconds,reason:emailLimit?'O serviço de e-mail pede uma pausa antes de enviar outra confirmação.':'O cadastro recebeu muitas tentativas seguidas.',estimated:false};
 }
 if(emailLimit){
  return {seconds:3600,reason:'O Pontal atingiu o limite de dois e-mails automáticos por hora. O envio da confirmação está temporariamente pausado.',estimated:true};
 }
 return {seconds:300,reason:'O cadastro recebeu muitas tentativas seguidas. O envio foi pausado por alguns minutos.',estimated:true};
}

export function signupWaitText(wait,deadline,now){
 const minutes=Math.max(0,Math.ceil((deadline-now)/60000));
 if(!minutes)return 'Você já pode tentar novamente.';
 return `Tente novamente em ${wait.estimated?'cerca de ':''}${minutes} minuto${minutes===1?'':'s'}.`;
}

function showSignupWait(form,wait){
 const notice=form.querySelector('[data-signup-wait]');
 if(!notice)return false;
 clearInterval(signupTimers.get(form));
 notice.hidden=!wait;
 if(!wait)return false;
 notice.querySelector('strong').textContent=wait.reason;
 const countdown=notice.querySelector('span');
 const deadline=Date.now()+wait.seconds*1000;
 const update=()=>{
  const instruction=signupWaitText(wait,deadline,Date.now());
  if(countdown.textContent!==instruction)countdown.textContent=instruction;
 };
 update();
 const timer=setInterval(()=>{
  if(!notice.isConnected||Date.now()>=deadline)clearInterval(timer);
  if(notice.isConnected)update();
 },1000);
 signupTimers.set(form,timer);
 return true;
}

function signupPasswordField(name,label,subject){
 const id='signup-'+name;
 return `<div class="field"><label for="${id}">${label}</label>
 <div class="signup-password">
  <input id="${id}" name="${name}" type="password" minlength="12" autocomplete="new-password" autocapitalize="none" autocorrect="off" spellcheck="false" required>
  <button type="button" class="btn outline signup-password-toggle" data-signup-password="${subject}" aria-controls="${id}" aria-label="Mostrar ${subject}">
   <span class="signup-password-eye" aria-hidden="true"></span><span data-visibility-label>Mostrar</span>
  </button>
 </div></div>`;
}

function toggleSignupPassword(event){
 const button=event.target.closest('#signup-form [data-signup-password]');
 if(!button)return;
 const field=button.form.elements[button.getAttribute('aria-controls')];
 const visible=field.type==='password';
 field.type=visible?'text':'password';
 const label=visible?'Ocultar':'Mostrar';
 button.setAttribute('aria-label',label+' '+button.dataset.signupPassword);
 button.querySelector('[data-visibility-label]').textContent=label;
}

if(typeof document!=='undefined')document.addEventListener('click',toggleSignupPassword);
export function signupHtml(){const code=pendingInvite();return `<div class="invite-art"><img src="assets/identidade/pontal-canoa.webp" alt="Pescador em sua canoa nas águas da Serra da Mesa" width="180" height="180"></div><h2>Criar minha conta</h2><p class="muted">Use seu e-mail e escolha sua senha. O convite individual vincula a conta aos seus dados.</p><form id="signup-form"><div class="field"><label>E-mail</label><input name="email" type="email" autocomplete="email" required></div><div class="field"><label>Código de convite</label><input name="invite" value="${code}" autocomplete="off" autocapitalize="none" spellcheck="false" required><small>${code?'Seu código já veio preenchido pelo link do convite.':'Peça seu convite ao síndico. Ele não é sua senha.'}</small></div>${signupPasswordField('password','Senha — pelo menos 12 caracteres','senha')}${signupPasswordField('confirmation','Confirme sua senha','confirmação da senha')}<p class="note alert" data-signup-wait role="status" hidden><strong></strong><br><span></span><br>Se o e-mail de confirmação já chegou, abra o link da mensagem para continuar.</p><button type="submit" class="btn primary">Criar conta</button></form><p><button class="btn light" data-action="loginview">Já tenho conta</button></p>`;}
export function claimHtml(email,escape){const code=pendingInvite();return `<section class="card account-claim"><h2>Vincular meu acesso</h2><p>Sua conta ${escape(email||'')} está conectada. ${code?'Seu código já está preenchido. Toque em Vincular meus dados para continuar.':'Informe o convite individual enviado pelo síndico para consultar seus lotes e faturas.'}</p><form id="redeem-invite-form"><div class="field"><label>Código de convite</label><input name="invite" value="${code}" required autocomplete="off" autocapitalize="none" spellcheck="false"></div><button type="submit" class="btn primary">Vincular meus dados</button></form><p class="mini muted">O código só pode ser utilizado uma vez. Para outra pessoa da mesma casa acessar, solicite um novo convite ao síndico.</p></section>`;}
export async function createAccount(client,form,redirect){
 const data=Object.fromEntries(new FormData(form));const email=(data.email||'').trim(),code=normalizeInvite(data.invite),errors=signupErrors(email,data.password||'',data.confirmation||'',code);if(errors.length)throw Error(errors.join(' '));
 const {data:result,error}=await client.auth.signUp({email,password:data.password,options:{emailRedirectTo:redirect}});
 if(error){
  const wait=signupWait(error);
  if(showSignupWait(form,wait))throw Error('Veja a orientação na tela de cadastro.');
  if(wait)throw Error(wait.reason+' '+signupWaitText(wait,wait.seconds*1000,0));
  throw Error('Não foi possível criar a conta. Confira o e-mail e tente novamente. Se já tem conta, use Entrar ou Recuperar senha.');
 }
 setPendingInvite(code);
 return {session:result.session,code};
}
export async function redeem(client,code){const normalized=normalizeInvite(code);if(!/^[a-f0-9]{64}$/.test(normalized))throw Error('Código de convite inválido.');const {data,error}=await client.rpc('pontal_redeem_invite',{p_code:normalized});if(error)throw Error('Não foi possível vincular o acesso. Confira se o e-mail foi confirmado e tente novamente.');if(!data?.ok)throw Error(data?.message||'Convite inválido, utilizado ou expirado. Solicite outro ao síndico.');setPendingInvite('');return data;}
