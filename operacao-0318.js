import {manualFields,manualRoster,manualAmount,sheetRounding,sheetRoundingLabel,sheetItemLabel} from './manual.js';
import {fee,financialLots} from './finance.js';
import {commentPanel} from './vida-comentarios.js';

export function manualForm(data,p,{h,brl,labelMonth,ledger}){
 const keys=Object.keys(manualFields);
 if(Object.values(p.manual_billing?.rows||{}).some(row=>Object.hasOwn(row,sheetRounding)))keys.push(sheetRounding);
 const fieldLabel=code=>code===sheetRounding?sheetRoundingLabel:p.manual_billing?.consolidated_columns?sheetItemLabel(code):manualFields[code];
 const roster=manualRoster(data,p,financialLots).sort((a,b)=>a.owner.name.localeCompare(b.owner.name,'pt-BR'));
 const existing=new Map(data.invoices.filter(i=>i.period_id===p.id).map(i=>[i.owner_id,i]));
 function defaultValue(owner,code){
  const saved=p.manual_billing?.rows?.[owner.id]?.[code];if(saved!=null)return saved;
  return code==='fee'?fee(data,owner,p.id):code===sheetRounding?0:'';
 }
 return `<form id="manual-billing-form" data-period="${h(p.id)}">
 <p>${h(labelMonth(p.id))}. Preencha os valores exatos por rubrica. Informe zero nos campos sem cobrança. O sistema pré-preenche a taxa, que pode ser editada.</p>
 ${p.revision_open?'<p class="note">Confira os abatimentos da versão anterior. Os pagamentos serão mantidos, e a diferença será calculada na mesma competência.</p>':''}
 <div class="table-wrap report-scroll"><table class="manual-grid"><thead><tr><th>Responsável e lotes</th>${keys.map(code=>`<th>${h(fieldLabel(code))}</th>`).join('')}<th>Total digitado</th></tr></thead>
 <tbody>${roster.map(({owner,lots})=>{
  const previous=existing.get(owner.id), paid=previous?ledger(owner.id).rows.find(x=>x.id===previous.id)?.paid:0;
  return `<tr data-manual-owner="${h(owner.id)}"><th scope="row">${h(owner.name)}<small>Lotes ${h(lots.map(l=>l.number).join(' / '))}</small>${previous?`<small>Emitida: ${brl(previous.current_amount)} · Abatido: ${brl(paid)}</small>`:''}</th>
   ${keys.map(code=>`<td><input required inputmode="decimal" maxlength="11" name="${code}" aria-label="${h(owner.name+' — '+fieldLabel(code))}" value="${h(defaultValue(owner,code))}"></td>`).join('')}<td><output>—</output></td></tr>`;
 }).join('')}</tbody></table></div>
 <label class="field">Motivo e fonte dos valores<textarea name="reason" minlength="10" maxlength="1000" required>${h(p.manual_billing?.reason||'')}</textarea></label>
 <div class="actions"><button class="btn primary" type="submit">Salvar planilha manual</button>
 ${p.manual_billing&&!p.revision_open?'<button type="button" class="btn outline" data-action="manual-reset">Voltar ao cálculo automático</button>':''}</div></form>`;
}
export function collectManualRows(form) {
 return Object.fromEntries([...form.querySelectorAll('[data-manual-owner]')].map(row=>[
  row.dataset.manualOwner,Object.fromEntries([...row.querySelectorAll('input')].map(input=>[input.name,manualAmount(input.value,input.name)]))
 ]));
}
export function repaintManualTotals(form,brl) {
 for(const row of form.querySelectorAll('[data-manual-owner]')){
  const output=row.querySelector('output');
  try{output.value=brl([...row.querySelectorAll('input')].reduce((sum,el)=>sum+manualAmount(el.value,el.name),0));}
  catch{output.value='—';}
 }
}

export function directoryHtml(items,{h,admin,user,enabled,onlyItems=false}){
 if(onlyItems)return items.map(r=>`<article class="community-item"><strong>${h(r.name)}</strong> <span class="pill">${h(r.trade)}</span><p>${h(r.area||'')}${r.area&&r.notes?' · ':''}${h(r.notes||'')}</p>
 <div class="actions"><a class="btn outline" href="tel:${h(r.phone)}">Ligar · ${h(r.phone)}</a><a class="btn outline" href="https://wa.me/${h(r.phone.length>11?r.phone:'55'+r.phone)}" target="_blank" rel="noopener noreferrer">Abrir WhatsApp</a>
 ${admin||r.created_by===user?`<button type="button" data-action="referral-remove" data-id="${h(r.id)}" class="btn light">Retirar indicação</button>`:''}</div>${commentPanel('referral',r.id,h,enabled)}</article>`).join('');
 return `<section class="card"><div class="sect"><div><h2>Indicações de profissionais</h2><p>Contatos recomendados pela comunidade.</p></div>
 ${enabled?'<button type="button" class="btn primary" data-action="referral-new">＋ Indicar profissional</button>':''}</div>
 <form data-directory-filters>
 <div class="form-grid"><label class="field">Serviço ou nome<input type="search" name="trade" placeholder="Ex. eletricista"></label>
 <label class="field">Onde atende<input type="search" name="area" placeholder="Cidade ou bairro"></label></div>
 <button type="reset" class="btn light">Limpar busca</button></form>
 <p role="status" data-directory-status></p><div data-directory-items>${directoryHtml(items,{h,admin,user,enabled,onlyItems:true})}</div>
 <button class="btn outline" type="button" data-directory-more hidden>Ver indicações anteriores</button></section>`;
}
export function referralForm(){
 return `<form id="referral-form"><label class="field">Nome do profissional<input name="name" required minlength="2" maxlength="100"></label>
 <label class="field">Profissão ou serviço<input name="trade" required minlength="2" maxlength="60" list="referral-trades" placeholder="Ex.: eletricista">
 <datalist id="referral-trades"><option>Diarista</option><option>Eletricista</option><option>Pedreiro</option><option>Ajudante</option><option>Chaveiro</option><option>Encanador</option></datalist></label>
 <label class="field">Telefone com DDD<input name="phone" type="tel" required maxlength="24"></label>
 <label class="field">Onde atende<input name="area" maxlength="100"></label>
 <label class="field">Comentário sobre a indicação<textarea name="notes" maxlength="400"></textarea></label>
 <label><input type="checkbox" name="consent" required> O profissional autorizou compartilhar este telefone com os moradores.</label>
 <div class="actions"><button type="submit" class="btn primary">Publicar indicação</button></div></form>`;
}
