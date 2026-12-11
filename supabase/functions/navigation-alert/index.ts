import { sendReminders } from './reminders.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async request => {
 if (request.method !== 'POST') return new Response(null, {status:405});
 const secret = Deno.env.get('NAVIGATION_CRON_SECRET');
 if (!secret || request.headers.get('x-cron-secret') !== secret) return new Response(null, {status:403});
 const token = Deno.env.get('WHATSAPP_TOKEN');
 const phoneId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID');
 const template = Deno.env.get('WHATSAPP_TEMPLATE_NAVIGATION');
 const version = Deno.env.get('WHATSAPP_GRAPH_VERSION');
 const remindersTemplate=Deno.env.get('WHATSAPP_TEMPLATE_PERSONAL_ALERT');
 if (!token || !phoneId || !(template||remindersTemplate) || !version) return new Response(null, {status:503});

 const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
 const endpoint=`https://graph.facebook.com/${version}/${phoneId}/messages`;
 const reminders=remindersTemplate?sendReminders(db,endpoint,token,remindersTemplate).catch(()=>null):Promise.resolve({attempted:0,accepted:0});
 const {data,error}=template?await db.rpc('pontal_navigation_claim_alerts'):{data:[],error:null};
 if(error){await reminders;return new Response(null,{status:500});}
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
 const personal=await reminders;
 return Response.json({attempted:data.length,sent,personal},{status:personal?200:503});
});
