import {closingPeriods,monthlyClosingReport} from '../../../fechamento-celular.js';

const columns={
 periods:'id,status',
 owners:'id,opening_balance,opening_breakdown,opening_balance_source',
 lots:'id,owner_id,number',
 financial_links:'id,owner_id,lot_id',
 invoices:'id,owner_id,period_id,issued_at,due_date,current_amount,items,lot_numbers:snapshot->lot_numbers,imported_debt_id:snapshot->>imported_debt_id',
 historical_invoices:'id,owner_id,period_id,due_date,original_amount,remaining_amount,source_name,paid_date,items,lot_numbers:source_payload->>B',
 payments:'id,owner_id,paid_at,amount,debt_targets',
 payment_adjustments:'id,payment_id,amount,effective_on',
 historical_payment_links:'id,payment_id,allocations',
};
const headers={
 'Access-Control-Allow-Origin':'https://pontalserra.github.io',
 'Access-Control-Allow-Headers':'authorization,apikey,content-type',
 'Access-Control-Allow-Methods':'POST,OPTIONS',
 'Content-Type':'application/json',
 'Cache-Control':'private, no-store',
};
const json=(body,status=200)=>new Response(JSON.stringify(body),{headers,status});
const localDate=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
const auth={autoRefreshToken:false,persistSession:false};

async function loadClosingData(db){
 const pairs=await Promise.all(Object.entries(columns).map(async ([table,select])=>{
  const rows=[];
  for(let offset=0;;offset+=500){
   const {data,error}=await db.from(table).select(select).order('id').range(offset,offset+499);
   if(error)throw error;
   rows.push(...data);
   if(data.length<500)return [table,rows];
  }
 }));
 const data=Object.fromEntries(pairs);
 data.invoices=data.invoices.map(invoice=>({...invoice,snapshot:{lot_numbers:invoice.lot_numbers,imported_debt_id:invoice.imported_debt_id}}));
 data.historical_invoices=data.historical_invoices.map(invoice=>({...invoice,source_payload:{B:invoice.lot_numbers}}));
 return data;
}

export function monthlyClosingHandler(createClient,{url,anonKey,serviceKey,today=()=>localDate.format(new Date())}){
 return async function handle(req){
  if(req.method==='OPTIONS')return new Response(null,{headers,status:204});
  if(req.method!=='POST')return json({error:'Método inválido.'},405);
  const authorization=req.headers.get('Authorization')||'';
  const token=/^Bearer (\S+)$/i.exec(authorization)?.[1];
  if(!token)return json({error:'Entre no Pontal para consultar.'},401);
  try{
   const member=createClient(url,anonKey,{auth,global:{headers:{Authorization:authorization}}});
   const verified=await member.auth.getUser(token);
   if(verified.error||!verified.data?.user)return json({error:'Sessão inválida.'},401);
   const [area,ronda]=await Promise.all([member.rpc('pontal_has_my_area'),member.rpc('pontal_ronda_access')]);
   if(area.error||ronda.error||area.data!==true||ronda.data?.caretaker===true)return json({error:'Consulta disponível na área do condômino.'},403);
   const body=await req.json().catch(()=>null);
   if(!body||(body.period!=null&&(typeof body.period!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(body.period))))return json({error:'Competência inválida.'},400);
   const data=await loadClosingData(createClient(url,serviceKey,{auth}));
   const periods=closingPeriods(data);
   if(body.period&&!periods.includes(body.period))return json({error:'Competência indisponível.'},404);
   const period=body.period||periods[0];
   const report=period?monthlyClosingReport(data,period,today()):null;
   return json({periods,report});
  }catch{
   return json({error:'Não foi possível consultar o fechamento.'},503);
  }
 };
}
