var cents = (v) => Math.round((Number(v || 0) + Number.EPSILON) * 100);
function paymentNet(data, payment, until = "9999-12-31") {
  return (cents(payment.amount) - (data.payment_adjustments || []).filter((e) => e.payment_id === payment.id && e.effective_on <= until).reduce((n, e) => n + cents(e.amount), 0)) / 100;
}
function historicalPeriod(invoice) {
  return invoice.period_id;
}
function importedDebts(data, ownerId) {
  return new Map((data.invoices || []).filter((i) => i.owner_id === ownerId && i.snapshot?.imported_debt_id).map((i) => ["history:" + i.snapshot.imported_debt_id, i.id]));
}
function ownerLedger(data, ownerId, until = "9999-12-31", upTo = null) {
  const owner = (data.owners || []).find((o) => o.id === ownerId) || {}, opening = cents(owner.opening_balance), entries = [], allocations = [];
  const imported = importedDebts(data, ownerId), historyBasis = /* @__PURE__ */ new Map();
  const debtId = (id) => imported.get(id) || id;
  const historicalLinks = new Set((data.historical_payment_links || []).map((l) => l.payment_id));
  for (const i of data.historical_invoices || []) {
    if (i.owner_id !== ownerId) continue;
    const original = cents(i.original_amount), remaining = cents(i.remaining_amount);
    const current = imported.get("history:" + i.id);
    if (current) {
      historyBasis.set(current, { paid: original - remaining, date: i.paid_date });
      continue;
    }
    const period = historicalPeriod(i);
    if (upTo && period > upTo) continue;
    entries.push({ id: "history:" + i.id, period, label: period, due_date: i.due_date, originalCents: original, paidCents: original - remaining, opening: false, historical: true, paid_date: i.paid_date && i.paid_date <= until ? i.paid_date : null });
  }
  const parts = owner.opening_breakdown || [];
  const validParts = opening > 0 && parts.length && parts.every((p) => /^\d{4}-(0[1-9]|1[0-2])$/.test(p.period) && cents(p.amount) > 0) && new Set(parts.map((p) => p.period)).size === parts.length && parts.reduce((n, p) => n + cents(p.amount), 0) === opening;
  if (opening > 0) {
    if (validParts) for (const p of parts) entries.push({ id: "opening:" + p.period, period: p.period, label: p.period + " \u2014 saldo inicial discriminado", originalCents: cents(p.amount), paidCents: 0, opening: true });
    else {
      const historical = String(owner.opening_balance_source || "").startsWith("Hist\xF3rico consolidado");
      entries.push({ id: "opening:unknown", period: null, label: historical ? "D\xE9bito anterior ao hist\xF3rico individualizado" : "Saldo anterior importado \u2014 composi\xE7\xE3o pendente de confer\xEAncia", originalCents: opening, paidCents: 0, opening: true, pending: !historical });
    }
  }
  const seen = /* @__PURE__ */ new Set();
  for (const i of data.invoices || []) {
    if (i.owner_id !== ownerId || seen.has(i.id) || upTo && i.period_id > upTo || i.issued_at && new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(i.issued_at)) > until) continue;
    const historical = historyBasis.get(i.id), originalCents = cents(i.current_amount);
    seen.add(i.id);
    entries.push({
      id: i.id,
      period: i.period_id,
      label: i.period_id,
      due_date: i.due_date,
      originalCents,
      paidCents: Math.min(originalCents, historical?.paid || 0),
      paid_date: historical?.date <= until ? historical.date : null,
      opening: false
    });
  }
  entries.sort((a, b) => Number(b.opening && b.period === null) - Number(a.opening && a.period === null) || String(a.period).localeCompare(String(b.period)) || Number(b.opening) - Number(a.opening) || a.id.localeCompare(b.id));
  for (const link of data.historical_payment_links || []) {
    const payment = (data.payments || []).find((p) => p.id === link.payment_id && p.owner_id === ownerId);
    if (!payment || payment.paid_at > until) continue;
    let restore = cents(payment.amount) - cents(paymentNet(data, payment, until));
    const linked = link.allocations || [], reversed = /* @__PURE__ */ new Map();
    for (const allocation of [...linked].reverse()) {
      const entry = entries.find((e) => e.id === debtId(allocation.debt_id));
      if (!entry) continue;
      const amount = Math.min(restore, entry.paidCents, cents(allocation.amount));
      entry.paidCents -= amount;
      restore -= amount;
      reversed.set(allocation, amount);
      if (restore <= 0) break;
    }
    for (const allocation of linked) {
      const entry = entries.find((e) => e.id === debtId(allocation.debt_id));
      if (entry && cents(allocation.amount) > 0) {
        const paid = cents(allocation.amount) - (reversed.get(allocation) || 0);
        if (paid > 0) allocations.push({ payment_id: payment.id, debt_id: entry.id, period: entry.period, amount: paid / 100 });
        entry.linkedCents = (entry.linkedCents || 0) + cents(allocation.amount);
        entry.linkedPaidDate = !entry.linkedPaidDate || payment.paid_at > entry.linkedPaidDate ? payment.paid_at : entry.linkedPaidDate;
      }
    }
  }
  const sources = [...opening < 0 ? [{ id: "opening-credit", amount: -opening }] : [], ...(data.payments || []).filter((p) => !p.adjustment_id && !historicalLinks.has(p.id) && p.owner_id === ownerId && p.paid_at <= until).sort((a, b) => a.paid_at.localeCompare(b.paid_at) || a.id.localeCompare(b.id)).map((p) => ({ id: p.id, date: p.paid_at, amount: cents(paymentNet(data, p, until)), targets: p.debt_targets || [] }))];
  let creditCents = 0;
  for (const source of sources) {
    let left = source.amount;
    const chosen = source.targets?.map((id) => entries.find((e) => e.id === debtId(id))) || [];
    const lastPeriod = chosen.length && chosen.every((e) => e?.period) ? chosen.map((e) => e.period).sort().at(-1) : null;
    const later = lastPeriod ? entries.filter((e) => !e.opening && e.period > lastPeriod) : [];
    const targets = chosen.length ? [.../* @__PURE__ */ new Set([...chosen.filter(Boolean), ...later])] : entries;
    for (const entry of targets) {
      const take = Math.min(left, Math.max(0, entry.originalCents - entry.paidCents));
      if (take <= 0) continue;
      entry.paidCents += take;
      if (entry.paidCents === entry.originalCents) entry.paid_date = source.date || null;
      left -= take;
      allocations.push({ payment_id: source.id, debt_id: entry.id, period: entry.period, amount: take / 100 });
      if (left <= 0) break;
    }
    creditCents += left;
  }
  const rows = entries.map((e) => ({ id: e.id, period: e.period, label: e.label, due_date: e.due_date || null, opening: e.opening, historical: !!e.historical, paid_date: e.paidCents === e.originalCents ? e.paid_date || (e.linkedCents === e.originalCents ? e.linkedPaidDate : null) || null : null, pending: !!e.pending, original: e.originalCents / 100, paid: e.paidCents / 100, remaining: (e.originalCents - e.paidCents) / 100 }));
  const total = (key) => rows.reduce((n, r) => n + cents(r[key]), 0) / 100;
  return { owner_id: ownerId, as_of: until, rows, allocations, original: total("original"), paid: total("paid"), outstanding: total("remaining"), credit: creditCents / 100, balance: (rows.reduce((n, r) => n + cents(r.remaining), 0) - creditCents) / 100, pending: rows.some((r) => r.pending) };
}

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
 const ledger=ownerLedger(j.data,j.owner_id,j.today);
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
  const route = op==="status"?"pontal_wa_run":"pontal_noon";
  const res = await fetch(base + "/rest/v1/rpc/" + route, {
    method: "POST",
    headers: { apikey: service, Authorization: "Bearer " + service, "Content-Type": "application/json" },
    redirect: "error",
    body: JSON.stringify({ op, arg }),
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
 const models=await graphGet("/message_templates?fields=name,status,language,category,components&limit=100");
 const info=await graphGet("?fields=currency");
 const rows=(models.data||[]).filter(t=>t.name.startsWith('pontal_lembrete_vencimento')&&t.language==='pt_BR').map(t=>({name:t.name,status:t.status,category:t.category,body:t.components?.find(x=>x.type==='BODY')?.text}));

 const report={currency:info.currency||null,error:models.error?.code,checked:0,eligible:0,counts:{}};
 const record=state=>report.counts[state]=(report.counts[state]||0)+1;
 try{
 const keys=await rpc("jobs",{id});
 for(const key of keys){
   const j=await rpc("source",{id,key});
   report.checked++;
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
   if(result.state!=="accepted"&&result.code!=="131026")break;
 }
 }catch{report.incomplete=true;}
 await rpc("report",{id,report});
 return new Response("ok");
 }catch{return new Response("",{status:400})}
});