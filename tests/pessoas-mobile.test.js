import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const source=await readFile(new URL('../app.js',import.meta.url),'utf8');
const views=source.slice(source.indexOf('function ownerRegistry()'),source.indexOf('function paymentHistoryHtml('));
const owners=[{id:'o1',name:'Titular A'},{id:'o2',name:'Titular B'}];
const lots=owners.map((o,i)=>({id:'l'+i,owner_id:o.id,number:String(i+1)}));
const context={profileEditRequests:[],caretakerRegistry:()=>'',store:{owners,lots},orderedOwners:()=>owners,
 userPortrait:()=>'',h:String,ownLots:id=>lots.filter(l=>l.owner_id===id),brl:String,feeDue:()=>75,ownerBalance:()=>-11,
 accountBadge:()=>'',registryLinked:o=>'<tr class="registry-linked"><td colspan="7">Vínculo '+o.id+'</td></tr>'};
for(const [view,rows,actions,field] of [
 ['ownerRegistry',owners,['owneredit','members','allocationrule'],'Saldo histórico'],
 ['lotRegistry',lots,['lotedit','lotaccess','financiallink'],'Responsável financeiro']
]){
 test('133 · '+view+' mantém dados e ações de cada cadastro na mesma ficha',()=>{
  const html=vm.runInNewContext(views+';'+view+'()',context);
  assert.match(html,/class="table-wrap people-table"/);
  const cards=[...html.matchAll(/<tbody>(.*?)<\/tbody>/gs)].map(match=>match[1]);
  assert.equal(cards.length,rows.length);
  cards.forEach((card,i)=>{
   assert.ok(card.includes('data-field="'+field+'"'));
   assert.ok(card.includes('class="people-tools'));
   assert.ok(card.includes(owners[i].name));
   assert.deepEqual([...card.matchAll(/data-action="(\w+)" data-id="(\w+)"/g)].map(m=>m.slice(1)),actions.map(a=>[a,rows[i].id]));
   if(view==='ownerRegistry')assert.ok(card.includes('Vínculo '+owners[i].id));
  });
 });
}
