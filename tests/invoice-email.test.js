import test from 'node:test';import assert from 'node:assert/strict';
import {invoiceEmailRecipient,invoiceEmailMime,sendInvoiceGmail,isGmailClientId} from '../invoice-email.js';
test('e-mail autorizado é o do responsável financeiro, não o de outro familiar',()=>{
 const users=[{user_id:'tit',confirmed:true,email:'titular@example.com'},{user_id:'financeiro',confirmed:true,email:'financeiro@example.com'},{user_id:'fam',confirmed:true,email:'familiar@example.com'}];
 assert.equal(invoiceEmailRecipient({login_user_id:'tit',billing_contact_user_id:'financeiro'},{users}).email,'financeiro@example.com');
 assert.equal(invoiceEmailRecipient({login_user_id:'tit'},{users}).email,'titular@example.com');
 assert.ok(!invoiceEmailRecipient({billing_contact_user_id:'ausente',login_user_id:'tit'},{users}).email);
 assert.ok(!invoiceEmailRecipient({}, {users}).email);
 users[0].confirmed=false;assert.match(invoiceEmailRecipient({login_user_id:'tit'},{users}).reason,/não confirmado/);
});
const draft={email:'um@example.com',subject:'Fatura de março',body:'Segue sua fatura.\nObrigado.',filename:'Fatura_Mar_26_Lote_14.pdf',pdf:new TextEncoder().encode('%PDF-teste')};
test('MIME individual contém somente o destinatário e o PDF correspondente',()=>{
 const raw=invoiceEmailMime({...draft,unsent:true});
 assert.match(raw,/^To: um@example.com\r\n/);
 assert.match(raw,/X-Unsent: 1/);
 assert.doesNotMatch(raw,/^Bcc:|^Cc:/m);
 assert.match(raw,/filename="Fatura_Mar_26_Lote_14.pdf"/);
 assert.ok(raw.includes(Buffer.from(draft.pdf).toString('base64')));
 assert.throws(()=>invoiceEmailMime({...draft,email:'um@example.com\r\nCc: outro@example.com'}));
 assert.throws(()=>invoiceEmailMime({...draft,filename:'../../arquivo.pdf'}));
});
test('o envio usa a conta autorizada, sem encaminhar a terceiros e sem repetir envio incerto',async()=>{
 const session={email:'remetente@example.com',token:'TESTE-FICTICIO',expires:Date.now()+60000};
 let sent=0;
 const r=await sendInvoiceGmail(session,draft,async(url,options)=>{
  sent++;assert.equal(url,'https://gmail.googleapis.com/gmail/v1/users/me/messages/send');
  assert.equal(options.method,'POST');
  const raw=Buffer.from(JSON.parse(options.body).raw,'base64url').toString();
  assert.match(raw,/From: remetente@example.com\r\nTo: um@example.com\r\n/);
  return {ok:true};
 });
 assert.equal(r.state,'sent');assert.equal(sent,1);
 assert.equal((await sendInvoiceGmail(session,draft,async()=>{sent++;throw Error('sem conexão');})).state,'uncertain');
 assert.equal(sent,2);
 assert.equal((await sendInvoiceGmail({...session,expires:0},draft,async()=>{assert.fail('sessão expirada não chama Gmail');})).state,'blocked');
 assert.ok(isGmailClientId('123456-exemplo.apps.googleusercontent.com'));assert.ok(!isGmailClientId('segredo'));
});
