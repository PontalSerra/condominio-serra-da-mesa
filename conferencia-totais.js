import {metrosCubicos} from './agua.js';
/* Conferência administrativa: usa os valores do cálculo ou do fechamento preservado.
 * A separação interna de água/energia não altera rubricas nem faturas. */
import {allocate, calculate, cents, money} from './finance.js';
import {monthlyReport} from './transparencia.js';

export const CHECK_REPORTS = {
  reconciliation: 'Conferência dos totais — apurado × distribuído',
  energycheck: 'Energia e iluminação — consumos e totais',
  watercheck: 'Água — rateio da bomba, incluindo o caseiro',
  caretakercheck: 'Caseiro — despesas e repasse aos participantes',
};
const sum = values => money(values.reduce((n, v) => n + Number(v || 0), 0));
const itemAmount = (row, code) => sum(row.items.filter(i => i.code === code).map(i => i.amount));
const numeric = value => value !== null && value !== undefined && Number.isFinite(Number(value));
const delta = (a, b) => numeric(a) && numeric(b) ? Number(b) - Number(a) : null;
const check = (expected, assigned) => expected === null || assigned === null ? 'Não registrado' : cents(expected) === cents(assigned) ? 'Sem diferença aritmética' : 'DIVERGÊNCIA';
const controls = (title, entries) => {
  const rows = entries.map(([label, expected, assigned]) => [label, expected, assigned, expected === null || assigned === null ? null : money(assigned - expected), check(expected, assigned)]);
  return {title, headers:['Componente', 'Apurado (R$)', 'Distribuído / lançado (R$)', 'Diferença (R$)', 'Conferência'], moneyColumns:[1,2,3], rows};
};
const totalize = (section, columns) => {
  section.totalRow = section.headers.map((_, i) => i === 0 ? 'TOTAL' : columns.includes(i) ? section.rows.some(r => r[i] === null) ? null : (section.moneyColumns || []).includes(i) ? sum(section.rows.map(r => r[i])) : Number(section.rows.reduce((n,r) => n+Number(r[i] || 0),0).toFixed(10)) : '');
  return section;
};

export function checkReport(data, kind, ym, today) {
  const report = {title:CHECK_REPORTS[kind],period:ym,privacy:'Administrativo privado',notes:[],headers:['Componente','Apurado (R$)','Distribuído / lançado (R$)','Diferença (R$)','Conferência'],rows:[],moneyColumns:[1,2,3],sections:[]};
  const p = (data.periods || []).find(p => p.id === ym);
  if (!p) { report.notes.push('Sem competência cadastrada para este mês.'); return report; }
  const closed = p.status === 'closed';
  const c = closed ? null : calculate(data,p);
  const snapshot = closed ? p.financial_snapshot?.transparency : monthlyReport(p,c);
  report.notes.push(closed ? 'MÊS ENCERRADO — valores e leituras preservados na emissão; não recalculados com o cadastro atual.' : 'PRÉVIA — cálculo do rascunho atual, sem emissão de faturas.');
  report.notes.push('Posição da conferência: '+today+'. Totais da competência sem débitos anteriores ou pagamentos. Ausência de diferença aritmética não confirma a correção das leituras ou dos critérios de cobrança.');
  if (!snapshot) { report.notes.push('Memória do fechamento não registrada. Não é possível reconstruir os rateios históricos com segurança.'); report.blocked=true; return report; }
  if (c?.errors.length) report.notes.push('PENDÊNCIAS — '+c.errors.join(' '));
  const targets = closed ? (data.invoices || []).filter(i => i.period_id === ym).map(i => ({
    ownerId:i.owner_id,name:i.snapshot?.owner_name || (data.owners || []).find(o => o.id === i.owner_id)?.name || 'Cadastro histórico',
    lots:(i.snapshot?.lot_numbers || []).join(' / '),items:i.items || [],total:Number(i.current_amount),
    reading:i.snapshot?.readings || {},groups:i.snapshot?.allocation_rules || {},
  })) : c.result.filter(r => r.lots.length || r.total > 0).map(r => ({
    ownerId:r.owner.id,name:r.owner.name,lots:r.lots.map(l => l.number).join(' / '),items:r.items,total:r.total,reading:r.row,
    groups:Object.fromEntries(Object.entries(c.allocationGroups).map(([key,g]) => [key,{weight:g.weights[r.owner.id] || 0}])),
  }));
  targets.sort((a,b) => a.name.localeCompare(b.name,'pt-BR') || a.ownerId.localeCompare(b.ownerId));
  const amount = code => sum(targets.map(row => itemAmount(row,code)));
  if(snapshot.manual_billing?.consolidated_columns){
    const columns={
      reconciliation:[['energy','Energia dos ranchos'],['water','Água'],['fee','Taxa de condomínio'],['lighting','Iluminação pública, energia e água do caseiro'],['provision13','13º salário e férias'],['sheetRounding','Arredondamento da planilha']],
      energycheck:[['energy','Energia dos ranchos'],['lighting','Iluminação pública, energia e água do caseiro']],
      watercheck:[['water','Água'],['lighting','Iluminação pública, energia e água do caseiro']],
      caretakercheck:[['lighting','Iluminação pública, energia e água do caseiro'],['provision13','13º salário e férias']],
    }[kind];
    if(kind==='reconciliation'){
      for(const [code,label] of [['rounding_previous','Centavos da fatura anterior'],['rounding_deferred','Centavos para a próxima fatura']])
       if(amount(code)||snapshot.totals[code])columns.push([code,label]);
    }
    const summary=controls(report.title,columns.map(([code,label])=>[label,snapshot.totals[code]??0,amount(code)]));
    Object.assign(report,summary);
    report.notes.push('As rubricas agrupadas seguem a planilha da competência.');
    if(kind==='reconciliation'){
      const billed=sum(targets.map(row=>row.total));
      report.totalRow=['TOTAL DA COMPETÊNCIA',snapshot.totals.monthly,billed,money(billed-snapshot.totals.monthly),check(snapshot.totals.monthly,billed)];
      report.sections.push(controls('Conferência adicional das rubricas individuais', [['Soma das rubricas × totais individuais',billed,sum(targets.flatMap(r=>r.items.map(i=>i.amount)))]]));
    }
    return report;
  }
  const {energy:e, water:w, caretaker:k, groups:g} = snapshot;
  if (!numeric(k.water_previous) || !numeric(k.water_current)) report.notes.push('ÁGUA DO CASEIRO — leituras não registradas por completo. O valor calculado como zero não confirma ausência de consumo. Confira antes do fechamento.');
  const expected = value => numeric(value) ? Number(value) : null;
  const expenseCodes = [...new Set(targets.flatMap(row => row.items).filter(i => i.code?.startsWith('expense:')).map(i => i.code))];
  const extras = sum(expenseCodes.map(code => amount(code)));
  const entries = [
    ['Energia dos ranchos', expected(e.individual_cost), amount('energy')],
    ['Água dos ranchos (sem a parcela do caseiro)', money(e.pump_cost-k.water_cost), amount('water')],
    ['Iluminação e áreas comuns', expected(e.lighting_cost), amount('lighting')],
    ['Taxas ordinárias', expected(snapshot.totals.fee), amount('fee')],
    ['Salário cobrado separadamente', k.salary_in_fee ? 0 : expected(k.salary), amount('salary')],
    ['Energia e água do caseiro — repasse conjunto', expected(k.utilities), amount('caretakerUtilities')],
    ['Provisão de 13º', expected(k.provisions.thirteenth), amount('provision13')],
    ['Provisão de férias + 1/3', expected(k.provisions.vacation), amount('vacation')],
    ['Despesas extraordinárias cadastradas', sum(snapshot.expenses.map(x => x.amount)), extras],
    ['Extra do período', expected(g.extra?.amount), amount('legacyExtra')],
    ['Solar mensal legado', expected(snapshot.totals.solar), amount('solar')],
  ];
  const roundingCodes={rounding_previous:'Centavos da fatura anterior',rounding_deferred:'Centavos para a próxima fatura',rounding_discount:'Desconto do arredondamento anterior',rounding:'Arredondamento do mês',rounding_carry:'Crédito de arredondamento a utilizar'};
  for(const [code,label] of Object.entries(roundingCodes)){
    if(amount(code)||snapshot.totals[code])entries.push([label,expected(snapshot.totals[code]),amount(code)]);
  }
  const known = new Set(['energy','water','lighting','fee','salary','caretakerUtilities','provision13','vacation','legacyExtra','solar',...Object.keys(roundingCodes),...expenseCodes]);
  const other = sum(targets.flatMap(r => r.items).filter(i => !known.has(i.code)).map(i => i.amount));
  if (other) entries.push(['Outras rubricas históricas — conferir origem',expected(snapshot.totals.other),other]);
  const summary = controls('Totais por despesa — sem duplicar os repasses internos',entries);
  summary.totalRow = ['TOTAL DA COMPETÊNCIA',snapshot.totals.monthly,sum(targets.map(r => r.total)),money(sum(targets.map(r => r.total))-snapshot.totals.monthly),check(snapshot.totals.monthly,sum(targets.map(r => r.total)))];
  const ledgerTotal = sum(targets.flatMap(r => r.items).map(i => i.amount));
  const ledgerCheck = controls('Conferência adicional das rubricas individuais', [['Soma das rubricas × totais individuais',sum(targets.map(r => r.total)),ledgerTotal]]);
  if (kind === 'reconciliation') {
    Object.assign(report,summary,{title:CHECK_REPORTS[kind]});
    report.notes.push('Água e energia do caseiro aparecem uma única vez no total mensal, na rubrica de repasse conjunto. A distribuição da bomba e a decomposição do caseiro são conferências internas, não novas cobranças. Taxas ordinárias são comparadas à memória do mês; a comparação com a regra geral está em Conferir cálculos, do Conselho Fiscal.');
  }

  const energyRows = targets.map(row => [row.name,row.lots,row.reading.energy_prev ?? null,row.reading.energy_curr ?? null,delta(row.reading.energy_prev,row.reading.energy_curr),itemAmount(row,'energy')]);
  const energyDetail = totalize({title:'Medidores dos ranchos',headers:['Responsável','Lotes','Leitura anterior','Leitura atual','Consumo (kWh)','Energia individual (R$)'],moneyColumns:[5],rows:energyRows},[4,5]);
  const energyControls = controls('Conta geral e seus componentes',[
    ['Energia dos ranchos',e.individual_cost,amount('energy')],
    ['Bomba incluída no geral',e.pump_inside ? e.pump_cost : 0,e.pump_inside ? e.pump_cost : 0],
    ['Energia da casa do caseiro',k.energy_cost,k.energy_cost],
    ['Iluminação e áreas comuns',e.lighting_cost,amount('lighting')],
  ]);
  const components = sum([amount('energy'),k.energy_cost,amount('lighting'),e.pump_inside ? e.pump_cost : 0]);
  energyControls.totalRow = ['TOTAL DA CONTA GERAL',e.invoice,components,money(components-e.invoice),check(e.invoice,components)];
  energyControls.notes = ['Bomba e energia do caseiro são componentes físicos da conta. Seu repasse aos moradores é verificado nos relatórios de água e caseiro.'];
  const lighting = {title:'Como foi apurada a iluminação',headers:['Descrição','Consumo (kWh)','Valor (R$)'],moneyColumns:[2],rows:[
    ['Medidor geral: '+e.previous+' → '+e.current,e.kwh,e.invoice],
    ['Menos: soma dos ranchos',e.individual_kwh,e.individual_cost],
    ['Menos: casa do caseiro',k.energy_kwh,k.energy_cost],
    ['Menos: bomba, se incluída no geral',e.pump_inside ? e.pump_kwh : 0,e.pump_inside ? e.pump_cost : 0],
    ['RESIDUAL ATRIBUÍDO À ILUMINAÇÃO',e.lighting_kwh,e.lighting_cost],
  ],notes:['Tarifa utilizada: R$ '+Number(e.rate).toLocaleString('pt-BR',{maximumFractionDigits:10})+' por kWh. O residual também pode conter perdas, leituras de datas diferentes ou consumo não identificado.']};
  const lightingShares = totalize({title:'Iluminação distribuída por responsável',headers:['Responsável','Lotes','Cotas','Parcela de iluminação (R$)'],moneyColumns:[3],rows:targets.map(row => [row.name,row.lots,row.groups.lighting?.weight ?? null,itemAmount(row,'lighting')])},[2,3]);
  if (kind === 'energycheck') {
    Object.assign(report,energyControls,{title:CHECK_REPORTS[kind],notes:report.notes});
    report.sections.push(energyDetail,lighting,lightingShares);
    report.notes.push(...energyControls.notes);
  }

  const waterRows = targets.map(row => {
    const raw = delta(row.reading.water_prev,row.reading.water_curr), volume = raw === null || !(w.divisor>0) ? null : raw/w.divisor;
    return [row.name,row.lots,row.reading.water_prev ?? null,row.reading.water_curr ?? null,raw,volume === null || !(w.total>0) ? null : volume/w.total*100,itemAmount(row,'water')];
  });
  waterRows.push(['CASA DO CASEIRO','Uso coletivo',k.water_previous ?? null,k.water_current ?? null,delta(k.water_previous,k.water_current),w.total>0 ? k.water_m3/w.total*100 : null,k.water_cost]);
  for(const row of waterRows)row.push(...row.slice(2,5).map(v=>metrosCubicos(v,w.confirmed?w.divisor:null)));
  const waterDetail = totalize({title:'1. Custo da bomba dividido por todos os hidrômetros, incluindo o caseiro',headers:['Unidade','Lotes','Leitura anterior','Leitura atual','Consumo (diferença das leituras)','Participação (%)','Água atribuída (R$)','Anterior (m³)','Atual (m³)','Consumo (m³)'],moneyColumns:[6],rows:waterRows},[4,5,6,9]);
  waterDetail.notes = ['Parcela = custo da bomba × consumo da unidade ÷ soma dos consumos, incluindo a casa do caseiro. Todas as leituras devem estar na mesma escala. Converter todas por um mesmo fator não muda a proporção. As leituras ausentes aparecem como —.'];
  const waterControl = controls('Conciliação do custo da bomba',[
    ['Água dos ranchos',money(e.pump_cost-k.water_cost),amount('water')],
    ['Água atribuída ao caseiro — transferida ao grupo caseiro',k.water_cost,k.water_cost],
  ]);
  const assignedWater = sum([amount('water'),k.water_cost]);
  waterControl.totalRow = ['TOTAL DA BOMBA',e.pump_cost,assignedWater,money(assignedWater-e.pump_cost),check(e.pump_cost,assignedWater)];

  // A rubrica emitida é conjunta. Reconstituir as duas parcelas com as cotas
  // registradas e explicitar os centavos residuais, sem alterar a cobrança.
  const weights = Object.fromEntries(targets.map(row => [row.ownerId,Number(row.groups.caretaker?.weight || 0)]));
  const completeWeights = targets.every(row => numeric(row.groups.caretaker?.weight));
  const waterShares = completeWeights ? allocate(k.water_cost,weights) : {};
  const energyShares = completeWeights ? allocate(k.energy_cost,weights) : {};
  const splitRows = targets.map(row => {
    const water = waterShares[row.ownerId] ?? null,energy = energyShares[row.ownerId] ?? null,charged = itemAmount(row,'caretakerUtilities');
    return [row.name,row.lots,row.groups.caretaker?.weight ?? null,water,energy,water===null||energy===null ? null : money(charged-water-energy),charged];
  });
  const split = totalize({title:'2. Repasse da água e da energia do caseiro aos participantes',headers:['Responsável','Lotes','Cotas caseiro','Água caseiro — memória (R$)','Energia caseiro — memória (R$)','Ajuste conjunto de centavos (R$)','Rubrica conjunta distribuída (R$)'],moneyColumns:[3,4,5,6],rows:splitRows},[2,3,4,5,6]);
  if (!completeWeights) {split.totalRow[3]=null;split.totalRow[4]=null;split.totalRow[5]=null;}
  split.notes = ['A cobrança existente reúne energia e água do caseiro. As duas colunas de memória demonstram cada despesa pelas cotas do grupo; a coluna de ajuste preserva exatamente a rubrica conjunta. Não são cobranças adicionais. O total de ajuste deve ser zero; diferenças não nulas exigem conferência.'];
  if (!completeWeights) split.notes.push('Cotas não registradas em todas as faturas: a decomposição histórica não pode ser confirmada.');
  const caseControl = controls('Conciliação das despesas do caseiro',[
    ['Energia e água — rubrica efetivamente distribuída',k.utilities,amount('caretakerUtilities')],
    ['Salário separado (zero se incluído na taxa)',k.salary_in_fee?0:k.salary,amount('salary')],
    ['Reserva de 13º',k.provisions.thirteenth,amount('provision13')],
    ['Reserva de férias + 1/3',k.provisions.vacation,amount('vacation')],
  ]);
  const expectedCase = sum([k.utilities,k.salary_in_fee?0:k.salary,k.provisions.total]);
  const assignedCase = sum(['caretakerUtilities','salary','provision13','vacation'].map(amount));
  caseControl.totalRow = ['TOTAL CASEIRO + PROVISÕES (sem repetir água/energia)',expectedCase,assignedCase,money(assignedCase-expectedCase),check(expectedCase,assignedCase)];
  caseControl.notes = ['A composição da água e da energia é detalhada na tabela de repasse, sem somar essas despesas novamente. '+(k.salary_in_fee?'O salário já está incluído nas taxas ordinárias; não se adiciona outra cobrança salarial.':'O salário é cobrado separadamente.')];
  if (kind === 'watercheck') {
    Object.assign(report,waterControl,{title:CHECK_REPORTS[kind]});report.sections.push(waterDetail,split,caseControl);
  }
  if (kind === 'caretakercheck') {
    Object.assign(report,caseControl,{title:CHECK_REPORTS[kind],notes:report.notes});report.notes.push(...caseControl.notes);report.sections.push(waterDetail,split);
  }
  if (kind === 'reconciliation') report.sections.push(ledgerCheck,waterControl,caseControl);
  return report;
}
