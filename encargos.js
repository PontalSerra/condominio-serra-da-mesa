// Encargos em centavos. As datas são civis de Brasília. Nenhum lançamento é alterado.
export const FIRST_PERIOD='2026-12', FIRST_DUE='2027-01-20';
const validMonth=s=>/^\d{4}-(0[1-9]|1[0-2])$/.test(s);
const validDate=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const days=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000;
const round=(n,d)=>n<0n?-round(-n,d):(n+d/2n)/d;
const scale=1000000000000n; // frações de centavo, antes do arredondamento de cada rubrica
const sumFees=s=>s.fine+s.interest+s.correction;

export function lateTerms(terms){
 if(!terms?.enabled)return null;
 if(terms.enabled!==true||![1,2].includes(terms.version)||!validDate(terms.today)||!Array.isArray(terms.rates))
  throw Error('Não foi possível confirmar os encargos da fatura.');
 const rates=[...terms.rates].sort((a,b)=>String(a.month).localeCompare(String(b.month)));
 let expected='2027-01',previous='';
 for(const r of rates){
  // O banco só entrega uma série mensal contínua e observada. Nunca interpolar lacunas.
  if(!validMonth(r.month)||r.month!==expected||!validDate(r.available_on)||r.available_on.slice(0,7)<=r.month||
    r.available_on<previous||!Number.isInteger(r.bp)||Math.abs(r.bp)>2000)
   throw Error('Confira o histórico oficial do IPCA antes de calcular encargos.');
  previous=r.available_on;
  const [year,month]=r.month.split('-').map(Number);
  expected=new Date(Date.UTC(year,month,1)).toISOString().slice(0,7);
 }
 return {...terms,rates};
}

export async function readLateTerms(sb){
 const {data,error}=await sb.rpc('pontal_late_terms');
 if(error||!data||typeof data.enabled!=='boolean')throw Error('Não foi possível conferir a regra de atraso. Atualize o aplicativo e tente de novo.');
 lateTerms(data);
 return data;
}

function cutoff(row){
 if(row.pending||!validMonth(row.period)&&!row.opening)return null;
 // Só a data-base da mora muda nos débitos anteriores. Preservar o vencimento exibido.
 if(!validDate(row.due_date))return (!row.period||row.period<FIRST_PERIOD)&&(row.opening||row.historical)?FIRST_DUE:null;
 return row.due_date>FIRST_DUE?row.due_date:FIRST_DUE;
}

// Avançar antes de cada baixa e mais uma vez na data de consulta. O dia do vencimento é livre.
export function accrue(entry,day,terms){
 if(!terms||!day||day<=FIRST_DUE||day==='9999-12-31')return;
 const start=cutoff(entry);
 if(!start||day<=start||!validDate(day))return;
 if(!entry.late){
  const base=entry.originalCents-entry.paidCents-(entry.billedFees||0);
  if(base<=0)return;
  entry.late={start,last:start,principal:base,fine:Number(round(BigInt(base)*2n,100n)),
   interest:0,interestUnits:0n,correction:0,ipcaUnits:0n,indexBase:BigInt(base)*scale,
   next:0,indices:[]};
 }
 const s=entry.late;
 if(s.principal<=0||day<=s.last)return;
 // Juros simples de 1% ao mês comercial de 30 dias, sem capitalização de encargos.
 s.interestUnits+=BigInt(s.principal)*BigInt(days(s.last,day));
 s.interest=Number(round(s.interestUnits,3000n));
 s.last=day;
 // 1 ponto-base = 0,01%. Aplicar somente índices disponíveis à época do pagamento.
 // O fator de cada mês usa seus dias civis, inclusive fevereiro bissexto.
 while(s.next<terms.rates.length){
  const r=terms.rates[s.next];
  if(r.available_on>day)break;
  s.next++;
  if(r.month<start.slice(0,7))continue;
  const [year,month]=r.month.split('-').map(Number);
  const count=new Date(Date.UTC(year,month,0)).getUTCDate();
  const elapsed=count-(r.month===start.slice(0,7)?Number(start.slice(-2)):0);
  if(!elapsed)continue;
  const change=round(s.indexBase*BigInt(r.bp*elapsed),10000n*BigInt(count));
  s.indexBase+=change;
  s.ipcaUnits+=change;
  s.indices.push({month:r.month,bp:r.bp,days:elapsed,daysInMonth:count,available_on:r.available_on});
 }
 // Uma deflação reduz o valor exigível, sem gerar um crédito sobre parcela já quitada.
 s.correction=Math.max(Number(round(s.ipcaUnits,scale)),entry.paidCents-entry.originalCents-s.fine-s.interest);
}

export const chargedCents=entry=>entry.originalCents+(entry.late?sumFees(entry.late)-sentTotal(entry.late):0);
export function allocateLate(entry,take){
 const s=entry.late;
 if(!s)return {};
 // Os encargos vencidos são abatidos antes do principal. Juros futuros só sobre o principal restante.
 const fees=Math.min(take,chargedCents(entry)-entry.paidCents-s.principal);
 const principal=take-fees;
 s.principal-=principal;
 if(principal>0)s.indexBase=BigInt(s.principal)*scale;
 return {principal:principal/100,fees:fees/100};
}

export function lateSummary(entry){
 const s=entry.late;
 if(!s)return {};
 const sent=s.sent||{};
 return {charged:chargedCents(entry)/100,late:{
  start:s.start,as_of:s.last,days:days(s.start,s.last),fine:(s.fine-(sent.fine||0))/100,interest:(s.interest-(sent.interest||0))/100,
  correction:(s.correction-(sent.correction||0))/100,total:(sumFees(s)-sentTotal(s))/100,indices:s.indices,principal:s.principal/100,
  fees_due:(s.sent?sumFees(s)-sumFees(s.cut):chargedCents(entry)-entry.paidCents-s.principal)/100,
  ...(s.sent?{forwarded:sentTotal(s)/100}:{})
 }};
}

export function chargeLines(late){
 if(!late)return [];
 return [['Multa única de 2%',late.fine],['Juros de mora · '+late.days+(late.days===1?' dia':' dias'),late.interest],
  ['Correção pelo IPCA'+(late.indices.length?'':' · aguardando divulgação'),late.correction]];
}
export function lateNote(late){
 const fmt=d=>d.split('-').reverse().join('/');
 return 'Encargos até '+fmt(late.as_of)+'. Juros simples de 1% ao mês, proporcionais aos dias de atraso. '+
  (late.indices.length?'IPCA do IBGE · '+late.indices.map(i=>i.month.split('-').reverse().join('/')+' ('+(i.bp/100).toFixed(2).replace('.',',')+'% por '+i.days+'/'+i.daysInMonth+' dias)').join(', ')+'.':
  'Ainda não há IPCA disponível para o período de atraso.');
}
// A data informada no Pix serve apenas à simulação. A baixa é refeita com a data do extrato.
export function quoteTerms(terms,day){
 if(!validDate(day)||day<terms.today||day>'9999-12-30')throw Error('Escolha uma data de pagamento a partir de hoje.');
 return {...terms,enabled:terms.enabled||!!terms.scheduled&&day>FIRST_DUE};
}
export const feeCodes={fine:'lateFine',interest:'lateInterest',correction:'lateIPCA'};
export const isCarry=item=>Object.values(feeCodes).includes(item.code);
const emptyFees=()=>({fine:0,interest:0,correction:0});
const sentTotal=s=>s.sent?sumFees(s.sent):0;

// Regra 2. A multa é única. A cada recebimento, separar a parcela já coberta
// da que irá para a próxima fatura. Os acumuladores conservam frações de centavo.
export function allocateReconciled(entry,take,source){
 const s=entry.late;
 if(!s)return {};
 const before=s.cut||emptyFees(),delta=sumFees(s)-sumFees(before);
 const left=chargedCents(entry)-entry.paidCents-delta;
 const paidFee=Math.max(Math.min(delta,0),take-left);
 const principal=take-paidFee;
 s.principal=Math.max(0,s.principal-principal);
 if(principal>0)s.indexBase=BigInt(s.principal)*scale;
 s.sent??=emptyFees();
 const current={fine:s.fine,interest:s.interest,correction:s.correction};
 let extra=paidFee;
 const charges={};
 for(const key of Object.keys(feeCodes)){
  const gross=current[key]-before[key];
  const covered=paidFee===delta?gross:extra<0?Math.max(Math.min(0,gross),extra):Math.min(extra,Math.max(0,gross));
  extra-=covered;
  s.sent[key]+=gross-covered;
  charges[key]=(gross-covered)/100;
 }
 s.cut=current;
 if(delta!==paidFee){
  (entry.transfers??=[]).push({payment_id:source.id,paid_at:source.date,charges});
 }
 return {principal:principal/100,fees:paidFee/100,nextFees:(delta-paidFee)/100};
}
export function nominalLeft(e){
 const s=e.late;
 return Math.max(0,chargedCents(e)-e.paidCents-(s?Math.max(0,sumFees(s)-sumFees(s.cut||emptyFees())):0));
}
