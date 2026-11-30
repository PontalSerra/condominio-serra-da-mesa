import {verificationToken,verificationHtml} from './carteirinha.js';
import {createClient} from './vendor/supabase.js';
const h=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const target=document.getElementById('verification-result'),button=document.getElementById('verify-again');
const token=verificationToken(location.hash);
// O fragmento não é enviado ao servidor de hospedagem nem a páginas de referência.
history.replaceState(null,'',location.pathname);
const config=window.PONTAL_CONFIG||{};
const client=config.supabaseUrl&&config.supabaseAnonKey?createClient(config.supabaseUrl,config.supabaseAnonKey,{
 auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
 global:{fetch:(url,options)=>fetch(url,{...options,cache:'no-store',referrerPolicy:'no-referrer'})}
}):null;
let pending=false;
async function verify() {
 if(pending)return;
 if(!navigator.onLine){target.innerHTML=verificationHtml({valid:false,message:'Sem conexão. Consulte novamente quando estiver online; a validade não foi confirmada.'},{h});return;}
 if(!token){target.innerHTML=verificationHtml({valid:false,message:'Abra esta página pelo QR Code da carteirinha.'},{h});button.hidden=true;return;}
 if(!client){target.innerHTML=verificationHtml({valid:false,message:'A consulta ainda precisa ser configurada. Tente novamente mais tarde.'},{h});return;}
 pending=true;button.disabled=true;target.innerHTML='<p>Consultando o registro atualizado…</p>';
 try {
  const {data,error}=await client.rpc('pontal_verify_member_card',{p_token:token});
  if(error||!navigator.onLine)throw Error('Consulta indisponível');
  target.innerHTML=verificationHtml(data,{h});
 } catch {
  target.innerHTML=verificationHtml({valid:false,message:'Não foi possível consultar o registro. Confira a conexão e tente novamente. A validade não foi confirmada.'},{h});
 } finally {pending=false;button.disabled=false;}
}
button.addEventListener('click',verify);
window.addEventListener('pageshow',event=>{if(event.persisted)verify();});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')verify();});
window.addEventListener('offline',()=>{target.innerHTML=verificationHtml({valid:false,message:'Sem conexão. Consulte novamente quando estiver online; a validade não foi confirmada.'},{h});});
window.addEventListener('online',verify);
verify();
