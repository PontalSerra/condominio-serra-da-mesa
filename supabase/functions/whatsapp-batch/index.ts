import {handle} from './service.js';

const env = (key: string) => Deno.env.get(key) || '';
const base = env('SUPABASE_URL');
const service = env('SUPABASE_SERVICE_ROLE_KEY');
const config = {
  mode: env('PONTAL_WA_MODE') || 'off',
  testPhone: env('PONTAL_WA_TEST_PHONE'),
  graph: env('PONTAL_WA_GRAPH_VERSION'),
  cron: env('PONTAL_WA_CRON_SECRET'),
  accountId: env('PONTAL_WA_ACCOUNT_ID'),
  phoneId: env('PONTAL_WA_PHONE_ID'),
  appSecret: env('PONTAL_WA_APP_SECRET'),
  verify: env('PONTAL_WA_VERIFY_TOKEN'),
  token: env('PONTAL_WA_TOKEN')
};

async function getUser(authorization: string|null) {
  if (!authorization || !/^Bearer [^ ]+$/.test(authorization)) return null;
  const res = await fetch(base+'/auth/v1/user', {
    headers:{apikey:env('SUPABASE_ANON_KEY'),authorization}, redirect:'error',
    signal:AbortSignal.timeout(7000)
  });
  return res.ok ? (await res.json()).id : null;
}
async function rpc(op: string, arg: Record<string,unknown>) {
  const route=op.startsWith('support_')?'pontal_wa_support':'pontal_wa_run';
  const res = await fetch(base+'/rest/v1/rpc/'+route, {
    method:'POST', headers:{apikey:service, Authorization:'Bearer '+service,'Content-Type':'application/json'},
    redirect:'error', body: JSON.stringify({op,arg}), signal:AbortSignal.timeout(8000)
  });
  if (!res.ok) throw Error('Falha no registro interno');
  const result=await res.json();
  if(op==='source'&&result?.data&&['invoice','reminder'].includes(result.kind)){
    const terms=await fetch(base+'/rest/v1/rpc/pontal_late_terms',{
      method:'POST',headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'},
      redirect:'error',body:'{}',signal:AbortSignal.timeout(8000)
    });
    if(!terms.ok)throw Error('Regra de atraso indisponível');
    const policy=await terms.json();
    if(!policy||policy.today!==result.today||policy.enabled&&policy.sync==='failed')throw Error('Saldo em conferência');
    result.data.late_fees=policy;
  }
  return result;
}
Deno.serve(req=>handle(req,{config,rpc,getUser}));
