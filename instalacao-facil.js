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
 return '<aside class="card easy-install no-print" role="region" aria-label="Instalar o Pontal da Serra">'+
  '<strong>Próximo passo: colocar o Pontal na tela inicial</strong>'+
  '<p>Use o ícone para abrir o Pontal diretamente, sem procurar links ou mensagens.</p>'+
  '<div class="actions"><button class="btn primary" type="button" data-action="installapp">Instalar aplicativo</button></div></aside>';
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
  '<p class="mini">Quando o Chrome oferecer instalação direta, o botão “Instalar aplicativo” abre a confirmação do próprio Android.</p>';
 return '<p>No Chrome ou Edge, abra o menu do navegador e escolha <b>Instalar aplicativo</b>.</p>';
}

// O roteiro é escolhido conforme o aparelho e o navegador.
export function mobileSteps(kind,ua='',native=false){
 const embedded=/WhatsApp|Instagram|FBAN|FBAV|Gmail|GSA\/|; wv\b/i.test(ua);
 if(kind==='android'&&native)return {direct:true,steps:[
  'Toque em <b>Instalar o Pontal</b> abaixo.',
  'Na mensagem do celular, toque em <b>Instalar</b>.',
  'Procure o tucunaré do <b>Pontal da Serra</b> na tela inicial ou na lista de aplicativos.'
 ]};
 const ios=kind==='ios',browser=ios?'Safari':'Chrome';
 const ready=!embedded&&(ios?/iPhone|iPad|iPod/.test(ua)&&/Safari\//.test(ua)&&!/CriOS|FxiOS|EdgiOS/.test(ua):
  /Android/.test(ua)&&/Chrome\//.test(ua)&&!/SamsungBrowser|EdgA|OPR\//.test(ua));
 const steps=[];
 if(!ready)steps.push('Abra o Pontal no <b>'+browser+'</b>. Se estiver no WhatsApp ou no e-mail, abra o menu e toque em <b>Abrir no '+browser+'</b>.');
 if(ios)steps.push(
  'No Safari, toque em <b>Compartilhar</b> <span aria-hidden="true"><svg width="20" height="22" viewBox="0 0 20 22" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M10 14V2m-5 5 5-5 5 5M5 9H2v11h16V9h-3"/></svg></span> (quadrado com seta para cima). Se precisar, abra o menu <b>•••</b> primeiro.',
  'Desça a lista e toque em <b>Adicionar à Tela de Início</b>.',
  'Se aparecer <b>Abrir como App da Web</b>, deixe ligado. Toque em <b>Adicionar</b>.'
 );
 else steps.push(
  'No Chrome, toque nos <b>três pontinhos ⋮</b> no alto da tela.',
  'Toque em <b>Adicionar à tela inicial</b>. Em alguns celulares aparece <b>Instalar aplicativo</b> ou <b>Instalar e criar atalho</b>.',
  'Confirme em <b>Instalar</b> ou <b>Adicionar</b>.'
 );
 return {steps,browser,copy:!ready};
}

export function canInvite({platform,standalone,confirmed,lastShown,now=Date.now()}){
 return ['ios','android'].includes(platform)&&!standalone&&!confirmed&&
  (!Number(lastShown)||now-Number(lastShown)>=86400000);
}

export function illustratedSteps(guide){
 const marks=[
  '<path d="M6 5H3v16h16v-3M10 14 21 3m-9 0h9v9"/>',
  '<path d="M12 15V2m-5 5 5-5 5 5M7 10H3v12h18V10h-4"/>',
  '<path stroke-width="4" d="M12 5v.1M12 12v.1M12 19v.1"/>',
  '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 7v10M7 12h10"/>',
  '<path d="m4 12 5 5L20 6"/>'
 ];
 return '<ol style="padding:0;list-style:none">'+guide.steps.map((step,i)=>{
  const mark=i===0&&guide.copy?0:i===guide.steps.length-1?4:i===guide.steps.length-2?3:guide.browser==='Safari'?1:2;
  return '<li style="display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-bottom:1px solid #829d992e"><strong>'+(i+1)+'</strong><svg aria-hidden="true" style="flex:none;color:#087561" width="26" height="26" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="2">'+marks[mark]+'</svg><span>'+step+'</span></li>';
 }).join('')+'</ol>';
}
