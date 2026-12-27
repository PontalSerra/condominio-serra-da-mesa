import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mapFile,accountFile,lotFile} from '../cadastro.js';

const scope=()=>({role:'owner',admin:false,userId:'resident',ownerId:'A',store:{
 owners:[{id:'A',login_user_id:'resident',name:'Principal'},{id:'B',login_user_id:'other',name:'Vizinho'}],
 owner_members:[{user_id:'family',owner_id:'A',relationship:'authorized'}],
 lots:[{number:'4',id:'L4',owner_id:'A'},{number:'5',id:'L5',owner_id:'A'},{number:'14',id:'L14',owner_id:'B'},{number:'9-A',id:'a9',owner_id:'A'},{number:'9-B',id:'b9',owner_id:'B'}],
 lot_access:[{owner_id:'A',lot_id:'L14'}],financial_links:[],meter_readings:[],payments:[],solar_participants:[]
}});
test('O mapa só aponta para a própria conta, inclusive com dois lotes, e resolve sufixos sem ambiguidade',()=>{
 const s=scope();
 for(const number of ['4','5','9-A'])assert.equal(mapFile(s,{number}).label,'Meu cadastro');
 for(const number of ['14','9','9-B',''])assert.equal(mapFile(s,{number,owner_id:'A',name:'Principal',id:'L4'}),null);
 s.role='caretaker';assert.equal(mapFile(s,{number:'4'}),null);
 s.role='admin';assert.equal(mapFile(s,{number:'4'}),null);
 s.admin=true;assert.equal(mapFile(s,{number:'14'}).id,'L14');
 s.store.lots.push({number:'14',id:'ambiguous'});assert.equal(mapFile(s,{number:'14'}),null);
});
test('Familiar não passa a titular e o usuário desligado perde o atalho',()=>{
 const s=scope();s.userId='family';
 assert.equal(mapFile(s,{number:'5'}).label,'Meu cadastro');
 assert.equal(mapFile(s,{number:'14'}),null);
 s.store.owner_members=[];assert.equal(mapFile(s,{number:'5'}),null);
 s.userId=null;assert.equal(mapFile(s,{number:'4'}),null);
});
test('Contas separadas e identificação de casa independente sem somar recebimentos do outro titular',()=>{
 const {store}=scope();
 store.financial_links=[{owner_id:'B',lot_id:'L4',built:true}];
 const ctx={h:String,brl:String,groupFor:o=>({owners:[o],lots:[]})};
 const lot=lotFile(store.lots[0],store,ctx);
 assert.match(lot,/Casa independente/);assert.match(lot,/data-id="A"/);assert.match(lot,/data-id="B"/);
 store.payments=[{id:'meu',owner_id:'A',paid_at:'2026-01-01',amount:42},{id:'vizinho',owner_id:'B',paid_at:'2026-01-01',amount:99}];
 store.meter_readings=[{owner_id:'B',period_id:'2026-02',energy_prev:0,energy_curr:100}];
 const html=accountFile(store,store.owners[0],{...ctx,bills:[{id:'privada',owner_id:'B'}],ledger:{rows:[]},fmtDate:String,today:'2026-12-27'});
 assert.match(html,/data-id="meu"/);assert.doesNotMatch(html,/vizinho|privada|100 kWh/i);
});

test('O resumo usa a situação oficial da fatura, sem apresentar fatura quitada como aberta',()=>{
 const {store}=scope(),owner=store.owners[0];
 const bills=['paga','parcial','retificando'].map(id=>({id,owner_id:owner.id,period_id:'2026-12'}));
 const ledger={rows:[{id:'paga',remaining:0},{id:'parcial',remaining:15}]};
 const html=accountFile(store,owner,{h:String,brl:String,fmtDate:String,labelMonth:String,bills,ledger,today:'2026-12-27',
  invoiceBadge:(row,i)=>i.id==='retificando'?'Em retificação':row.remaining?'Pagamento parcial':'Quitada'});
 assert.match(html,/Quitada/);assert.match(html,/Pagamento parcial/);assert.match(html,/Em retificação/);
 assert.match(html,/Saldo · 15/);assert.doesNotMatch(html,/Saldo · 0|Em aberto/);
});
