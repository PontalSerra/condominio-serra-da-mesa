import test from 'node:test';import assert from 'node:assert/strict';import * as XLSX from 'xlsx';
import {calculate} from '../finance.js';import {monthlyReport,reportHtml} from '../transparencia.js';import {adminReport,adminReportHtml,reportCSV,reportWorkbook,REPORTS} from '../relatorios.js';
const ownerA={id:'a',name:'EXEMPLO A',opening_balance:100,opening_balance_reviewed:true},ownerB={id:'b',name:'EXEMPLO B',opening_balance:0,opening_balance_reviewed:true};
const p={id:'2026-11',status:'draft',due_date:'2026-12-10',energy_rate:1,general_prev:0,general_curr:180,general_invoice:180,pump_prev:0,pump_curr:30,pump_invoice:0,pump_inside_general:true,caretaker:900,caretaker_salary_in_fee:true,caretaker_energy_prev:0,caretaker_energy_curr:10,caretaker_water_prev:0,caretaker_water_curr:1,water_divisor:1,water_unit_confirmed:true,solar_per_lot:0,extra_amount:0,lighting:0,provision:0};
const data=()=>({owners:[ownerA,ownerB],lots:[{id:'l1',number:'1',owner_id:'a',built:true},{id:'l2',number:'2',owner_id:'b',built:true}],periods:[p],meter_readings:[{period_id:p.id,owner_id:'a',energy_prev:0,energy_curr:60,water_prev:0,water_curr:2},{period_id:p.id,owner_id:'b',energy_prev:0,energy_curr:40,water_prev:0,water_curr:3}],allocation_rules:[],fee_rules:[],financial_links:[],invoices:[],payments:[],expenses:[],solar_participants:[],solar_transactions:[],employee_payouts:[]});
const ui={h:s=>String(s??'').replaceAll('<','&lt;'),brl:n=>'R$ '+Number(n||0).toFixed(2),nf:n=>String(n),fmtDate:s=>s||'Não informado',labelMonth:s=>s};
test('demonstrativo concilia geral, bomba, caseiro e total sem dados pessoais',()=>{const d=data(),c=calculate(d,p),r=monthlyReport(p,c);assert.deepEqual(c.errors,[]);assert.equal(r.energy.kwh,180);assert.equal(r.energy.lighting_kwh,40);assert.equal(r.water.total,6);assert.equal(r.caretaker.energy_cost,10);assert.equal(r.caretaker.water_cost,5);assert.equal(r.caretaker.provisions.total,175);assert.equal(r.groups.caretaker.count,2);assert.equal(r.groups.provision.quotas,2);assert.equal(r.totals.monthly,505);assert.ok(!JSON.stringify(r).includes('EXEMPLO A'));assert.ok(!JSON.stringify(r).includes('owner_id'));});
test('explicação individual contém fração da pessoa e conserva salário incluído',()=>{const c=calculate(data(),p),r=monthlyReport(p,c),person=c.result.find(r=>r.owner.id==='a'),invoice={items:person.items,current_amount:person.total,snapshot:{allocation_rules:{caretaker:{weight:1},lighting:{weight:1},provision:{weight:1},extra:{weight:1}}}};const html=reportHtml(r,invoice,ui);assert.match(html,/Já incluído nas taxas ordinárias/);assert.match(html,/1 \/ 2/);assert.match(html,/Minha cobrança nesta competência/);const collective=reportHtml(r,null,ui);assert.ok(!collective.includes('Minha cobrança nesta competência'));assert.ok(!collective.includes('Minhas cotas / total'));});
test('relatórios distinguem pagamentos por data, dívidas a vencer e créditos',()=>{const d=data();d.invoices=[{id:'i',owner_id:'a',period_id:'2026-11',due_date:'2026-12-10',issued_at:'2026-11-24T12:00:00Z',current_amount:200,items:[]}];d.payments=[{id:'pay',owner_id:'a',paid_at:'2026-11-24',amount:80,method:'pix'},{id:'future',owner_id:'a',paid_at:'2027-01-01',amount:1000,method:'pix'}];const r=adminReport(d,'overdue','2026-11','2026-11-24');assert.equal(r.rows[0][5],220);assert.equal(r.rows[0][6],20);assert.equal(r.rows[0][7],200);assert.equal(adminReport(d,'receipts','2026-11','2026-11-24').rows.length,1);d.payments[0].amount=400;const credit=adminReport(d,'billing','2026-11','2026-11-24');assert.equal(credit.rows[0][5],-100);assert.equal(credit.rows[0][6],0);assert.equal(credit.rows[0][7],0);});
test('resumo coletivo bloqueia saldo pendente sem listar devedores',()=>{const d=data();d.owners=[{...ownerA,opening_balance_reviewed:false}];const r=adminReport(d,'collective','2026-11','2026-11-24');assert.equal(r.blocked,true);assert.equal(r.rows.length,0);assert.ok(!JSON.stringify(r).includes('EXEMPLO A'));});
test('extrato individual isola responsável e não inventa quitação',()=>{const d=data();d.payments=[{id:'p',owner_id:'a',paid_at:'2026-11-01',amount:20,method:'pix',reference:'Parcial'},{id:'other',owner_id:'b',paid_at:'2026-11-01',amount:999,method:'pix'}];const r=adminReport(d,'statement','2026-11','2026-11-24','a');assert.equal(r.rows.length,2);assert.equal(r.rows[1][4],80);assert.ok(!JSON.stringify(r).includes('999'));assert.match(r.notes[1],/não se presume quitação/);});
test('todos os relatórios aceitam mês sem lançamentos e CSV neutraliza fórmulas',()=>{for(const k of Object.keys(REPORTS)){const r=adminReport(data(),k,'2027-01','2026-11-24','a');assert.ok(Array.isArray(r.rows));assert.ok(r.headers.length);}const csv=reportCSV({title:'Teste',period:'2026-11',privacy:'Privado',notes:[],headers:['Nome','Valor'],rows:[['=HYPERLINK("x")',-1]]});assert.match(csv,/'=HYPERLINK/);assert.match(csv,/"-1"/);});
test('extras explicam destinatários e divisão sem expor a lista nominal',()=>{const d=data();d.expenses=[{id:'e',title:'Conserto da porteira',amount:100,start_period:'2026-11',end_period:'2026-11',scope:'selected',target_owner_ids:['a'],mode:'monthly'}];const c=calculate(d,p),r=monthlyReport(p,c);assert.equal(r.expenses[0].count,1);assert.equal(r.expenses[0].quotas,1);assert.equal(r.expenses[0].amount,100);assert.ok(!JSON.stringify(r.expenses).includes('target_owner_ids'));assert.match(c.result.find(x=>x.owner.id==='a').items.find(i=>i.code==='expense:e').detail,/1 de 1 cota/);});
test('extrato considera emissão após meia-noite UTC ainda no dia de Brasília',()=>{const d=data();d.invoices=[{id:'i',owner_id:'a',period_id:'2026-11',issued_at:'2026-11-25T01:00:00Z',current_amount:50,items:[]}];const r=adminReport(d,'statement','2026-11','2026-11-24','a');assert.equal(r.rows.length,2);assert.equal(r.rows[1][0],'2026-11-24');assert.equal(r.rows[1][4],150);});

test('planilha geral detalha rubricas e totaliza sem multiplicar titular com dois lotes',()=>{const d=data();d.lots.push({id:'l3',number:'3',owner_id:'a',built:false});const r=adminReport(d,'worksheet','2026-11','2026-11-24');assert.equal(r.rows.length,2);assert.equal(r.rows[0][1],'1 / 3');assert.ok(r.headers.includes('Energia (R$)'));assert.ok(r.headers.includes('Férias + 1/3 (R$)'));const index=r.headers.indexOf('Total do mês (R$)');assert.equal(r.totalRow[index],540);assert.equal(r.rows[0].slice(2,index).reduce((s,x)=>s+x,0),r.rows[0][index]);assert.match(r.notes[0],/PRÉVIA/);});
test('Excel exporta todos os relatórios como números e conserva texto sem executar fórmula',()=>{const d=data();d.owners=[{...ownerA,name:'=NOME'},ownerB];for(const kind of Object.keys(REPORTS)){const r=adminReport(d,kind,'2026-11','2026-11-24','a');if(r.blocked)continue;const book=reportWorkbook(r,XLSX),bytes=XLSX.write(book,{bookType:'xlsx',type:'buffer'}),loaded=XLSX.read(bytes,{type:'buffer'}),sheet=loaded.Sheets.Relatorio;assert.ok(sheet);const cells=Object.entries(sheet).filter(([k])=>!k.startsWith('!')).map(([,cell])=>cell);assert.ok(!cells.some(cell=>cell.f));if(kind==='worksheet'){assert.ok(cells.some(cell=>cell.t==='n'&&cell.v===505));assert.ok(cells.some(cell=>cell.t==='s'&&cell.v==='=NOME'));assert.ok(sheet['!autofilter']);}}});

test('explicação detalhada usa leituras próprias, fórmulas e rótulo provisório sem exibir outra família',()=>{
 const d=data(),c=calculate(d,p),report=monthlyReport(p,c),r=c.result.find(x=>x.owner.id==='a'),reading=d.meter_readings[0],invoice={items:r.items,current_amount:r.total,snapshot:{readings:reading,allocation_rules:{caretaker:{weight:1},lighting:{weight:1},provision:{weight:1},extra:{weight:1}}}};
 const html=reportHtml({...report,pending:['Conferência pendente.'],published_at:'2026-11-24'},invoice,ui);
 for(const text of ['EXPLICAÇÃO PROVISÓRIA','Não é fatura','Como meu consumo é calculado','Meu medidor de energia','60 kWh','Meu consumo de água','2 m³','1 / 2','Conferência pendente.','disponibilizada em'])assert.ok(html.includes(text),text);
 assert.ok(!html.includes(ownerB.name));assert.equal(r.items.reduce((sum,i)=>sum+i.amount,0),r.total);
 const final=reportHtml({...report,status:'closed',closed_at:'2026-11-24'},invoice,ui);assert.ok(final.includes('Valores preservados no fechamento'));assert.ok(!final.includes('EXPLICAÇÃO PROVISÓRIA'));
});

test('planilha geral usa PG na coluna existente e considera só a quitação da competência',()=>{
 const period='2026-10',old='2026-09',d={owners:[{id:'a',name:'Exemplo A',opening_balance:0},{id:'b',name:'Exemplo B',opening_balance:0}],
  periods:[{id:period,status:'closed'}],lots:[],
  invoices:[{id:'a1',owner_id:'a',period_id:old,current_amount:20,items:[]},{id:'a2',owner_id:'a',period_id:period,current_amount:75,items:[{code:'energy',amount:30}]},{id:'b1',owner_id:'b',period_id:period,current_amount:75,items:[{code:'energy',amount:20}]}],
  payments:[{id:'a-pg',owner_id:'a',debt_targets:['a2'],paid_at:'2026-11-19',amount:75},{id:'b-pg',owner_id:'b',paid_at:'2026-11-19',amount:50}]};
 const report=adminReport(d,'worksheet',period,'2026-11-30');
 assert.equal(report.headers.at(-1),'Conferência');
 assert.ok(report.rows.every(row=>row.length===report.headers.length));
 assert.equal(report.rows[0].at(-1),'PG · Quitada');
 assert.equal(report.rows[0].at(-2),20);
 assert.equal(report.rows[1].at(-1),'Pagamento parcial');
 assert.equal(report.totalRow[2],50);
 assert.match(reportCSV(report),/PG · Quitada/);
 d.payment_adjustments=[{id:'cancel-a',payment_id:'a-pg',owner_id:'a',effective_on:'2026-11-29',amount:75,kind:'cancellation'}];
 assert.equal(adminReport(d,'worksheet',period,'2026-11-30').rows[0].at(-1),'Em aberto');
});

test('planilha resumida usa mês de competência, totaliza rateios e mostra quitação da competência',()=>{
 const d=data();d.periods=[{...p,status:'closed',due_date:'2026-12-20'}];
 d.invoices=[{id:'i',owner_id:'a',period_id:p.id,current_amount:120,items:[{code:'water',amount:10},{code:'energy',amount:20},{code:'fee',amount:75}]}];
 d.payments=[{id:'pg',owner_id:'a',paid_at:'2026-12-01',amount:100,debt_targets:['i']}];
 const report=adminReport(d,'worksheetCompact',p.id,'2026-12-02');
 assert.equal(report.title,'Novembro de 2026');
 assert.ok(report.notes.includes('Vencimento em 20/12/2026.'));
 assert.deepEqual(report.rows[0].slice(2),[10,20,75,15,120,'Parcial']);
 assert.deepEqual(report.totalRow.slice(2),[10,20,75,15,120,'']);
});

test('fechamento no celular usa os lotes da fatura e as baixas da própria competência',()=>{
 const d=data();
 d.periods=[{...p,status:'closed'}];
 const invoice={id:'i',owner_id:'a',period_id:p.id,current_amount:120,items:[{code:'energy',amount:20},{code:'water',amount:10},{code:'fee',amount:75}],snapshot:{lot_numbers:['9-A','9-B']}};
 d.invoices=[invoice,{...invoice,id:'j',owner_id:'b',snapshot:{lot_numbers:['18-A']}}];
 d.payments=[{id:'pg',owner_id:'a',paid_at:'2026-12-01',amount:120,debt_targets:['i']},{id:'part',owner_id:'b',paid_at:'2026-12-02',amount:30,debt_targets:['j']}];
 const report=adminReport(d,'worksheetMobile',p.id,'2026-12-04');
 assert.deepEqual(report.rows,[['9-A/9-B',20,10,75,15,120,'Paga'],['18-A',20,10,75,15,120,'Parcial']]);
 assert.deepEqual(report.totalRow,['Total',40,20,150,30,240,'']);
 const html=adminReportHtml(report,ui);
 assert.match(html,/data-closing-status="paid"/);
 assert.match(html,/data-closing-status="open"/);
 assert.doesNotMatch(html,/EXEMPLO A/);
 d.periods=[p];
 assert.equal(adminReport(d,'worksheetMobile',p.id,'2026-12-04').blocked,true);
 assert.equal(adminReport(d,'worksheetMobile',p.id,'2026-12-04').rows.length,0);
});

test('fechamento no celular usa rubricas e lotes preservados na planilha histórica',()=>{
 const d=data();
 d.historical_invoices=[{id:'hist',period_id:'2026-09',owner_id:'a',original_amount:120,remaining_amount:0,
  due_date:'2026-10-20',source_name:'09-PLANILHA SETEMBRO- 2026.xlsx',source_payload:{B:'18-A / 18-B'},
  items:[{code:'historical_C',amount:24},{code:'historical_D',amount:8},{code:'historical_H',amount:75}]}];
 const report=adminReport(d,'worksheetMobile','2026-09','2026-12-04');
 assert.equal(report.title,'Setembro de 2026');
 assert.deepEqual(report.rows,[['18-A/18-B',24,8,75,13,120,'Paga']]);
 assert.equal(adminReport(d,'worksheetMobile','2026-08','2026-12-04').rows.length,0);
});

test('recebimentos por competência incluem só a parcela aplicada às faturas do mês',()=>{
 const d=data();
 d.owners=[{...ownerA,opening_balance:0}];
 d.invoices=[
  {id:'oct',owner_id:'a',period_id:'2026-10',due_date:'2026-11-20',current_amount:100},
  {id:'nov',owner_id:'a',period_id:'2026-11',due_date:'2026-12-20',current_amount:90},
 ];
 d.payments=[
  {id:'split',owner_id:'a',paid_at:'2026-12-01',amount:150,debt_targets:['oct','nov']},
  {id:'later',owner_id:'a',paid_at:'2026-12-12',amount:40,debt_targets:['nov']},
 ];
 d.payment_adjustments=[{payment_id:'split',owner_id:'a',effective_on:'2026-12-02',amount:20}];
 const october=adminReport(d,'receiptsByPeriod','2026-10','2026-12-03');
 const november=adminReport(d,'receiptsByPeriod','2026-11','2026-12-03');
 assert.deepEqual(october.rows,[['EXEMPLO A','1','2026-12-01','2026-11-20',100,0]]);
 assert.deepEqual(november.rows,[['EXEMPLO A','1','2026-12-01','2026-12-20',30,60]]);
 assert.equal(october.totalRow[4],100);
 assert.equal(november.totalRow[4],30);
});

test('recebimento histórico vinculado é contado uma vez e líquido da devolução',()=>{
 const d=data();
 d.owners=[{...ownerA,opening_balance:0}];
 d.historical_invoices=[{id:'old',owner_id:'a',period_id:'2026-10',due_date:'2026-11-20',original_amount:100,remaining_amount:30}];
 d.payments=[{id:'old-payment',owner_id:'a',paid_at:'2026-11-10',amount:70}];
 d.historical_payment_links=[{payment_id:'old-payment',allocations:[{debt_id:'history:old',amount:70}]}];
 d.payment_adjustments=[{payment_id:'old-payment',owner_id:'a',effective_on:'2026-12-02',amount:15}];
 const report=adminReport(d,'receiptsByPeriod','2026-10','2026-12-03');
 assert.equal(report.rows.length,1);
 assert.equal(report.totalRow[4],55);
 assert.equal(report.rows[0][5],45);
});

test('planilha histórica mostra a competência da origem e preserva os abatimentos por identificador',()=>{
 const d=data();
 d.owners=[{...ownerA,opening_balance:0}];
 const invoice={id:'set',owner_id:'a',period_id:'2026-09',due_date:'2026-10-20',source_name:'09-PLANILHA SETEMBRO- 2026.xlsx',
  original_amount:100,remaining_amount:75,items:[{label:'Energia individual',amount:100}]};
 d.historical_invoices=[
  invoice,
  {...invoice,id:'out',period_id:'2026-10',due_date:'2026-11-20',source_name:'10-PLANILHA OUTUBRO- 2026.xlsx'},
  {...invoice,id:'ago',period_id:'2026-08',due_date:'2026-09-20',source_name:'08-PLANILHA AGOSTO- 2026.xlsx'},
 ];
 d.periods=[{id:'2026-10',status:'closed',due_date:'2026-11-20'}];
 d.invoices=[{id:'issued',owner_id:'a',period_id:'2026-10',current_amount:100,snapshot:{imported_debt_id:'out'}}];
 d.payments=[{id:'p',owner_id:'a',paid_at:'2026-10-02',amount:30,debt_targets:['history:set']}];
 const set=adminReport(d,'worksheet','2026-09','2026-11-01');
 assert.equal(set.title,'Setembro de 2026');
 assert.equal(set.rows.length,1);
 assert.deepEqual(set.rows[0].slice(2),[100,100,55,45,'Parcial']);
 assert.ok(set.notes.includes('Vencimento registrado em 20/10/2026.'));
 const august=adminReport(d,'worksheetCompact','2026-08','2026-11-01');
 assert.deepEqual(august.rows[0].slice(2),[100,25,75,'Parcial']);
 assert.equal(adminReport(d,'receiptsByPeriod','2026-09','2026-11-01').totalRow[4],30);
 assert.equal(adminReport(d,'receiptsByPeriod','2026-08','2026-11-01').totalRow[4],0);
 assert.equal(adminReport(d,'worksheetCompact','2026-10','2026-11-01').rows.length,1);
});

test('131 · demonstrativo coletivo, planilha e conferência exibem a entrada e a saída dos centavos',()=>{
 const d=data(),ym='2026-12',month={...p,id:ym,due_date:'2027-01-20'};
 d.periods=[month];d.roundMonthlyInvoices=true;d.meter_readings.forEach(m=>m.period_id=ym);
 d.invoices.push({id:'origem',period_id:'2026-11',owner_id:'a',current_amount:20.12,items:[]});
 d.invoice_deferrals=[{id:'origem',effective_on:'2026-12-13',amount:0.12}];
 const c=calculate(d,month),summary=monthlyReport(month,c);
 assert.equal(summary.totals.rounding_previous,0.12);
 assert.ok(summary.totals.rounding_deferred<0);
 const doc=reportHtml(summary,null,ui);
 const sheet=adminReport(d,'worksheet',ym,'2026-12-31'),check=adminReport(d,'reconciliation',ym,'2026-12-31');
 for(const label of ['Centavos da fatura anterior','Centavos para a próxima fatura']){
  assert.ok(doc.includes(label));
  assert.ok(sheet.headers.includes(label+' (R$)'));
  assert.ok(check.rows.some(row=>row[0]===label));
 }
});
