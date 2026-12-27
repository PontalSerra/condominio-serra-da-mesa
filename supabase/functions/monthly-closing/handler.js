import {closingPeriods,monthlyClosingReport} from '../../../fechamento-celular.js';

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
   if(verified.error||!verified.data?.user?.id)return json({error:'Sessão inválida.'},401);
   const [area,ronda]=await Promise.all([member.rpc('pontal_has_my_area'),member.rpc('pontal_ronda_access')]);
   if(area.error||ronda.error||area.data!==true||ronda.data?.caretaker===true)return json({error:'Consulta disponível na área do condômino.'},403);
   const body=await req.json().catch(()=>null);
   if(!body||(body.period!=null&&(typeof body.period!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(body.period))))return json({error:'Competência inválida.'},400);
   const visibility=await member.rpc('pontal_monthly_closing_is_released');
   if(visibility.error)throw visibility.error;
   if(visibility.data!==true)return json({error:'Fechamento dos lotes aguardando liberação.'},423);
   const server=createClient(url,serviceKey,{auth});
   const {data,error}=await server.rpc('pontal_monthly_closing_source',{p_viewer:verified.data.user.id});
   if(error)throw error;
   if(data===null)return json({error:'Fechamento dos lotes aguardando liberação.'},423);
   const periods=closingPeriods(data);
   if(body.period&&!periods.includes(body.period))return json({error:'Competência indisponível.'},404);
   const period=body.period||periods[0];
   const report=period?monthlyClosingReport(data,period,today()):null;
   return json({periods,report});
  }catch(error){
   console.error('Falha na consulta do fechamento',error?.code||error?.name||'unknown');
   return json({error:'Não foi possível consultar o fechamento.'},503);
  }
 };
}
