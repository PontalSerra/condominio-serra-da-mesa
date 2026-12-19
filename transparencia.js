import {documentMark} from './marca-documentos.js';
import {leituraAgua, detalheLeitura, volumeAgua} from './agua.js';
/* Projeção coletiva sem nomes, IDs, saldos ou leituras individuais alheias. */
import {money,expenseValue} from './finance.js';
const sum = values => values.reduce((s,v)=>s+Number(v||0),0);
export function monthlyReport(p,c) {
 const items=c.result.flatMap(r=>r.items), amount=code=>money(sum(items.filter(i=>i.code===code).map(i=>i.amount)));
 const groups=Object.fromEntries(Object.entries(c.allocationGroups).map(([key,g])=>[key,{count:g.count,quotas:g.quotas,amount:money(g.amount)}]));
 const expenses=c.expenses.map(e=>{const g=c.extraGroups.find(g=>g.expense.id===e.id),weights=Object.values(g?.weights||{});return {label:e.title,amount:expenseValue(e,p.id),scope:e.scope,mode:e.mode,start_period:e.start_period,end_period:e.end_period,count:weights.filter(x=>x>0).length,quotas:sum(weights)};});
 return {version:1,manual_billing:c.manual?{author:p.manual_billing?.author_label||'Administração',consolidated_columns:!!p.manual_billing?.consolidated_columns}:undefined,period_id:p.id,status:p.status,due_date:p.due_date,closed_at:p.closed_at||null,
  dates:{general:p.general_reading_date||null,pump:p.pump_reading_date||null,caretaker:p.caretaker_reading_date||null,next:p.next_reading_date||null},
  energy:{previous:Number(p.general_prev),current:Number(p.general_curr),kwh:c.energyKwh,invoice:Number(p.general_invoice),rate:c.rate,individual_kwh:c.individualKwh,individual_cost:amount('energy'),pump_inside:p.pump_inside_general,pump_previous:Number(p.pump_prev),pump_current:Number(p.pump_curr),pump_kwh:c.pumpKwh,pump_cost:c.pumpCost,lighting_kwh:c.lightingKwh,lighting_cost:c.lightingCost,expected:c.expectedEnergy,difference:c.energyDifference},
  water:{divisor:Number(p.water_divisor),confirmed:p.water_unit_confirmed===true,total:c.waterTotal,ranches:c.waterTotal-c.caretakerWater,caretaker:c.caretakerWater,rate:c.waterRate},
  caretaker:{salary:Number(p.caretaker),salary_in_fee:p.caretaker_salary_in_fee===true,energy_previous:p.caretaker_energy_prev??null,energy_current:p.caretaker_energy_curr??null,energy_kwh:c.caretakerEnergy,energy_cost:c.caretakerEnergyCost,water_previous:p.caretaker_water_prev??null,water_current:p.caretaker_water_curr??null,water_m3:c.caretakerWater,water_cost:c.caretakerWaterCost,utilities:money(c.caretakerEnergyCost+c.caretakerWaterCost),provisions:c.provisions},
  groups,expenses,totals:{energy:amount('energy'),water:amount('water'),fee:amount('fee'),salary:amount('salary'),lighting:amount('lighting'),provision13:amount('provision13'),vacation:amount('vacation'),caretakerUtilities:amount('caretakerUtilities'),legacyExtra:amount('legacyExtra'),solar:amount('solar'),rounding_previous:amount('rounding_previous'),rounding_deferred:amount('rounding_deferred'),rounding_discount:amount('rounding_discount'),rounding:amount('rounding'),rounding_carry:amount('rounding_carry'),sheetRounding:amount('sheetRounding'),expenses:money(sum(items.filter(i=>i.code.startsWith('expense:')).map(i=>i.amount))),monthly:money(sum(c.result.map(r=>r.total)))}};
}

export function reportHtml(report,invoice,ui) {
 const {h,brl,nf,fmtDate,labelMonth}=ui,r=report,e=r.energy,w=r.water,c=r.caretaker;
 const manual=r.manual_billing||invoice?.snapshot?.manual_billing||ui.manualBilling;
 const consolidated=manual?.consolidated_columns===true;
 const detailed=Boolean(c?.provisions&&e&&w&&r.dates&&r.groups);
 const value=v=>v===null||v===undefined?'Não informado':nf(v);
 const precise=v=>Number(v||0).toLocaleString('pt-BR',{minimumFractionDigits:6,maximumFractionDigits:6});
 const row=(label,v,detail='')=>`<tr><td>${h(label)}${detail?`<div class="mini muted">${h(detail)}</div>`:''}</td><td class="amount">${h(v)}</td></tr>`;
 const table=(title,rows)=>`<section class="card report-block"><h3>${h(title)}</h3><div class="table-wrap"><table><thead><tr><th>Descrição</th><th class="right">Leitura ou valor</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
 if(manual&&(!consolidated||!detailed)){
  const labels={energy:'Energia',water:'Água',fee:'Taxa de condomínio',salary:'Salário',caretakerUtilities:'Consumos do caseiro',
   lighting:'Iluminação e áreas comuns',provision13:'Provisão de 13º',vacation:'Provisão de férias',legacyExtra:'Outros rateios',
   solar:'Energia solar',rounding_previous:'Centavos da fatura anterior',rounding_deferred:'Centavos para a próxima fatura',rounding_discount:'Desconto anterior',rounding_carry:'Crédito a utilizar',sheetRounding:'Arredondamento da planilha'};
  if(consolidated){
   labels.lighting='Iluminação pública, energia e água do caseiro';labels.provision13='13º salário e férias';
  }
  return `<article class="monthly-report"><header class="report-heading">${documentMark}<h2>Explicação de ${h(labelMonth(r.period_id))}</h2>
   ${r.due_date?'<p>Vencimento em '+h(fmtDate(r.due_date))+'</p>':''}</header>
   ${r.status==='closed'?'':'<p class="note">Rascunho. Os valores ainda podem mudar.</p>'}
   ${table('Totais do condomínio',Object.entries(labels).filter(([key])=>r.totals[key]).map(([key,label])=>row(label,brl(r.totals[key]))).join('')+row('Total da competência',brl(r.totals.monthly)))}
   ${invoice?table('Minha cobrança',invoice.items.filter(i=>i.amount).map(i=>row(i.label,brl(i.amount))).join('')+row('Total da minha fatura',brl(invoice.current_amount))):''}
   <div class="actions no-print"><button class="btn primary" data-action="printreport">Imprimir / salvar PDF</button></div></article>`;
 }
 const ownItems=invoice?.items||[],ownAmount=code=>Number(ownItems.find(i=>i.code===code)?.amount||0);
 const reading=invoice?.snapshot?.readings||ui.reading,delta=(a,b)=>a==null||b==null?null:Number(b)-Number(a);
 const rawDetail=code=>detalheLeitura(ownItems.find(i=>i.code===code));
 const groups=[
  {key:'caretaker',label:'Casa do caseiro e salário separado',codes:['salary','caretakerUtilities']},
  {key:'lighting',label:consolidated?'Iluminação pública, energia e água do caseiro':'Iluminação e áreas comuns',codes:['lighting']},
  {key:'provision',label:consolidated?'13º salário e férias na fatura':'Provisões de 13º e férias',codes:['provision13','vacation']},
  {key:'extra',label:'Extra do período',codes:['legacyExtra']},
 ];
 const billed=codes=>sum(codes.map(code=>r.totals[code]));
 const chargedProvision=billed(['provision13','vacation']);
 const groupRows=groups.map(({key,label,codes})=>{
  const g=r.groups[key]||{};
  const amount=sum(codes.map(ownAmount));
  const total=consolidated?billed(codes):g.amount;
  if(consolidated&&total===0&&amount===0&&['caretaker','extra'].includes(key))return '';
  const weight=invoice?.snapshot?.allocation_rules?.[key]?.weight;
  const metric=(label,value)=>`<div><dt>${h(label)}</dt><dd>${h(value)}</dd></div>`;
  const count=v=>v==null?'Não registrado':nf(v);
  return `<section class="allocation-group"><h4>${h(label)}</h4>
   <dl class="allocation-details">
    ${metric(consolidated?'Total nas faturas':'Custo total',total==null?'Não registrado':brl(total))}
    ${consolidated?'':metric('Participantes',count(g.count))+metric('Cotas totais',count(g.quotas))}
    ${invoice&&!consolidated?metric('Minhas cotas',weight!=null&&g.quotas>0?`${count(weight)} / ${count(g.quotas)}`:count(weight)):''}
    ${invoice?metric('Minha parcela',brl(amount)):''}
   </dl></section>`;
 }).join('');

 const totals={
  energy:'Energia dos ranchos',water:'Água dos ranchos',fee:'Taxas ordinárias',
  salary:'Salário cobrado separadamente',lighting:groups[1].label,caretakerUtilities:'Energia e água do caseiro',
  ...(consolidated?{combinedProvision:'13º salário e férias'}:{provision13:'Reserva de 13º',vacation:'Reserva de férias + 1/3'}),
  expenses:'Despesas extraordinárias cadastradas',legacyExtra:'Extra do período',solar:'Cobrança solar mensal legada',
  rounding_previous:'Centavos da fatura anterior',rounding_deferred:'Centavos para a próxima fatura',
  rounding_discount:'Desconto do arredondamento anterior',rounding:'Arredondamento do mês',
  rounding_carry:'Crédito de arredondamento a utilizar',other:'Outras rubricas de faturas antigas',
 };
 const totalRows=Object.entries(totals).map(([key,label])=>{
  const amount=key==='combinedProvision'?chargedProvision:Number(r.totals[key]||0);
  if(amount===0&&(consolidated||key.startsWith('rounding')))return '';
  return row(label,brl(amount));
 }).join('');
 return `<article class="monthly-report"><header class="report-heading">${documentMark}<p class="eyebrow">Pontal da Serra • Prestação de contas</p><h2>Explicação de ${h(labelMonth(r.period_id))}</h2><p>${r.status==='closed'?`Mês encerrado em ${h(fmtDate(r.closed_at))}. Valores preservados no fechamento.`:'EXPLICAÇÃO PROVISÓRIA — mês em rascunho, sujeito a alteração. Não é fatura e não autoriza pagamento.'}</p>${r.published_at?`<p>Prévia disponibilizada em ${h(fmtDate(r.published_at))}.</p>`:''}${r.pending?.length?`<div class="note warn">${r.pending.map(x=>h(x)).join('<br>')}</div>`:''}<p>Vencimento: ${h(fmtDate(r.due_date))} • Próxima leitura prevista: ${h(fmtDate(r.dates.next))}</p></header>
 <div class="note">Aqui você confere as contas coletivas e sua própria parcela. Saldos, pagamentos e leituras individuais de outros condôminos permanecem privados. Os totais abaixo se referem à competência, sem saldos anteriores. Para conferir pagamentos, débitos anteriores e o saldo atualizado, consulte Minhas faturas e Meus pagamentos.</div>
 ${table('1. Energia geral e conciliação',
  row('Data da leitura geral',fmtDate(r.dates.general))+row('Medidor geral: anterior → atual',`${value(e.previous)} → ${value(e.current)}`)+row('Consumo geral',`${nf(e.kwh)} kWh`)+row('Valor da conta geral',brl(e.invoice))+row('Tarifa utilizada',`R$ ${precise(e.rate)} / kWh`,'Quando não há tarifa manual, utiliza-se conta geral ÷ consumo geral. A conciliação abaixo verifica os componentes.')+
  row('Consumo somado dos ranchos',`${nf(e.individual_kwh)} kWh • ${brl(e.individual_cost)}`)+row('Casa do caseiro',`${nf(c.energy_kwh)} kWh • ${brl(c.energy_cost)}`)+row('Bomba de água',`${nf(e.pump_kwh)} kWh • ${brl(e.pump_cost)}`,e.pump_inside?'Incluída no geral; seu custo é distribuído pela água.':'Fora do geral; não se subtrai da iluminação.')+
  row(consolidated?'Iluminação e consumos do caseiro na fatura':'Iluminação e áreas comuns',
   consolidated?brl(billed(['lighting'])):`${nf(e.lighting_kwh)} kWh • ${brl(e.lighting_cost)}`,
   consolidated?'A planilha reúne iluminação, energia e água do caseiro nesta rubrica.':`${nf(e.kwh)} − ${nf(e.individual_kwh)} − ${nf(c.energy_kwh)}${e.pump_inside?' − '+nf(e.pump_kwh):''} kWh`)+row('Soma dos componentes da conta geral',brl(e.expected))+row('Diferença da conciliação',brl(e.difference))) }
 ${table('2. Bomba e distribuição da água',row('Data da leitura da bomba',fmtDate(r.dates.pump))+row('Medidor da bomba: anterior → atual',`${value(e.pump_previous)} → ${value(e.pump_current)}`)+row('Energia para bombear água',`${nf(e.pump_kwh)} kWh • ${brl(e.pump_cost)}`)+row('Conversão dos hidrômetros',`${nf(w.divisor)} unidade(s) bruta(s) = 1 m³`,w.confirmed?'Unidade conferida pela administração.':'Unidade ainda não confirmada; fechamento bloqueado.')+row('Água dos ranchos',`${nf(w.ranches)} m³`)+row('Água da casa do caseiro',`${nf(w.caretaker)} m³`)+row('Volume total usado no rateio',`${nf(w.total)} m³`)+row('Custo unitário da água',`R$ ${precise(w.rate)} / m³`,'Custo da bomba ÷ volume total; a água do caseiro entra no volume e seu custo é rateado integralmente no grupo caseiro.')+(invoice?row('Minha parcela de água',brl(ownAmount('water')),rawDetail('water')):''))}
 ${table('3. Casa do caseiro, salário e provisões',row('Data da leitura do caseiro',fmtDate(r.dates.caretaker))+row('Energia: anterior → atual',`${value(c.energy_previous)} → ${value(c.energy_current)}`)+row('Energia da casa',`${nf(c.energy_kwh)} kWh • ${brl(c.energy_cost)}`)+row('Água: anterior → atual',`${leituraAgua(c.water_previous,w.confirmed?w.divisor:null)} → ${leituraAgua(c.water_current,w.confirmed?w.divisor:null)}`)+row('Água da casa',`${nf(c.water_m3)} m³ • ${brl(c.water_cost)}`)+row('Total de energia e água do caseiro',brl(c.utilities),consolidated?'Valor calculado pelas leituras. A cobrança consta na rubrica conjunta com a iluminação.':'100% distribuído entre os participantes do grupo caseiro.')+row('Salário-base',brl(c.salary),c.salary_in_fee?'Já incluído nas taxas ordinárias; não é cobrado novamente como parcela salarial.':'Cobrado separadamente pelo rateio do caseiro.')+row('Provisão mensal de 13º',brl(c.provisions.thirteenth),'Salário-base ÷ 12.')+row('Provisão mensal de férias + 1/3',brl(c.provisions.vacation),'Salário-base ÷ 9, com ajuste de centavos para o total das provisões.')+row(consolidated?'Provisão calculada sobre o salário-base':'Total das provisões',brl(c.provisions.total),'Salário-base × 7/36. Este cálculo indica a reserva de referência.')+
  (consolidated?row('13º e férias nas faturas',brl(chargedProvision),'Valor lançado na planilha da competência. Confira esse valor na cobrança.'):''))}
 <section class="card report-block"><h3>4. Rateios e minha participação</h3>
 ${consolidated?'<p>Neste mês, os valores das faturas vieram da planilha. Veja o total de cada grupo e quanto entrou na sua fatura.</p>':'<p>Para calcular sua parcela, multiplique o custo do grupo pelas suas cotas e divida pelo total de cotas. O aplicativo distribui os centavos para que a soma feche no valor do grupo.</p>'}
 ${groupRows}</section>
 ${table('5. Despesas extraordinárias do mês',r.expenses.length?r.expenses.map(x=>row(x.label,brl(x.amount),`${({built:'Responsáveis com construção',all:'Todos os responsáveis com lote',lot:'Por lote',selected:'Grupo selecionado'})[x.scope]||x.scope}; ${x.start_period} a ${x.end_period}; ${x.mode==='installments'?'parcela de um valor total':'valor mensal'}; ${x.count==null?'participantes não registrados':nf(x.count)+' participante(s)'}; ${x.quotas==null?'cotas não registradas':nf(x.quotas)+' cota(s)'}`)).join(''):row('Sem despesas extraordinárias cadastradas',brl(0)))}
 ${table('6. Total mensal do condomínio',totalRows+row('TOTAL DA COMPETÊNCIA',brl(r.totals.monthly),'Consulte o investimento à parte em Energia solar.'))}
 ${invoice&&reading?table('7. Como meu consumo é calculado',row('Meu medidor de energia: anterior → atual',`${value(reading.energy_prev)} → ${value(reading.energy_curr)}`)+row('Meu consumo de energia',delta(reading.energy_prev,reading.energy_curr)==null?'Leituras incompletas':`${nf(delta(reading.energy_prev,reading.energy_curr))} kWh`,'Leitura atual menos leitura anterior.')+row('Minha energia',brl(ownAmount('energy')),rawDetail('energy'))+row('Meu hidrômetro: anterior → atual',`${leituraAgua(reading.water_prev,w.confirmed?w.divisor:null)} → ${leituraAgua(reading.water_curr,w.confirmed?w.divisor:null)}`)+row('Meu consumo de água',delta(reading.water_prev,reading.water_curr)==null?'Leituras incompletas':volumeAgua(delta(reading.water_prev,reading.water_curr),w.confirmed?w.divisor:null),`${nf(w.divisor)} unidades brutas = 1 m³. Custo: consumo × valor unitário da água.`)+row('Minha água',brl(ownAmount('water')),rawDetail('water'))):''}
 ${invoice?table('8. Minha cobrança nesta competência',ownItems.map(i=>row(i.label,brl(i.amount),detalheLeitura(i))).join('')+row('Meu total do mês',brl(invoice?.current_amount))):''}
 <div class="actions no-print"><button class="btn primary" data-action="printreport">Imprimir / salvar explicação em PDF</button></div></article>`;
}
