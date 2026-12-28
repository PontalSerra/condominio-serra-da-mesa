import {ownerLedger} from './saldos.js';
import {chargeLines,lateNote,FIRST_DUE} from './encargos.js';

export function latePanel(terms,{h,fmtDate}){
 const rates=terms?.rates||[],last=rates.at(-1);
 return '<section class="card" id="encargos-atraso"><h2>Encargos por atraso</h2>'+
  (terms?.enabled?'<span class="pill green">Cobrança ativa</span>':
    terms?.scheduled?'<span class="pill">Programada para 21/01/2027</span>':'<span class="pill">Cobrança desativada</span>')+
  '<p>A fatura de dezembro de 2026 e os saldos anteriores ficam sem acréscimos até 20/01/2027. Nos meses seguintes, vale o vencimento de cada fatura.</p>'+
  '<p>Sobre o saldo vencido, multa única de 2%, juros de 1% ao mês por dia de atraso e IPCA proporcional aos dias de cada mês.</p>'+
  '<p>Escolha a data prevista no Pix ou no PDF. O depósito confirmado abate primeiro o principal. Encargos não pagos seguem para a próxima fatura, sem nova multa sobre eles. Só o principal restante continua gerando juros e correção.</p>'+
  (terms?.sync==='failed'?'<p class="note alert" role="alert">A consulta do IPCA falhou. Confira a série no IBGE antes de emitir cobranças em atraso.</p>':'')+
  (last?'<details><summary>IPCA do IBGE até '+h(last.month.split('-').reverse().join('/'))+'</summary>'+
   rates.map(r=>'<p>'+h(r.month.split('-').reverse().join('/'))+' · '+(r.bp/100).toFixed(2).replace('.',',')+'% · disponível desde '+h(fmtDate(r.available_on))+'</p>').join('')+'</details>':
   '<p class="mini">O primeiro índice aplicável é o de janeiro de 2027. O cálculo usa apenas índices divulgados e conferidos.</p>')+
  '<details id="simular-encargos"><summary>Simular pagamento em atraso</summary>'+
  '<p>Simulação sem registro ou emissão de Pix. Para os débitos antigos, use 20/01/2027 como data de referência.</p>'+
  '<div class="form-grid">'+
  '<div class="field"><label for="mora-valor">Saldo no vencimento (R$)</label><input type="text" inputmode="decimal" id="mora-valor" value="100,00" maxlength="13"></div>'+
  '<div class="field"><label for="mora-vence">Vencimento ou data de referência</label><input type="date" id="mora-vence" min="'+FIRST_DUE+'" value="'+FIRST_DUE+'"></div>'+
  '<div class="field"><label for="mora-paga">Data do pagamento</label><input type="date" id="mora-paga" value="2027-01-21"></div></div>'+
  '<div aria-live="polite" data-late-result></div></details></section>';
}

export function bindLatePreview(panel,terms,{h,brl}){
 if(!panel)return;
 const out=panel.querySelector('[data-late-result]');
 function calculate(){
  const value=id=>panel.querySelector('#mora-'+id).value.trim();
  const raw=value('valor'),due=value('vence'),paid=value('paga');
  const amount=Number(raw.replace(',','.'));
  if(!/^\d{1,9}([,.]\d{1,2})?$/.test(raw)||!amount||!due||due<FIRST_DUE||!paid){
   out.textContent='Confira o valor e as datas. A primeira data de referência é 20/01/2027.';return;
  }
  const bill={id:'sim',owner_id:'sim',period_id:'2026-12',current_amount:amount,due_date:due};
  const data={invoices:[bill],late_fees:{version:1,enabled:true,today:paid,rates:terms?.rates||[]}};
  const row=ownerLedger(data,'sim',paid).rows[0];
  const lines=[['Saldo inicial',amount],...chargeLines(row.late),['Total simulado',row.remaining]];
  out.innerHTML=lines.map(([label,n])=>'<div class="balance-row"><span>'+h(label)+'</span><strong style="white-space:nowrap">'+brl(n)+'</strong></div>').join('')+
    '<p class="mini">'+(row.late?h(lateNote(row.late)):'Pagamento até o vencimento, sem acréscimos.')+'</p>';
 }
 panel.addEventListener('input',calculate);calculate();
}
