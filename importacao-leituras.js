// Modelo mensal do síndico. As leituras são agrupadas por responsável, não por célula de lote.
import {financialLots, validMonth} from './finance.js';
import {effectiveRule,settingsFromSpreadsheet,defaultSettings,ruleErrors} from './rateios.js';

const months=['JANEIRO','FEVEREIRO','MARÇO','ABRIL','MAIO','JUNHO','JULHO','AGOSTO','SETEMBRO','OUTUBRO','NOVEMBRO','DEZEMBRO'];
const fields=[
 ['energy_prev',2,'Energia anterior'],['energy_curr',3,'Energia atual'],
 ['water_prev',12,'Água anterior'],['water_curr',13,'Água atual']
];
const text=v=>String(v??'').trim().replace(/\s+/g,' ');
const upper=v=>text(v).normalize('NFC').toUpperCase();
const monthNumber=name=>months.findIndex(m=>m===name||m.slice(0,3)===name||m.replace('Ç','C')===name)+1;
const lotNo=v=>upper(v).replace(/\s*-\s*/g,'-').replace(/^(\d+)([AB])$/,'$1-$2').replace(/^0+(?=\d)/,'');
const splitLots=v=>text(v).split(/[/,;]/).map(lotNo).sort();
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const displayMonth=period=>period.split('-').reverse().join('/');
const empty=v=>v==null||typeof v==='string'&&!v.trim();
const label={include:'Inclusões',replace:'Substituições',skip:'Ignoradas',reject:'Rejeitadas'};

function checkHeaders(rows,name,period){
 const [year,month]=period.split('-').map(Number);
 const check=(y,m)=>{
  if(y!==year||m!==month)throw Error('A competência declarada em '+name+' diverge de '+displayMonth(period)+'. Confira o arquivo.');
 };
 for(const row of rows){
  // Datas de pagamento ou coleta não definem a competência.
  const header=upper(row.map(v=>v instanceof Date?(v.getMonth()+1)+'/'+v.getFullYear():text(v)).join(' '));
  const markers=header.matchAll(/(?:COMPET[EÊ]NCIA|REFER[EÊ]NCIA|^PLANILHA(?: BASE)?|^)\s*[:=-]?\s*(?:(\d{4})[-/](\d{1,2})(?![-/]\d)|(\d{1,2}|[A-ZÇ]+)\.?[ /-]+(?:DE )?(\d{4}))\b/g);
  for(const match of markers){
   const m=Number(match[2]||match[3])||monthNumber(match[3]);
   if(!m&&/^[A-ZÇ]+$/.test(match[3]))continue;
   check(Number(match[1]||match[4]),m);
  }
  const monthOnly=header.match(/(?:COMPET[EÊ]NCIA|REFER[EÊ]NCIA|^PLANILHA(?: BASE)?)\s*[:=-]?\s*([A-ZÇ]+)\b/);
  if(monthOnly&&monthNumber(monthOnly[1]))check(year,monthNumber(monthOnly[1]));
 }
}

export function readMonthlyBook(book,xlsx,period){
 if(!validMonth(period))throw Error('Escolha a competência em rascunho.');
 const [year,month]=period.split('-').map(Number);
 const tabs=Object.keys(book.Sheets);
 const candidates=tabs.filter(name=>{
  const m=upper(name).match(/^PLANILHA ([A-ZÇ]+)\.?([ /-]+(\d{4}))?$/);
  return m&&monthNumber(m[1])===month&&(!m[3]||Number(m[3])===year);
 });
 const bases=tabs.filter(name=>upper(name)==='PLANILHA BASE');
 if(candidates.length!==1||bases.length!==1)throw Error('Para '+displayMonth(period)+', use uma única aba PLANILHA '+months[month-1].slice(0,3)+' e uma PLANILHA BASE. Confira mês e ano.');
 const sheet=candidates[0];
 const rows=(name,headers)=>{
  const data=book.Sheets[name];
  if(!data['!ref'])throw Error('A aba '+name+' está vazia.');
  // A primeira linha e a coluna A precisam manter os números originais, mesmo se vazias.
  const range=xlsx.utils.decode_range(data['!ref']);
  if(range.e.r>9999)throw Error('A aba '+name+' excede 10 mil linhas. Confira a área preenchida.');
  const records=xlsx.utils.sheet_to_json(data,{header:1,defval:null,raw:true,blankrows:true,range:{s:{r:0,c:0},e:{r:range.e.r,c:13}}});
  checkHeaders(records.slice(0,headers),name,period);
  // O leitor da planilha normalmente converte uma célula com erro em vazio.
  for(let r=headers;r<records.length;r++){
   for(const c of name===sheet?[0,1,4,5,7,9]:[0,1,2,3,12,13]){
    const cell=data[xlsx.utils.encode_cell({r,c})];
    if(cell?.t==='e'||(cell?.f&&cell.v==null))records[r][c]='#ERRO!';
   }
  }
  return records;
 };
 return {period,sheet,monthly:rows(sheet,2),base:rows(bases[0],3)};
}

function lines(rows,offset){
 return rows.slice(offset).flatMap((row,index)=>{
  if(!row||row.every(empty))return [];
  const name=text(row[0]),lots=splitLots(row[1]);
  const footer=/^(?:TOTAL|SUBTOTAL|CONDOM[IÍ]NIO|COND[ÔO]MINOS|PLANILHA)\b/i.test(name)&&!/^\d/.test(lots[0]);
  return [{row,no:index+offset+1,name,lots,footer}];
 });
}

function numeric(value){
 if(empty(value))return null;
 if(typeof value!=='number'&&(typeof value!=='string'||!/^[-+]?\d+(?:[.,]\d+)?$/.test(value.trim())))return NaN;
 const n=Number(String(value).replace(',','.'));
 return Number.isFinite(n)?n:NaN;
}
function financialValue(value){
 const n=numeric(value);
 if(n===null)return null;
 const rounded=Math.round((n+Number.EPSILON)*100)/100;
 return Math.abs(rounded)>=1e11?NaN:rounded;
}
const validLots=lots=>lots.every(v=>/^[1-9]\d*(?:-[AB])?$/.test(v))&&new Set(lots).size===lots.length;
function indexLines(list){
 const lots=new Map(),repeated=new Set(),holders=new Map();
 function register(index,key,entry){
  if(!key)return;
  if(index.has(key)){repeated.add(index.get(key));repeated.add(entry);}
  else index.set(key,entry);
 }
 for(const entry of list){
  if(entry.footer)continue;
  register(holders,upper(entry.name),entry);
  for(const lot of entry.lots)register(lots,lot,entry);
 }
 return {lots,repeated};
}

export function planReadings(input,state,filename,uuid){
 const {period,monthly,base,sheet}=input;
 if(!validMonth(period)||state.periods.find(p=>p.id===period)?.status!=='draft')throw Error('Escolha uma competência em rascunho.');
 const list=lines(monthly,2),readings=lines(base,3);
 const monthlyIndex=indexLines(list),baseIndex=indexLines(readings);
 const plan={period,sheet,filename,items:[],owners:[],lots:[],rules:[],insert:[],updates:[]};
 const used=new Set();
 for(const line of list){
  const {name,lots,row,no}=line;
  const item={no,name,lots,status:'reject',reason:'',changes:[],actions:[]};
  plan.items.push(item);
  const reject=reason=>{item.reason=reason;};
  if(line.footer){item.status='skip';item.reason='Linha de resumo, sem medidor.';continue;}
  if(typeof row[0]!=='string'||!name||name==='#ERRO!'||!validLots(lots)){reject('Confira o nome e os números dos lotes.');continue;}
  if(monthlyIndex.repeated.has(line)){reject('Titular ou lote repetido na aba mensal. Agrupe os lotes do titular em uma única linha.');continue;}
  const candidates=state.owners.filter(o=>upper(o.name)===upper(name));
  if(candidates.length>1||candidates[0]?.active===false){reject('Titular ambíguo ou inativo. Confira o cadastro.');continue;}
  const owner=candidates[0];
  const matches=state.lots.filter(l=>lots.includes(lotNo(l.number)));
  const registered=owner?financialLots(state,owner.id).map(l=>lotNo(l.number)).sort():[];
  if((owner&&!same(registered,lots))||(!owner&&matches.length)||matches.some(l=>l.owner_id!==owner?.id||state.financial_links.some(link=>link.lot_id===l.id))){
   reject('O titular e o conjunto de lotes não coincidem com o cadastro ou há mais de um responsável financeiro. Confira o vínculo.');continue;
  }
  const entry=baseIndex.lots.get(lots[0]);
  if(!entry||!same(entry.lots,lots)||baseIndex.repeated.has(entry)){reject('Falta uma linha única para estes lotes e titular na PLANILHA BASE.');continue;}
  used.add(entry);
  item.baseNo=entry.no;
  if(entry.name&&upper(entry.name)!==upper(name)){reject('O titular na PLANILHA BASE difere da aba mensal.');continue;}
  const existing=state.meter_readings.filter(r=>r.period_id===period&&r.owner_id===owner?.id);
  if(existing.length>1){reject('Há mais de um lançamento para este responsável.');continue;}
  const saved=existing[0],values={},patch={};
  for(const [key,col,title] of fields){
   const before=saved?.[key]==null?null:Number(saved[key]),value=numeric(entry.row[col]);
   if(value!==null&&(value<0||value>=1e12||Number(value.toFixed(3))!==value)){reject(title+' inválida. Use valor não negativo com até três casas decimais.');break;}
   values[key]=value??before;
   const status=value===null||value===before?'skip':before===null?'include':'replace';
   if(status!=='skip')patch[key]=value;
   item.changes.push({title,before,value,status});
  }
  if(item.reason)continue;
  for(const [key,title] of [['water','Água'],['energy','Energia']]){
   const prev=values[key+'_prev'],curr=values[key+'_curr'];
   if(prev!==null&&curr!==null&&curr<prev)reject(title+' com leitura atual menor que a anterior. Confira os dois valores.');
  }
  if(item.reason)continue;
  const ownerId=owner?.id||uuid();
  const balance=owner?null:financialValue(row[9]);
  const hasRule=owner&&effectiveRule(state.allocation_rules,ownerId,period);
  const fee=hasRule?null:financialValue(row[7]);
  const participation={4:numeric(row[4]),5:numeric(row[5])};
  if(Number.isNaN(balance)||Number.isNaN(fee)||fee<0||(!hasRule&&Object.values(participation).some(Number.isNaN))){
   reject('Confira taxa, participação e débito anterior na aba mensal.');continue;
  }
  const settings=hasRule?null:settingsFromSpreadsheet(participation);
  const rule=!hasRule&&(settings||fee!==null)?{id:uuid(),owner_id:ownerId,start_period:period,end_period:null,
   settings:settings||defaultSettings(),fee_override:fee,reason:'Lançamentos positivos identificados na planilha '+filename+'. Participação conferida pelo importador.'}:null;
  if(rule){
   const errors=ruleErrors(rule,state.allocation_rules,state.periods);
   if(errors.length){reject(errors.join(' '));continue;}
  }
  if(!owner){
   const opening_balance=Math.max(0,balance??0);
   plan.owners.push({id:ownerId,name,whatsapp:'',login_user_id:null,opening_balance});
   plan.lots.push(...lots.map(number=>({id:uuid(),number,owner_id:ownerId,built:numeric(row[7])>=75,solar_opt_in:false})));
   item.actions.push('Novo titular e lotes. Débito inicial '+currency(opening_balance)+'.');
  }
  if(rule){
   plan.rules.push(rule);
   item.actions.push('Nova regra de participação. Taxa '+(fee==null?'padrão':currency(fee))+'.');
  }
  const changed=Object.keys(patch).length>0;
  if(changed){
   if(saved)plan.updates.push({saved,patch});
   else plan.insert.push({id:uuid(),owner_id:ownerId,period_id:period,...values});
  }
  item.status=item.changes.some(c=>c.status==='replace')?'replace':changed||item.actions.length?'include':'skip';
  if(item.status==='skip')item.reason='Valores iguais ou em branco. Cadastros preservados.';
 }
 for(const r of readings){
  if(!used.has(r))plan.items.push({baseNo:r.no,name:r.name,lots:r.lots,status:r.footer?'skip':'reject',reason:r.footer?'Linha de resumo.':'Sem correspondência única e válida na aba mensal.',changes:[],actions:[]});
 }
 if(!plan.items.length)throw Error('Não encontrei linhas para conferir nas duas abas.');
 return plan;
}

const currency=v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const meter=v=>v==null?'sem leitura':v.toLocaleString('pt-BR',{maximumFractionDigits:3});
export function readingsPreview(plan,h){
 const groups=Object.fromEntries(Object.keys(label).map(k=>[k,plan.items.filter(i=>i.status===k)]));
 const row=i=>{
  const source=[i.no&&'Mensal '+i.no,i.baseNo&&'Base '+i.baseNo].filter(Boolean).join(' · ');
  const lines=i.changes.map(c=>{
   const after=c.value==null?'em branco, manter '+meter(c.before):c.status==='skip'?'igual, manter '+meter(c.before):
    c.status==='replace'?'substituir '+meter(c.before)+' → '+meter(c.value):'incluir '+meter(c.value);
   return '<li>'+c.title+' · '+after+'</li>';
  });
  return '<article class="community-item"><strong>'+h(source)+' · '+h(i.name)+' · Lote '+h(i.lots.join(' / '))+'</strong>'+
   (i.reason?'<p>'+h(i.reason)+'</p>':'')+(i.status==='reject'?'':i.actions.map(a=>'<p>'+h(a)+'</p>').join('')+(lines.length?'<ul>'+lines.join('')+'</ul>':''))+'</article>';
 };
 const count=groups.include.length+groups.replace.length;
 const month=displayMonth(plan.period);
 return '<form data-reading-import style="overflow-wrap:anywhere">'+
  '<p><strong>Competência '+month+'</strong> · '+h(plan.filename)+' · '+h(plan.sheet)+' e PLANILHA BASE</p>'+
  '<p>Linhas das abas mensal e base. Campos vazios conservam o valor salvo. As leituras são as informadas na planilha, antes do cálculo de consumo.</p>'+
  '<p>'+plan.owners.length+' novos titulares · '+plan.lots.length+' novos lotes · '+plan.rules.length+' novas regras. Pagamentos e datas não serão importados.</p>'+
  ['reject','replace','include','skip'].map(k=>'<details '+(groups[k].length&&['reject','replace'].includes(k)?'open':'')+'><summary><strong>'+label[k]+' ('+groups[k].length+')</strong></summary>'+groups[k].map(row).join('')+'</details>').join('')+
  (count?'<p class="note">As linhas rejeitadas e ignoradas não serão gravadas. Confira o ano da competência antes de continuar.</p>'+
   '<p><label><input type="checkbox" name="periodChecked" required> Confirmo que as abas '+h(plan.sheet)+' e PLANILHA BASE correspondem a '+month+'.</label></p>'+
   (groups.replace.length?'<p><label><input type="checkbox" name="replaceChecked" required> Conferi e autorizo as substituições '+(groups.replace.length===1?'na linha indicada':'nas '+groups.replace.length+' linhas indicadas')+'.</label></p>':'')+
   '<button type="submit" class="btn primary">Importar '+count+(count===1?' linha':' linhas')+' em '+month+'</button>':'<p>Nenhuma linha para importar.</p>')+
   ' <button type="button" class="btn outline" data-action="closemodal">'+(count?'Cancelar':'Fechar')+'</button><p role="status" data-import-status></p></form>';
}

// Releitura limitada aos dados necessários, incluindo os vínculos que tornariam o lote ambíguo.
export async function importState(db,period){
 const tables={
  periods:'id,status',owners:'id,name,active',lots:'id,number,owner_id',
  financial_links:'id,lot_id,owner_id',allocation_rules:'id,owner_id,start_period,end_period',
  meter_readings:'id,period_id,owner_id,energy_prev,energy_curr,water_prev,water_curr'
 };
 const entries=await Promise.all(Object.entries(tables).map(async ([table,columns])=>{
  const rows=[];
  for(let from=0;;from+=500){
   let q=db.from(table).select(columns);
   if(table==='meter_readings')q=q.eq('period_id',period);
   const {data,error}=await q.order('id').range(from,from+499);
   if(error||!data)throw Error('Não foi possível reconferir os cadastros e leituras. Confira a conexão.');
   rows.push(...data);
   if(data.length<500)break;
  }
  return [table,rows];
 }));
 return Object.fromEntries(entries);
}

export async function commitReadings(db,plan,original,checkContext){
 checkContext();
 const fresh=await importState(db,plan.period);
 checkContext();
 if(!fresh.periods.some(p=>p.id===plan.period&&p.status==='draft')||JSON.stringify(fresh)!==JSON.stringify(original))
  throw Error('A competência, os cadastros ou as leituras mudaram. Confira uma nova prévia.');
 // Uma inclusão que passou a existir não deve virar substituição por acidente.
 for(const [table,rows] of [['owners',plan.owners],['lots',plan.lots],['allocation_rules',plan.rules],['meter_readings',plan.insert]]){
  if(!rows.length)continue;
  checkContext();
  const {error}=await db.from(table).insert(rows);
  if(error)throw Error('A inclusão em '+({owners:'titulares',lots:'lotes',allocation_rules:'regras',meter_readings:'leituras'})[table]+' não foi confirmada.');
 }
 for(const {saved,patch} of plan.updates){
  checkContext();
  let q=db.from('meter_readings').update(patch).eq('id',saved.id).eq('owner_id',saved.owner_id).eq('period_id',plan.period);
  for(const [key] of fields)q=saved[key]==null?q.is(key,null):q.eq(key,saved[key]);
  const {data,error}=await q.select('id');
  if(error||data?.length!==1)throw Error('Não foi possível confirmar uma leitura. Os valores podem ter mudado desde a prévia.');
 }
}
