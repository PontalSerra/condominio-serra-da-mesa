import {financialLots,solarBalance,validNumber} from './finance.js';
import {consumoAgua} from './agua.js';
import {receiptNet,creditBadge} from './saldos.js';

// O mapa comunitário contém apenas o número do lote. A autorização vem
// da área já carregada para a sessão, nunca da foto ou do nome exibido.
export function mapFile({admin,ownerId,userId,role,store},entry){
 if(!entry||entry.number==null||!userId)return null;
 const same=store.lots.filter(l=>String(l.number)===String(entry.number));
 if(same.length!==1||!same[0].id)return null;
 const lot=same[0];
 if(admin&&role==='admin')return {id:lot.id,label:'Abrir ficha'};
 if(role!=='owner'||!ownerId)return null;
 const owner=store.owners.find(o=>o.id===ownerId&&o.active!==false);
 if(!owner||!(owner.login_user_id===userId||store.owner_members.some(m=>m.owner_id===ownerId&&m.user_id===userId)))return null;
 if(!financialLots(store,ownerId).some(l=>l.id===lot.id))return null;
 return {id:lot.id,label:'Meu cadastro'};
}

export function lotFile(lot,store,ctx){
 const {h,brl,groupFor}=ctx;
 const separate=(store.financial_links||[]).filter(x=>x.lot_id===lot.id);
 const access=(store.lot_access||[]).filter(x=>x.lot_id===lot.id);
 const cards=new Map([[lot.owner_id,'Responsável pela cobrança']]);
 for(const item of separate)if(!cards.has(item.owner_id))cards.set(item.owner_id,'Casa independente · cobrança separada');
 for(const item of access)if(!cards.has(item.owner_id))cards.set(item.owner_id,'Copropriedade · acesso ao lote');
 const entries=[...cards].map(([id,role])=>{
  const owner=store.owners.find(o=>o.id===id);
  if(!owner)return '<p>Vínculo indisponível para consulta.</p>';
  const g=groupFor(owner);
  const names=g.owners.map(p=>p.name).filter(Boolean).join(' · ')||owner.name;
  const others=g.lots.filter(l=>l.id!==lot.id).map(l=>l.number);
  return `<button type="button" class="file-peer" data-action="members" data-id="${h(id)}">
   <small>${h(role)}</small><strong>${h(names)}</strong>
   ${others.length?'<small>Outros lotes da ficha · '+h(others.join(', '))+'</small>':''}
   <span>Abrir ficha ›</span></button>`;
 }).join('');
 const button=(action,label,style='outline')=>`<button type="button" class="btn ${style}" data-action="${action}" data-id="${h(lot.id)}">${label}</button>`;
 return `<section class="person-file lot-file" data-cadastro-lote="${h(lot.id)}">
 <div class="sect"><strong>${lot.built?'Com construção':'Lote vazio'}</strong>${button('lotedit','Editar lote','primary')}</div>
 <p>Taxa do lote · ${validNumber(lot.monthly_fee)?brl(lot.monthly_fee):'Padrão'}<br><small>Confira as regras vigentes na ficha do responsável.</small></p>
 <h3>Pessoas vinculadas</h3>${entries}
 <details><summary>Gerenciar vínculos</summary><p>A copropriedade dá acesso ao lote. Uma casa independente tem cobrança própria.</p>
 <div class="file-buttons">${button('lotaccess','Coproprietários')}${button('financiallink','Casa independente')}</div></details></section>`;
}

// Operações de consulta sobre a mesma base que alimenta faturas e recibos.
// Uma leitura por responsável, inclusive quando a fatura agrupa vários lotes.
export function accountFile(store,owner,{h,brl,fmtDate,labelMonth,divisorAgua,invoiceBadge,bills,ledger,today}){
 const id=owner.id;
 const button=(action,id,label)=>`<button type="button" class="btn sm outline" data-action="${action}" data-id="${h(id)}">${label}</button>`;
 const items=bills.filter(i=>i.owner_id===id).map(i=>{
  const row=ledger.rows.find(r=>r.id===i.id);
  return `<div class="file-record"><div><strong>${h(labelMonth(i.period_id))}</strong>
   ${invoiceBadge(row,i)}${row?.remaining>0?'<small>Saldo · '+brl(row.remaining)+'</small>':''}</div>${button('invoice',i.id,'Abrir fatura')}</div>`;
 }).join('');
 const receipts=store.payments.filter(p=>p.owner_id===id&&receiptNet(store,p,today)>0)
  .sort((a,b)=>b.paid_at.localeCompare(a.paid_at)).map(p=>
   `<div class="file-record"><div>${h(fmtDate(p.paid_at))}<small>${brl(receiptNet(store,p,today))}</small></div>${button('paymentreceipt',p.id,'Abrir recibo')}</div>`).join('');
 const delta=(r,k)=>validNumber(r[k+'_curr'])&&validNumber(r[k+'_prev'])?Number(r[k+'_curr'])-Number(r[k+'_prev']):null;
 const readings=store.meter_readings.filter(r=>r.owner_id===id).sort((a,b)=>b.period_id.localeCompare(a.period_id)).map(r=>{
  const energy=delta(r,'energy'),water=delta(r,'water');
  const range=k=>[r[k+'_prev'],r[k+'_curr']].map(v=>validNumber(v)?Number(v).toLocaleString('pt-BR',{maximumFractionDigits:6}):'—').join(' → ');
  return `<div class="file-meter"><strong>${h(labelMonth(r.period_id))}</strong>
   <p>Energia · ${energy==null?'—':energy.toLocaleString('pt-BR',{maximumFractionDigits:3})+' kWh'} <small>${range('energy')}</small></p>
   <p>Água · ${water==null?'—':h(consumoAgua(water,divisorAgua(r.period_id)))} <small>${range('water')}</small></p></div>`;
 }).join('');
 const solar=store.solar_participants.filter(p=>p.owner_id===id).map(p=>{
  const s=solarBalance(p,store.solar_transactions);
  return `<div class="file-record"><div>Cota · ${brl(s.due)}<small>${s.balance<0?'Crédito':'A pagar'} · ${brl(Math.abs(s.balance))}</small></div>${button('solarstatement',p.id,'Ver extrato')}</div>`;
 }).join('');
 return `<div class="person-file" data-cadastro-resumo="${h(id)}"><h3>${h(owner.name)}</h3>${creditBadge(ledger.credit,brl)}
 <p>${h(financialLots(store,id).map(l=>'Lote '+l.number).join(' · ')||'Sem lote de cobrança')}</p>
 <details open><summary>Faturas</summary>${items||'<p>Não há faturas emitidas.</p>'}</details>
 <details><summary>Pagamentos e recibos</summary>${receipts||'<p>Nenhum recebimento líquido.</p>'}</details>
 <details><summary>Leituras e consumo</summary>${readings||'<p>Sem leituras neste cadastro.</p>'}</details>
 <details><summary>Energia solar</summary>${solar||'<p>Sem participação registrada.</p>'}</details></div>`;
}
