const mailPattern=/^[A-Za-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?\.[A-Za-z]{2,63}$/;
export const isInvoiceEmail=s=>typeof s==='string'&&s.length<=254&&mailPattern.test(s)&&!s.includes('..');
export const isGmailClientId=s=>typeof s==='string'&&/^[0-9]+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(s);
export function invoiceEmailRecipient(owner,access){
 const uid=owner?.billing_contact_user_id||owner?.login_user_id;
 if(!uid)return {reason:'Sem responsável financeiro com e-mail cadastrado'};
 const account=access?.users?.find(u=>u.user_id===uid);
 const email=String(account?.email??'').trim();
 if(!account||!isInvoiceEmail(email))return {reason:'Sem e-mail cadastrado'};
 if(account.confirmed!==true)return {reason:'E-mail ainda não confirmado'};
 return {email};
}
const encoder=new TextEncoder();
const encode=text=>encoder.encode(text);
function base64(bytes){let binary='';for(let off=0;off<bytes.length;off+=8192)binary+=String.fromCharCode(...bytes.subarray(off,off+8192));return btoa(binary);}
const b64lines=bytes=>base64(bytes).match(/.{1,76}/g)?.join('\r\n')||'';
const latinHeader=s=>'=?UTF-8?B?'+base64(encode(s))+'?=';
export function invoiceEmailMime({email,from,subject,body,filename,pdf,unsent=false}){
 if(!isInvoiceEmail(email)||from&&!isInvoiceEmail(from)||!/^[A-Za-z0-9_-]+\.pdf$/.test(filename)||!(pdf instanceof Uint8Array)||!pdf.length)
  throw Error('O endereço ou o PDF da fatura está incorreto.');
 const id='pontal_'+globalThis.crypto.randomUUID().replaceAll('-','');
 return [
  ...(from?['From: '+from]:[]),'To: '+email,'Subject: '+latinHeader(subject),'MIME-Version: 1.0',
  ...(unsent?['X-Unsent: 1']:[]),'Content-Type: multipart/mixed; boundary="'+id+'"','',
  '--'+id,'Content-Type: text/plain; charset="utf-8"','Content-Transfer-Encoding: base64','',b64lines(encode(body)),'',
  '--'+id,'Content-Type: application/pdf; name="'+filename+'"','Content-Transfer-Encoding: base64','Content-Disposition: attachment; filename="'+filename+'"','',b64lines(pdf),'',
  '--'+id+'--',''
 ].join('\r\n');
}
let identityScript;
function loadIdentity(){
 if(window.google?.accounts?.oauth2)return Promise.resolve(window.google.accounts.oauth2);
 if(!identityScript)identityScript=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;
  script.onload=()=>window.google?.accounts?.oauth2?resolve(window.google.accounts.oauth2):reject(Error('Login do Google indisponível.'));
  script.onerror=()=>{script.remove();reject(Error('Não foi possível abrir o login do Google.'));};document.head.append(script);
 }).catch(error=>{identityScript=null;throw error;});
 return identityScript;
}
const sendScope='https://www.googleapis.com/auth/gmail.send';
export function preloadInvoiceGmail(){return loadIdentity();}
export async function connectInvoiceGmail(clientId){
 if(!isGmailClientId(clientId))throw Error('Informe um ID de cliente OAuth válido do Google.');
 const gis=await loadIdentity();
 const result=await new Promise((resolve,reject)=>{
  const client=gis.initTokenClient({client_id:clientId,scope:'openid email '+sendScope,include_granted_scopes:false,callback:r=>r.error?reject(Error('A conexão com o Gmail não foi autorizada.')):resolve(r),error_callback:()=>reject(Error('A janela do Google foi fechada ou bloqueada.'))});
  client.requestAccessToken({prompt:'select_account consent'});
 });
 if(!result.access_token||!gis.hasGrantedAllScopes(result,sendScope))throw Error('Permissão de envio do Gmail não concedida.');
 const resp=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+result.access_token}});
 const identity=resp.ok?await resp.json():null;
 if(!identity?.email_verified||!isInvoiceEmail(identity.email))throw Error('Não foi possível confirmar de qual conta o Gmail vai enviar.');
 return {email:identity.email,token:result.access_token,expires:Date.now()+Math.max(0,Number(result.expires_in)||0)*1000};
}
export async function sendInvoiceGmail(session,message,request=fetch){
 if(!session?.token||!isInvoiceEmail(session.email)||session.expires<=Date.now()+15000)return {state:'blocked',label:'Gmail desconectado ou sessão expirada'};
 const raw=base64(encode(invoiceEmailMime({...message,from:session.email}))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 try{
  const response=await request('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{method:'POST',headers:{Authorization:'Bearer '+session.token,'Content-Type':'application/json'},body:JSON.stringify({raw})});
  if(response.ok)return {state:'sent',label:'Aceito pelo Gmail'};
  if(response.status>=500||response.status===408)return {state:'uncertain',label:'Resposta inconclusiva: confira a pasta Enviados antes de repetir'};
  return {state:'blocked',label:response.status===401||response.status===403?'Gmail sem autorização de envio':response.status===429?'Limite temporário do Gmail':'Gmail recusou esta mensagem'};
 }catch{return {state:'uncertain',label:'Resposta inconclusiva: confira a pasta Enviados antes de repetir'};}
}
