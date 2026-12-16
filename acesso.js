/* O vínculo financeiro só é criado no servidor após resgatar convite privado. */
import {codeFromInviteLink,normalizeInvite,validInviteCode} from './convite-link.js';
export {normalizeInvite};

const inviteStorage='pontal.invite.pending';
let tabInvite='';

export function pendingInvite(){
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
 setPendingInvite(code);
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
// O link do e-mail pode abrir em outra aba. A cópia temporária só é
// retomada com a mesma conta confirmada, nunca apenas por abrir um link.
const bridge='pontal.cadastro.retorno.v1';
const encode=text=>new TextEncoder().encode(text);
async function returnKey(user){
 const bytes=await crypto.subtle.digest('SHA-256',encode(JSON.stringify([bridge,user.id,user.email.trim().toLowerCase()])));
 return crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt','decrypt']);
}
function savedReturn(){
 try{
  const data=JSON.parse(localStorage.getItem(bridge));
  if(data?.until>Date.now())return data;
  if(data)localStorage.removeItem(bridge);
 }catch{}
 return null;
}
export function clearSignup(){
 setPendingInvite('');
 try{localStorage.removeItem(bridge);}catch{}
}
export async function rememberSignup(user,code){
 if(!user?.id||!user.email||!validInviteCode(code)||user.identities?.length===0)return;
 try{
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const key=await returnKey(user);
  const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,encode(code));
  const data={iv:[...iv],body:[...new Uint8Array(ciphertext)],digest:await inviteHash(code),until:Date.now()+2*3600000};
  localStorage.setItem(bridge,JSON.stringify(data));
 }catch{/* Sem armazenamento compartilhado, o convite permanece na aba original. */}
}
export async function returningToSignup(){
 const data=savedReturn(),code=pendingInvite();
 return !!(code&&data&&await inviteHash(code)===data.digest);
}
export async function confirmedInvite(user){
 const data=savedReturn();
 if(!data||!user?.email_confirmed_at||!user.id||!user.email)return '';
 try{
  const key=await returnKey(user);
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(data.iv)},key,new Uint8Array(data.body));
  const code=validInviteCode(new TextDecoder().decode(bytes));
  return code&&(!pendingInvite()||pendingInvite()===code)?code:'';
 }catch{return '';}
}
export function inviteField(code){
 return code?`<input type="hidden" name="invite" value="${code}">`:
  '<div class="field"><label for="invite-code">Código do convite</label><input id="invite-code" name="invite" autocomplete="off" autocapitalize="none" spellcheck="false" required><small>Abra o link individual que a administração enviou para preencher o código automaticamente.</small></div>';
}
export function signupHtml(){
 return `<div class="first-access"><h2 tabindex="-1">Qual é o seu e-mail?</h2>
 <form id="signup-form">
 <div data-email-step>
 <p>Digite um e-mail que você consegue abrir neste celular.</p>
 <div class="field"><label for="signup-email">Seu e-mail</label><input id="signup-email" name="email" type="email" autocomplete="email" autocapitalize="none" spellcheck="false" required></div>
 ${inviteField(pendingInvite())}
 </div>
 <div data-password-step hidden>
 <p>Escolha uma senha com pelo menos 12 caracteres. Guarde essa senha para entrar no Pontal.</p>
 ${signupPasswordField('password','Crie sua senha','senha')}
 ${signupPasswordField('confirmation','Digite a mesma senha de novo','confirmação da senha')}
 </div>
 <p class="note alert" data-signup-wait role="status" hidden><strong></strong><br><span></span><br>Se a mensagem já chegou, toque no link que recebeu por e-mail.</p>
 <p class="note alert" data-step-error role="alert" hidden></p>
 <button type="submit" class="btn primary">Continuar</button></form></div>`;
}
export function claimHtml(email,escape,code=pendingInvite()){
 return `<section class="first-access account-claim"><h2>${code?'Confirme sua conta':'Retome seu convite'}</h2>
 <p>Você entrou com <strong>${escape(email||'')}</strong>.</p>
 <p>${code?'Se esse é o seu e-mail, toque em Continuar para usar o seu convite.':'Volte à tela em que criou a conta e toque em “Já confirmei meu e-mail”. Se fechou a tela, abra novamente o link do convite que recebeu da administração.'}</p>
 ${code?'':'<details><summary>Recebi um código separado</summary>'}<form id="redeem-invite-form">${inviteField(code)}
 <button type="submit" class="btn primary">Continuar</button></form>${code?'':'</details>'}</section>`;
}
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
 if(!result.session)await rememberSignup(result.user,code);
 return {session:result.session,code};
}
export async function redeem(client,code){const normalized=normalizeInvite(code);if(!/^[a-f0-9]{64}$/.test(normalized))throw Error('Código de convite inválido.');const {data,error}=await client.rpc('pontal_redeem_invite',{p_code:normalized});if(error)throw Error('Não foi possível vincular o acesso. Confira se o e-mail foi confirmado e tente novamente.');if(!data?.ok)throw Error(data?.message||'Convite inválido, utilizado ou expirado. Solicite outro ao síndico.');clearSignup();return data;}
