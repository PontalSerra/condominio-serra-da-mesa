import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';

export async function sendReminders(db:SupabaseClient,endpoint:string,token:string,template:string){
 const {data,error}=await db.rpc('pontal_alertas_whatsapp_claim');
 if(error)throw Error('Fila de lembretes indisponível');
 let accepted=0;
 for(const item of data||[]){
  let state='uncertain',provider=null;
  try{
   const response=await fetch(endpoint,{method:'POST',signal:AbortSignal.timeout(8000),
    headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},
    body:JSON.stringify({messaging_product:'whatsapp',to:'55'+item.phone,type:'template',
     template:{name:template,language:{code:'pt_BR'},components:[{type:'body',parameters:[
      {type:'text',text:item.title.replace(/\s+/g,' ').trim()}
     ]}]}})});
   if(response.ok){
    provider=(await response.json()).messages?.[0]?.id||null;
    if(provider)state='accepted';
   }else if(response.status===429){state='retry';}
   else if(response.status>=400&&response.status<500){state='rejected';}
  }catch{ /* Uma resposta incerta não deve repetir a mensagem. */ }
  const saved=await db.rpc('pontal_alertas_whatsapp_finish',{p_id:item.id,p_date:item.day,p_state:state,p_provider:provider});
  if(!saved.error&&state==='accepted')accepted++;
 }
 return {attempted:data.length,accepted};
}
