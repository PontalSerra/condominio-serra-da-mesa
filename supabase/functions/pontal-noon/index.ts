import {ownerLedger} from '../../../saldos.js';
// supabase/functions/whatsapp-batch/service.js
var currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
var formatDate = (d) => d.split("-").reverse().join("/");
var isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && (/* @__PURE__ */ new Date(d + "T00:00:00Z")).toISOString().slice(0, 10) === d;
var monthKey = /^\d{4}-(0[1-9]|1[0-2])$/;
var shortMonths = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
var inCents = (amount) => Math.round((amount + Number.EPSILON) * 100);
function reminderText(ledger, inv, data) {
  if (!monthKey.test(inv.period)) return null;
  const due = new Intl.DateTimeFormat("pt-BR",{weekday:"long",timeZone:"UTC"}).format(new Date(inv.due_date+"T00:00:00Z"))+", "+formatDate(inv.due_date);
  const suspended = new Set(data.invoices.filter((i) => i.under_review).map((i) => i.id));
  if (suspended.has(inv.id)) return null;
  const months = /* @__PURE__ */ new Map();
  let prior = 0, review = false;
  for (const row of ledger.rows) {
    if (row.id === inv.id || row.remaining <= 0) continue;
    if (row.period != null && !monthKey.test(row.period)) return null;
    if (row.period >= inv.period) continue;
    if (!row.period && !row.opening) return null;
    if (suspended.has(row.id)) {
      review = true;
      continue;
    }
    const amount = inCents(row.remaining);
    if (!Number.isSafeInteger(amount)) return null;
    prior += amount;
    const key = row.period || "";
    months.set(key, (months.get(key) || 0) + amount);
  }
  const notes = (review ? ". Valores em revis\xE3o fora da soma" : "") + (ledger.credit > 0 ? ". Cr\xE9dito n\xE3o aplicado: " + currency.format(ledger.credit) : "");
  if (!prior) return due + notes;
  const total = prior + inCents(inv.remaining);
  if (!Number.isSafeInteger(total)) return null;
  const money = (c) => currency.format(c / 100);
  const parts = Array.from(months, ([key, amount]) => {
    const label = key ? shortMonths[Number(key.slice(5)) - 1] + "/" + key.slice(0, 4) : "saldo sem m\xEAs detalhado";
    return label + " \u2014 " + money(amount);
  });
  const prefix = due + ". Saldos anteriores: ";
  const suffix = ". Total em aberto at\xE9 esta fatura: " + money(total) + notes;
  const details = parts.join(" \u2022 ") + (parts.length > 1 ? ". Subtotal anterior: " + money(prior) : "");
  return prefix + (details.length <= 300 ? details : money(prior) + " (detalhes em Faturas)") + suffix;
}
function prepare(j){
 if(!j||j.kind!=="reminder"||j.notify_on!==j.today||!isDate(j.deadline)||j.deadline<=j.today||!/^55[1-9]\d9\d{8}$/.test(j.phone))return null;
 const asOf=j.as_of||j.today;
 if(!isDate(asOf)||asOf>=j.deadline)return null;
 const ledger=ownerLedger(j.data,j.owner_id,asOf);
 const inv=ledger.rows.find(x=>x.id===j.source_id&&x.period===j.period_id);
 if(!inv||ledger.pending||!(ledger.balance>0)||!(inv.remaining>0)||!Number.isFinite(inv.remaining)||!j.full_name)return null;
 const detail=reminderText(ledger,{...inv,due_date:j.deadline},j.data);
 if(!detail)return null;
 const args=[j.full_name,currency.format(inv.remaining),detail];
 if(args.some(x=>x.length>640||/[\r\n\t]/.test(x)))return null;
 return {name:"pontal_lembrete_vencimento_"+(j.first_notice?"inicial":"regular")+"_v3",language:{code:"pt_BR"},components:[{type:"body",parameters:args.map(text=>({type:"text",text}))}]};
}
var env = (key) => Deno.env.get(key) || "";
var base = env("SUPABASE_URL");
var service = env("SUPABASE_SERVICE_ROLE_KEY");
var config = {
  graph: env("PONTAL_WA_GRAPH_VERSION"),
  accountId: env("PONTAL_WA_ACCOUNT_ID"),
  phoneId: env("PONTAL_WA_PHONE_ID"),
  token: env("PONTAL_WA_TOKEN")
};
async function rpc(op, arg) {
  const route = op==="terms"?"pontal_late_terms":op==="status"?"pontal_wa_run":"pontal_noon";
  const res = await fetch(base + "/rest/v1/rpc/" + route, {
    method: "POST",
    headers: { apikey: service, Authorization: "Bearer " + service, "Content-Type": "application/json" },
    redirect: "error",
    body: JSON.stringify(op==="terms"?{}:{ op, arg }),
    signal: AbortSignal.timeout(8e3)
  });
  if (!res.ok) throw Error("Falha no registro interno");
  return await res.json();
}

Deno.serve(async req=>{
 if(req.method!=='POST')return new Response('',{status:405});
 try{
 const {id,nonce}=await req.json();
 if(!/^[a-f0-9-]{36}$/.test(id)||!/^[a-f0-9]{64}$/.test(nonce))throw Error();
 const gate=await rpc("begin",{id,nonce});
 if(!gate)return new Response('',{status:403});
 const graphGet=async path=>{
 const res=await fetch("https://graph.facebook.com/"+config.graph+"/"+config.accountId+path,{headers:{Authorization:"Bearer "+config.token},redirect:"error",signal:AbortSignal.timeout(9000)});
 return await res.json();
 };
 const sender=await (async()=>{
  try{
   const res=await fetch("https://graph.facebook.com/"+"v27.0/"+config.phoneId+"?fields=id,name_status,status,verified_name,new_display_name,new_name_status",{headers:{Authorization:"Bearer "+config.token},redirect:"error",signal:AbortSignal.timeout(9000)});
   const phone=await res.json();
   const clean=s=>typeof s==="string"&&/^[A-Z_]{2,40}$/.test(s)?s:"UNKNOWN";
   const health=await (async()=>{try{
    const check=await fetch("https://graph.facebook.com/"+config.graph+"/"+config.phoneId+"?fields=health_status",{headers:{Authorization:"Bearer "+config.token},redirect:"error",signal:AbortSignal.timeout(6000)});
    const json=await check.json();return clean(json.health_status?.can_send_message);
   }catch{return "UNKNOWN"}})();
   return {senderHealth:health,nextStatus:clean(phone.new_name_status),nextRequested:phone.new_display_name==="Pontal da Serra",targetActive:phone.verified_name==="Pontal da Serra",senderStatus:clean(phone.status),senderName:clean(phone.name_status),senderError:Number(phone.error?.code)||null,
    senderReady:health!=="BLOCKED"&&res.ok&&!phone.error&&phone.id===config.phoneId&&config.phoneId==="1482369851636079"&&phone.status==="CONNECTED"&&phone.name_status==="APPROVED"};
  }catch{return {senderReady:false,senderStatus:"UNAVAILABLE"}}
 })();
 if(!sender.senderReady&&!gate.preview){
   await rpc("report",{id,report:{...sender,checked:0,eligible:0,counts:{sender_blocked:1}}});
   return new Response("ok");
 }
 const models=await graphGet("/message_templates?fields=name,status,language,category,components&limit=100");
 const info=await graphGet("?fields=currency");
 const rows=(models.data||[]).filter(t=>t.name.startsWith('pontal_lembrete_vencimento')&&t.language==='pt_BR').map(t=>({name:t.name,status:t.status,category:t.category,body:t.components?.find(x=>x.type==='BODY')?.text}));

 const report={...sender,currency:info.currency||null,error:models.error?.code,checked:0,eligible:0,counts:{}};
 const record=state=>report.counts[state]=(report.counts[state]||0)+1;
 try{
 const keys=await rpc("jobs",{id});
 const terms=keys.length?await rpc("terms",{}):null;
 for(const key of keys){
   const j=await rpc("source",{id,key});
   report.checked++;
   if(j?.data){
    if(!terms||terms.today!==j.today||terms.enabled&&terms.sync==='failed'){record("skipped");continue}
    j.data.late_fees=terms;
   }
   const template=prepare(j);
   if(!template){record("skipped");continue}
   const model=rows.find(t=>t.name===template.name&&t.status==="APPROVED"&&t.category==="UTILITY");
   if(info.currency!=="BRL"||!model?.body?.includes("Vencimento: {{3}}")||/amanh[aã]/i.test(model.body)||!model.body.includes("{{1}}")||!model.body.includes("{{2}}")||config.phoneId!=="1482369851636079"){record("blocked");continue}
   report.eligible++;
   if(gate.preview){record("preview");continue}
   const slot=await rpc("reserve",{id,key,version:j.version});
   if(slot?.skip){record(slot.skip);continue}
   if(!slot?.id||slot.phone!==j.phone)throw Error();
   let result={state:"uncertain"};
   try{
    const response=await fetch("https://graph.facebook.com/"+config.graph+"/"+config.phoneId+"/messages",{
     method:"POST",redirect:"error",headers:{Authorization:"Bearer "+config.token,"Content-Type":"application/json"},
     signal:AbortSignal.timeout(8500),body:JSON.stringify({messaging_product:"whatsapp",recipient_type:"individual",to:slot.phone,type:"template",template,biz_opaque_callback_data:slot.id})
    });
    const body=await response.json();
    if(response.ok&&body.messages?.[0]?.id)result={state:"accepted",provider:body.messages[0].id};
    else if(response.status>=400&&response.status<500&&body.error?.code)result={state:"failed",code:String(body.error.code)};
   }catch{}
   if(!await rpc("status",{id:slot.id,...result}))throw Error();
   record(result.state);
   if(result.code)report.failureCode=result.code;
   if(result.state!=="accepted"&&result.code!=="131026")break;
 }
 }catch{report.incomplete=true;}
 await rpc("report",{id,report});
 return new Response("ok");
 }catch{return new Response("",{status:400})}
});
