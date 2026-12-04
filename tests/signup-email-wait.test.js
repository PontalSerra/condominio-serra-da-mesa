import test from 'node:test';
import assert from 'node:assert/strict';
import {signupWait,signupWaitText} from '../acesso.js';

test('limite de e-mails sem prazo do servidor recebe orientação estimada de uma hora',()=>{
 const wait=signupWait({status:429,code:'over_email_send_rate_limit',message:'email rate limit exceeded'});
 assert.match(wait.reason,/dois e-mails automáticos por hora/);
 assert.equal(wait.estimated,true);
 assert.equal(signupWaitText(wait,wait.seconds*1000,0),'Tente novamente em cerca de 60 minutos.');
 assert.equal(signupWaitText(wait,wait.seconds*1000,12*60000),'Tente novamente em cerca de 48 minutos.');
 assert.equal(signupWaitText(wait,wait.seconds*1000,61*60000),'Você já pode tentar novamente.');
});

test('prazo fornecido pelo servidor e limite geral têm orientações distintas',()=>{
 const wait=signupWait({status:429,code:'over_email_send_rate_limit',message:'For security purposes, you can only request this after 42 seconds.'});
 assert.equal(wait.seconds,42);
 assert.equal(wait.estimated,false);
 assert.equal(signupWaitText(wait,42000,0),'Tente novamente em 1 minuto.');
 assert.doesNotMatch(signupWait({status:429,code:'over_request_rate_limit'}).reason,/dois e-mails/);
 assert.equal(signupWait({status:400,code:'email_address_invalid'}),null);
});
