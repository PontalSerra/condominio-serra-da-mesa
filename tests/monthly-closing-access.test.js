import test from 'node:test';
import assert from 'node:assert/strict';
import {monthlyClosingHandler} from '../supabase/functions/monthly-closing/handler.js';

test('consulta compartilhada exige conta vinculada e devolve somente o relatório atualizado',async()=>{
 const invoice={id:'invoice',owner_id:'private-owner',period_id:'2026-11',due_date:'2026-12-20',
  current_amount:109,snapshot:{lot_numbers:['9-A','9-B']},items:[{code:'energy',amount:12},{code:'water',amount:3},{code:'fee',amount:75}]};
 const data={
  periods:[{id:'2026-11',status:'closed'},{id:'2026-12',status:'draft'}],
  owners:[{id:invoice.owner_id,name:'Nome que nunca sai do servidor'}],
  invoices:[invoice,{...invoice,id:'draft',period_id:'2026-12'}],
  payments:[],
 };
 let privilegedReads=0, released=false;
 const createClient=(url,key,options)=>{
  if(key==='anon'){
   const token=options.global.headers.Authorization.slice(7);
   return {auth:{getUser:async()=>({data:{user:token==='bad'?null:{id:token}}})},
    rpc:async name=>({data:name==='pontal_has_my_area'?token!=='unlinked':
      name==='pontal_monthly_closing_is_released'?released&&token!=='guest':{caretaker:token==='caretaker'}})};
  }
  privilegedReads++;
  return {rpc:async (name,params)=>{assert.equal(name,'pontal_monthly_closing_source');
   assert.ok(['member','revoked'].includes(params.p_viewer));
   return {data:released&&params.p_viewer==='member'?data:null};}};
 };
 const handle=monthlyClosingHandler(createClient,{url:'https://fixture.invalid',anonKey:'anon',serviceKey:'server',today:()=> '2026-12-04'});
 const request=(token,body={})=>handle(new Request('https://fixture.invalid',{method:'POST',
  headers:token?{Authorization:'Bearer '+token}:{},body:JSON.stringify(body)}));
 assert.equal((await request('')).status,401);
 assert.equal((await request('bad')).status,401);
 assert.equal((await request('unlinked')).status,403);
 assert.equal((await request('caretaker')).status,403);
 assert.equal(privilegedReads,0);
 assert.equal((await request('member')).status,423);
 released=true;
 assert.equal((await request('guest',{p_viewer:'member'})).status,423);
 assert.equal(privilegedReads,0);
 assert.equal((await request('revoked',{p_viewer:'member'})).status,423);
 const first=await request('member',{p_viewer:'guest'});
 assert.equal(first.status,200);
 assert.equal(first.headers.get('Cache-Control'),'private, no-store');
 const firstBody=await first.json();
 assert.deepEqual(firstBody.periods,['2026-11']);
 assert.deepEqual(firstBody.report.rows,[['9-A/9-B',12,3,75,19,109,'Em aberto']]);
 assert.doesNotMatch(JSON.stringify(firstBody),/private-owner|Nome que nunca sai/);
 data.payments.push({id:'private-payment',owner_id:invoice.owner_id,paid_at:'2026-12-04',amount:109,debt_targets:[invoice.id]});
 const updated=await (await request('member',{period:'2026-11'})).json();
 assert.equal(updated.report.rows[0].at(-1),'Paga');
 assert.doesNotMatch(JSON.stringify(updated),/private-payment/);
 assert.equal((await request('member',{period:'2026-12'})).status,404);
});
