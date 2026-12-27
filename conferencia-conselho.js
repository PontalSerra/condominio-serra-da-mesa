import {leituraAgua} from './agua.js';
import {calculate, cents, financialLots, money, validNumber} from './finance.js';
import {adminReport} from './relatorios.js';
import {CATEGORIES, effectiveRule} from './rateios.js';

const groupsByItem = {
  lighting: 'lighting', salary: 'caretaker', caretakerUtilities: 'caretaker',
  provision13: 'provision', vacation: 'provision', legacyExtra: 'extra',
};
const periodLabel = value => value.split('-').reverse().join('/');
const monthBefore = ym => {
  const [year, month] = ym.split('-').map(Number);
  return month === 1 ? (year - 1) + '-12' : year + '-' + String(month - 1).padStart(2, '0');
};
const dayPattern = /^\d{4}-\d{2}-\d{2}$/;
const difference = (actual, expected) => cents(actual) !== cents(expected);
const amount = (row, code) => row.items.find(item => item.code === code)?.amount ?? 0;

function referenceOwners(data) {
  return data.owners.map(owner => {
    const lots = financialLots(data, owner.id);
    const monthlyFee = 35 * lots.length + (lots.some(lot => lot.built) ? 40 : 0);
    return {...owner, monthly_fee: monthlyFee};
  });
}

function feeContext(data, owner, lots, ym) {
  const allocation = effectiveRule(data.allocation_rules, owner.id, ym);
  const rule = data.fee_rules.filter(r => r.owner_id === owner.id && r.start_period <= ym && (!r.end_period || r.end_period >= ym))
    .sort((a,b) => b.start_period.localeCompare(a.start_period))[0];
  if (validNumber(allocation?.fee_override) && (!rule || allocation.start_period >= rule.start_period)) {
    return {label:'Taxa especial nas regras de rateio', reason:allocation.reason};
  }
  if (rule) return {label:'Taxa especial por vigência', reason:rule.reason};
  if (validNumber(owner.monthly_fee)) return {label:'Valor específico no cadastro do responsável'};
  if (lots.some(lot => validNumber(lot.monthly_fee))) return {label:'Valor específico no cadastro de um ou mais lotes'};
  return {label:'Confira o critério de cobrança por lote'};
}

function worksheetDifferences(actual, expected, ym) {
  const issues = [];
  const values = [];
  const compare = (posted, calculated, label, subject) => {
    const numeric = typeof posted === 'number' && Number.isFinite(posted);
    if (!numeric || difference(posted, calculated)) {
      values.push({subject, label, actual:numeric ? posted : null, expected:calculated});
    }
  };
  if (actual.period !== ym || !Array.isArray(actual.headers) || !Array.isArray(actual.rows) ||
      actual.headers.length !== expected.headers.length || expected.headers.some((label,i) => actual.headers[i] !== label)) {
    return {issues:['A competência ou as colunas da planilha enviada não permitem compará-la com a versão recalculada.'], values};
  }

  const ids = actual.audit?.ownerIds;
  if (ids && (!Array.isArray(ids) || ids.length !== actual.rows.length || new Set(ids).size !== ids.length)) {
    return {issues:['A identificação dos responsáveis na planilha enviada está incompleta ou repetida.'], values};
  }
  const rowKey = row => JSON.stringify(row.slice(0,2));
  const sent = new Map();
  for (const [index,row] of actual.rows.entries()) {
    if (!Array.isArray(row)) {
      issues.push('Há uma linha inválida na planilha enviada.');
      continue;
    }
    const key = ids ? ids[index] : rowKey(row);
    if (sent.has(key)) issues.push('A planilha contém mais de uma linha para '+row.slice(0,2).join(' · ')+'.');
    else sent.set(key,row);
  }

  const known = new Set();
  const repeatedExpected = new Set();
  expected.rows.forEach((row,index) => {
    const key = ids ? expected.audit.ownerIds[index] : rowKey(row);
    if (known.has(key)) repeatedExpected.add(key);
    known.add(key);
  });
  expected.rows.forEach((row,index) => {
    const subject = row.slice(0,2).filter(Boolean).join(' · Lote(s) ');
    const key = ids ? expected.audit.ownerIds[index] : rowKey(row);
    if (repeatedExpected.has(key)) {
      issues.push(subject+': há mais de um responsável com a mesma identificação na planilha antiga.');
      return;
    }
    const posted = sent.get(key);
    if (!posted) {
      issues.push(subject+': linha ausente na planilha enviada.');
      return;
    }
    if (posted[0] !== row[0] || posted[1] !== row[1]) issues.push(subject+': confira o nome e os lotes exibidos na linha enviada.');
    for (const column of expected.moneyColumns) compare(posted[column],row[column],expected.headers[column],subject);
  });
  for (const [key,row] of sent) if (!known.has(key)) issues.push(row.slice(0,2).join(' · ')+': linha sem responsável correspondente no recálculo.');
  for (const column of expected.moneyColumns) compare(actual.totalRow?.[column],expected.totalRow[column],expected.headers[column],'Total da planilha');
  return {issues:[...new Set(issues)],values};
}

function inputChecks(data, period, applied, asOf) {
  const notices = [...applied.errors];
  const ym = monthBefore(period.id);
  const priorPeriod = data.periods.find(p => p.id === ym);
  const priorReadings = new Map(data.meter_readings.filter(r => r.period_id === ym).map(r => [r.owner_id,r]));
  const continuity = (previous, current, label, water=false) => {
    if (validNumber(previous) && validNumber(current) && Number(previous) !== Number(current)) {
      notices.push(label+': a leitura anterior informada ('+(water?leituraAgua(current,period.water_unit_confirmed?period.water_divisor:null):current)+') difere da leitura final do mês anterior ('+(water?leituraAgua(previous,priorPeriod?.water_unit_confirmed?priorPeriod.water_divisor:null):previous)+'). Confira continuidade, troca de medidor ou ajuste.');
    }
  };
  for (const [key,label] of [['general','Medidor geral'],['pump','Bomba'],['caretaker_energy','Energia da casa do caseiro'],['caretaker_water','Água da casa do caseiro']]) {
    continuity(priorPeriod?.[key+'_curr'],period[key+'_prev'],label,key==='caretaker_water');
  }
  if (applied.energyKwh > 0 && Number(period.energy_rate) > 0 &&
      Math.abs((Number(period.energy_rate) - Number(period.general_invoice)/applied.energyKwh) * applied.energyKwh) > 0.010001) {
    notices.push('A tarifa informada difere da divisão da fatura pelo consumo geral. Confira a fatura e o critério adotado.');
  }
  if (Number(period.pump_invoice) > 0 && difference(period.pump_invoice, applied.pumpKwh * applied.rate)) {
    notices.push('A despesa informada para a bomba difere do consumo da bomba multiplicado pela tarifa. Confira a conta ou o critério registrado.');
  }
  if (applied.energyKwh <= 0 && Number(period.general_invoice) > 0) {
    notices.push('Há valor na fatura de energia do mês sem consumo geral positivo para conferir a tarifa.');
  }
  for (const r of applied.result) {
    const prior = priorReadings.get(r.owner.id);
    continuity(prior?.energy_curr,r.row.energy_prev,r.owner.name+' · Energia');
    continuity(prior?.water_curr,r.row.water_prev,r.owner.name+' · Água',true);
    if (r.missing) notices.push(r.owner.name+': faltam leituras necessárias à cobrança.');
  }
  const activeOwners = new Set(applied.result.filter(r => r.lots.length).map(r => r.owner.id));
  const names = new Map(data.owners.map(owner => [owner.id,owner.name]));
  const paymentKeys = new Set();
  for (const payment of data.payments.filter(p => p.paid_at <= asOf && activeOwners.has(p.owner_id))) {
    const key = JSON.stringify([payment.owner_id,payment.paid_at,cents(payment.amount)]);
    if (paymentKeys.has(key)) {
      notices.push(names.get(payment.owner_id)+': há pagamentos com data e valor iguais em '+periodLabel(payment.paid_at)+'. Compare os comprovantes para descartar duplicidade.');
    }
    paymentKeys.add(key);
  }
  const expenseKeys = new Set();
  for (const e of applied.expenses) {
    if (e.scope === 'selected' && (e.target_owner_ids || []).some(id => !activeOwners.has(id))) {
      notices.push(e.title+': há destinatário selecionado sem lote ativo na competência. Confira a deliberação do rateio.');
    }
    const key = JSON.stringify([e.title.trim().toLocaleLowerCase('pt-BR'),cents(e.amount),e.start_period,e.end_period,e.mode,e.scope,
      e.scope === 'selected' ? [...(e.target_owner_ids || [])].sort() : []]);
    if (expenseKeys.has(key)) notices.push(e.title+': há despesas com o mesmo título, valor, vigência e rateio. Confira se correspondem a cobranças diferentes.');
    expenseKeys.add(key);
  }
  for (const participant of data.solar_participants) {
    const linked = financialLots(data,participant.owner_id).filter(lot => participant.lot_ids?.includes(lot.id));
    if (linked.some(lot => !lot.built)) {
      notices.push((names.get(participant.owner_id) || 'Participação solar')+': confira a cota solar vinculada a lote vazio no cadastro.');
    }
  }
  return [...new Set(notices)];
}

export function buildCouncilAudit({period_id:ym, captured_on:capturedOn, worksheet, source}) {
  if (!source || !worksheet) throw Error('Reenvie a planilha para registrar os dados necessários à conferência.');
  const period = source.periods.find(p => p.id === ym);
  if (!period) throw Error('A versão enviada não contém os dados da competência.');
  const notes = Array.isArray(worksheet.notes) ? worksheet.notes : [];
  const notedDate = notes.find(n => typeof n === 'string' && n.includes('posição de '))?.match(/posição de (\d{4}-\d{2}-\d{2})/)?.[1];
  const asOf = dayPattern.test(worksheet.audit?.asOf || '') ? worksheet.audit.asOf : notedDate || capturedOn;
  const applied = calculate(source,period);
  const referencePeriod = applied.energyKwh > 0 ? {...period,energy_rate:0,pump_invoice:0} : {...period,pump_invoice:0};
  const standard = calculate({...source,owners:referenceOwners(source),fee_rules:[],allocation_rules:[]},referencePeriod);
  const baseline = new Map(standard.result.map(r => [r.owner.id,r]));
  const compared = worksheetDifferences(worksheet,adminReport(source,'worksheet',ym,asOf),ym);
  const inputs = inputChecks(source,period,applied,asOf);
  const reviewDay = capturedOn;
  if (asOf !== reviewDay) inputs.push('A data de corte dos pagamentos da planilha difere da data de envio. Confira quais pagamentos entram nessa versão.');
  const referenceOnly = standard.errors.filter(message => !applied.errors.includes(message));
  const owners = applied.result.filter(r => r.lots.length || r.total > 0 || baseline.get(r.owner.id)?.total > 0)
    .map(r => {
      const expected = baseline.get(r.owner.id);
      const rows = r.items.map(item => ({
        label:item.label, actual:item.amount, expected:amount(expected,item.code), detail:item.detail, context:'',
      }));
      for (const [index,item] of r.items.entries()) {
        if (!difference(rows[index].actual,rows[index].expected)) continue;
        if (item.code === 'fee') {
          const entry = feeContext(source,r.owner,r.lots,ym);
          const builtCount = r.lots.filter(l => l.built).length;
          const peers = applied.result.filter(peer => peer.owner.id !== r.owner.id && peer.lots.length === r.lots.length && peer.lots.filter(l => l.built).length === builtCount);
          const onStandard = peers.filter(peer => !difference(amount(peer,'fee'),amount(baseline.get(peer.owner.id),'fee'))).length;
          const reason = entry.reason?.trim();
          rows[index].context = entry.label+(reason ? ' · '+reason : ' · sem justificativa nesse registro')
            +(peers.length ? '. '+onStandard+' de '+peers.length+' outros cadastros com a mesma composição seguem o padrão.' : '.');
        }
        const group = applied.allocationGroups[groupsByItem[item.code]];
        if (!group) continue;
        const decision = group.decisions[r.owner.id];
        rows[index].context = decision?.mode !== 'auto' || decision?.shares !== 1
          ? 'Regra individual: '+(decision?.reason || 'confira a justificativa registrada')
          : 'O valor pode refletir regras de outros participantes do rateio.';
      }
      return {
        name:r.owner.name, lots:r.lots.map(l => l.number).join(' / '), rows,
        actual:r.total, expected:expected.total,
        differences:rows.filter(row => difference(row.actual,row.expected)).length,
      };
    }).sort((a,b) => b.differences-a.differences || a.name.localeCompare(b.name,'pt-BR'));
  const allocations = Object.entries(applied.allocationGroups).flatMap(([code,group]) =>
    applied.result.flatMap(r => {
      const recorded = group.decisions[r.owner.id];
      const expected = standard.allocationGroups[code].weights[r.owner.id];
      return group.weights[r.owner.id] !== expected ? [{
        name:r.owner.name, label:CATEGORIES[code], actual:group.weights[r.owner.id], expected,
        reason:recorded?.reason || 'Sem justificativa registrada',
      }] : [];
    })
  );
  return {
    period:ym, asOf, owners, allocations, compared, inputs, referenceOnly,
    provision:applied.provisions.total, salaryIncluded:period.caretaker_salary_in_fee === true,
    recordedTotal:money(owners.reduce((n,row) => n + cents(row.actual),0)/100),
    referenceTotal:money(owners.reduce((n,row) => n + cents(row.expected),0)/100),
  };
}

export function auditSummary({compared, inputs, owners, allocations, referenceOnly}) {
  return {
    issues: compared.issues.length + compared.values.length + inputs.length + referenceOnly.length,
    exceptions: owners.reduce((n, owner) => n + owner.differences, 0) + allocations.length,
  };
}

export function councilAuditHtml(audit,{h,brl}) {
  const {compared,inputs,owners,allocations,referenceOnly} = audit;
  const list = items => '<ul>'+items.map(item => '<li>'+h(item)+'</li>').join('')+'</ul>';
  const monetary = value => value === null ? 'Ausente ou inválido' : brl(value);
  const delta = row => row.actual === null ? '—' : brl(money((cents(row.actual)-cents(row.expected))/100));
  const valueRows = rows => rows.map(row => `<tr>
    <td>${h(row.subject || row.label)}${row.subject ? `<small>${h(row.label)}</small>` : ''}
      ${row.context ? `<small>${h(row.context)}</small>` : ''}${row.detail ? `<small>${h(row.detail)}</small>` : ''}</td>
    <td>${h(monetary(row.actual))}</td><td>${h(brl(row.expected))}</td><td>${h(delta(row))}</td>
  </tr>`).join('');
  const amounts = (rows,label,source,expected) => `<div class="table-wrap"><table>
    <thead><tr><th>${h(label)}</th><th>${h(source)}</th><th>${h(expected)}</th><th>Diferença</th></tr></thead>
    <tbody>${valueRows(rows)}</tbody></table></div>`;
  const anomalies = compared.issues.length+compared.values.length;
  const differencesCount = owners.reduce((n,row) => n+row.differences,0);
  return `<div class="council-audit">
    <p class="muted">Competência ${h(periodLabel(audit.period))}. Pagamentos na posição de ${h(audit.asOf.split('-').reverse().join('/'))}. Os apontamentos são para conferência do Conselho.</p>
    <div class="stats">
      <div class="metric"><small>Divergências da planilha</small><strong class="num">${anomalies}</strong></div>
      <div class="metric"><small>Diferenças por rubrica para a regra geral</small><strong class="num">${differencesCount}</strong></div>
      <div class="metric"><small>Pontos nos dados de origem</small><strong class="num">${inputs.length}</strong></div>
    </div>
    <h3>Planilha enviada × recálculo com as regras cadastradas</h3>
    ${compared.issues.length ? list(compared.issues) : ''}
    ${compared.values.length ? amounts(compared.values,'Responsável / rubrica','Na planilha','Recalculado') : ''}
    ${!anomalies ? '<p>As rubricas, somas e saldos da planilha conferem com as regras registradas no envio.</p>' : ''}
    <h3>Dados de origem a conferir</h3>
    ${inputs.length ? list(inputs) : '<p>Nenhum ponto adicional identificado nas verificações automáticas.</p>'}
    <h3>Recálculo pela regra geral</h3>
    <p>Taxa de R$ 75 pela primeira unidade construída e R$ 35 por lote adicional ou vazio. A tarifa de referência usa a fatura dividida pelo consumo geral. A bomba usa o consumo multiplicado pela tarifa. Caseiro, iluminação e provisões seguem um rateio por responsável elegível. A provisão gerencial do mês é ${h(brl(audit.provision))}. ${audit.salaryIncluded ? 'O cadastro informa que o salário já está incluído na taxa ordinária.' : 'O cadastro informa salário em rubrica separada.'} Despesas extras usam o critério registrado para cada despesa.</p>
    ${referenceOnly.length ? '<p class="note alert">O recálculo pela regra geral também apresentou os seguintes pontos.</p>'+list(referenceOnly) : ''}
    <p><strong>Total das cobranças do mês.</strong> Pelas regras cadastradas, ${h(brl(audit.recordedTotal))}. Pela regra geral, ${h(brl(audit.referenceTotal))}.</p>
    ${allocations.length ? `<details class="community-item"><summary>Diferenças no rateio registrado (${allocations.length})</summary>
      <div class="table-wrap"><table><thead><tr><th>Responsável / rateio</th><th>Cotas registradas</th><th>Cotas pela regra geral</th><th>Justificativa registrada</th></tr></thead>
      <tbody>${allocations.map(r => `<tr><td>${h(r.name)} · ${h(r.label)}</td><td>${h(r.actual)}</td><td>${h(r.expected)}</td><td>${h(r.reason)}</td></tr>`).join('')}</tbody></table></div>
    </details>` : ''}
    ${owners.map(owner => `<details class="community-item" ${owner.differences ? 'open' : ''}>
      <summary>${h(owner.name)}${owner.lots ? ' · Lote(s) '+h(owner.lots) : ''}${owner.differences ? ' · '+owner.differences+' diferença(s)' : ''}</summary>
      ${amounts([...owner.rows,{label:'Total do mês',actual:owner.actual,expected:owner.expected}],'Rubrica','Cadastrado','Regra geral')}
    </details>`).join('') || '<p>Sem cobranças na versão enviada.</p>'}
  </div>`;
}
