// Instalação com poucos toques: confirmação nativa no Android e orientação no iPhone.
// Nenhum site pode adicionar o ícone à Tela de Início do iPhone por conta própria.
export const INSTALL_SKIP_KEY='pontal.install.adiar';
export function installPlatform(ua='',platform='',touchPoints=0){
 const text=String(ua);
 if(/iPhone|iPad|iPod/i.test(text)||(platform==='MacIntel'&&touchPoints>1))return 'ios';
 if(/Android/i.test(text))return 'android';
 return 'desktop';
}
export function installedAsApp(matchStandAlone=false,appleStandalone=false){
 return Boolean(matchStandAlone||appleStandalone);
}
export function offerInstall({installed=false,declinedAt=0,now=Date.now()}={}){
 return !installed&&(!Number(declinedAt)||now-Number(declinedAt)>90*86400000);
}
export function installChoiceHtml(){
 return '<aside class="card easy-install no-print" role="region" aria-label="Adicionar Pontal da Serra à tela inicial">'+
  '<strong>Quer colocar o ícone do Pontal na tela inicial?</strong>'+
  '<p>Assim você abre o aplicativo como os outros apps do celular.</p>'+
  '<div class="actions"><button class="btn primary" type="button" data-action="installapp">Sim, instalar</button>'+
  '<button class="btn light" type="button" data-action="installlater">Agora não</button></div></aside>';
}
export function installHelpHtml(kind){
 if(kind==='ios')return '<p><strong>No iPhone, o Safari precisa confirmar a instalação.</strong></p>'+
  '<ol class="install-short-steps"><li>Se estiver no WhatsApp, toque no menu e escolha <b>Abrir no Safari</b>. Se não aparecer, copie o link e abra no Safari.</li>'+
  '<li>No Safari, toque em <b>Compartilhar</b> (quadrado com seta para cima).</li>'+
  '<li>Escolha <b>Adicionar à Tela de Início</b> e confirme <b>Adicionar</b>.</li></ol>'+
  '<p class="mini">O iPhone não permite que um site coloque o ícone automaticamente. Você só faz isso uma vez.</p>';
 if(kind==='android')return '<p><strong>No Android, o Chrome pode instalar com um toque.</strong></p>'+
  '<ol class="install-short-steps"><li>Se abriu pelo WhatsApp, toque em <b>Abrir no Chrome</b> pelo menu.</li>'+
  '<li>No Chrome, procure <b>Instalar aplicativo</b> ou <b>Adicionar à tela inicial</b> no menu ⋮ e confirme.</li></ol>'+
  '<p class="mini">Quando o Chrome oferecer instalação direta, o botão “Sim, instalar” abre a confirmação automaticamente.</p>';
 return '<p>No Chrome ou Edge, abra o menu do navegador e escolha <b>Instalar aplicativo</b>.</p>';
}
