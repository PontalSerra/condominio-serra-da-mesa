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
