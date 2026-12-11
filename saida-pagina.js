import {installNavigation,watchEdits,dirtyForm} from './saida.js';
import {clearOfflineAccount} from './ronda.js';

let sessionClient;
async function client(){
 if(!window.PONTAL_CONFIG)await import('./config.js');
 if(!sessionClient){
  const config=window.PONTAL_CONFIG;
  if(!config?.supabaseUrl)return null;
  const {createClient}=await import('./vendor/supabase.js');
  sessionClient=createClient(config.supabaseUrl,config.supabaseAnonKey,{auth:{detectSessionInUrl:false,autoRefreshToken:false}});
 }
 return sessionClient;
}
watchEdits();
installNavigation({
 back:()=>{
  const dialog=document.querySelector('dialog[open]:not(.pontal-exit)');
  if(dialog){dialog.close();return true;}
  const ballotBack=document.querySelector('[data-action="cancel-ballot"]');
  if(ballotBack){ballotBack.click();return true;}
  location.assign('./index.html');return true;
 },
 signedIn:async()=>{const sb=await client();return !!(await sb?.auth.getSession())?.data?.session;},
 signOut:async()=>{const sb=await client();const {error}=await sb.auth.signOut({scope:'local'});if(error)throw error;clearOfflineAccount();location.replace('./index.html');},
 confirmLeave:()=>!dirtyForm()||confirm('Sair desta tela com alterações ainda não salvas?')
});
