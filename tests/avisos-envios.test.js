import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {menu,matches,matchesRecipient} from '../experiencia.js';
const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const app=source('app.js');
const section=(from,to)=>app.slice(app.indexOf('function '+from+'('),app.indexOf('function '+to+'('));
test('mural e entrega de faturas têm destinos distintos e busca por tarefa',()=>{
 const names={mensagens:'Avisos',envios:'Enviar faturas',lembretes:'Alertas e lembretes',cobrancas:'Fechamento'};
 const results=q=>Object.keys(names).filter(id=>matches(id,names[id],q,{admin:true}));
 for(const q of ['avisos','novo aviso','criar aviso','mural','comunicado','publicar um aviso'])assert.deepEqual(results(q),['mensagens'],q);
 for(const q of ['enviar fatura','mandar as faturas','WhatsApp','enviar faturas'])assert.deepEqual(results(q),['envios'],q);
 const items=Object.entries(names).map(([k,v])=>[k,'',v]);
 const html=menu(items,{owner:false});
 for(const id of ['mensagens','envios'])assert.equal(html.split('data-id="'+id+'"').length,2);
 assert.doesNotMatch(menu([['avisos','','Avisos']],{owner:true}),/data-id="(?:envios|mensagens)"/);
});
test('Novo aviso vem antes da lista e o mural respeita o perfil',()=>{
 const view=new Function('scopedAnnouncements','h','fmtDate','todayISO',section('announcementsView','invoiceDeliveryView')+';return {announcementsView,noticeList}')(()=>[],String,String,()=> '2026-12-24');
 assert.match(view.announcementsView(),/Novo aviso[\s\S]*Nenhum aviso/);
 assert.doesNotMatch(view.announcementsView(),/invoicepack|Faturas|WhatsApp/);
 const row={id:'a',title:'Festa',body:'Venha',audience:'selected',urgent_until:'2026-12-25',created_at:'2026-12-24'};
 const owner=view.noticeList([row]);
 assert.match(owner,/Destaque até 2026-12-25/);
 assert.doesNotMatch(owner,/noticewa|notice-remove|noticenew/);
 assert.match(view.noticeList([row],true),/notice-remove/);
 assert.doesNotMatch(view.noticeList([{...row,urgent_until:'2026-12-23'}]),/Destaque até/);
});
test('fechamento encaminha para faturas sem passar pelo mural',()=>{
 const guide=source('roteiro.js');
 assert.match(guide,/Revisar PDFs e envios','envios'/);
 assert.doesNotMatch(guide,/'mensagens'/);
 assert.doesNotMatch(app,/data-id="mensagens">Enviar faturas|Use Ctrl no Windows|Novo comunicado|aba Avisos|ids\.map\(invoiceRecord\)/);
 assert.match(app,/data-id="envios">Enviar faturas/);
});

test('destinatários por nome, lote exato, agrupamento e subdivisão',()=>{
 const group={name:'André',lots:['4','5']};
 for(const query of ['andre','4','lote 5',''])assert.equal(matchesRecipient(group,query),true);
 for(const query of ['5','lote 5'])assert.equal(matchesRecipient({name:'Marta',lots:['15','25']},query),false);
 const split={name:'Ana',lots:['9-A']};
 assert(matchesRecipient(split,'9'));
 assert(matchesRecipient(split,'lote 9A'));
 assert(!matchesRecipient(split,'9-B'));
});
