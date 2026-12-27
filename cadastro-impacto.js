import {calculate,validMonth,validNumber} from './finance.js';
import {CATEGORIES} from './rateios.js';

const lotKey=value=>String(value??'').replace(/\s+/g,'').toUpperCase().replace(/^(\d+)([AB])$/,'$1-$2');
const monthly=row=>validNumber(row?.monthly_fee)?Number(row.monthly_fee):null;
const billing=row=>row?.active!==false;
const label=row=>row?.name||'Sem responsável';
const yesNo=value=>value?'Sim':'Não';
const delta=(a,b)=>a+' → '+b;
const billed=row=>row&&(row.lots.length||row.total>0);

function preview(lines,store,next,ids,periodId,brl){
 // O cadastro vale para todos os meses em aberto. A simulação usa um único
 // rascunho, nunca substitui faturas emitidas nem recalcula a planilha manual.
 const open=(store.periods||[]).filter(p=>p.status==='draft'&&validMonth(p.id));
 const automatic=open.filter(p=>!p.manual_billing&&!p.revision_open&&
   !(store.invoices||[]).some(i=>i.period_id===p.id)).sort((a,b)=>a.id.localeCompare(b.id));
 const period=automatic.find(p=>p.id===periodId)||automatic[0];
 if(open.length>automatic.length)lines.push('Confira à parte meses com planilha manual, retificação ou faturas já emitidas.');
 if(!period){
  lines.push('Sem mês aberto para simular o cálculo automático. Confira as taxas e os rateios no próximo fechamento.');
  return;
 }
 lines.push('Estimativa para '+period.id+(automatic.length>1?' · confira também os outros meses abertos.':''));
 const before=calculate(store,period),after=calculate(next,period);
 const byOwner=calc=>new Map(calc.result.map(row=>[row.owner.id,row]));
 const oldRows=byOwner(before),newRows=byOwner(after);
 const amount=(row,key)=>billed(row)?brl(key?row.items.find(i=>i.code===key).amount:row.total):'sem fatura';
 for(const id of ids){
  const a=oldRows.get(id),b=newRows.get(id);
  const person=next.owners.find(o=>o.id===id);
  if(!billed(a)&&!billed(b)){
   lines.push(label(person)+' · sem fatura na prévia.');
   continue;
  }
  lines.push(label(person)+' · taxa '+delta(amount(a,'fee'),amount(b,'fee'))+
    '\nTotal do mês '+delta(amount(a),amount(b)));
  for(const [key,title] of Object.entries(CATEGORIES)){
   const prior=before.allocationGroups[key].weights[id]||0,updated=after.allocationGroups[key].weights[id]||0;
   if(prior!==updated)lines.push(title+' · cotas '+delta(prior,updated));
  }
 }
 const others=after.result.filter(r=>!ids.has(r.owner.id)&&oldRows.get(r.owner.id)?.total!==r.total);
 if(others.length)lines.push('Outras faturas com mudança de valor na prévia: '+others.length+'.');
 if(before.errors.length||after.errors.length)lines.push('Há pendências no mês. Os valores podem mudar após a conferência.');
}

// Somente leitura. Chamar após normalizar o formulário e antes da gravação.
export function cadastroImpacto(store,tabela,registro,periodId,brl){
 if(!['lots','owners'].includes(tabela)||!registro?.id)throw Error('Confira o cadastro selecionado.');
 const current=store[tabela].find(row=>row.id===registro.id);
 const row={...current,...registro},lot=tabela==='lots';
 if(row.monthly_fee!=null&&row.monthly_fee!==''&&(monthly(row)===null||monthly(row)<0))throw Error('Confira a taxa mensal. Use zero para isenção ou vazio para o padrão.');
 const changes=[],ids=new Set();
 const feeLabel=value=>value===null?'padrão':brl(value);
 const feeChanged=monthly(current)!==monthly(row);
 let simulate=feeChanged;
 if(feeChanged)changes.push('Taxa cadastrada '+delta(feeLabel(monthly(current)),feeLabel(monthly(row)))+'. As regras por vigência podem prevalecer.');
 if(lot){
  const key=lotKey(row.number);
  if(!key)throw Error('Informe o número do lote.');
  if(store.lots.some(l=>l.id!==row.id&&lotKey(l.number)===key))throw Error('Este lote já está cadastrado. Abra a ficha existente.');
  const owner=store.owners.find(o=>o.id===row.owner_id);
  if(!owner)throw Error('Selecione um responsável cadastrado.');
  const links=(store.financial_links||[]).filter(link=>link.lot_id===row.id);
  if(current?.owner_id!==row.owner_id){
   if(links.some(link=>link.owner_id===row.owner_id))throw Error('Este responsável já tem uma casa independente no lote. Confira o vínculo antes de transferir a cobrança.');
   const old=store.owners.find(o=>o.id===current?.owner_id);
   if(old)ids.add(old.id);
   changes.push('Responsável '+(old?delta(label(old),label(owner)):label(owner)));
   if(current)changes.push('A troca não transfere débitos, pagamentos nem leituras anteriores. Confira os acessos e os medidores.');
  }
  ids.add(owner.id);
  if(current&&row.number!==current.number)changes.push('Número do lote '+delta(current.number,row.number));
  if(!current||!!current.built!==!!row.built)changes.push('Construção: '+yesNo(row.built));
  if(!!current?.solar_opt_in!==!!row.solar_opt_in)changes.push('Solar no lote: '+yesNo(row.solar_opt_in)+'. As cotas de investimento são cadastradas separadamente.');
  if(!changes.length)return '';
  if(links.length)changes.push('Há cobrança separada por casa independente neste lote.');
  simulate=true;
 }else{
  ids.add(row.id);
  if(row.opening_balance!=null&&!Number.isFinite(Number(row.opening_balance)))throw Error('Confira o saldo de abertura.');
  if(Number(current?.opening_balance||0)!==Number(row.opening_balance||0)){
   changes.push('Saldo de abertura '+delta(brl(current?.opening_balance||0),brl(row.opening_balance||0)));
   if(current?.opening_breakdown?.length)changes.push('A discriminação anterior do saldo será removida.');
  }
  if(billing(current)!==billing(row)){
   changes.push('Ativo para novas cobranças: '+yesNo(billing(row)));
   simulate=true;
  }
  if((current?.login_user_id||null)!==(row.login_user_id||null))changes.push('A conta vinculada terá alteração de acesso. Confira o identificador.');
  if(!changes.length)return '';
 }
 const lines=[lot?'Lote '+row.number:label(row),...changes];
 if(simulate)preview(lines,store,{...store,[tabela]:[...store[tabela].filter(r=>r.id!==row.id),row]},ids,periodId,brl);
 lines.push('Os valores das faturas emitidas permanecem como estão.','Salvar o cadastro?');
 return lines.join('\n');
}
