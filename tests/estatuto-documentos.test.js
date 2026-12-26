import test from 'node:test';
import assert from 'node:assert/strict';
import {governanceView,mountStatuteIndex,STATUTE_PDF} from '../governanca.js';
import {STATUTE_TEXT,STATUTE_HASH} from '../estatuto-texto.js';
import {communityView,mountDocumentSearch} from '../vida-pontal.js';

const opts={h:value=>String(value??'').replace(/</g,'&lt;'),fmtDate:String};
test('índice leva aos títulos reais sem alterar texto integral, PDF ou votação do Estatuto',()=>{
 const ballot={id:'a',kind:'statute',document_hash:STATUTE_HASH,ends_at:'2199-12-31',my_seats:[{owner_id:'b'}]};
 const view=governanceView('estatuto',{available:true,deliberations:[ballot]},opts);
 assert.ok(view.includes(STATUTE_TEXT+'</article>'));
 assert.ok(view.includes('href="'+STATUTE_PDF+'"'));
 assert.match(view,/class="no-print" data-statute-index/);
 assert.match(view,/data-action="govstatuteapprove"/);
 assert.doesNotMatch(governanceView('estatuto',{available:true,deliberations:[{...ballot,document_hash:'antigo'}]},opts),/data-action="govstatuteapprove"/);
 const headings=Array.from(STATUTE_TEXT.matchAll(/<h3>([^<]+)<\/h3>/g),match=>({
  textContent:match[1].replace(/&#x27;/g,"'"),focus(){this.focused=true;},scrollIntoView(){this.visited=true;}
 }));
 const buttons=[];
 const menu={replaceChildren:()=>buttons.length=0,append:b=>buttons.push(b),get childElementCount(){return buttons.length;}};
 const index={hidden:true,open:true,querySelector:()=>menu};
 const host={ownerDocument:{createElement:()=>({dataset:{}})},querySelector:()=>index,querySelectorAll:()=>headings};
 mountStatuteIndex(host);
 mountStatuteIndex(host);
 assert.equal(index.hidden,false);
 assert.equal(buttons.length,headings.length);
 assert.equal(buttons.length,18);
 assert.match(buttons[8].textContent,/IX · Sistema de água.*d'água/);
 assert.match(buttons.at(-1).textContent,/Anexo III · Cláusula de aprovação/);
 buttons[9].onclick();
 assert.equal(index.open,false);
 assert.equal(headings[9].focused,true);
 assert.equal(headings[9].visited,true);
 assert.match(headings[9].textContent,/ENERGIA SOLAR/);
 assert.equal(buttons[9].type,'button');
 assert.ok(buttons.every(b=>!b.dataset.action&&!b.href));
});

test('Atas e documentos só inclui na busca o que o perfil já pode consultar',()=>{
 const items=[
  {title:'Ata da reunião',published:true,category:'documento',period_id:'2026-11',document_kind:'conta_energia',document_name:'conta.pdf',document_path:'pasta-privada',event_date:'2026-11-13'},
  {title:'Reservado',published:false,category:'documento',body:'Fora da busca',document_name:'interno.pdf',document_path:'privado'},
  {title:'Projeto solar',published:true,context:'solar',category:'documento'}
 ];
 const html=communityView(items,false,opts);
 assert.match(html,/Buscar por nome, assunto ou ano/);
 assert.match(html,/data-document-count/);
 assert.match(html,/11\/2026/);
 assert.match(html,/Conta de energia/);
 assert.match(html,/conta\.pdf/);
 assert.doesNotMatch(html,/pasta-privada|Projeto solar|Reservado|Fora da busca|interno\.pdf|communityedit|communitynew|guardados/);
 const admin=communityView(items,true,opts);
 assert.match(admin,/Rascunho — só administração/);
 assert.match(admin,/communityedit/);
 assert.doesNotMatch(admin,/Projeto solar/);
 assert.doesNotMatch(communityView(items.slice(1),false,opts),/data-document-search|Reservado|Projeto solar/);
});

test('pesquisa combina nome de arquivo, assunto e ano sem exigir acentos, com retorno à lista completa',()=>{
 const search={value:''},status={};
 const cards=[['Ata','Reunião extraordinária','Aprovação de contas','Ata_Águas.pdf','16/11/2026'],['Normas','Horário de silêncio','2025']]
  .map(fields=>({querySelectorAll:()=>fields.map(textContent=>({textContent}))}));
 mountDocumentSearch({querySelector:key=>key==='[data-document-search]'?search:status,querySelectorAll:()=>cards});
 for(const term of ['2026 REUNIAO','ata aguas','aprova 2026','Ata_Águas.pdf']){
  search.value=term;search.oninput();
  assert.deepEqual(cards.map(c=>c.hidden),[false,true]);
  assert.equal(status.textContent,'1 resultado');
 }
 search.value='silencio 2026';search.oninput();
 assert.ok(cards.every(c=>c.hidden));
 assert.match(status.textContent,/Nenhum resultado/);
 search.value='';search.oninput();
 assert.ok(cards.every(c=>!c.hidden));
 assert.equal(status.textContent,'');
});
