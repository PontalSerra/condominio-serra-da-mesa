import test from 'node:test';
import assert from 'node:assert/strict';
import {installPlatform,installedAsApp,offerInstall,installChoiceHtml,installHelpHtml} from '../instalacao-facil.js';

test('distingue iPhone, iPad, Android e computador',()=>{
 assert.equal(installPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'),'ios');
 assert.equal(installPlatform('Mozilla/5.0 (Linux; Android 15)'),'android');
 assert.equal(installPlatform('Mozilla/5.0 (Macintosh)','MacIntel',5),'ios');
 assert.equal(installPlatform('Mozilla/5.0 (Windows NT 10.0)'),'desktop');
});
test('instalação não é oferecida de novo se instalada ou recusada recentemente',()=>{
 const now=2000000000000;
 assert.equal(installedAsApp(true,false),true);
 assert.equal(installedAsApp(false,true),true);
 assert.equal(offerInstall({installed:true,now}),false);
 assert.equal(offerInstall({installed:false,now}),true);
 assert.equal(offerInstall({declinedAt:now-10*86400000,now}),false);
 assert.equal(offerInstall({declinedAt:now-91*86400000,now}),true);
});
test('instalação é etapa direta sem pergunta Sim ou Agora não',()=>{
 assert.match(installChoiceHtml(),/Instalar aplicativo/);
 assert.doesNotMatch(installChoiceHtml(),/Agora não|Sim, instalar/);
 const ios=installHelpHtml('ios');
 assert.match(ios,/Safari/);
 assert.match(ios,/Adicionar à Tela de Início/);
 assert.match(ios,/não permite que um site/);
 const android=installHelpHtml('android');
 assert.match(android,/Chrome/);
 assert.match(android,/Instalar aplicativo/);
});

import {mobileSteps} from '../instalacao-facil.js';
test('151 · apenas as instruções do celular escolhido e endereço público quando necessário',()=>{
 const ios=mobileSteps('ios','iPhone Version/18 Safari/604',true);
 assert.equal(ios.copy,false);
 assert.match(ios.steps.join(' '),/Abrir como App da Web/);
 assert.doesNotMatch(ios.steps.join(' '),/Android|Chrome/);
 const android=mobileSteps('android','Android Chrome/130');
 assert.match(android.steps.join(' '),/tela inicial/);
 assert.doesNotMatch(android.steps.join(' '),/iPhone|Safari/);
 assert.equal(mobileSteps('android','Android Chrome/130',true).direct,true);
 assert.equal(mobileSteps('android','Android WhatsApp Chrome/130').copy,true);
 assert.equal(mobileSteps('ios','iPhone WhatsApp').copy,true);
});
