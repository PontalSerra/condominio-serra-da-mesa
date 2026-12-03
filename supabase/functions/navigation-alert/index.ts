import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async request => {
 if (request.method !== 'POST') return new Response(null, {status:405});
 const secret = Deno.env.get('NAVIGATION_CRON_SECRET');
 if (!secret || request.headers.get('x-cron-secret') !== secret) return new Response(null, {status:403});
 const token = Deno.env.get('WHATSAPP_TOKEN');
 const phoneId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID');
 const template = Deno.env.get('WHATSAPP_TEMPLATE_NAVIGATION');
 const version = Deno.env.get('WHATSAPP_GRAPH_VERSION');
 if (!token || !phoneId || !template || !version) return new Response(null, {status:503});

 const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
 const {data, error} = await db.rpc('pontal_navigation_claim_alerts');
 if (error) return new Response(null, {status:500});
 let sent = 0;
 for (const alert of data as {plan_id:string,user_id:string,phone:string}[]) {
  try {
   const result = await fetch(`https://graph.facebook.com/${version}/${phoneId}/messages`, {
    method:'POST',
    signal:AbortSignal.timeout(8000),
    headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},
    body:JSON.stringify({messaging_product:'whatsapp',to:'55'+alert.phone,type:'template',
     template:{name:template,language:{code:'pt_BR'}}})
   });
   if (!result.ok) continue;
   const {error:markError} = await db.rpc('pontal_navigation_alert_sent',{p_id:alert.plan_id,p_user:alert.user_id});
   if (!markError) sent++;
  } catch {
   // Resposta incerta: uma segunda tentativa poderia duplicar o aviso.
  }
 }
 return Response.json({attempted:data.length,sent});
});
