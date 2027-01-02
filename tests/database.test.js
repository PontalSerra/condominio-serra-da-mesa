import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import {createHash} from 'node:crypto';import {PGlite} from '@electric-sql/pglite';
const admin='00000000-0000-4000-8000-000000000001',userA='00000000-0000-4000-8000-000000000002',userB='00000000-0000-4000-8000-000000000003';
const ownerA='10000000-0000-4000-8000-000000000001',ownerB='10000000-0000-4000-8000-000000000002';
let db;
async function asUser(id,fn){await db.exec('SET ROLE authenticated');await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[id]);try{return await fn();}finally{await db.exec('RESET ROLE');}}
const settings=()=>Object.fromEntries(['caretaker','lighting','provision','extra'].map(key=>[key,{mode:'include',shares:1}]));
test.before(async()=>{db=new PGlite();await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb NOT NULL DEFAULT '{}');CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;GRANT USAGE ON SCHEMA auth TO authenticated;GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;CREATE SCHEMA storage;CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);CREATE TABLE storage.objects(id uuid DEFAULT gen_random_uuid(),bucket_id text,name text);ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;`);
 for(const file of ['schema.sql','migracao_v0_2.sql','migracao_v0_3_1.sql','importacao_privada.sql','migracao_v0_3_2.sql','migracao_v0_3_4.sql','migracao_v0_3_5.sql','migracao_v0_3_6.sql','migracao_v0_3_7.sql','migracao_v0_3_8.sql','migracao_v0_3_9.sql','migracao_v0_3_10.sql','migracao_v0_3_12.sql','migracao_v0_3_12_mandatos.sql','migracao_v0_3_12_perfis.sql','migracao_v0_3_13.sql','migracao_v0_3_14.sql','migracao_v0_3_14_perfis.sql','migracao_v0_3_14_historico.sql','migracao_v0_3_15.sql','migracao_v0_3_16.sql','migracao_v0_3_17.sql','migracao_v0_3_18.sql','migracao_v0_3_19.sql','migracao_v0_3_20.sql','migracao_v0_3_21.sql','migracao_v0_3_22.sql','migracao_v0_3_23.sql','migracao_v0_3_39_agua.sql','migracao_v0_3_39_painel.sql','migracao_v0_3_39_diagnostico.sql','migracao_v0_3_41_ronda.sql','migracao_v0_3_42_comunidade.sql','migracao_v0_3_42_destaques.sql','migracao_v0_3_66.sql']){const sql=(await fs.readFile(new URL('../supabase/'+file,import.meta.url),'utf8')).replace('create extension if not exists pgcrypto;','');await db.exec(sql);}
 await db.exec('GRANT SELECT ON public.app_admins TO authenticated');
 for(const id of [admin,userA,userB])await db.query('INSERT INTO auth.users(id,email,email_confirmed_at)VALUES($1,$2,now())',[id,id+'@example.invalid']);
 await db.query('INSERT INTO public.app_admins(user_id)VALUES($1)',[admin]);
 await db.query('INSERT INTO public.owners(id,name)VALUES($1,$2),($3,$4)',[ownerA,'Exemplo A',ownerB,'Exemplo B']);
 await db.query('INSERT INTO public.lots(id,number,owner_id,built)VALUES($1,$2,$3,true),($4,$5,$6,false)',['20000000-0000-4000-8000-000000000001','1',ownerA,'20000000-0000-4000-8000-000000000002','2',ownerB]);
});
test.after(async()=>{await db.close();});

test('201 · abertura parcial, dois aparelhos, autorização, reenvio e fechamento completo',async()=>{
 const sql=await fs.readFile(new URL('../supabase/migrations/20270102123000_ronda_por_lote_201.sql',import.meta.url),'utf8');
 await db.exec('BEGIN');
 try{
  await db.exec(sql);await db.exec(sql);
  const run=async(actor,query,args=[])=>{
   await db.exec('SAVEPOINT passo');
   try{
    await db.exec('SET LOCAL ROLE authenticated');
    await db.query("SELECT set_config('request.jwt.claim.sub',$1,true)",[actor]);
    const result=(await db.query('SELECT public.pontal_ronda_'+query+' AS value',args)).rows[0].value;
    await db.exec('RESET ROLE');return result;
   }
   catch(e){await db.exec('ROLLBACK TO passo');throw e;}
   finally{await db.exec('RELEASE passo');}
  };
  const period='2030-10',open=actor=>run(actor,'field_open($1)',[period]),feed=actor=>run(actor,'field_feed()');
  await db.query("INSERT INTO public.lots(id,number,owner_id,built) VALUES(gen_random_uuid(),'3',$1,false)",[ownerB]);
  await db.query("INSERT INTO public.periods(id,due_date) VALUES($1,'2030-11-20')",[period]);
  await db.query('INSERT INTO pontal_ronda.caretaker_accounts(user_id,assigned_by) VALUES($1,$2)',[userA,admin]);
  await assert.rejects(()=>open(userA),/administração/);
  await assert.rejects(()=>feed(userB),/indisponível/);
  await assert.rejects(()=>open(admin),/comuns/);
  for(const kind of ['general','pump','caretaker_water','caretaker_energy'])
   await run(admin,'manage($1,$2)',['meter',{kind,label:kind,code:'TEST-'+kind,status:'active'}]);
  await run(admin,'manage($1,$2)',['meter',{kind:'energy',lot_id:'20000000-0000-4000-8000-000000000001',owner_id:ownerA,label:'Anterior',code:'TEST1',status:'active'}]);
  assert.deepEqual(await open(admin),{period});await open(admin);
  const a=await feed(userA),b=await feed(admin);
  assert.equal(a.targets.length,8);
  assert.equal(a.targets.filter(x=>x.pending_slot).length,3);
  assert.ok(!/owner_id|lot_id|captured_by|previous|Exemplo/.test(JSON.stringify(a)));
  const water=a.targets.find(t=>t.kind==='water'&&t.lot_number==='2/3');
  assert.equal(a.targets.filter(t=>t.lot_number==='2/3').length,2);
  assert.equal(a.targets.some(t=>['2','3'].includes(t.lot_number)),false);
  assert.ok(b.targets.some(t=>t.meter_id===water.meter_id));
  const id='40000000-0000-4000-8000-000000000021',other='40000000-0000-4000-8000-000000000022';
  const submit=(actor,t,photo)=>run(actor,'field_record($1,$2,$3,$4,$5,$6)',[period,t.meter_id,photo,photo?new Date().toISOString():null,photo?-180:null,!photo]);
  await assert.rejects(()=>submit(userB,water,id),/autorizado/);
  await assert.rejects(()=>submit(userA,a.targets.find(t=>t.kind==='general'),id),/fora da ronda/);
  await assert.rejects(()=>run(admin,'manage($1,$2)',['meter',{kind:'water',lot_id:'20000000-0000-4000-8000-000000000002',owner_id:ownerB,label:'Cadastro avulso',code:'EXTRA2',status:'active'}]),/já está na ronda/);
  await db.exec('SAVEPOINT troca');
  await db.query("UPDATE public.lots SET owner_id=$1 WHERE number='3'",[ownerA]);
  await assert.rejects(()=>submit(userA,water,id),/vínculos/);
  await db.exec('ROLLBACK TO troca');
  const first=await submit(userA,water,id);
  assert.equal(first.received,false);
  assert.equal((await submit(userA,water,id)).path,first.path);
  await assert.rejects(()=>submit(admin,water,other),/pendente/);
  await assert.rejects(()=>submit(admin,water,null),/cadastro mudou/);
  await db.query("INSERT INTO storage.objects(bucket_id,name) VALUES('ronda-medidores',$1)",[first.path]);
  await run(userA,'receive($1,$2,$3,now(),-180,true)',[id,period,water.meter_id]);
  assert.equal((await submit(admin,water,other)).other,true);
  assert.equal((await feed(admin)).targets.filter(t=>t.meter_id===water.meter_id&&t.photo?.received_at).length,1);
  assert.equal((await db.query('SELECT owner_id FROM pontal_ronda.meters WHERE id=$1',[water.meter_id])).rows[0].owner_id,ownerB);
  await db.exec('SAVEPOINT nao_encerrar');
  await assert.rejects(()=>db.query('UPDATE pontal_ronda.rounds SET applied_at=now() WHERE period_id=$1',[period]),/posições/);
  await db.exec('ROLLBACK TO nao_encerrar');
  for(const target of (await feed(admin)).targets.filter(t=>t.pending_slot)){
   assert.equal((await submit(admin,target,null)).absent,true);
   assert.equal((await submit(userA,target,null)).absent,true);
   await assert.rejects(()=>submit(userA,target,other),/cadastro mudou/);
  }
  assert.equal((await feed(userA)).targets.length,6);
  assert.equal((await db.query('SELECT * FROM public.meter_readings WHERE period_id=$1',[period])).rows.length,0);
  await db.query('UPDATE pontal_ronda.rounds SET applied_at=now() WHERE period_id=$1',[period]);
  await assert.rejects(()=>submit(userA,water,id),/encerrada/);
 }finally{await db.exec('ROLLBACK');}
});
test('migração reaplicada sem perda de cadastros',async()=>{for(const file of ['migracao_v0_3_1.sql','migracao_v0_3_2.sql','migracao_v0_3_4.sql','migracao_v0_3_5.sql','migracao_v0_3_6.sql','migracao_v0_3_7.sql','migracao_v0_3_8.sql','migracao_v0_3_9.sql','migracao_v0_3_10.sql','migracao_v0_3_12.sql','migracao_v0_3_12_mandatos.sql','migracao_v0_3_12_perfis.sql','migracao_v0_3_13.sql','migracao_v0_3_14.sql','migracao_v0_3_14_perfis.sql','migracao_v0_3_14_historico.sql','migracao_v0_3_15.sql','migracao_v0_3_16.sql','migracao_v0_3_17.sql','migracao_v0_3_18.sql','migracao_v0_3_19.sql','migracao_v0_3_20.sql','migracao_v0_3_21.sql','migracao_v0_3_22.sql','migracao_v0_3_23.sql','migracao_v0_3_39_agua.sql','migracao_v0_3_39_painel.sql','migracao_v0_3_39_diagnostico.sql','migracao_v0_3_41_ronda.sql','migracao_v0_3_42_comunidade.sql','migracao_v0_3_42_destaques.sql','migracao_v0_3_66.sql'])await db.exec(await fs.readFile(new URL('../supabase/'+file,import.meta.url),'utf8'));assert.equal((await db.query('SELECT count(*)::integer AS n FROM public.owners')).rows[0].n,2);});
test('convite vincula somente o cadastro autorizado e não eleva permissão',async()=>{const token='a'.repeat(64),hash=createHash('sha256').update(token).digest('hex');await asUser(admin,()=>db.query('SELECT public.pontal_issue_invite($1,$2)',[ownerA,hash]));const result=await asUser(userA,()=>db.query('SELECT public.pontal_redeem_invite($1) AS result',[token]));assert.equal(result.rows[0].result.ok,true);const visible=await asUser(userA,()=>db.query('SELECT id FROM public.owners'));assert.deepEqual(visible.rows.map(r=>r.id),[ownerA]);const admins=await asUser(userA,()=>db.query('SELECT * FROM public.app_admins'));assert.equal(admins.rows.length,0);const replay=await asUser(userB,()=>db.query('SELECT public.pontal_redeem_invite($1) AS result',[token]));assert.equal(replay.rows[0].result.ok,false);const other=await asUser(userB,()=>db.query('SELECT id FROM public.owners'));assert.equal(other.rows.length,0);const pix=await asUser(userB,()=>db.query('SELECT * FROM public.payment_config'));assert.equal(pix.rows.length,0);const notices=await asUser(userB,()=>db.query('SELECT * FROM public.announcements'));assert.equal(notices.rows.length,0);});
test('condômino não acessa fatura alheia nem regras administrativas',async()=>{const result=await asUser(userA,()=>db.query('SELECT * FROM public.allocation_rules'));assert.equal(result.rows.length,0);await assert.rejects(()=>asUser(userA,()=>db.query('SELECT public.pontal_issue_invite($1,$2)',[ownerB,'b'.repeat(64)])),/administrativo/);await assert.rejects(()=>asUser(userA,()=>db.query('INSERT INTO public.owners(name)VALUES($1)',['Intrusão'])),/row-level security/);await assert.rejects(()=>asUser(userA,()=>db.query('SELECT public.pontal_source_snapshot()')),/administrativo/);});
test('regra com cotas inválidas é rejeitada no banco',async()=>{const s=settings();s.lighting.shares=0;await assert.rejects(()=>asUser(admin,()=>db.query('INSERT INTO public.allocation_rules(owner_id,start_period,settings,reason)VALUES($1,$2,$3,$4)',[ownerB,'2026-11',s,'Teste'])),/cotas inválido/);});
test('fechamento é atômico e bloqueia origem alterada',async()=>{await db.query("INSERT INTO public.periods(id,due_date,pump_inside_general,water_unit_confirmed)VALUES('2026-11','2026-12-10',true,true)");const source=(await asUser(admin,()=>db.query('SELECT public.pontal_source_snapshot() AS s'))).rows[0].s;
 const invoices=[{id:'30000000-0000-4000-8000-000000000001',period_id:'2026-11',owner_id:ownerA,items:[{label:'Taxa',amount:75}],current_amount:75,previous_balance_at_issue:0,snapshot:{}},{id:'30000000-0000-4000-8000-000000000002',period_id:'2026-11',owner_id:ownerB,items:[{label:'Taxa',amount:35}],current_amount:35,previous_balance_at_issue:0,snapshot:{}}];
 await asUser(admin,()=>db.query('UPDATE public.owners SET whatsapp=$1 WHERE id=$2',['11999999999',ownerA]));await assert.rejects(()=>asUser(admin,()=>db.query('SELECT public.pontal_close_month($1,$2,$3,$4)',['2026-11',invoices,{energyDifference:0},source])),/alterados/);assert.equal((await db.query('SELECT count(*)::integer AS n FROM public.invoices')).rows[0].n,0);
 const fresh=(await asUser(admin,()=>db.query('SELECT public.pontal_source_snapshot() AS s'))).rows[0].s;const invalid=structuredClone(invoices);invalid[1].current_amount=36;await assert.rejects(()=>asUser(admin,()=>db.query('SELECT public.pontal_close_month($1,$2,$3,$4)',['2026-11',invalid,{energyDifference:0},fresh])),/não corresponde/);assert.equal((await db.query('SELECT count(*)::integer AS n FROM public.invoices')).rows[0].n,0);
 const fractional=structuredClone(invoices);fractional[1].current_amount=35.25;fractional[1].items[0].amount=35.25;
 await assert.rejects(()=>asUser(admin,()=>db.query('SELECT public.pontal_close_month($1,$2,$3,$4)',['2026-11',fractional,{energyDifference:0},fresh])),/arredondamento/);
 await asUser(admin,()=>db.query('SELECT public.pontal_close_month($1,$2,$3,$4)',['2026-11',invoices,{energyDifference:0},fresh]));assert.equal((await db.query('SELECT count(*)::integer AS n FROM public.invoices')).rows[0].n,2);
 const owned=await asUser(userA,()=>db.query('SELECT owner_id FROM public.invoices'));assert.deepEqual(owned.rows.map(r=>r.owner_id),[ownerA]);
 await assert.rejects(()=>asUser(admin,()=>db.query("UPDATE public.periods SET notes='alteração' WHERE id='2026-11'")),/preservados/);
 await assert.rejects(()=>asUser(admin,()=>db.query('INSERT INTO public.allocation_rules(owner_id,start_period,settings,reason)VALUES($1,$2,$3,$4)',[ownerB,'2026-11',settings(),'Retroativo'])),/fechada/);
 await asUser(admin,()=>db.query('INSERT INTO public.allocation_rules(owner_id,start_period,settings,reason)VALUES($1,$2,$3,$4)',[ownerB,'2026-12',settings(),'Vigência futura']));
});
test('131 · a base confere a transferência, recusa a regra invertida e isola o ajuste por fatura',async()=>{
 await db.exec('begin');
 try{
  const invoice='30000000-0000-4000-8000-000000000001';
  await db.query("insert into public.invoice_deferrals(id,amount,effective_on) values($1,0.12,'2026-12-13')",[invoice]);
  for(const [actor,count] of [[userA,1],[userB,0],[admin,1]]){
   assert.equal((await asUser(actor,()=>db.query('select * from public.invoice_deferrals'))).rows.length,count);
  }
  const validate=(owner,items)=>db.query("select public.pontal_validate_invoice_rounding($1,'2026-12',$2)",[owner,items]);
  const fee={code:'fee',amount:99.95},add={code:'rounding_previous',amount:0.12},sub={code:'rounding_deferred',amount:-0.07};
  await validate(ownerA,[fee,add,sub]);await validate(ownerB,[fee,{code:'rounding_deferred',amount:-0.95}]);
  const snap=(await asUser(admin,()=>db.query('select public.pontal_source_snapshot() s'))).rows[0].s;
  assert.equal(snap.invoice_deferrals[0].id,invoice);
  assert.equal((await db.query("select public.pontal_council_audit_source($1,'2026-12') s",[snap])).rows[0].s.invoice_deferrals.length,1);
  for(const entries of [[fee],[fee,{code:'rounding',amount:0.05}],[fee,add,add,sub],[fee,add,{...sub,amount:0.07}]]){
   await db.exec('savepoint invalid');
   await assert.rejects(()=>validate(ownerA,entries),/arredondamento/);
   await db.exec('rollback to invalid');
  }
 }finally{await db.exec('rollback');}
});
test('anon não pode consultar dados financeiros nem resgatar convite',async()=>{await db.exec('SET ROLE anon');try{await assert.rejects(()=>db.query('SELECT * FROM public.owners'),/permission denied/);await assert.rejects(()=>db.query("SELECT public.pontal_redeem_invite('x')"),/permission denied/);}finally{await db.exec('RESET ROLE');}});
test('importação privada é administrativa, atômica e idempotente',async()=>{const owner='10000000-0000-4000-8000-000000000003',lot='20000000-0000-4000-8000-000000000003';const payload={format:'pontal-serra-import-v1',batch_id:'c'.repeat(64),source_name:'Exemplo fictício',notes:[],source_totals:{},data:{owners:[{id:owner,name:'Exemplo C',whatsapp:'',opening_balance:10,opening_balance_source:'Referência fictícia',monthly_fee:35}],lots:[{id:lot,number:'3',owner_id:owner,built:false,solar_opt_in:false}],periods:[{id:'2027-02',due_date:'2027-03-10',energy_rate:1,general_prev:0,general_curr:0,general_invoice:0,pump_prev:0,pump_curr:0,pump_invoice:0,pump_inside_general:true,water_divisor:1,caretaker:0,review_flags:[]}],meter_readings:[],allocation_rules:[{id:'40000000-0000-4000-8000-000000000003',owner_id:owner,start_period:'2027-02',end_period:null,settings:settings(),fee_override:35,reason:'Exceção fictícia'}],solar_participants:[],solar_transactions:[]}};
 await assert.rejects(()=>asUser(userB,()=>db.query('SELECT public.pontal_import_real_data($1)',[payload])),/administrativo/);
 const first=await asUser(admin,()=>db.query('SELECT public.pontal_import_real_data($1) AS r',[payload]));assert.equal(first.rows[0].r.ok,true);
 const replay=await asUser(admin,()=>db.query('SELECT public.pontal_import_real_data($1) AS r',[payload]));assert.equal(replay.rows[0].r.already_imported,true);
 const changed=structuredClone(payload);changed.data.owners[0].name='Outro nome';await assert.rejects(()=>asUser(admin,()=>db.query('SELECT public.pontal_import_real_data($1)',[changed])),/outros dados/);
 const conflict=structuredClone(payload);conflict.batch_id='d'.repeat(64);const newOwner='10000000-0000-4000-8000-000000000004';conflict.data.owners[0].id=newOwner;conflict.data.owners[0].name='Exemplo D';conflict.data.lots[0].number='1';conflict.data.lots[0].owner_id=newOwner;await assert.rejects(()=>asUser(admin,()=>db.query('SELECT public.pontal_import_real_data($1)',[conflict])),/titularidade/);assert.equal((await db.query('SELECT count(*)::integer AS n FROM public.owners WHERE id=$1',[newOwner])).rows[0].n,0);
});
test('convite expirado não vincula cadastro',async()=>{const token='e'.repeat(64),hash=createHash('sha256').update(token).digest('hex');await asUser(admin,()=>db.query('SELECT public.pontal_issue_invite($1,$2)',[ownerB,hash]));await db.query("UPDATE public.access_invites SET expires_at=now()-interval '1 minute' WHERE token_hash=$1",[hash]);const result=await asUser(userB,()=>db.query('SELECT public.pontal_redeem_invite($1) AS r',[token]));assert.equal(result.rows[0].r.ok,false);});
test('casa independente permite ver o lote e apenas a cobrança própria',async()=>{await asUser(admin,()=>db.query('INSERT INTO public.financial_links(lot_id,owner_id,built,monthly_fee)VALUES($1,$2,true,75)',['20000000-0000-4000-8000-000000000001',ownerB]));const token='f'.repeat(64);await asUser(admin,()=>db.query('SELECT public.pontal_issue_invite($1,$2)',[ownerB,createHash('sha256').update(token).digest('hex')]));await asUser(userB,()=>db.query('SELECT public.pontal_redeem_invite($1)',[token]));const own=await asUser(userB,()=>db.query('SELECT id FROM public.owners'));assert.deepEqual(own.rows.map(r=>r.id),[ownerB]);const lots=await asUser(userB,()=>db.query('SELECT number FROM public.lots ORDER BY number'));assert.deepEqual(lots.rows.map(r=>r.number),['1','2']);const invoices=await asUser(userB,()=>db.query('SELECT owner_id,current_amount FROM public.invoices'));assert.equal(invoices.rows.length,1);assert.equal(invoices.rows[0].owner_id,ownerB);assert.equal(Number(invoices.rows[0].current_amount),35);});

test('demonstrativo coletivo exige fatura própria e não revela dados privados',async()=>{
 const a=(await asUser(userA,()=>db.query('SELECT public.pontal_month_reports() AS r'))).rows[0].r;assert.equal(a.length,1);assert.equal(a[0].period_id,'2026-11');assert.equal(Number(a[0].totals.monthly),110);assert.equal(a[0].status,'closed');
 const serialized=JSON.stringify(a);for(const secret of [ownerA,ownerB,userA,userB,'Exemplo A','Exemplo B','11999999999','opening_balance','weights','decisions'])assert.ok(!serialized.includes(secret),secret);
 await db.query("INSERT INTO public.periods(id,due_date)VALUES('2028-01','2028-02-10')");const after=(await asUser(userA,()=>db.query('SELECT public.pontal_month_reports() AS r'))).rows[0].r;assert.equal(after.length,1);
 const unlinked='00000000-0000-4000-8000-000000000004';await db.query('INSERT INTO auth.users(id,email)VALUES($1,$2)',[unlinked,'unlinked@example.invalid']);assert.deepEqual((await asUser(unlinked,()=>db.query('SELECT public.pontal_month_reports() AS r'))).rows[0].r,[]);
 await db.exec('SET ROLE anon');try{await assert.rejects(()=>db.query('SELECT public.pontal_month_reports()'),/permission denied/);}finally{await db.exec('RESET ROLE');}
});

test('síndico no cadastro não concede gestão aos familiares e painel é administrativo',async()=>{await asUser(admin,()=>db.query('UPDATE public.owners SET is_syndic=true WHERE id=$1',[ownerA]));assert.equal((await db.query('SELECT is_syndic FROM public.owners WHERE id=$1',[ownerA])).rows[0].is_syndic,true);assert.equal((await asUser(userA,()=>db.query('SELECT * FROM public.app_admins'))).rows.length,0);await assert.rejects(()=>asUser(userA,()=>db.query('SELECT public.pontal_access_overview()')),/administrativo/);await assert.rejects(()=>asUser(userA,()=>db.query('UPDATE public.owners SET is_syndic=false WHERE id=$1 RETURNING id',[ownerA])).then(r=>{if(r.rows.length===0)throw Error('row-level security');}),/row-level security/);const overview=(await asUser(admin,()=>db.query('SELECT public.pontal_access_overview() AS r'))).rows[0].r;const access=overview.find(x=>x.owner_id===ownerA);assert.equal(access.users.length,1);assert.equal(access.users[0].user_id,userA);assert.equal(access.users[0].is_admin,false);assert.ok(access.users[0].email);assert.ok(!JSON.stringify(overview).includes('token_hash'));});
test('dois convites para a mesma casa permanecem independentes e revogação é explícita',async()=>{const c='00000000-0000-4000-8000-000000000005',d='00000000-0000-4000-8000-000000000006';for(const u of [c,d])await db.query('INSERT INTO auth.users(id,email,email_confirmed_at)VALUES($1,$2,now())',[u,u+'@example.invalid']);const code1='1'.repeat(64),code2='2'.repeat(64),hash=s=>createHash('sha256').update(s).digest('hex');await asUser(admin,()=>db.query('SELECT public.pontal_issue_personal_invite($1,$2,$3)',[ownerA,hash(code1),'Familiar A']));await asUser(admin,()=>db.query('SELECT public.pontal_issue_personal_invite($1,$2,$3)',[ownerA,hash(code2),'Familiar B']));assert.equal((await db.query('SELECT revoked FROM public.access_invites WHERE token_hash=$1',[hash(code1)])).rows[0].revoked,false);assert.equal((await asUser(c,()=>db.query('SELECT public.pontal_redeem_invite($1) AS r',[code1]))).rows[0].r.ok,true);assert.equal((await asUser(d,()=>db.query('SELECT public.pontal_redeem_invite($1) AS r',[code2]))).rows[0].r.ok,true);assert.equal((await asUser(c,()=>db.query('SELECT * FROM public.app_admins'))).rows.length,0);const all=(await asUser(admin,()=>db.query('SELECT public.pontal_access_overview() AS r'))).rows[0].r.find(x=>x.owner_id===ownerA);assert.equal(all.users.length,3);assert.ok(all.invites.some(i=>i.recipient_label==='Familiar A'&&i.redeemed_at));const code3='3'.repeat(64);await asUser(admin,()=>db.query('SELECT public.pontal_issue_personal_invite($1,$2,$3)',[ownerA,hash(code3),'Revogar']));const id=(await db.query('SELECT id FROM public.access_invites WHERE token_hash=$1',[hash(code3)])).rows[0].id;await assert.rejects(()=>asUser(c,()=>db.query('SELECT public.pontal_revoke_invite($1)',[id])),/administrativo/);await asUser(admin,()=>db.query('SELECT public.pontal_revoke_invite($1)',[id]));assert.equal((await asUser(d,()=>db.query('SELECT public.pontal_redeem_invite($1) AS r',[code3]))).rows[0].r.ok,false);});

test('reabrir arquiva faturas, preserva leituras, exige administrador e permite novo fechamento',async()=>{
 await assert.rejects(()=>asUser(userA,()=>db.query("SELECT public.pontal_reopen_month('2026-11','Teste de reabertura')")),/administrativo/);
 await asUser(admin,async()=>{await db.query("SELECT set_config('pontal.reopening','2026-11',false)");await assert.rejects(()=>db.query("DELETE FROM public.invoices WHERE period_id='2026-11'"),/reabertura auditada/);await db.query("SELECT set_config('pontal.reopening','',false)");});
 const bills=(await db.query("SELECT * FROM public.invoices WHERE period_id='2026-11' ORDER BY id")).rows;
 const before=(await db.query('SELECT count(*)::int AS n FROM public.meter_readings')).rows[0].n;
 await assert.rejects(()=>asUser(admin,()=>db.query("SELECT public.pontal_reopen_month('2026-11','curto')")),/motivo/);
 const result=await asUser(admin,()=>db.query("SELECT public.pontal_reopen_month('2026-11','Conferência local sem recebimentos') AS r"));assert.equal(result.rows[0].r.archived_invoices,2);
 assert.equal((await db.query("SELECT status FROM public.periods WHERE id='2026-11'")).rows[0].status,'draft');assert.equal((await db.query("SELECT count(*)::int AS n FROM public.invoices WHERE period_id='2026-11'")).rows[0].n,0);
 assert.equal((await db.query('SELECT count(*)::int AS n FROM public.meter_readings')).rows[0].n,before);
 assert.equal((await asUser(userA,()=>db.query('SELECT * FROM public.month_reopen_events'))).rows.length,0);
 const event=(await asUser(admin,()=>db.query("SELECT * FROM public.month_reopen_events WHERE period_id='2026-11'"))).rows[0];assert.equal(event.old_invoices.length,2);assert.equal(event.old_period.status,'closed');
 await db.exec('UPDATE public.owners SET opening_balance_reviewed=true');
 const targets=(await db.query('SELECT o.id FROM public.owners o WHERE o.active AND(EXISTS(SELECT 1 FROM public.lots l WHERE l.owner_id=o.id) OR EXISTS(SELECT 1 FROM public.financial_links l WHERE l.owner_id=o.id)) ORDER BY o.id')).rows;
 await assert.rejects(()=>db.query('INSERT INTO public.invoices(id,period_id,owner_id,due_date)VALUES($1,$2,$3,$4)',[bills[0].id,'2026-11',ownerA,'2026-12-10']),/arquivada/);
 const invoices=targets.map((o,i)=>({...bills.find(b=>b.owner_id===o.id),id:'30000000-0000-4000-8000-'+String(i+100).padStart(12,'0'),owner_id:o.id,period_id:'2026-11',items:bills.find(b=>b.owner_id===o.id)?.items||[],current_amount:bills.find(b=>b.owner_id===o.id)?.current_amount||0,previous_balance_at_issue:0,snapshot:{}})),source=(await asUser(admin,()=>db.query('SELECT public.pontal_source_snapshot() AS s'))).rows[0].s;
 await asUser(admin,()=>db.query('SELECT public.pontal_close_month($1,$2,$3,$4)',['2026-11',invoices,{energyDifference:0},source]));assert.equal((await db.query("SELECT sum(current_amount)::numeric AS total FROM public.invoices WHERE period_id='2026-11'")).rows[0].total,'110.00');
});
test('reabertura bloqueia pagamentos, mês posterior, baixas de reserva e envio registrado',async()=>{
 await db.query("INSERT INTO public.payments(owner_id,paid_at,amount)VALUES($1,current_date,10)",[ownerA]);await assert.rejects(()=>asUser(admin,()=>db.query("SELECT public.pontal_reopen_month('2026-11','Revisão com pagamentos')")),/pagamentos/);await db.exec('TRUNCATE public.payments CASCADE');
 await db.exec("UPDATE public.periods SET status='closed',closed_at=now() WHERE id='2027-02'");await assert.rejects(()=>asUser(admin,()=>db.query("SELECT public.pontal_reopen_month('2026-11','Revisão com mês posterior')")),/posterior/);await asUser(admin,()=>db.query("SELECT public.pontal_reopen_month('2027-02','Reabrir competência posterior de teste')"));
 await db.exec("INSERT INTO public.employee_payouts(type,amount,paid_at,period_id)VALUES('13',10,current_date,'2026-11')");await assert.rejects(()=>asUser(admin,()=>db.query("SELECT public.pontal_reopen_month('2026-11','Revisão com reserva paga')")),/reservas/);await db.exec('DELETE FROM public.employee_payouts');
 await db.query("INSERT INTO public.whatsapp_log(owner_id,period_id,kind)VALUES($1,'2026-11','invoice')",[ownerA]);await assert.rejects(()=>asUser(admin,()=>db.query("SELECT public.pontal_reopen_month('2026-11','Revisão com fatura enviada')")),/envio/);
 assert.equal((await db.query("SELECT sum(current_amount)::numeric AS total FROM public.invoices WHERE period_id='2026-11'")).rows[0].total,'110.00');
});
test('documentos e normas são privados, com publicação controlada pela administração',async()=>{
 await asUser(admin,()=>db.query("INSERT INTO public.community_items(title,category,body,published)VALUES('Norma publicada','norma','Texto aprovado',true),('Rascunho privado','documento','Em revisão',false)"));
 const visible=await asUser(userA,()=>db.query('SELECT title FROM public.community_items'));assert.equal(visible.rows.length,1);assert.equal(visible.rows[0].title,'Norma publicada');
 await assert.rejects(()=>asUser(userA,()=>db.query("INSERT INTO public.community_items(title,category)VALUES('Intrusão','norma')")),/row-level security/);
 const outsider='00000000-0000-4000-8000-000000000099';await db.query('INSERT INTO auth.users(id,email,email_confirmed_at)VALUES($1,$2,now())',[outsider,'externo@example.invalid']);assert.equal((await asUser(outsider,()=>db.query('SELECT * FROM public.community_items'))).rows.length,0);
 await db.exec('SET ROLE anon');try{await assert.rejects(()=>db.query('SELECT * FROM public.community_items'),/permission denied/);}finally{await db.exec('RESET ROLE');}
});

test('anexos publicados do mês e do solar são visíveis aos membros antes do fechamento, sem abrir rascunhos',async()=>{
 await db.exec("GRANT USAGE ON SCHEMA storage TO authenticated;GRANT SELECT ON storage.objects TO authenticated");
 await asUser(admin,()=>db.query("INSERT INTO public.community_items(title,category,period_id,context,document_kind,document_path,published)VALUES('Conta de mês em rascunho','documento','2027-02','condominio','conta_energia','documentos/conta-publica',true),('Foto ainda privada','documento','2027-02','condominio','leitura_bomba','documentos/foto-privada',false),('Nota fiscal solar','documento',NULL,'solar','geral','documentos/nota-solar',true)"));
 await db.exec("INSERT INTO storage.objects(bucket_id,name)VALUES('condominium-documents','documentos/conta-publica'),('condominium-documents','documentos/foto-privada'),('condominium-documents','documentos/nota-solar')");
 const rows=(await asUser(userA,()=>db.query("SELECT name FROM storage.objects WHERE bucket_id='condominium-documents' ORDER BY name"))).rows;assert.deepEqual(rows.map(x=>x.name),['documentos/conta-publica','documentos/nota-solar']);
 const outsider='00000000-0000-4000-8000-000000000099';assert.equal((await asUser(outsider,()=>db.query("SELECT name FROM storage.objects WHERE bucket_id='condominium-documents'"))).rows.length,0);
 const changed=(await asUser(userA,()=>db.query("UPDATE public.community_items SET published=true WHERE document_path='documentos/foto-privada' RETURNING id"))).rows;assert.equal(changed.length,0);
 await asUser(admin,()=>db.query("UPDATE public.community_items SET published=false WHERE document_path='documentos/conta-publica'"));assert.equal((await asUser(userA,()=>db.query("SELECT name FROM storage.objects WHERE name='documentos/conta-publica'"))).rows.length,0);
});

test('melhorias são privadas por administrador, persistentes e sem acesso de condôminos',async()=>{
 const note=(await asUser(admin,()=>db.query("INSERT INTO public.improvement_notes(title,problem,app_version)VALUES('Ajustar tela','Problema fictício','0.3.6') RETURNING id,status,note_number"))).rows[0];assert.equal(note.status,'pending');assert.ok(Number(note.note_number)>0);
 await assert.rejects(()=>asUser(userA,()=>db.query("INSERT INTO public.improvement_notes(title,problem)VALUES('Intrusão','Sem autorização')")),/row-level security/);
 assert.equal((await asUser(userA,()=>db.query('SELECT * FROM public.improvement_notes'))).rows.length,0);
 const other='00000000-0000-4000-8000-000000000098';await db.query('INSERT INTO auth.users(id,email,email_confirmed_at)VALUES($1,$2,now())',[other,'outro-admin@example.invalid']);await db.query('INSERT INTO public.app_admins(user_id)VALUES($1)',[other]);assert.equal((await asUser(other,()=>db.query('SELECT * FROM public.improvement_notes'))).rows.length,0);
 await assert.rejects(()=>asUser(other,()=>db.query('INSERT INTO public.improvement_notes(user_id,title,problem)VALUES($1,$2,$3)',[admin,'Outra pessoa','Tentativa de alterar dono'])),/row-level security/);
 await assert.rejects(()=>asUser(admin,()=>db.query("UPDATE public.improvement_notes SET status='done' WHERE id=$1",[note.id])),/check constraint/);
 await asUser(admin,()=>db.query("UPDATE public.improvement_notes SET status='done',resolved_version='0.3.7',resolution='Conferido somente neste teste fictício' WHERE id=$1",[note.id]));
 const resolved=(await asUser(admin,()=>db.query('SELECT status,resolved_at,note_number FROM public.improvement_notes WHERE id=$1',[note.id]))).rows[0];assert.equal(resolved.status,'done');assert.ok(resolved.resolved_at);assert.equal(resolved.note_number,note.note_number);
 await db.exec('SET ROLE anon');try{await assert.rejects(()=>db.query('SELECT * FROM public.improvement_notes'),/permission denied/);}finally{await db.exec('RESET ROLE');}
});

test('explicação provisória exige publicação administrativa, isola cada família e invalida após alteração',async()=>{
 const period='2031-03',a='10000000-0000-4000-8000-000000000031',b='10000000-0000-4000-8000-000000000032',u='00000000-0000-4000-8000-000000000031',v='00000000-0000-4000-8000-000000000032',son='00000000-0000-4000-8000-000000000033';
 for(const id of [u,v,son])await db.query('INSERT INTO auth.users(id)VALUES($1)',[id]);
 await db.query("INSERT INTO public.periods(id,due_date)VALUES($1,'2031-04-10')",[period]);
 await db.query("INSERT INTO public.owners(id,name,login_user_id)VALUES($1,'Família fictícia 1',$2),($3,'Família fictícia 2',$4)",[a,u,b,v]);
 await db.query('INSERT INTO public.owner_members(owner_id,user_id)VALUES($1,$2)',[a,son]);
 const report={period_id:period,status:'draft',energy:{invoice:100},pending:['Unidade da água ainda não confirmada.']},items=[{owner_id:a,calculation:{items:[{code:'energy',amount:40,detail:'Parcela A'}],current_amount:40}},{owner_id:b,calculation:{items:[{code:'energy',amount:60,detail:'Parcela B'}],current_amount:60}}];
 let source=(await asUser(admin,()=>db.query('SELECT public.pontal_source_snapshot() AS s'))).rows[0].s;
 await assert.rejects(()=>asUser(u,()=>db.query('SELECT public.pontal_publish_explanations($1,$2,$3,$4)',[period,report,items,source])),/administrativo/);
 await db.query("UPDATE public.periods SET notes='mudou' WHERE id=$1",[period]);
 await assert.rejects(()=>asUser(admin,()=>db.query('SELECT public.pontal_publish_explanations($1,$2,$3,$4)',[period,report,items,source])),/alterados/);
 source=(await asUser(admin,()=>db.query('SELECT public.pontal_source_snapshot() AS s'))).rows[0].s;
 await asUser(admin,()=>db.query('SELECT public.pontal_publish_explanations($1,$2,$3,$4)',[period,report,items,source]));
 for(const id of [u,son]){const rows=(await asUser(id,()=>db.query('SELECT * FROM public.month_explanations'))).rows;assert.equal(rows.length,1);assert.equal(rows[0].owner_id,a);assert.equal(rows[0].own_calculation.current_amount,40);assert.ok(!JSON.stringify(rows).includes('Parcela B'));}
 assert.equal((await asUser(v,()=>db.query('SELECT * FROM public.month_explanations'))).rows[0].own_calculation.current_amount,60);
 await assert.rejects(()=>asUser(u,()=>db.query('DELETE FROM public.month_explanations')),/permission denied/);
 await db.exec('SET ROLE anon');try{await assert.rejects(()=>db.query('SELECT * FROM public.month_explanations'),/permission denied/);}finally{await db.exec('RESET ROLE');}
 assert.equal((await db.query('SELECT count(*)::int n FROM public.invoices WHERE period_id=$1',[period])).rows[0].n,0);
 await db.query("UPDATE public.periods SET notes='nova alteração' WHERE id=$1",[period]);assert.equal((await asUser(u,()=>db.query('SELECT * FROM public.month_explanations'))).rows.length,0);
 source=(await asUser(admin,()=>db.query('SELECT public.pontal_source_snapshot() AS s'))).rows[0].s;await asUser(admin,()=>db.query('SELECT public.pontal_publish_explanations($1,$2,$3,$4)',[period,report,items,source]));await db.query('UPDATE public.owners SET active=false WHERE id=$1',[a]);assert.equal((await asUser(u,()=>db.query('SELECT * FROM public.month_explanations'))).rows.length,0);
});

test('exclusão é exata, administrativa, auditada e não remove cadastro com vínculo',async()=>{
 const id='46785172-f607-463c-92ef-bf2ffa60e3ae',lot='20000000-0000-4000-8000-000000000099';
 await db.query("INSERT INTO public.owners(id,name,active)VALUES($1,'Teste de Homologação',false)",[id]);await db.query("INSERT INTO public.lots(id,number,owner_id)VALUES($1,'TESTE-01',$2)",[lot,id]);
 await assert.rejects(()=>asUser(userA,()=>db.query('SELECT public.pontal_remove_homologation()')),/administrativo/);
 await assert.rejects(()=>asUser(userA,()=>db.query('SELECT public.pontal_remove_homologation_internal()')),/permission denied/);
 await db.query('INSERT INTO public.owner_members(owner_id,user_id)VALUES($1,$2)',[id,userA]);
 await assert.rejects(()=>asUser(admin,()=>db.query('SELECT public.pontal_remove_homologation()')),/vínculos/);
 assert.equal((await db.query('SELECT count(*)::int n FROM public.lots WHERE id=$1',[lot])).rows[0].n,1);
 await db.query('DELETE FROM public.owner_members WHERE owner_id=$1',[id]);
 await db.query("UPDATE public.owners SET name='Cadastro real alterado' WHERE id=$1",[id]);await assert.rejects(()=>asUser(admin,()=>db.query('SELECT public.pontal_remove_homologation()')),/alterado/);
 await db.query("UPDATE public.owners SET name='Teste de Homologação' WHERE id=$1",[id]);
 const before=(await db.query('SELECT count(*)::int n FROM public.owners WHERE id<>$1',[id])).rows[0].n;
 // Simula o instalador no registro fictício existente de produção.
 await db.exec(await fs.readFile(new URL('../supabase/migracao_v0_3_6.sql',import.meta.url),'utf8'));
 assert.equal((await db.query('SELECT count(*)::int n FROM public.owners WHERE id=$1',[id])).rows[0].n,0);assert.equal((await db.query('SELECT count(*)::int n FROM public.lots WHERE id=$1',[lot])).rows[0].n,0);
 assert.equal((await db.query('SELECT count(*)::int n FROM public.owners')).rows[0].n,before);
 assert.equal((await db.query("SELECT count(*)::int n FROM public.audit_log WHERE table_name='owners' AND record_id=$1 AND operation='DELETE'",[id])).rows[0].n,1);
 assert.equal((await asUser(admin,()=>db.query('SELECT public.pontal_remove_homologation() AS r'))).rows[0].r.already_removed,true);
});

test('voto, Estatuto, gestão, demonstrativo e Minha área respeitam identidade e histórico',async()=>{
 const open=(data)=>asUser(admin,()=>db.query('SELECT public.pontal_open_deliberation($1) AS id',[data])).then(r=>r.rows[0].id);
 const read=(user)=>asUser(user,()=>db.query('SELECT public.pontal_governance_read() AS gov')).then(r=>r.rows[0].gov);
 const ballot=(user,id,owner,vote,reason=null,evidence=null)=>asUser(user,()=>db.query('SELECT public.pontal_record_ballot($1,$2,$3,$4,$5) AS receipt',[id,owner,vote,reason,evidence]));
 const close=(id,starts=null)=>asUser(admin,()=>db.query('SELECT public.pontal_close_deliberation($1,$2,$3) AS result',[id,'Ata fictícia',starts])).then(r=>r.rows[0].result);
 await db.query('UPDATE public.owners SET login_user_id=$1 WHERE id=$2',[userA,ownerA]);
 await db.query('UPDATE public.owners SET login_user_id=$1 WHERE id=$2',[admin,ownerB]);
 const individual=(await asUser(admin,()=>db.query('SELECT public.pontal_my_area() AS own'))).rows[0].own;
 assert.deepEqual(individual.owners.map(o=>o.id),[ownerB]);
 assert.ok(individual.invoices.every(i=>i.owner_id===ownerB));
 const data={notice:'Assembleia fictícia. Votação pelo aplicativo ou ata.',ends_at:'2099-12-31T19:00:00-03:00'};
 await assert.rejects(()=>open({...data,kind:'statute'}),/Confirme/);
 const project=await open({...data,kind:'project',title:'Reforma da porteira',body:'Projeto fictício',minimum_present:1,minimum_yes:1});
 assert.equal((await read(userA)).deliberations.find(d=>d.id===project).my_seats[0].owner_id,ownerA);
 await assert.rejects(()=>ballot(userA,project,ownerB,'yes'),/sem direito/);
 const first=await ballot(userA,project,ownerA,'yes');
 assert.ok(first.rows[0].receipt);
 await assert.rejects(()=>ballot(userA,project,ownerA,'no'),/Já existe/);
 await assert.rejects(()=>close(project),/Aguarde/);
 await db.query("UPDATE public.pontal_deliberations SET ends_at=now()-interval '1 second' WHERE id=$1",[project]);
 const final=await close(project);
 assert.equal(final.status,'approved');
 assert.equal(final.yes,1);
 await assert.rejects(()=>ballot(admin,project,ownerB,'yes'),/encerrada/);
 assert.deepEqual(await close(project),final);
 const published=(await read(userA)).deliberations.find(d=>d.id===project);
 assert.equal(published.assisted_seats.length,0);
 assert.equal(published.minutes_ref,'Ata fictícia');
 assert.equal(published.result.yes,final.yes);

 await db.query('UPDATE public.owners SET login_user_id=NULL WHERE id=$1',[ownerA]);
 await db.query('DELETE FROM public.owner_members WHERE owner_id=$1 AND user_id<>$2',[ownerA,userA]);
 await db.query('INSERT INTO public.owner_members(owner_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[ownerA,userA]);
 await db.query('INSERT INTO public.owner_members(owner_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[ownerB,userB]);
 const statute=await open({...data,kind:'statute',electorate_checked:'on'});
 const statuteSnapshot=(await read(userA)).deliberations.find(d=>d.id===statute);
 assert.equal(statuteSnapshot.minimum_yes,Math.ceil(statuteSnapshot.eligible*2/3));
 assert.deepEqual(statuteSnapshot.my_seats.map(s=>s.owner_id),[ownerA]);
 assert.ok(!(await read(userB)).deliberations.find(d=>d.id===statute).my_seats.some(s=>s.owner_id===ownerB));
 await assert.rejects(()=>ballot(userB,statute,ownerB,'yes'),/sem direito/);
 await assert.rejects(()=>ballot(userA,statute,ownerA,'no','  '),/justificativa/);
 await ballot(userA,statute,ownerA,'no','Justificativa de teste');
 for(const seat of (await read(admin)).deliberations.find(d=>d.id===statute).assisted_seats) {
  await ballot(admin,statute,seat.owner_id,'no','Outra justificativa','Manifestação escrita de teste');
 }
 assert.equal((await close(statute)).status,'rejected');
 assert.deepEqual((await read(userA)).deliberations.find(d=>d.id===statute).statute_objections,[]);
 assert.equal((await read(admin)).deliberations.find(d=>d.id===statute).statute_objections.find(o=>o.reason==='Justificativa de teste').reason,'Justificativa de teste');
 await assert.rejects(()=>asUser(userA,()=>db.query('SELECT reason FROM public.pontal_ballots')),/permission denied/);

 const year=Number((await db.query('SELECT extract(year FROM current_date)::integer AS y')).rows[0].y);
 const starts=(year-1)+'-01-01';
 const ends=(year+1)+'-01-01';
 const lotA='20000000-0000-4000-8000-000000000001',lotB='20000000-0000-4000-8000-000000000002';
 const term={kind:'syndic',starts_on:starts,ends_on:ends,syndic:'Síndico Exemplo',syndic_lot_id:lotB,syndic_account_id:admin,member_1:'Conselheiro A',member_2:'Conselheiro B',member_3:'Conselheiro C',account_1:userA,approval_required:1,minutes_ref:'Ata de eleição fictícia'};
 const registerTerm=data=>asUser(admin,()=>db.query('SELECT public.pontal_record_term($1)',[data]));
 await assert.rejects(()=>registerTerm({...term,syndic_account_id:null}),/conta confirmada vinculada/);
 await assert.rejects(()=>registerTerm({...term,syndic_account_id:userA}),/conta confirmada vinculada/);
 await assert.rejects(()=>asUser(userA,()=>db.query('SELECT public.pontal_record_term($1)',[term])),/administrativo/);
 await registerTerm(term);
 await assert.rejects(()=>registerTerm(term),/intervalo/);
 const residentView=(await read(userA)).terms[0];
 assert.equal(residentView.council.length,0);
 assert.equal(residentView.syndic_lot_number,'2');
 assert.equal(residentView.my_syndic_term,false);
 for(const privateId of [userA,admin,lotB])assert.ok(!JSON.stringify(residentView).includes(privateId));
 assert.equal((await read(admin)).terms[0].my_syndic_term,true);
 const nextEnd=(await db.query("SELECT ($1::date + interval '2 years')::date::text AS day",[ends])).rows[0].day;
 await registerTerm({...term,starts_on:ends,ends_on:nextEnd,syndic:'Nova gestão',syndic_lot_id:lotA,syndic_account_id:userA});
 const termHistory=(await read(userA)).terms;
 assert.deepEqual(termHistory.map(t=>[t.syndic_lot_number,t.my_syndic_term]),[['1',true],['2',false]]);
 await assert.rejects(()=>registerTerm({...term,kind:'council'}),/alternados/);
 await assert.rejects(()=>registerTerm({...term,starts_on:(year+5)+'-02-01',ends_on:(year+7)+'-02-01'}),/janeiro/);
 await assert.rejects(()=>registerTerm({...term,kind:'council',starts_on:year+'-01-01',ends_on:(year+1)+'-01-01'}),/dois anos/);
 await registerTerm({...term,kind:'council',starts_on:year+'-01-01',ends_on:(year+2)+'-01-01'});
 assert.equal((await asUser(userA,()=>db.query('SELECT public.is_admin() AS allowed'))).rows[0].allowed,false);
 const cash={period_id:'2026-11',opening:100,receipts:75,paid:50,notes:'Comprovantes com a secretaria'};
 await asUser(admin,()=>db.query('SELECT public.pontal_publish_cash_report($1)',[cash]));
 assert.equal((await read(userA)).cash_reports[0].receipts,75);

 await db.query("UPDATE public.owners SET opening_balance_reviewed=true WHERE NOT opening_balance_reviewed");
 await db.query("INSERT INTO public.periods(id,due_date,pump_inside_general,water_unit_confirmed)VALUES('2090-01','2090-02-10',true,true)");
 const source=()=>asUser(admin,()=>db.query('SELECT public.pontal_source_snapshot() AS s')).then(r=>r.rows[0].s);
 const send=async()=>{const snapshot=await source();return asUser(admin,()=>db.query("SELECT public.pontal_submit_council_review('2090-01',$1,$2) AS id",[snapshot,{rows:[[75]]}])).then(r=>r.rows[0].id);};
 const oldReview=await send();
 await db.query('UPDATE public.pontal_council_reviews SET audit_source=NULL WHERE id=$1',[oldReview]);
 const review=await send();
 assert.notEqual(review,oldReview);
 assert.equal(await send(),review);
 const audit=(id,reviewId=review)=>asUser(id,()=>db.query('SELECT public.pontal_get_council_audit($1) AS info',[reviewId])).then(r=>r.rows[0].info);
 const firstAudit=await audit(userA);
 assert.equal(firstAudit.period_id,'2090-01');
 assert.equal(firstAudit.source.periods[0].general_invoice,0);
 assert.ok(firstAudit.source.owners.every(o=>!('whatsapp' in o)&&!('login_user_id' in o)));
 assert.ok(firstAudit.source.payments.every(p=>!('reference' in p)&&!('method' in p)));
 await assert.rejects(()=>audit(admin),/indisponível/);
 await assert.rejects(()=>audit(userB),/indisponível/);
 await assert.rejects(()=>asUser(admin,()=>db.query('INSERT INTO public.pontal_technical_admins(user_id) VALUES($1)',[admin])),/permission denied/);
 await assert.rejects(()=>asUser(userA,()=>db.query('SELECT audit_source FROM public.pontal_council_reviews')),/permission denied/);
 const technician='00000000-0000-4000-8000-000000000091';
 await db.query('INSERT INTO auth.users(id,email,email_confirmed_at) VALUES($1,$2,now())',[technician,'tecnico@example.invalid']);
 await db.query('INSERT INTO public.app_admins(user_id) VALUES($1)',[technician]);
 await db.query('INSERT INTO public.pontal_technical_admins(user_id) VALUES($1)',[technician]);
 assert.deepEqual(await audit(technician),firstAudit);
 const councilList=id=>asUser(id,()=>db.query('SELECT public.pontal_council_review_list() AS reviews')).then(r=>r.rows[0].reviews);
 assert.equal((await councilList(technician))[0].can_audit,true);
 assert.equal((await councilList(technician))[0].can_review,false);
 assert.equal((await councilList(admin))[0].can_audit,false);
 const reviewTerm=(await db.query('SELECT term_id FROM public.pontal_council_reviews WHERE id=$1',[review])).rows[0].term_id;
 await db.query("UPDATE public.pontal_management_terms SET starts_on=starts_on-interval '4 years',ends_on=ends_on-interval '4 years' WHERE id=$1",[reviewTerm]);
 await assert.rejects(()=>audit(userA),/indisponível/);
 assert.deepEqual(await audit(technician),firstAudit);
 await db.query('UPDATE public.pontal_management_terms SET starts_on=$2,ends_on=$3 WHERE id=$1',[reviewTerm,year+'-01-01',(year+2)+'-01-01']);
 await db.query("UPDATE public.periods SET general_invoice=20 WHERE id='2090-01'");
 assert.deepEqual(await audit(userA),firstAudit);
 await db.query("UPDATE public.periods SET general_invoice=0 WHERE id='2090-01'");
 await assert.rejects(()=>asUser(userB,()=>db.query("SELECT public.pontal_council_review_decision($1,'approve','')",[review])),/fora do Conselho/);
 await asUser(userA,()=>db.query("SELECT public.pontal_council_review_decision($1,'return','Conferir a planilha')",[review]));
 const revised=await send();
 assert.notEqual(revised,review);
 await asUser(userA,()=>db.query("SELECT public.pontal_council_review_decision($1,'approve','')",[revised]));
 const course=(await asUser(userA,()=>db.query('SELECT public.pontal_council_review_list() AS reviews'))).rows[0].reviews;
 assert.equal(course.find(r=>r.id===revised).decisions[0].decision,'approve');
 assert.equal(course.find(r=>r.id===revised).can_audit,true);
 assert.deepEqual((await asUser(userB,()=>db.query('SELECT public.pontal_council_review_list() AS reviews'))).rows[0].reviews,[]);
 const validStatute=await open({...data,kind:'statute',electorate_checked:'on'});
 const validSnapshot=(await read(admin)).deliberations.find(d=>d.id===validStatute);
 for(const [idx,seat] of validSnapshot.assisted_seats.entries()) {
  const vote=idx<validSnapshot.minimum_yes?'yes':'no';
  await ballot(admin,validStatute,seat.owner_id,vote,vote==='no'?'Justificativa escrita':null,'Manifestação escrita de teste');
 }
 const approved=await close(validStatute,starts);
 assert.equal(approved.status,'approved');
 assert.equal(approved.yes,validSnapshot.minimum_yes);
 const targets=(await db.query("SELECT o.id FROM public.owners o WHERE o.active AND (EXISTS(SELECT 1 FROM public.lots l WHERE l.owner_id=o.id) OR EXISTS(SELECT 1 FROM public.financial_links f WHERE f.owner_id=o.id)) ORDER BY o.id")).rows;
 const bills=targets.map((o,i)=>({id:'90000000-0000-4000-8000-'+String(i+100).padStart(12,'0'),period_id:'2090-01',owner_id:o.id,items:[{label:'Taxa',amount:75}],current_amount:75,previous_balance_at_issue:0,snapshot:{}}));
 const snapshot=await source();
 const issued=await asUser(admin,()=>db.query("SELECT public.pontal_close_reviewed_month('2090-01',$1,$2,$3) AS r",[bills,{energyDifference:0},snapshot]));
 assert.equal(issued.rows[0].r.invoices,targets.length);
 await db.query("INSERT INTO public.periods(id,due_date) VALUES('2090-02','2090-03-10')");
 await assert.rejects(()=>db.query("UPDATE public.periods SET status='closed' WHERE id='2090-02'"),/aprovação do Conselho/);
});

test('cadastro pessoal completo exige foto em cada conta, mantém lotes e protege CPF',async()=>{
 const path=userA+'/60000000-0000-4000-8000-000000000001.jpg';
 const portrait=()=>asUser(userA,()=>db.query("SELECT public.pontal_portrait_permission($1,'upload') AS allowed",[path])).then(r=>r.rows[0].allowed);
 assert.equal(await portrait(),true);
 await asUser(admin,()=>db.query('SELECT public.pontal_set_primary_account($1,$2)',[ownerA,userA]));
 assert.equal(await portrait(),true);
 const profile=(actor,owner,name,cpf,phone,photo=null)=>asUser(actor,()=>db.query('SELECT public.pontal_save_profile_full($1,$2,$3,$4,$5,$6,$7,$8) AS data',[owner,name,cpf,phone,photo,'1980-01-01',{cep:'70000000',street:'Rua fictícia',number:'1',district:'Bairro fictício',city:'Cidade fictícia',uf:'DF'},{has_coowners:false,coowners:[]}])).then(r=>r.rows[0].data);
 await assert.rejects(()=>profile(userA,ownerA,'Nome Completo de Teste','52998224725','61999999999'),/foto 3×4/);
 await assert.rejects(()=>profile(userA,ownerB,'Nome Completo de Teste','52998224725','61999999999'),/vinculada/);
 await db.query("INSERT INTO storage.objects(bucket_id,name) VALUES('pontal-responsible-portraits',$1)",[path]);
 await assert.rejects(()=>profile(userA,ownerA,'Nome Completo de Teste','00000000000','61999999999',path),/CPF/);
 const stored=await profile(userA,ownerA,'Nome Completo de Teste','529.982.247-25','(61) 99999-9999',path);
 assert.equal(stored.photo_path,path);
 await assert.rejects(()=>profile(userA,ownerA,'Nome Completo Corrigido','52998224725','61988887777'),/autorização/);
 await asUser(userA,()=>db.query('SELECT public.pontal_request_profile_edit($1,$2)',[ownerA,'Correção do telefone']));
 const release=()=>asUser(admin,()=>db.query('SELECT public.pontal_profile_edit_info(NULL) AS data')).then(r=>r.rows[0].data);
 assert.ok((await release()).requests.some(r=>r.owner_id===ownerA&&r.reason==='Correção do telefone'));
 await assert.rejects(()=>asUser(userA,()=>db.query('SELECT public.pontal_authorize_profile_edit($1,$2)',[ownerA,userA])),/administrativa/);
 await asUser(admin,()=>db.query('SELECT public.pontal_authorize_profile_edit($1,$2)',[ownerA,userA]));
 assert.equal((await release()).requests.length,0);
 await assert.rejects(()=>profile(userA,ownerA,'Nome','52998224725','61988887777'),/nome completo/);
 assert.equal((await profile(userA,ownerA,'Nome Completo Corrigido','52998224725','61988887777')).photo_path,path);
 await assert.rejects(()=>profile(userA,ownerA,'Nome Completo Corrigido','52998224725','61999999999'),/autorização/);
 const edit=(await asUser(admin,()=>db.query('SELECT public.pontal_profile_edit_info($1,$2) AS data',[ownerA,userA]))).rows[0].data;
 assert.equal(edit.status,'locked');
 assert.ok(edit.history.some(row=>row.before_data.phone==='61999999999'&&row.after_data.phone==='61988887777'));
 await assert.rejects(()=>asUser(userA,()=>db.query('SELECT * FROM public.pontal_registration_history')),/permission denied/);
 assert.deepEqual((await db.query('SELECT number FROM public.lots WHERE owner_id=$1',[ownerA])).rows.map(r=>r.number),['1']);
 await assert.rejects(()=>profile(userB,ownerB,'Familiar de Exemplo','11144477735','61988888888'),/foto 3×4/);
 const guestPath=userB+'/60000000-0000-4000-8000-000000000002.jpg';
 await db.query("INSERT INTO storage.objects(bucket_id,name) VALUES('pontal-responsible-portraits',$1)",[guestPath]);
 const guest=await profile(userB,ownerB,'Familiar de Exemplo','11144477735','61988888888',guestPath);
 assert.equal(guest.photo_path,guestPath);
 await assert.rejects(()=>profile(userB,ownerB,'Nome','11144477735','61988888888'),/autorização/);
 const portraits=await asUser(admin,()=>db.query('SELECT public.pontal_admin_portraits() AS p'));
 assert.ok(portraits.rows[0].p.some(p=>p.user_id===userA&&p.photo_path===path));
 assert.ok(!JSON.stringify(portraits.rows[0].p).includes('cpf'));
 await assert.rejects(()=>asUser(userA,()=>db.query('SELECT public.pontal_admin_portraits()')),/administrativo/);
 assert.equal((await asUser(admin,()=>db.query("SELECT public.pontal_portrait_permission($1,'read') AS allowed",[guestPath]))).rows[0].allowed,true);
 await asUser(admin,()=>db.query('SELECT public.pontal_authorize_profile_edit($1,$2)',[ownerB,userB]));
 await assert.rejects(()=>profile(userB,ownerB,'Familiar de Exemplo','11144477735','61988888888',path),/próprio cadastro/);
 await assert.rejects(()=>asUser(userB,()=>db.query('SELECT public.pontal_owner_profile($1,$2)',[ownerA,userA])),/administrativo/);
 await assert.rejects(()=>asUser(userB,()=>db.query('SELECT cpf FROM public.pontal_personal_profiles')),/permission denied/);
 const permissions=(await asUser(userB,()=>db.query("SELECT public.pontal_portrait_permission($1,'read') AS view",[path]))).rows[0];
 assert.equal(permissions.view,true);
 const makeHash='f'.repeat(63)+'0';
 await assert.rejects(()=>asUser(userB,()=>db.query('SELECT public.pontal_issue_household_invite($1,$2,$3)',[ownerB,makeHash,'Outro Familiar'])),/conta principal/);
 const invite=(await asUser(userA,()=>db.query('SELECT public.pontal_issue_household_invite($1,$2,$3) AS id',[ownerA,makeHash,'Outro Familiar']))).rows[0];
 assert.ok(invite.id);
});

test('cancelamentos e devoluções preservam depósito, validam limites, identidade e repetição',async()=>{
 const payment='a0000000-0000-4000-8000-000000000001',event='b0000000-0000-4000-8000-000000000001';
 const day=(await db.query("select (now() AT TIME ZONE 'America/Sao_Paulo')::date::text as d")).rows[0].d;
 await asUser(admin,()=>db.query('insert into public.payments(id,owner_id,paid_at,amount)values($1,$2,$3,1000)',[payment,ownerA,day]));
 const adjust=(who,id,kind,amount,reason='Conferência documentada',ref='Comprovante de teste')=>asUser(who,()=>db.query('select public.pontal_adjust_payment($1,$2,$3,$4,$5,$6,$7) as r',[id,payment,kind,amount,day,reason,ref]));
 await assert.rejects(()=>adjust(userA,event,'refund',100),/administrativo/);
 await assert.rejects(()=>adjust(admin,event,'refund',100,''),/justificativa/);
 await assert.rejects(()=>adjust(admin,event,'refund',100,'Motivo',''),/referência/);
 await adjust(admin,event,'refund',100);await adjust(admin,event,'refund',100);
 assert.equal((await db.query('select count(*)::int as n from public.payment_adjustments where payment_id=$1',[payment])).rows[0].n,1);
 assert.equal(Number((await db.query('select amount from public.payments where id=$1',[payment])).rows[0].amount),1000);
 await assert.rejects(()=>adjust(admin,'b0000000-0000-4000-8000-000000000002','refund',901),/excede/);
 await assert.rejects(()=>adjust(admin,'b0000000-0000-4000-8000-000000000003','cancel',100),/todo o saldo/);
 await adjust(admin,'b0000000-0000-4000-8000-000000000004','cancel',900);
 await assert.rejects(()=>adjust(admin,'b0000000-0000-4000-8000-000000000005','refund',1),/excede/);
 await assert.rejects(()=>asUser(admin,()=>db.query('delete from public.payments where id=$1',[payment])),/Histórico preservado/);
 assert.equal((await asUser(userA,()=>db.query('select * from public.payment_adjustments where payment_id=$1',[payment]))).rows.length,2);
 assert.equal((await asUser(userB,()=>db.query('select * from public.payment_adjustments where payment_id=$1',[payment]))).rows.length,0);
 await assert.rejects(()=>asUser(userA,()=>db.query('delete from public.payment_adjustments where payment_id=$1',[payment])),/permission denied/);
 const source=(await asUser(admin,()=>db.query('select public.pontal_source_snapshot() as s'))).rows[0].s;
 assert.equal(source.payment_adjustments.filter(e=>e.payment_id===payment).length,2);
 const fin=(await db.query('select public.pontal_financial_source() as s')).rows[0].s;assert.deepEqual(source,fin);
});
test('saldo inicial só recebe competências documentadas que conciliam com o valor cadastrado',async()=>{
 const own='c0000000-0000-4000-8000-000000000001';await db.query("insert into public.owners(id,name,opening_balance)values($1,'Saldo inicial de teste',50)",[own]);
 const set=(parts,reason='Planilha conferida')=>asUser(admin,()=>db.query('select public.pontal_set_opening_breakdown($1,$2,$3)',[own,parts,reason]));
 await assert.rejects(()=>set([{period:'2025-01',amount:49}]),/somar exatamente/);
 await assert.rejects(()=>set([{period:'2025-01',amount:25},{period:'2025-01',amount:25}]),/duplicidades/);
 await set([{period:'2025-01',amount:20},{period:'2025-02',amount:30}]);
 assert.equal((await db.query('select opening_breakdown from public.owners where id=$1',[own])).rows[0].opening_breakdown.length,2);
});

test('carteirinha usa a própria identidade, protege CPF e invalida QR após mudanças e suspensão',async()=>{
 const primary='f0000000-0000-4000-8000-000000000001',member='f0000000-0000-4000-8000-000000000002',outsider='f0000000-0000-4000-8000-000000000003';
 const owner='f1000000-0000-4000-8000-000000000001',lot='f2000000-0000-4000-8000-000000000001';
 const cpf=base=>{let s=base;for(let n=10;n<=11;n++){const total=[...s].reduce((sum,d,i)=>sum+Number(d)*(n-i),0);s+=String((total*10%11)%10);}return s;};
 const financial=async()=>(await db.query('SELECT (SELECT count(*) FROM public.invoices) AS invoices,(SELECT sum(current_amount) FROM public.invoices) AS billed,(SELECT count(*) FROM public.payments) AS payments,(SELECT sum(amount) FROM public.payments) AS paid')).rows[0];
 const before=await financial();
 for(const id of [primary,member,outsider])await db.query('INSERT INTO auth.users(id)VALUES($1)',[id]);
 await db.query("INSERT INTO public.owners(id,name,login_user_id)VALUES($1,'Titular fictício da carteirinha',$2)",[owner,primary]);
 await db.query("INSERT INTO public.lots(id,number,owner_id)VALUES($1,'CARTEIRA-01',$2)",[lot,owner]);
 await db.query('INSERT INTO public.owner_members(owner_id,user_id)VALUES($1,$2)',[owner,member]);
 await db.query("INSERT INTO public.pontal_personal_profiles(user_id,full_name,cpf,phone)VALUES($1,'Titular fictício',$2,'61999999999'),($3,'Pessoa vinculada',$4,'61988888888')",[primary,cpf('123456789'),member,cpf('987654321')]);
 const mine=id=>asUser(id,async()=>(await db.query('SELECT public.pontal_my_member_card() AS card')).rows[0].card);
 const verify=async token=>{await db.exec('SET ROLE anon');try{return(await db.query('SELECT public.pontal_verify_member_card($1) AS card',[token])).rows[0].card;}finally{await db.exec('RESET ROLE');}};
 await assert.rejects(()=>mine(primary),/Complete seu cadastro/);
 for(const id of [primary,member]){
  const path=id+'/portrait.jpg';
  await db.query("INSERT INTO storage.objects(bucket_id,name)VALUES('pontal-responsible-portraits',$1)",[path]);
  await db.query("UPDATE public.pontal_personal_profiles SET photo_path=$1,birth_date='1980-01-01',address=$3 WHERE user_id=$2",[path,id,{cep:'70000000',street:'Rua fictícia',number:'1',district:'Bairro fictício',city:'Cidade fictícia',uf:'DF'}]);
 }
 const first=await mine(primary),second=await mine(primary),linked=await mine(member);
 assert.equal(first.number,second.number);assert.equal(first.verification_token,second.verification_token);
 assert.equal(first.cpf,cpf('123456789'));assert.equal(linked.cpf,cpf('987654321'));
 assert.equal(linked.relationship,'authorized');assert.equal(first.relationship,'owner');
 assert.notEqual(linked.verification_token,first.verification_token);assert.equal(first.lots[0].number,'CARTEIRA-01');
 const publicResult=await verify(first.verification_token);
 assert.equal(publicResult.valid,true);assert.deepEqual(Object.keys(publicResult).sort(),['checked_at','issued_on','message','number','valid']);
 for(const id of [primary,member,admin]){
  await assert.rejects(()=>asUser(id,()=>db.query('SELECT * FROM public.pontal_member_cards')),/permission denied/);
  await assert.rejects(()=>asUser(id,()=>db.query('SELECT public.pontal_member_card_identity($1)',[primary])),/permission denied/);
 }
 await db.exec('SET ROLE anon');try{await assert.rejects(()=>db.query('SELECT public.pontal_my_member_card()'),/permission denied/);}finally{await db.exec('RESET ROLE');}
 await assert.rejects(()=>mine(outsider),/Complete seu cadastro/);
 assert.equal((await verify('not-a-token')).valid,false);assert.equal((await verify(outsider)).valid,false);
 await db.query("UPDATE public.pontal_personal_profiles SET full_name='Nome corrigido do titular' WHERE user_id=$1",[primary]);
 assert.equal((await verify(first.verification_token)).valid,false);
 const corrected=await mine(primary);assert.equal(corrected.number,first.number);assert.notEqual(corrected.verification_token,first.verification_token);
 assert.equal((await verify(corrected.verification_token)).valid,true);
 await db.query('UPDATE public.owners SET active=false WHERE id=$1',[owner]);
 assert.equal((await verify(corrected.verification_token)).valid,false);assert.equal((await verify(linked.verification_token)).valid,false);
 await assert.rejects(()=>mine(primary),/Complete seu cadastro/);
 await db.query('UPDATE public.owners SET active=true WHERE id=$1',[owner]);
 await db.query('DELETE FROM public.owner_members WHERE owner_id=$1 AND user_id=$2',[owner,member]);
 assert.equal((await verify(linked.verification_token)).valid,false);await assert.rejects(()=>mine(member),/Complete seu cadastro/);
 await db.query("UPDATE public.pontal_member_cards SET revoked_at=now() WHERE user_id=$1",[primary]);
 assert.equal((await verify(corrected.verification_token)).valid,false);await assert.rejects(()=>mine(primary),/suspensa/);
 await db.exec(await fs.readFile(new URL('../supabase/migracao_v0_3_13.sql',import.meta.url),'utf8'));
 assert.equal((await verify(corrected.verification_token)).valid,false);
 assert.deepEqual(await financial(),before);
});

test('histórico preserva fatura e caixa, é atômico, idempotente e respeita RLS',async()=>{
 const o='14000000-0000-4000-8000-000000000001',u='14000000-0000-4000-8000-000000000002',bill='14000000-0000-4000-8000-000000000003',old='14000000-0000-4000-8000-000000000004',cash='14000000-0000-4000-8000-000000000005';
 await db.query('INSERT INTO auth.users(id,email_confirmed_at)VALUES($1,now())',[u]);await db.query("INSERT INTO public.owners(id,name,login_user_id,opening_balance)VALUES($1,'Histórico fictício',$2,90)",[o,u]);await db.query("INSERT INTO public.periods(id,due_date)VALUES('2024-02','2024-03-20')");await db.query("INSERT INTO public.invoices(id,owner_id,period_id,due_date,current_amount,previous_balance_at_issue)VALUES($1,$2,'2024-02','2024-03-20',100,90)",[bill,o]);assert.equal(Number((await db.query('SELECT previous_balance_at_issue FROM public.invoices WHERE id=$1',[bill])).rows[0].previous_balance_at_issue),0);
 await db.query("INSERT INTO public.payments(id,owner_id,paid_at,amount)VALUES($1,$2,'2024-02-20',50)",[cash,o]);
 const before=(await db.query('SELECT row_to_json(i) r FROM public.invoices i WHERE id=$1',[bill])).rows[0].r;
 const hash=async()=>(await db.query("SELECT encode(sha256(convert_to(public.pontal_history_input_state()::text,'UTF8')),'hex') h")).rows[0].h;
 const payload={batch_id:'historical-fixture',source_hash:'b'.repeat(64),expected_state_hash:await hash(),invoices:[{id:old,owner_id:o,period_id:'2024-01',due_date:'2024-02-20',original_amount:90,remaining_amount:40,paid_date:null,source_name:'EXEMPLO.xlsx',source_key:'fixture-row-1',source_payload:{PAGO:false},items:[{label:'Original',amount:90}]}],owners:[{owner_id:o,residual:0,notes:[]}],payment_links:[{payment_id:cash,owner_id:o,amount:50,paid_at:'2024-02-20',source_key:'fixture-row-1',debt_targets:['history:'+old],allocations:[{debt_id:'history:'+old,amount:50}]}],policy:{recalculation:false}};
 await assert.rejects(()=>asUser(u,()=>db.query('SELECT public.pontal_import_historical($1)',[payload])),/administrativo/);
 await assert.rejects(()=>asUser(admin,()=>db.query('SELECT public.pontal_import_historical($1)',[{...payload,expected_state_hash:'0'.repeat(64)}])),/mudaram/);
 const invalid=structuredClone(payload);invalid.invoices[0].period_id='2024-02';invalid.invoices[0].due_date='2024-03-20';await assert.rejects(()=>asUser(admin,()=>db.query('SELECT public.pontal_import_historical($1)',[invalid])),/já emitida/);
 assert.equal((await db.query('SELECT count(*)::int n FROM public.historical_invoices WHERE id=$1',[old])).rows[0].n,0);
 assert.equal((await asUser(admin,()=>db.query('SELECT public.pontal_import_historical($1) r',[payload]))).rows[0].r.ok,true);
 assert.equal((await asUser(admin,()=>db.query('SELECT public.pontal_import_historical($1) r',[payload]))).rows[0].r.already_imported,true);
 assert.deepEqual((await db.query('SELECT row_to_json(i) r FROM public.invoices i WHERE id=$1',[bill])).rows[0].r,before);
 assert.equal(Number((await db.query('SELECT amount FROM public.payments WHERE id=$1',[cash])).rows[0].amount),50);
 assert.equal((await asUser(u,()=>db.query('SELECT * FROM public.historical_invoices'))).rows.length,1);assert.equal((await asUser(userB,()=>db.query('SELECT * FROM public.historical_invoices'))).rows.length,0);
 await assert.rejects(()=>asUser(admin,()=>db.query('UPDATE public.historical_invoices SET original_amount=1 WHERE id=$1',[old])),/permission denied/);await assert.rejects(()=>db.query('UPDATE public.historical_invoices SET original_amount=1 WHERE id=$1',[old]),/preservado/);
 const assisted=await asUser(admin,()=>db.query('SELECT public.pontal_create_payment_request($1,$2,$3,$4) AS r',[o,[bill],100,[{id:bill,amount:100}]]));
 assert.equal(assisted.rows[0].r.owner_id,o);
 assert.equal(assisted.rows[0].r.created_by,admin);
 await assert.rejects(()=>asUser(admin,()=>db.query('SELECT public.pontal_create_payment_request($1,$2,$3,$4)',[ownerB,[bill],100,[{id:bill,amount:100}]])),/selecionadas/);
 const lines=[{id:bill,amount:100}];const request=(await asUser(u,()=>db.query('SELECT public.pontal_create_payment_request($1,$2,$3,$4) r',[o,[bill],100,lines]))).rows[0].r;
 await assert.rejects(()=>asUser(userB,()=>db.query('SELECT public.pontal_create_payment_request($1,$2,$3,$4)',[o,[bill],100,lines])),/autorizado/);
 await assert.rejects(()=>asUser(u,()=>db.query('SELECT public.pontal_record_payment($1,$2,$3,$4,$5,$6,$7,$8)',['14000000-0000-4000-8000-000000000006',o,'2024-03-20',100,'Pix','Teste',[],request.id])),/administrativo/);
 const args=['14000000-0000-4000-8000-000000000006',o,'2024-03-20',100,'Pix','Teste',[],request.id];
 assert.equal((await asUser(admin,()=>db.query('SELECT public.pontal_record_payment($1,$2,$3,$4,$5,$6,$7,$8) r',args))).rows[0].r.ok,true);
 assert.equal((await asUser(admin,()=>db.query('SELECT public.pontal_record_payment($1,$2,$3,$4,$5,$6,$7,$8) r',args))).rows[0].r.already_recorded,true);
 assert.deepEqual((await db.query('SELECT debt_targets FROM public.payments WHERE id=$1',[args[0]])).rows[0].debt_targets,[bill]);
});

test('coproprietário pode convidar, autorizado não se promove e representantes podem diferir',async()=>{
 const o='14000000-0000-4000-8000-000000000011',primary='14000000-0000-4000-8000-000000000012',co='14000000-0000-4000-8000-000000000013',guest='14000000-0000-4000-8000-000000000014';
 for(const id of [primary,co,guest])await db.query('INSERT INTO auth.users(id,email,email_confirmed_at)VALUES($1,$2,now())',[id,id+'@example.invalid']);await db.query("INSERT INTO public.owners(id,name,login_user_id)VALUES($1,'Vínculo fictício',$2)",[o,primary]);
 const code='d'.repeat(64);await asUser(primary,()=>db.query('SELECT public.pontal_issue_link_invite($1,$2,$3,$4,$5)',[o,createHash('sha256').update(code).digest('hex'),'Coproprietário Exemplo','61911112222','co_owner']));assert.equal((await asUser(co,()=>db.query('SELECT public.pontal_redeem_invite($1) r',[code]))).rows[0].r.ok,true);
 assert.equal((await db.query('SELECT relationship FROM public.owner_members WHERE owner_id=$1 AND user_id=$2',[o,co])).rows[0].relationship,'co_owner');
 await db.query("INSERT INTO public.owner_members(owner_id,user_id,relationship)VALUES($1,$2,'authorized')",[o,guest]);
 await assert.rejects(()=>asUser(guest,()=>db.query('SELECT public.pontal_set_owner_roles($1,$2,$3)',[o,guest,guest])),/autorização/);
 await assert.rejects(()=>asUser(co,()=>db.query('SELECT public.pontal_set_owner_roles($1,$2,$3)',[o,primary,co])),/autorização/);
 await asUser(admin,()=>db.query('SELECT public.pontal_set_owner_roles($1,$2,$3)',[o,primary,co]));const row=(await db.query('SELECT billing_contact_user_id,voting_contact_user_id FROM public.owners WHERE id=$1',[o])).rows[0];assert.equal(row.billing_contact_user_id,primary);assert.equal(row.voting_contact_user_id,co);
 await assert.rejects(()=>asUser(primary,()=>db.query('SELECT public.pontal_save_profile_full($1,$2,$3,$4,$5,$6,$7,$8)',[o,'Pessoa Exemplo','52998224725','61911112222',null,null,{},{}])),/nascimento/);
 await assert.rejects(()=>asUser(primary,()=>db.query('SELECT public.pontal_save_profile_full($1,$2,$3,$4,$5,$6,$7,$8)',[o,'Pessoa Exemplo','52998224725','61911112222',null,'2000-01-01',{},{}])),/endereço/);
 const own=(await asUser(co,()=>db.query('SELECT public.pontal_my_ownerships() r'))).rows[0].r.find(x=>x.owner_id===o);assert.equal(own.can_manage,true);assert.ok(own.users.some(x=>x.relationship==='co_owner'));assert.ok(!JSON.stringify(own).includes('cpf'));
});

test('convite familiar guarda parentesco sem conceder poderes de titular e dados extras da carteira ficam privados',async()=>{const o='15000000-0000-4000-8000-000000000001',u='15000000-0000-4000-8000-000000000002',family='15000000-0000-4000-8000-000000000003';for(const id of [u,family])await db.query('INSERT INTO auth.users(id,email,email_confirmed_at)VALUES($1,$2,now())',[id,id+'@example.invalid']);await db.query("INSERT INTO public.owners(id,name,login_user_id)VALUES($1,'Família de teste',$2)",[o,u]);const code='f1'.repeat(32);await asUser(u,()=>db.query('SELECT public.pontal_issue_member_invite($1,$2,$3,$4,$5,$6)',[o,createHash('sha256').update(code).digest('hex'),'Pessoa Familiar','61999990000','authorized','sobrinha']));assert.equal((await asUser(family,()=>db.query('SELECT public.pontal_redeem_invite($1) r',[code]))).rows[0].r.ok,true);const link=(await db.query('SELECT relationship,kinship FROM public.owner_members WHERE owner_id=$1 AND user_id=$2',[o,family])).rows[0];assert.equal(link.kinship,'Sobrinha');assert.equal(link.relationship,'authorized');await assert.rejects(()=>asUser(family,()=>db.query('SELECT public.pontal_set_member_kinship($1,$2,$3)',[o,family,'Titular'])),/Somente titular/);await asUser(u,()=>db.query('SELECT public.pontal_set_member_kinship($1,$2,$3)',[o,family,'Filha']));assert.equal((await db.query('SELECT kinship FROM public.owner_members WHERE owner_id=$1 AND user_id=$2',[o,family])).rows[0].kinship,'Filha');const uid='f0000000-0000-4000-8000-000000000002';await db.query('INSERT INTO public.owner_members(owner_id,user_id)VALUES($1,$2) ON CONFLICT DO NOTHING',['f1000000-0000-4000-8000-000000000001',uid]);await db.exec(await fs.readFile(new URL('../supabase/migracao_v0_3_14_perfis.sql',import.meta.url),'utf8'));await db.exec(await fs.readFile(new URL('../supabase/migracao_v0_3_15.sql',import.meta.url),'utf8'));await db.exec(await fs.readFile(new URL('../supabase/migracao_v0_3_16.sql',import.meta.url),'utf8'));await db.exec(await fs.readFile(new URL('../supabase/migracao_v0_3_19.sql',import.meta.url),'utf8'));const card=(await asUser(uid,()=>db.query('SELECT public.pontal_my_member_card() r'))).rows[0].r;assert.equal(card.birth_date,'1980-01-01');assert.equal(card.address.street,'Rua fictícia');const publicCard=(await db.query('SELECT public.pontal_verify_member_card($1) r',[card.verification_token])).rows[0].r;for(const key of ['birth_date','address','phone','kinship','cpf'])assert.ok(!Object.hasOwn(publicCard,key));});

test('quatro vagas de convite incluem pendentes e vínculos, e convites expirados liberam vaga',async()=>{
 const owner='16000000-0000-4000-8000-000000000001',primary='16000000-0000-4000-8000-000000000002',co='16000000-0000-4000-8000-000000000003',family='16000000-0000-4000-8000-000000000004';
 for(const id of [primary,co,family])await db.query('INSERT INTO auth.users(id,email,email_confirmed_at)VALUES($1,$2,now())',[id,id+'@example.invalid']);
 await db.query("INSERT INTO public.owners(id,name,login_user_id)VALUES($1,'Vagas de teste',$2)",[owner,primary]);
 await db.query("INSERT INTO public.owner_members(owner_id,user_id,relationship)VALUES($1,$2,'co_owner')",[owner,co]);
 const invite=(user,n)=>asUser(user,()=>db.query('SELECT public.pontal_issue_member_invite($1,$2,$3,$4,$5,$6) AS id',
  [owner,createHash('sha256').update('a'.repeat(63)+n).digest('hex'),'Convidado de Teste','6199999000'+n,'authorized','Sobrinha'])).then(r=>r.rows[0].id);
 const slots=()=>asUser(primary,()=>db.query('SELECT public.pontal_household_invite_slots($1) AS result',[owner])).then(r=>r.rows[0].result);
 assert.deepEqual(await slots(),{limit:4,available:3});
 await invite(primary,1);
 const expiring=await invite(co,2);
 await invite(primary,3);
 assert.deepEqual(await slots(),{limit:4,available:0});
 await assert.rejects(()=>invite(primary,4),/quatro convites/);
 await assert.rejects(()=>invite(co,4),/quatro convites/);
 const redeemed=await asUser(family,()=>db.query('SELECT public.pontal_redeem_invite($1) AS result',['a'.repeat(63)+'1']));
 assert.equal(redeemed.rows[0].result.ok,true);
 assert.equal((await slots()).available,0);
 await assert.rejects(()=>asUser(family,()=>db.query('SELECT public.pontal_household_invite_slots($1)',[owner])),/Somente propriedade/);
 await db.query("UPDATE public.access_invites SET expires_at=now()-interval '1 hour' WHERE id=$1",[expiring]);
 assert.equal((await slots()).available,1);
 await invite(co,4);
 assert.equal((await slots()).available,0);
});

test('ronda delegada contém coleta, conferência, publicação isolada e expiração', async()=>{
 const month='2027-08',lotA='20000000-0000-4000-8000-000000000001';
 const collector='00000000-0000-4000-8000-000000000017', unrelated='00000000-0000-4000-8000-000000000018';
 await db.query('INSERT INTO auth.users(id,email,email_confirmed_at) VALUES($1,$2,now()),($3,$4,now())',[collector,'coletor@example.invalid',unrelated,'alheio@example.invalid']);
 await db.query("INSERT INTO public.periods(id,due_date) VALUES($1,'2027-09-20')",[month]);
 const manage=(user,op,p={})=>asUser(user,()=>db.query('SELECT public.pontal_ronda_manage($1,$2) AS r',[op,p]));
 const feed=(user)=>asUser(user,()=>db.query('SELECT public.pontal_ronda_feed($1) AS r',[month])).then(r=>r.rows[0].r);
 const photos=(user)=>asUser(user,()=>db.query('SELECT public.pontal_ronda_my_photos() AS r')).then(r=>r.rows[0].r);
 const transfer=(user,op,expected=null)=>asUser(user,()=>db.query('SELECT public.pontal_ronda_transfer($1,$2,$3) AS r',[month,op,expected])).then(r=>r.rows[0].r);
 await assert.rejects(()=>manage(collector,'delegate',{email:'coletor@example.invalid',label:'Coletor'}),/reservada/);
 await assert.rejects(()=>manage(admin,'open',{period:month}),/todos os lotes/);
 const lots=(await db.query('SELECT id FROM public.lots')).rows;
 for(const lot of lots){
  await manage(admin,'meter',{lot_id:lot.id,kind:'water',status:'absent',label:'Sem água'});
  await manage(admin,'meter',lot.id===lotA?{lot_id:lot.id,kind:'energy',owner_id:ownerA,status:'active',label:'Energia lote',code:'e1'}:
    {lot_id:lot.id,kind:'energy',status:'absent',label:'Sem energia'});
 }
 for(const kind of ['general','pump','caretaker_water','caretaker_energy'])
  await manage(admin,'meter',{kind,label:kind,status:kind==='general'?'active':'absent',code:kind==='general'?'g1':null});
 await assert.rejects(()=>manage(admin,'meter',{kind:'common',status:'active',label:'Outro',code:'e1'}),/unique/);
 await manage(admin,'open',{period:month});
 await assert.rejects(()=>feed(collector),/indisponível/);
 await assert.rejects(()=>manage(admin,'delegate',{email:'coletor@example.invalid',label:'Farofa',ends_at:'2020-01-01'}),/futura/);
 await manage(admin,'delegate',{email:'coletor@example.invalid',label:'Farofa',ends_at:new Date(Date.now()+3600000).toISOString()});
 const captureFeed=user=>asUser(user,()=>db.query('SELECT public.pontal_ronda_collection_feed() AS result')).then(r=>r.rows[0].result);
 const captureAuthors=user=>asUser(user,()=>db.query('SELECT public.pontal_ronda_capture_authors($1) AS names',[month])).then(r=>r.rows[0].names);
 await assert.rejects(()=>captureAuthors(collector),/administrativo/);
 await assert.rejects(()=>captureFeed(unrelated),/indisponível/);
 assert.deepEqual(await captureFeed(admin),await captureFeed(collector));
 assert.ok((await captureFeed(admin)).targets.every(t=>!Object.hasOwn(t,'owner_id')));
 const route=await feed(collector);
 assert.equal(route.targets.length,2);
 assert.equal(route.meters,null);
 assert.ok(route.targets.every(t=>!Object.hasOwn(t,'owner_id')));
 const absentFin=await asUser(collector,()=>db.query('SELECT * FROM public.invoices'));
 assert.deepEqual(absentFin.rows,[]);
 await assert.rejects(()=>transfer(collector,'preview'),/administrativo/);
 await assert.rejects(()=>transfer(admin,'preview'),/todos os medidores/);
 for(const [i,target] of route.targets.entries()){
  const id='ab000000-0000-4000-8000-00000000000'+(i+1),captured=new Date(Date.now()-1800000).toISOString();
  const actor=i===0?admin:collector;
  const upload=(confirm)=>asUser(actor,()=>db.query('SELECT public.pontal_ronda_receive($1,$2,$3,$4,$5,$6) AS r',[id,month,target.meter_id,captured,-180,confirm])).then(r=>r.rows[0].r);
  const reservation=await upload(false);
  assert.equal(reservation.received,false);
  await assert.rejects(()=>upload(true),/ainda não foi recebida/);
  await db.query("INSERT INTO storage.objects(bucket_id,name) VALUES('ronda-medidores',$1)",[reservation.path]);
  assert.equal((await upload(true)).received,true);
  assert.equal((await upload(false)).received,true);
  const saved=(await db.query('SELECT captured_by FROM pontal_ronda.photos WHERE id=$1',[id])).rows[0];
  assert.equal(saved.captured_by,actor);
  assert.ok((await captureAuthors(admin))[id]);
  await assert.rejects(()=>manage(collector,'review',{id,period:month,previous:2,current:8}),/reservada/);
  await assert.rejects(()=>manage(admin,'review',{id,period:month,previous:9,current:8}),/igual ou maior/);
  await manage(admin,'review',{id,period:month,previous:2,current:8});
 }
 assert.deepEqual(await photos(userA),[]);
 assert.deepEqual(await photos(unrelated),[]);
 const proposed=await transfer(admin,'preview');
 await db.query('INSERT INTO public.meter_readings(period_id,owner_id,energy_prev,energy_curr,water_prev,water_curr) VALUES($1,$2,90,100,3,4)',[month,ownerA]);
 await assert.rejects(()=>transfer(admin,'apply',proposed),/mudaram/);
 await transfer(admin,'apply',await transfer(admin,'preview'));
 assert.notEqual((await captureFeed(admin)).period,month);
 const result=await db.query('SELECT energy_prev,energy_curr,water_prev,water_curr FROM public.meter_readings WHERE period_id=$1',[month]);
 assert.deepEqual(result.rows,[{energy_prev:'2.000',energy_curr:'8.000',water_prev:'3.000',water_curr:'4.000'}]);
 await transfer(admin,'publish');
 const mine=await photos(userA);
 assert.equal(mine.length,1);
 assert.equal(mine[0].lot_number,'1');
 assert.deepEqual(await photos(unrelated),[]);
 const check=(user,path)=>asUser(user,()=>db.query('SELECT public.pontal_ronda_photo_access($1,false) AS r',[path])).then(r=>r.rows[0].r);
 assert.equal(await check(userA,mine[0].path),true);
 assert.equal(await check(collector,mine[0].path),false);
 assert.equal(await check(unrelated,mine[0].path),false);
 // O teste de casa independente também vinculou B ao lote A.
 assert.equal(await check(userB,mine[0].path),true);
 await db.exec('BEGIN');
 try{
  const shared=await db.query('DELETE FROM public.financial_links WHERE lot_id=$1 AND owner_id=$2 RETURNING lot_id',[lotA,ownerB]);
  assert.equal(shared.rows.length,1);
  assert.equal((await db.query('select count(*)::int as n from public.lots where owner_id=$1',[ownerB])).rows[0].n,1);
  assert.equal(await check(userB,mine[0].path),false);
  assert.deepEqual(await photos(userB),[]);
 }finally{await db.exec('ROLLBACK');}
 await db.query("UPDATE pontal_ronda.rounds SET published_at=now()-interval '31 days' WHERE period_id=$1",[month]);
 assert.equal(await check(userA,mine[0].path),false);
 assert.deepEqual(await photos(userA),[]);
 assert.ok((await db.query('SELECT public.pontal_ronda_cleanup(NULL) AS paths')).rows[0].paths.includes(mine[0].path));
 assert.equal((await db.query('SELECT approved_value FROM pontal_ronda.photos WHERE path=$1',[mine[0].path])).rows[0].approved_value,'8');
 const delegation=(await feed(admin)).delegations.find(d=>d.label==='Farofa');
 await manage(admin,'revoke',{id:delegation.id});
 await assert.rejects(()=>feed(collector),/indisponível/);
});

test('retificação manual conserva ID, recebimento e competência, com somente a diferença em aberto',async()=>{
 const month='2090-10',billId='30000000-0000-4000-8000-000000000091',paymentId='40000000-0000-4000-8000-000000000091';
 await db.query("INSERT INTO public.periods(id,due_date)VALUES($1,'2090-11-20')",[month]);
 await db.query("INSERT INTO public.invoices(id,owner_id,period_id,due_date,current_amount,items,issued_at) VALUES($1,$2,$3,'2090-11-20',100,'[{\"code\":\"fee\",\"amount\":100}]','2090-11-01Z')",[billId,ownerA,month]);
 await db.query("INSERT INTO public.payments(id,owner_id,paid_at,amount,debt_targets)VALUES($1,$2,'2090-11-15',100,ARRAY[$3]::text[])",[paymentId,ownerA,billId]);
 await db.exec('ALTER TABLE public.periods DISABLE TRIGGER pontal_council_close');
 await db.query("UPDATE public.periods SET status='closed',closed_at=now() WHERE id=$1",[month]);
 await db.exec('ALTER TABLE public.periods ENABLE TRIGGER pontal_council_close');
 await assert.rejects(()=>asUser(userA,()=>db.query('SELECT public.pontal_reopen_revisable_month($1,$2)',[month,'Correção da competência de teste'])),/administrativo/);
 const before=(await db.query('SELECT * FROM public.invoices WHERE id=$1',[billId])).rows[0];
 const payment=(await db.query('SELECT * FROM public.payments WHERE id=$1',[paymentId])).rows[0];
 await asUser(admin,async()=>{
  await db.query('SELECT public.pontal_reopen_revisable_month($1,$2)',[month,'Correção da competência de teste']);
  const row={energy:0,water:0,fee:120.37,salary:0,caretakerUtilities:0,lighting:0,provision13:0,vacation:0,legacyExtra:0,solar:0};
  await db.query('SELECT public.pontal_save_manual_billing($1,$2,$3)',[month,{[ownerA]:row},'Planilha conferida pela administração']);
  const source=(await db.query('SELECT public.pontal_source_snapshot() AS s')).rows[0].s;
  const items=Object.entries(row).map(([code,amount])=>({code,amount}));
  const close=amount=>db.query('SELECT public.pontal_close_manual_month($1,$2,$3,$4)',[month,[{id:billId,owner_id:ownerA,items,current_amount:amount}],{},source]);
  await assert.rejects(()=>close(120.37),/arredondamento/);
  items.push({code:'rounding_deferred',amount:-0.37});
  await assert.rejects(()=>close(121),/Total da fatura/);
  await assert.rejects(()=>close(120),/aprovação do Conselho/);
  const review=(await db.query('SELECT public.pontal_submit_council_review($1,$2,$3) AS id',[month,source,{title:'Retificação de teste'}])).rows[0].id;
  await asUser(userA,()=>db.query("SELECT public.pontal_council_review_decision($1,'approve','')",[review]));
  await db.exec('SET ROLE authenticated');
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[admin]);
  await close(120);
 });
 const after=(await db.query('SELECT * FROM public.invoices WHERE id=$1',[billId])).rows[0];
 assert.equal(after.period_id,month);
 assert.deepEqual(after.issued_at,before.issued_at);
 assert.deepEqual(after.due_date,before.due_date);
 assert.equal(Number(after.current_amount),120);
 assert.equal(after.snapshot.manual_billing.author,admin);
 assert.deepEqual((await db.query('SELECT * FROM public.payments WHERE id=$1',[paymentId])).rows[0],payment);
 assert.equal((await db.query('SELECT old_invoices FROM public.month_reopen_events WHERE period_id=$1',[month])).rows[0].old_invoices[0].current_amount,100);
 const {ownerLedger,invoiceStatus}=await import('../saldos.js');
 const result=ownerLedger({owners:[{id:ownerA}],invoices:[{...after,issued_at:after.issued_at.toISOString(),due_date:'2090-11-20'}],payments:[{...payment,paid_at:'2090-11-15'}]},ownerA,'2090-11-21').rows[0];
 assert.equal(result.paid,100);
 assert.equal(result.remaining,20);
 assert.match(invoiceStatus(result,{h:String,fmtDate:String,today:'2090-11-21'}),/Pagamento parcial.*1 dia em atraso/);
});

test('navegação avisa somente os selecionados e não repete o WhatsApp do mesmo retorno',async()=>{
 const other='00000000-0000-4000-8000-000000000005',outsider='00000000-0000-4000-8000-000000000099';
 await db.query('INSERT INTO public.owner_members(owner_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[ownerB,other]);
 const read=(id,contacts=false)=>asUser(id,()=>db.query('SELECT public.pontal_navigation_read($1) AS r',[contacts])).then(r=>r.rows[0].r);
 await assert.rejects(()=>read(outsider),/moradores/);
 const names=(await read(userA,true)).contacts;
 assert.ok(names.some(c=>c.id===userB));
 assert.ok(names.every(c=>Object.keys(c).sort().join()==='id,name,photo_path'));
 const photo=names.find(c=>c.id===userB).photo_path;
 assert.ok(photo);
 const portrait=(by,action)=>asUser(by,()=>db.query('SELECT public.pontal_portrait_permission($1,$2) AS ok',[photo,action])).then(r=>r.rows[0].ok);
 assert.equal(await portrait(userA,'read'),true);
 assert.equal(await portrait(userA,'upload'),false);
 assert.equal(await portrait(userA,'delete'),false);
 assert.equal(await portrait(outsider,'read'),false);
 const households=(await asUser(userB,()=>db.query('SELECT public.pontal_my_ownerships() AS r'))).rows[0].r;
 assert.ok(households.some(group=>group.users.some(u=>u.user_id===userB&&u.photo_path===photo)));
 const depart=people=>asUser(userA,()=>db.query("SELECT public.pontal_navigation_depart('Barco teste','Ponta do lago',2,now()+interval '1 hour',$1) AS id",[people]));
 await assert.rejects(()=>depart([outsider]),/contas vinculadas/);
 const id=(await depart([userB,other])).rows[0].id;
 assert.equal((await read(userA)).plans[0].mine,true);
 assert.ok((await read(userA)).plans[0].recipients.some(person=>person.photo_path===photo));
 assert.ok(!(await read(userB)).plans.some(p=>p.id===id));
 await asUser(userB,()=>db.query('SELECT public.pontal_navigation_opt_in(true)'));
 await db.query("UPDATE pontal_ronda.navigation_plans SET departed_at=now()-interval '2 hours',expected_at=now()-interval '1 minute' WHERE id=$1",[id]);
 assert.equal((await read(userB)).plans.find(p=>p.id===id).late,true);
 assert.deepEqual((await read(userB)).plans.find(p=>p.id===id).recipients,[]);
 assert.equal((await read(other)).plans.find(p=>p.id===id).late,true);
 const claim=async()=>(await db.query('SELECT public.pontal_navigation_claim_alerts() AS r')).rows[0].r;
 assert.deepEqual((await claim()).map(a=>a.user_id),[userB]);
 assert.deepEqual(await claim(),[]);
 await assert.rejects(()=>asUser(userB,()=>db.query('SELECT public.pontal_navigation_return($1)',[id])),/não encontrado/);
 await asUser(userA,()=>db.query('SELECT public.pontal_navigation_return($1)',[id]));
 assert.equal((await read(userB)).plans.find(p=>p.id===id).late,false);
 assert.deepEqual(await claim(),[]);
});

test('a conta do caseiro acessa somente a coleta e a identificação é administrativa',async()=>{
 const user='00000000-0000-4000-8000-000000000093';
 const draftBatch='00000000-0000-4000-8000-000000000192';
 const draftPhoto='pre-cadastro/'+draftBatch+'-foto.jpg';
 const add=path=>db.query("INSERT INTO storage.objects(bucket_id,name) VALUES('pontal-caretaker-documents',$1)",[path]);
 const read=async()=>(await asUser(admin,()=>db.query('SELECT public.pontal_caretaker_identification() AS r'))).rows[0].r;
 const can=async(account,path,action)=>(await asUser(account,()=>db.query('SELECT public.pontal_caretaker_file_access($1,$2) AS allowed',[path,action]))).rows[0].allowed;
 const save=(account,selected,subject=user)=>asUser(account,()=>db.query('SELECT public.pontal_save_caretaker_profile($1,$2,$3) AS r',[subject,'Caseiro de Teste',selected]));
 assert.equal((await read()).user_id,null);
 assert.equal((await save(admin,null,null)).rows[0].r.photo_path,null);
 assert.equal((await read()).full_name,'Caseiro de Teste');
 assert.equal(await can(admin,draftPhoto,'upload'),true);
 assert.equal(await can(userA,draftPhoto,'upload'),false);
 await add(draftPhoto);
 await save(admin,draftBatch,null);
 assert.equal((await read()).photo_path,draftPhoto);
 assert.equal(await can(admin,draftPhoto,'delete'),false);
 await assert.rejects(()=>asUser(userA,()=>db.query('SELECT public.pontal_caretaker_identification()')),/administrativo/);
 await db.query("INSERT INTO auth.users(id,email,email_confirmed_at)VALUES($1,'caseiro@example.invalid',now())",[user]);
 await asUser(admin,()=>db.query("SELECT public.pontal_caretaker_account('set','caseiro@example.invalid')"));
 assert.equal((await read()).user_id,user);
 assert.equal((await read()).photo_path,draftPhoto);
 assert.equal((await read()).full_name,'Caseiro de Teste');
 assert.equal(await can(admin,draftPhoto,'upload'),false);
 assert.equal(await can(admin,draftPhoto,'delete'),false);
 await assert.rejects(()=>save(admin,null,null),/conta do caseiro mudou/);
 const role=(await asUser(user,()=>db.query('SELECT public.pontal_ronda_access() AS r'))).rows[0].r;
 assert.deepEqual(role,{manager:false,collector:true,caretaker:true,expires_at:null});
 const feed=(await asUser(user,()=>db.query('SELECT public.pontal_ronda_feed() AS r'))).rows[0].r;
 assert.equal(feed.meters,null);
 assert.equal(feed.delegations,null);
 await assert.rejects(()=>asUser(user,()=>db.query('SELECT public.pontal_caretaker_consumption()')),/permission denied/);
 assert.equal((await asUser(user,()=>db.query('SELECT * FROM public.invoices'))).rows.length,0);
 await assert.rejects(()=>asUser(user,()=>db.query("SELECT public.pontal_ronda_manage('open','{}')")),/reservada/);
 await assert.rejects(()=>asUser(user,()=>db.query('SELECT public.pontal_navigation_read()')),/moradores/);
 await assert.rejects(()=>db.query('INSERT INTO public.owner_members(owner_id,user_id) VALUES($1,$2)',[ownerA,user]),/exclusiva/);
 const batch='00000000-0000-4000-8000-000000000193',newBatch='00000000-0000-4000-8000-000000000194';
 const [photo,front,back]=['foto','frente','verso'].map(kind=>user+'/'+batch+'-'+kind+'.jpg');
 const newFront=user+'/'+newBatch+'-frente.jpg';
 await assert.rejects(()=>save(user,batch),/administrativo/);
 await assert.rejects(()=>asUser(userA,()=>db.query('SELECT public.pontal_caretaker_profile()')),/administrativo/);
 assert.equal(await can(admin,photo,'upload'),true);
 assert.equal(await can(user,photo,'upload'),false);
 await add(photo);
 assert.deepEqual((await save(admin,batch)).rows[0].r,{photo_path:photo,front_path:null,back_path:null,replaced_paths:[draftPhoto]});
 assert.equal(await can(admin,draftPhoto,'delete'),true);
 await add(front);
 await add(back);
 assert.deepEqual((await save(admin,batch)).rows[0].r,{photo_path:photo,front_path:front,back_path:back,replaced_paths:[]});
 assert.equal(await can(admin,front,'read'),true);
 assert.equal(await can(user,front,'read'),false);
 assert.equal(await can(userA,front,'read'),false);
 assert.equal(await can(admin,front,'delete'),false);
 await add(newFront);
 assert.deepEqual((await save(admin,newBatch)).rows[0].r,{photo_path:photo,front_path:newFront,back_path:back,replaced_paths:[front]});
 assert.equal(await can(admin,front,'delete'),true);
 assert.equal((await asUser(admin,()=>db.query('SELECT public.pontal_caretaker_profile() AS r'))).rows[0].r.full_name,'Caseiro de Teste');
 await asUser(admin,()=>db.query("SELECT public.pontal_caretaker_account('revoke')"));
 assert.equal((await read()).full_name,null);
 await assert.rejects(()=>asUser(user,()=>db.query('SELECT public.pontal_ronda_feed()')),/indisponível/);
 await assert.rejects(()=>save(admin,null),/conta do caseiro mudou/);
});

test('identidade exige frente e verso e preserva a privacidade das imagens',async()=>{
 const batch='10000000-0000-4000-8000-000000000100';
 const [front,back]=['frente','verso'].map(side=>userA+'/'+batch+'-'+side+'.jpg');
 const attach=id=>db.query("INSERT INTO storage.objects(bucket_id,name) VALUES('pontal-identity-documents',$1)",[id]);
 const save=()=>asUser(userA,()=>db.query('SELECT public.pontal_save_identity_documents($1) AS r',[batch]));
 const can=(user,path,action)=>asUser(user,()=>db.query('SELECT public.pontal_identity_storage_allowed($1,$2) AS allowed',[path,action])).then(r=>r.rows[0].allowed);
 assert.equal(await can(userA,front,'upload'),true);
 assert.equal(await can(userB,front,'upload'),false);
 await attach(front);
 await assert.rejects(save,/frente e do verso/);
 await attach(back);
 assert.deepEqual((await save()).rows[0].r,{front,back});
 assert.deepEqual((await save()).rows[0].r,{front,back});
 assert.equal(await can(userA,front,'delete'),false);
 assert.equal(await can(userB,front,'read'),false);
 assert.equal(await can(admin,front,'read'),true);
 await assert.rejects(()=>asUser(userB,()=>db.query('SELECT public.pontal_identity_documents($1)',[userA])),/restrito/);
});

test('rancho do perfil aceita nome ou indicação expressa e é exclusivo da própria conta',async()=>{
 await assert.rejects(()=>asUser(userA,()=>db.query("SELECT public.pontal_save_ranch(NULL,false)")),/nome do rancho/);
 await asUser(userA,()=>db.query("SELECT public.pontal_save_ranch('Rancho de teste',false)"));
 assert.deepEqual((await asUser(userA,()=>db.query('SELECT public.pontal_my_ranch() AS r'))).rows[0].r,{name:'Rancho de teste',no_name:false});
 assert.equal((await asUser(userB,()=>db.query('SELECT public.pontal_my_ranch() AS r'))).rows[0].r,null);
 await asUser(userB,()=>db.query("SELECT public.pontal_save_ranch(NULL,true)"));
 assert.deepEqual((await asUser(userB,()=>db.query('SELECT public.pontal_my_ranch() AS r'))).rows[0].r,{name:null,no_name:true});
});

test('gravação conjunta de leituras preserva salário e unifica data na competência em rascunho',async()=>{
 const pid='2091-10';
 await db.query("INSERT INTO public.periods(id,due_date,water_divisor,caretaker,caretaker_salary_in_fee)VALUES($1,'2091-11-20',1000,1234.56,true)",[pid]);
 const fields={general_reading_date:'2091-10-31',general_prev:100,general_curr:190,pump_prev:20,pump_curr:60};
 const rows=[{id:'30000000-0000-4000-8000-000000000090',period_id:pid,owner_id:ownerA,energy_prev:50,energy_curr:80,water_prev:400,water_curr:450}];
 await assert.rejects(()=>asUser(userA,()=>db.query('SELECT public.pontal_save_period_readings($1,$2,$3)',[pid,fields,rows])),/administrativo/);
 await asUser(admin,()=>db.query('SELECT public.pontal_save_period_readings($1,$2,$3)',[pid,fields,rows]));
 const res=(await db.query("SELECT general_reading_date=pump_reading_date AND pump_reading_date=caretaker_reading_date AS unified,caretaker,caretaker_salary_in_fee,general_curr FROM public.periods WHERE id=$1",[pid])).rows[0];
 assert.deepEqual([res.unified,Number(res.caretaker),res.caretaker_salary_in_fee,Number(res.general_curr)],[true,1234.56,true,190]);
 assert.equal(Number((await db.query('SELECT energy_curr FROM public.meter_readings WHERE period_id=$1 AND owner_id=$2',[pid,ownerA])).rows[0].energy_curr),80);
});

test('adendo solar distribui todos os centavos e o mesmo pedido não repete parcelas',async()=>{
 const tag='10000000-0000-4000-8000-000000000107';
 for(const owner of [ownerA,ownerB])await db.query('INSERT INTO public.solar_participants(owner_id,quota) VALUES($1,100) ON CONFLICT(owner_id) DO NOTHING',[owner]);
 const ids=(await db.query('SELECT p.id FROM public.solar_participants p JOIN public.owners o ON o.id=p.owner_id WHERE o.active ORDER BY p.id')).rows.map(r=>r.id);
 const add=users=>asUser(admin,()=>db.query("SELECT public.pontal_register_solar_addendum($1,100.01,'2026-11-01','Adendo de teste',$2)",[tag,users]));
 await assert.rejects(()=>add(ids.slice(1)),/Atualize a lista/);
 await add(ids);
 await add(ids);
 const r=(await db.query("SELECT count(*)::int AS count,sum(amount) AS total,min(amount) AS low,max(amount) AS high FROM public.solar_transactions WHERE source_key LIKE $1",['adendo:'+tag+':%'])).rows[0];
 assert.equal(r.count,ids.length);assert.equal(Number(r.total),100.01);
 assert.ok(Math.round((Number(r.high)-Number(r.low))*100)<=1);
});
test('financeiro protege os registros, conserva as correções e limita baixas ao saldo',async()=>{
 const supplier='16000000-0000-4000-8000-000000000001',entry='16000000-0000-4000-8000-000000000002';
 const payment='16000000-0000-4000-8000-000000000003',extra='16000000-0000-4000-8000-000000000004';
 await asUser(admin,()=>db.query("INSERT INTO public.finance_suppliers(id,name) VALUES($1,'Fornecedor de Teste')",[supplier]));
 const create=user=>asUser(user,()=>db.query("INSERT INTO public.finance_entries(id,direction,supplier_id,description,category,issued_on,due_on,amount) VALUES($1,'payable',$2,'Manutenção de teste','Serviços','2026-01-01','2026-02-01',100.00)",[entry,supplier]));
 await assert.rejects(()=>create(userA),/row-level security/);
 await create(admin);
 assert.equal((await asUser(userA,()=>db.query('SELECT * FROM public.finance_entries'))).rows.length,0);
 assert.equal((await asUser(userA,()=>db.query('SELECT * FROM public.finance_suppliers'))).rows.length,0);
 const settle=(user,id,amount)=>asUser(user,()=>db.query("SELECT public.pontal_finance_settle($1,$2,'2026-01-10',$3)",[id,entry,amount]));
 await assert.rejects(()=>settle(userA,payment,50),/administrativo/);
 await settle(admin,payment,40.25);
 await settle(admin,payment,40.25);
 assert.equal((await asUser(admin,()=>db.query('SELECT * FROM public.finance_settlements WHERE entry_id=$1',[entry]))).rows.length,1);
 await assert.rejects(()=>settle(admin,extra,60),/supera o saldo/);
 const correct=(kind,id)=>asUser(admin,()=>db.query("SELECT public.pontal_finance_cancel($1,$2,'Correção de teste')",[kind,id]));
 await assert.rejects(()=>correct('entry',entry),/baixas ativas/);
 await correct('settlement',payment);
 await settle(admin,extra,100);
 await correct('settlement',extra);
 await correct('entry',entry);
 const state=(await asUser(admin,()=>db.query('SELECT cancelled_at FROM public.finance_entries WHERE id=$1',[entry]))).rows[0];
 assert.ok(state.cancelled_at);
 await assert.rejects(()=>settle(admin,'16000000-0000-4000-8000-000000000005',1),/situação da conta/);
});

test('composição inicial grava uma vaga por vez e protege os dados administrativos', async () => {
  const migration = new URL('../supabase/migracao_v0_3_24_conselho_inicial.sql', import.meta.url);
  await db.exec(await fs.readFile(migration, 'utf8'));
  const save = (user, seat, name, revision = null) => asUser(user, () =>
    db.query('SELECT public.pontal_initial_council_save($1,$2,$3)', [seat, name, revision]));
  const read = async user => (await asUser(user, () =>
    db.query('SELECT public.pontal_initial_council_read() AS composition'))).rows[0].composition;
  const terms = () => db.query('SELECT id FROM public.pontal_management_terms ORDER BY id');
  const originalTerms = await terms();

  await save(admin, 1, '  Conselheiro  Exemplo A  ');
  await save(admin, 3, 'Conselheiro Exemplo C');
  assert.deepEqual(await read(admin), {
    manager: true,
    members: [
      { seat: 1, name: 'Conselheiro Exemplo A', revision: 1 },
      { seat: 3, name: 'Conselheiro Exemplo C', revision: 1 },
    ],
  });
  await assert.rejects(save(admin, 2, 'conselheiro exemplo a'), /outra vaga/);
  await assert.rejects(save(admin, 4, 'Conselheiro Exemplo D'), /Escolha uma vaga/);
  await assert.rejects(save(admin, 1, 'Outro conselheiro'), /outra sessão/);
  await save(admin, 1, 'Conselheiro A', 1);
  await assert.rejects(save(admin, 1, 'Outro conselheiro', 1), /outra sessão/);
  await assert.rejects(save(userA, 2, 'Conselheiro Exemplo B'), /administrativo/);
  const reader = await read(userA);
  assert.equal(reader.manager, false);
  assert.deepEqual(reader.members, [
    { seat: 1, name: 'Conselheiro A' },
    { seat: 3, name: 'Conselheiro Exemplo C' },
  ]);
  const privileges = await db.query(`
    SELECT has_function_privilege('anon', 'public.pontal_initial_council_read()', 'EXECUTE') AS anon_read,
           has_table_privilege('authenticated', 'public.pontal_initial_council_members', 'SELECT') AS direct_read
  `);
  assert.deepEqual(privileges.rows[0], { anon_read: false, direct_read: false });
  assert.deepEqual((await terms()).rows, originalTerms.rows);
});

test('morador vinculado publica seu cartão, plano de navegação e indicação profissional', async () => {
  const migration = new URL('../supabase/migracao_v0_3_24_diretorio.sql', import.meta.url);
  await db.exec(await fs.readFile(migration, 'utf8'));
  const member = '00000000-0000-4280-8000-000000000091';
  const minor = '00000000-0000-4280-8000-000000000092';
  const outsider = '00000000-0000-4000-8000-000000000099';
  const phone = '11900000000';
  const photo = member + '/10000000-0000-4000-8000-000000000001.jpg';
  await db.query('INSERT INTO auth.users(id,email) VALUES ($1,$2),($3,$4)', [
    member, 'morador@example.invalid', minor, 'menor@example.invalid',
  ]);
  await db.query('INSERT INTO public.owner_members(owner_id,user_id) VALUES ($1,$2),($1,$3)', [ownerA, member, minor]);
  await db.query(`INSERT INTO public.pontal_personal_profiles (user_id,full_name,cpf,phone,birth_date,photo_path)
    VALUES ($1,'Nome privado de teste','00000000000',$2,'1980-01-01',$3),
           ($4,'Outro nome privado','00000000001',$2,current_date-interval '10 years',NULL)`, [member, phone, photo, minor]);
  await db.query("INSERT INTO pontal_private.ranch_names(user_id,ranch_name,no_name) VALUES($1,'Rancho de Exemplo',false)", [member]);

  const save = (user, name, fields = [false, false, false]) => asUser(user, () =>
    db.query('SELECT public.pontal_resident_directory_save($1,$2,$3,$4)', [name, ...fields]));
  const read = async user => (await asUser(user, () =>
    db.query('SELECT public.pontal_resident_directory_read() AS directory'))).rows[0].directory;
  assert.deepEqual((await read(userA)).entries, []);
  assert.deepEqual(await read(outsider), {});
  await assert.rejects(save(outsider, 'Cartão sem vínculo'), /Acesso reservado/);
  await assert.rejects(save(minor, 'Cartão de menor'), /morador adulto/);

  await save(member, '  Família  Exemplo  ');
  const card = (await read(userA)).entries[0];
  assert.equal(card.name, 'Família Exemplo');
  assert.ok(card.lots.includes('1'));
  assert.deepEqual(Object.keys(card).sort(), ['lots','name','photo','ranch','whatsapp']);
  assert.equal(card.photo, null);
  assert.equal(card.whatsapp, null);
  assert.equal(card.ranch, null);
  await save(member, 'Família Exemplo', [true, true, true]);
  assert.deepEqual((await read(userA)).entries[0], { ...card, photo, whatsapp: phone, ranch: 'Rancho de Exemplo' });
  await save(userA, null);
  assert.equal((await read(userA)).entries.length, 1);
  await save(member, null);
  assert.deepEqual((await read(userA)).entries, []);

  const departure = await asUser(member, () => db.query(
    "SELECT public.pontal_navigation_depart('Barco teste','Lago de teste',2,now()+interval '1 hour','{}') AS id"));
  await asUser(member, () => db.query('SELECT public.pontal_navigation_return($1)', [departure.rows[0].id]));
  await asUser(member, () => db.query(
    "INSERT INTO public.pontal_professional_referrals(name,trade,phone,consent) VALUES ('Profissional Exemplo','Elétrica',$1,true)", [phone]));
  const referrals = await asUser(userA, () =>
    db.query("SELECT name FROM public.pontal_professional_referrals WHERE name='Profissional Exemplo'"));
  assert.equal(referrals.rows.length, 1);
});

test('painel de energia solar mostra todas as cotas a morador sem abrir lançamentos de terceiros', async () => {
  const { solarBalance } = await import('../finance.js');
  const migration = new URL('../supabase/migracao_v0_3_24_painel_solar.sql', import.meta.url);
  await db.exec(await fs.readFile(migration, 'utf8'));
  const outside = '00000000-0000-4000-8000-000000000099';
  const ownLots = await db.query('SELECT id FROM public.lots WHERE owner_id=$1 ORDER BY number', [ownerB]);
  const participant = (await db.query(
    'UPDATE public.solar_participants SET lot_ids=$1 WHERE owner_id=$2 RETURNING *',
    [ownLots.rows.map(row => row.id), ownerB]
  )).rows[0];
  assert.ok(participant);
  for (const [kind, amount] of [['payment',70],['refund',20],['reversal',10],['adjustment',5]]) {
    await db.query(`INSERT INTO public.solar_transactions(participant_id,kind,amount,paid_at,reference,source_key)
      VALUES($1,$2,$3,'2026-12-04','Referência exclusivamente individual',$4)`,
    [participant.id,kind,amount,'teste-painel-solar:'+kind]);
  }
  const detail = (await db.query('SELECT * FROM public.solar_transactions WHERE participant_id=$1', [participant.id])).rows;
  const expected = solarBalance(participant,detail);
  const read = user => asUser(user, () => db.query('SELECT public.pontal_solar_overview() AS report'));
  await assert.rejects(read(outside), /contas vinculadas/);
  const report = (await read(userA)).rows[0].report;
  assert.ok(report.length >= 2);
  const name = (await db.query('SELECT name FROM public.owners WHERE id=$1', [ownerB])).rows[0].name;
  const row = report.find(entry => entry.name === name);
  assert.deepEqual(row, {name,lots:['2'],due:expected.due,paid:expected.paid,source_reported:false});
  const raw = await asUser(userA, () => db.query(
    'SELECT reference FROM public.solar_transactions WHERE participant_id=$1', [participant.id]));
  assert.equal(raw.rows.length, 0);
  assert.doesNotMatch(JSON.stringify(report), /Referência exclusivamente individual|participant_id|receipt|owner_id/);
  const permissions = await db.query(
    "SELECT has_function_privilege('anon','public.pontal_solar_overview()','EXECUTE') AS anon");
  assert.equal(permissions.rows[0].anon,false);
});

test('fonte do fechamento pode ser lida apenas pelo serviço e preserva o relatório anônimo', async () => {
  const { closingPeriods, monthlyClosingReport } = await import('../fechamento-celular.js');
  await db.exec('CREATE ROLE service_role');
  const migration = new URL('../supabase/migracao_v0_3_24_fechamento_compartilhado.sql', import.meta.url);
  await db.exec(await fs.readFile(migration,'utf8'));
  await assert.rejects(() => asUser(userA, () => db.query('SELECT public.pontal_monthly_closing_source()')), /permission denied/);
  await db.exec('SET ROLE service_role');
  let source;
  try {
    await assert.rejects(() => db.query('SELECT * FROM public.invoices'), /permission denied/);
    source = (await db.query('SELECT public.pontal_monthly_closing_source() AS data')).rows[0].data;
  } finally {
    await db.exec('RESET ROLE');
  }
  assert.ok(source.invoices.length || source.historical_invoices.length);
  assert.ok(source.owners.every(owner => !Object.hasOwn(owner,'name')));
  const publicReport = monthlyClosingReport(source,closingPeriods(source)[0],'2026-12-04');
  assert.ok(publicReport.rows.length);
  assert.doesNotMatch(JSON.stringify(publicReport), /owner_id|Exemplo A|Exemplo B/);

  const releaseMigration = new URL('../supabase/migracao_v0_3_24_liberacao_fechamento.sql', import.meta.url);
  await db.exec(await fs.readFile(releaseMigration,'utf8'));
  const state = await asUser(userA, () => db.query('SELECT public.pontal_monthly_closing_is_released() AS released'));
  assert.equal(state.rows[0].released,false);
  await assert.rejects(() => asUser(userA, () =>
    db.query('UPDATE pontal_private.monthly_closing_release SET released=true')), /permission denied/);
  await db.exec('SET ROLE service_role');
  try {
    assert.equal((await db.query('SELECT public.pontal_monthly_closing_source() AS data')).rows[0].data,null);
    await assert.rejects(() => db.query('SELECT pontal_private.pontal_monthly_closing_source()'), /permission denied/);
  } finally {
    await db.exec('RESET ROLE');
  }
  await db.exec('UPDATE pontal_private.monthly_closing_release SET released=true');
  await db.exec('SET ROLE service_role');
  try {
    const data = (await db.query('SELECT public.pontal_monthly_closing_source() AS data')).rows[0].data;
    assert.deepEqual(data,source);
  } finally {
    await db.exec('RESET ROLE');
  }
});

test('abertura espera pela data, usa só dois nomes e respeita destinatários', async () => {
  const migration = new URL('../supabase/migracao_v0_3_24_boas_vindas.sql', import.meta.url);
  await db.exec(await fs.readFile(migration, 'utf8'));
  const welcome = (await db.query(
    'SELECT id FROM pontal_private.opening_notices WHERE announcement_id IS NULL'
  )).rows[0].id;
  const target = (await db.query(
    "INSERT INTO public.announcements(title,body,audience,target_owner_ids) VALUES ('Aviso de exemplo','Texto fictício','selected',$1) RETURNING id",
    [[ownerB]]
  )).rows[0].id;
  const read = async user => (await asUser(user, () =>
    db.query('SELECT public.pontal_opening_notice_next() AS notice'))).rows[0].notice;
  const ack = (user,id) => asUser(user,() => db.query('SELECT public.pontal_opening_notice_ack($1)', [id]));
  const feature = (user,state) => asUser(user, () =>
    db.query('SELECT public.pontal_opening_notice_admin($1,$2) AS notices', [target,state]));

  await db.query("UPDATE pontal_private.opening_notices SET starts_at=now()+interval '1 day' WHERE id=$1",[welcome]);
  assert.equal(await read(userA),null);
  await db.query("UPDATE pontal_private.opening_notices SET starts_at=now()-interval '1 day' WHERE id=$1",[welcome]);
  const updated = await db.query("UPDATE public.pontal_personal_profiles SET full_name='  Nome    Composto  Sobrenome  ' WHERE user_id=$1",[userA]);
  assert.equal(updated.affectedRows,1);
  await db.query("INSERT INTO pontal_private.opening_greetings (user_id,greeting) VALUES($1,'Chega mais, amigo!')",[userA]);
  assert.deepEqual(await read(userA),{id:Number(welcome),welcome:true,name:'NOME COMPOSTO',greeting:'Chega mais, amigo!',title:null,body:null});
  assert.equal((await read(userB)).greeting,null);
  await assert.rejects(feature(userA,true),/administrativo/);
  await feature(admin,true);
  await feature(admin,true);
  assert.deepEqual((await feature(admin,null)).rows[0].notices,[target]);
  await ack(userA,welcome);
  await ack(userB,welcome);
  assert.equal(await read(userA),null);
  const specific = await read(userB);
  assert.equal(specific.title,'Aviso de exemplo');
  await ack(userA,specific.id);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM pontal_private.opening_notice_receipts WHERE notice_id=$1 AND user_id=$2',[specific.id,userA])).rows[0].n,0);
  await ack(userB,specific.id);
  assert.equal(await read(userB),null);
  await feature(admin,false);
  await feature(admin,true);
  assert.notEqual((await read(userB)).id,specific.id);
  assert.equal(await read('00000000-0000-4000-8000-000000000099'),null);
});

test('sequência alterna entradas por conta, mantém destinatários e aceita novas mensagens no fim', async () => {
  await db.exec(await fs.readFile(new URL('../supabase/migracao_v0_3_24_sequencia_abertura.sql',import.meta.url),'utf8'));
  const member = '00000000-0000-4280-8000-000000000091';
  const outside = '00000000-0000-4000-8000-000000000099';
  await db.query('UPDATE public.owners SET login_user_id=$1 WHERE id=$2',[userA,ownerA]);
  const {rows: [{announcement_id:target}]} = await db.query(
    'SELECT announcement_id FROM pontal_private.opening_notices WHERE announcement_id IS NOT NULL AND retired_at IS NULL LIMIT 1'
  );
  await asUser(admin,()=>db.query('SELECT public.pontal_opening_notice_admin($1,false)',[target]));
  const entry=(user,n)=>asUser(user,()=>db.query('SELECT public.pontal_opening_campaign_entry($1) AS item',[
    '00000000-0000-4000-8000-'+String(n).padStart(12,'0')
  ])).then(r=>r.rows[0].item);
  const seen=(user,item)=>asUser(user,()=>db.query('SELECT public.pontal_opening_campaign_seen($1,$2)',[item.id,item.kind]));
  const add=(user)=>asUser(user,()=>db.query("SELECT public.pontal_opening_campaign_add('Recado novo','Uma novidade para o Pontal.') AS id"));
  assert.equal(await entry(outside,1),null);
  const first=await entry(userA,1);
  assert.equal(first.welcome,true);
  assert.equal(first.owner_style,true);
  assert.equal(first.name,'NOME COMPOSTO');
  assert.deepEqual(await entry(userA,1),first);
  const family=await entry(member,1);
  assert.equal(family.id,first.id);
  assert.equal(family.owner_style,false);
  assert.equal(family.name,'NOME');
  assert.equal(family.greeting,null);
  await seen(userA,{id:first.id+1,kind:'campaign'});
  assert.deepEqual(await entry(userA,1),first);
  await seen(userA,first);
  await seen(userA,first);
  assert.equal(await entry(userA,2),null);
  assert.equal(await entry(userA,2),null);
  assert.deepEqual(await entry(member,2),family);
  const second=await entry(userA,3);
  assert.equal(second.welcome,false);
  assert.notEqual(second.id,first.id);
  await assert.rejects(add(member),/administrativo/);
  const next=(await add(admin)).rows[0].id;
  const consumed=[first.id,second.id];
  await seen(userA,second);
  for (let n=4;n<=68;n++) {
    const item=await entry(userA,n);
    if (n%2===0) assert.equal(item,null);
    else {
      assert.equal(item.kind,'campaign');
      consumed.push(item.id);
      await seen(userA,item);
    }
  }
  assert.equal(consumed.length,34);
  assert.equal(new Set(consumed).size,34);
  assert.equal(consumed.at(-1),Number(next));
  assert.equal(await entry(userA,69),null);

  await asUser(admin,()=>db.query('SELECT public.pontal_opening_notice_admin($1,true)',[target]));
  const featured=await entry(userB,100);
  assert.equal(featured.kind,'featured');
  assert.equal(await entry(userA,100),null);
  await seen(userB,featured);
  assert.equal(await entry(userB,101),null);
  assert.equal((await entry(userB,102)).id,first.id);
});

test('perfil técnico e escala de medição consultam apenas registros autorizados',async()=>{
 await db.query('INSERT INTO public.pontal_technical_admins(user_id) VALUES($1) ON CONFLICT DO NOTHING',[admin]);
 const tech=async id=>(await asUser(id,()=>db.query('SELECT public.pontal_minha_conta_tecnica() AS tech'))).rows[0].tech;
 assert.equal(await tech(admin),true);
 assert.equal(await tech(userB),false);
 await assert.rejects(()=>asUser(userB,()=>db.query('SELECT public.pontal_diagnostico_tecnico()')),/exclusiva/);
 assert.ok((await asUser(admin,()=>db.query('SELECT public.pontal_diagnostico_tecnico() AS d'))).rows[0].d.checked_at);
 const denied=await asUser(userB,()=>db.query("SELECT * FROM public.pontal_unidades_agua() WHERE period_id='2082-06'"));
 assert.deepEqual(denied.rows,[]);
});

test('comunidade preserva visitas privadas, histórico de ocorrências e autoria de publicações',async()=>{
 const id='42000000-0000-4000-8000-000000000001',incident='42000000-0000-4000-8000-000000000002';
 const data={kind:'visita',title:'Visita de exemplo',details:'Teste',starts_on:'2027-02-01',ends_on:'2027-02-02',audience:'pessoal'};
 const save=(who,key,v,body)=>asUser(who,()=>db.query('select public.pontal_community_save($1,$2,$3)',[key,v,body]));
 const read=(who,key)=>asUser(who,()=>db.query('select id from public.pontal_community_records where id=$1',[key])).then(r=>r.rows.length);
 await save(userA,id,0,data);assert.equal(await read(userA,id),1);assert.equal(await read(admin,id),0);assert.equal(await read(userB,id),0);
 await assert.rejects(()=>save(userB,id,1,data),/indisponível/);
 await save(userA,id,1,{...data,audience:'moradores'});assert.equal(await read(userB,id),1);
 await assert.rejects(()=>save(userA,id,1,data),/mudou/);
 const report={...data,kind:'ocorrencia',title:'Ocorrência de exemplo'};
 await save(userA,incident,0,report);assert.equal(await read(admin,incident),1);assert.equal(await read(userB,incident),0);
 await save(admin,incident,1,{...report,state:'encerrado',details:'Atendimento concluído'});
 assert.equal((await asUser(userA,()=>db.query('select state from public.pontal_community_history where record_id=$1 order by version',[incident]))).rows[1].state,'encerrado');
 assert.equal((await asUser(userB,()=>db.query('select * from public.pontal_community_history where record_id=$1',[incident]))).rows.length,0);
 await assert.rejects(()=>save(userB,'42000000-0000-4000-8000-000000000003',0,{...data,kind:'obra'}),/administração/);
});

test('destaque exige mandato ou perfil técnico, respeita datas e pode ser encerrado',async()=>{
 const id='42000000-0000-4000-8000-000000000010',other='42000000-0000-4000-8000-000000000011';
 const view=(who,manage=false)=>asUser(who,()=>db.query('select public.pontal_features($1) as data',[manage])).then(r=>r.rows[0].data);
 const write=(who,key,v,data)=>asUser(who,()=>db.query('select public.pontal_feature_save($1,$2,$3)',[key,v,data]));
 const future={destination:'conecta',message:'Abrir o Conecta',starts_on:'2099-01-01',ends_on:'2099-01-31'};
 await assert.rejects(()=>write(userB,id,0,future),/autorização/);
 await write(admin,id,0,future);assert.equal((await view(userB)).records.length,0);
 assert.equal((await view(admin,true)).records[0].destination,'conecta');
 await assert.rejects(()=>write(admin,other,0,future),/Já existe/);
 await write(admin,id,1,{...future,starts_on:'2000-01-01'});assert.equal((await view(userB)).records.length,1);
 await assert.rejects(()=>view(userB,true),/Somente/);await write(admin,id,2,{action:'stop'});assert.equal((await view(userB)).records.length,0);
});

test('0.3.45 conserva baixas, protege destinatários e usa o calendário local',async()=>{
 for(const file of ['migracao_v0_3_45_comunidade_caixa.sql','migracao_v0_3_45_alertas.sql']){
  const migration=await fs.readFile(new URL('../supabase/'+file,import.meta.url),'utf8');
  await db.exec(migration);await db.exec(migration);
 }
 const id='45000000-0000-4000-8000-000000000001',popup='45000000-0000-4000-8000-000000000002';
 await asUser(admin,()=>db.query("insert into public.finance_entries(id,direction,description,category,issued_on,due_on,amount) values ($1,'payable','Exemplo','Teste','2024-01-01','2024-01-20',100)",[id]));
 await asUser(admin,()=>db.query("select public.pontal_finance_settle(gen_random_uuid(),$1,'2024-01-05',25)",[id]));
 const change=who=>asUser(who,()=>db.query("select public.pontal_finance_due_date($1,'2024-01-20','2024-02-01')",[id]));
 await assert.rejects(()=>change(userA),/administrativo/);await change(admin);await change(admin);
 await assert.rejects(()=>asUser(admin,()=>db.query("select public.pontal_finance_due_date($1,'2024-01-20','2024-03-02')",[id])),/mudou/);
 const rows=await db.query("select due_on::text,e.amount::int,s.amount::int as paid from public.finance_entries e join public.finance_settlements s on e.id=s.entry_id where e.id=$1",[id]);
 assert.deepEqual(rows.rows,[{due_on:'2024-02-01',amount:100,paid:25}]);
 const open=who=>asUser(who,()=>db.query('select public.pontal_alertas_painel() as panel'));
 await assert.rejects(()=>open(userA),/exclusivo/);
 assert.equal((await open(admin)).rows[0].panel.items.filter(i=>i.whatsapp).length,3);
 await asUser(admin,()=>db.query("select public.pontal_alertas_criar($1,'Exemplo','Aviso pessoal','popup',null,'account',$2,false)",[popup,userA]));
 const inbox=who=>asUser(who,()=>db.query('select public.pontal_alertas_receber() as msgs')).then(r=>r.rows[0].msgs);
 const msg=(await inbox(userA)).find(x=>x.id===popup);assert.ok(msg);
 assert.ok(!(await inbox(userB)).some(x=>x.id===popup));
 await asUser(userA,()=>db.query('select public.pontal_alertas_receber($1,$2)',[popup,msg.occurrence]));
 assert.ok(!(await inbox(userA)).some(x=>x.id===popup));
 await assert.rejects(()=>asUser(admin,()=>db.query('select public.pontal_alertas_whatsapp_claim()')),/permission denied/);
 assert.deepEqual((await db.query("select pontal_alertas.occurrence('last','2020-01-01','2024-02-29')::text as last,pontal_alertas.occurrence('penultimate','2020-01-01','2025-02-27')::text as prep")).rows,[{last:'2024-02-29',prep:'2025-02-27'}]);
 await db.query("update public.pontal_personal_profiles set birth_date=date_trunc('month',pontal_alertas.today()::timestamp)::date+13 where user_id=$1",[userA]);
 const birthday=await asUser(admin,()=>db.query('select * from public.pontal_aniversariantes_mes()'));
 assert.ok(birthday.rows.some(r=>r.dia===14&&r.nome));assert.deepEqual(birthday.fields.map(f=>f.name),['nome','dia','mes']);
});

test('o autor pode editar lembretes e corrigir avisos sem repetir confirmações',async()=>{
 const migration=await fs.readFile(new URL('../supabase/migracao_v0_3_50_edicao_alertas.sql',import.meta.url),'utf8');
 await db.exec(migration);
 await db.exec(migration);
 const reminder='50000000-0000-4000-8000-000000000001',popup='50000000-0000-4000-8000-000000000002';
 const edit=(who,id,title,body,mode=null,date=null,audience=null,whatsapp=false)=>asUser(who,()=>db.query(
  'select public.pontal_alertas_editar($1,$2,$3,$4,$5,$6,$7)',[id,title,body,mode,date,audience,whatsapp]));
 const inbox=who=>asUser(who,()=>db.query('select public.pontal_alertas_receber() as msgs')).then(r=>r.rows[0].msgs);
 const today=(await db.query('select pontal_alertas.today()::text as d')).rows[0].d;
 const future=(await db.query('select (pontal_alertas.today()+3)::text as d')).rows[0].d;
 await asUser(admin,()=>db.query("select public.pontal_alertas_criar($1,'Título','Mensagem','once',$2,'self')",[reminder,today]));
 await asUser(admin,()=>db.query('select public.pontal_alertas_receber($1,$2)',[reminder,today]));
 await edit(admin,reminder,'Novo título','Mensagem editada','once',today,'self',true);
 assert.ok(!(await inbox(admin)).some(item=>item.id===reminder));
 await asUser(admin,()=>db.query('select public.pontal_alertas_ativar($1,false)',[reminder]));
 await edit(admin,reminder,'Nova data','Nova mensagem','monthly',future,'self',false);
 const panel=await asUser(admin,()=>db.query('select public.pontal_alertas_painel_edicao() as panel')).then(r=>r.rows[0].panel);
 const edited=panel.items.find(item=>item.id===reminder);
 assert.equal(edited.body,'Nova mensagem');
 assert.equal(edited.starts_on,future);
 assert.equal(edited.mode,'monthly');
 assert.equal(edited.enabled,false);
 assert.equal(edited.whatsapp,false);
 await assert.rejects(()=>edit(userA,reminder,'Alheio','Alheio','once',today,'self'),/perfil técnico/);
 await asUser(admin,()=>db.query("select public.pontal_alertas_criar($1,'Teste','Primeira versão','popup',null,'all')",[popup]));
 await asUser(userA,()=>db.query('select public.pontal_alertas_receber($1,$2)',[popup,today]));
 await edit(admin,popup,'Corrigido','Segunda versão','once',future,'self',true);
 assert.ok(!(await inbox(userA)).some(item=>item.id===popup));
 const pending=(await inbox(userB)).find(item=>item.id===popup);
 assert.equal(pending.body,'Segunda versão');
 assert.equal(pending.occurrence,today);
 assert.equal(pending.mode,'popup');
 await db.query(`insert into pontal_alertas.seen(account,item,occurrence)
  select unnest(recipients),id,starts_on from pontal_alertas.items where id=$1 on conflict do nothing`,[popup]);
 await assert.rejects(()=>edit(admin,popup,'Outro título','Outra mensagem'),/confirmaram/);
});

test('retratos da Gestão seguem o vínculo do cargo e a permissão do retrato',async()=>{
 const migration=async name=>db.exec(await fs.readFile(new URL('../supabase/'+name,import.meta.url),'utf8'));
 await migration('migracao_v0_3_24_conselho_inicial.sql');
 await asUser(admin,()=>db.query("SELECT public.pontal_initial_council_save(2,'Conselheiro de exemplo',NULL)"));
 await migration('migracao_v0_3_51_retratos_gestao.sql');
 await migration('migracao_v0_3_51_retratos_gestao.sql');
 const member='00000000-0000-4351-8000-000000000001',outsider='00000000-0000-4351-8000-000000000002';
 const path=member+'/10000000-0000-4000-8000-000000000001.jpg';
 await db.query("INSERT INTO auth.users(id,email) VALUES($1,'conselheiro@example.invalid'),($2,'visitante@example.invalid')",[member,outsider]);
 await db.query('INSERT INTO public.owner_members(owner_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[ownerA,userA]);
 await db.query('INSERT INTO public.owner_members(owner_id,user_id) VALUES($1,$2)',[ownerA,member]);
 await db.query("INSERT INTO public.pontal_personal_profiles(user_id,full_name,cpf,phone,photo_path) VALUES($1,'Nome de perfil','00000003510','11900000000',$2)",[member,path]);
 const read=async user=>(await asUser(user,()=>db.query('SELECT * FROM public.pontal_management_portraits()'))).rows;
 const save=(user,seat,name,revision,account)=>asUser(user,()=>db.query('SELECT public.pontal_initial_council_save($1,$2,$3,$4)',[seat,name,revision,account]));
 assert.ok(!(await read(admin)).some(row=>row.person_key==='initial:2'));
 await assert.rejects(()=>save(member,2,'Conselheiro de exemplo',1,member),/administrativo/);
 await assert.rejects(()=>save(admin,2,'Conselheiro de exemplo',1,outsider),/conta ativa/);
 await save(admin,2,'Conselheiro de exemplo',1,member);
 const seatOne=(await db.query('SELECT revision FROM public.pontal_initial_council_members WHERE seat=1')).rows[0];
 await assert.rejects(()=>save(admin,1,'Outra vaga',seatOne?.revision??null,member),/outra vaga/);
 assert.deepEqual((await read(userA)).find(row=>row.person_key==='initial:2'),{person_key:'initial:2',photo_path:path});
 assert.deepEqual(await read(outsider),[]);
 await db.exec('SET ROLE anon');
 try{await assert.rejects(()=>db.query('SELECT * FROM public.pontal_management_portraits()'),/permission denied/);}
 finally{await db.exec('RESET ROLE');}
 const term=(await db.query(`INSERT INTO public.pontal_management_terms(kind,starts_on,ends_on,syndic,
  syndic_account_id,council,council_accounts,minutes_ref,created_by) VALUES('syndic','2090-01-01','2092-01-01',
  'Síndico de exemplo',$1,'{}','{}','Ata de teste',$2) RETURNING id`,[member,admin])).rows[0].id;
 assert.deepEqual((await read(userA)).find(row=>row.person_key===`term:${term}:0`),{person_key:`term:${term}:0`,photo_path:path});
 await db.query('DELETE FROM public.pontal_management_terms WHERE id=$1',[term]);
 await asUser(admin,()=>db.query("SELECT public.pontal_initial_council_save(2,'Outro conselheiro',2)"));
 assert.ok(!(await read(admin)).some(row=>row.person_key==='initial:2'));
});

test('Gestão exige cadastros confirmados, usa os nomes oficiais e reserva o CPF à seleção administrativa',async()=>{
 const migrate=async name=>db.exec(await fs.readFile(new URL('../supabase/migracao_v0_3_'+name+'.sql',import.meta.url),'utf8'));
 await migrate('24_conselho_inicial');
 await migrate('51_retratos_gestao');
 await migrate('52_gestao_cadastrada');
 await migrate('52_gestao_cadastrada');
 const ids=[], names=['PESSOA ALFA','PESSOA BETA','PESSOA GAMA','PERFIL INVÁLIDO'];
 for(let i=0;i<4;i++){
  const id='00000000-0000-4352-8000-00000000000'+i;
  ids.push(id);
  let cpf=String(813700110+i);
  while(cpf.length<11)cpf+=(Array.from(cpf).reduce((sum,d,j)=>sum+Number(d)*(cpf.length+1-j),0)*10%11)%10;
  if(i===3)cpf=cpf.slice(0,10)+(Number(cpf[10])+1)%10;
  await db.query('INSERT INTO auth.users(id,email,email_confirmed_at) VALUES($1,$2,now())',[id,'perfil'+i+'@example.invalid']);
  await db.query('INSERT INTO public.owner_members(owner_id,user_id) VALUES($1,$2)',[ownerA,id]);
  await db.query("INSERT INTO public.pontal_personal_profiles(user_id,full_name,cpf,phone) VALUES($1,$2,$3,'11900000000')",[id,names[i],cpf]);
 }
 const candidates=async user=>(await asUser(user,()=>db.query('SELECT * FROM public.pontal_management_candidates()'))).rows;
 const people=(await candidates(admin)).filter(p=>ids.includes(p.user_id));
 assert.equal(people.length,3);
 assert.ok(people.every(p=>p.cpf_tail.length===4&&!('cpf' in p)));
 assert.deepEqual(await candidates(userA),[]);
 const vacancy=(await db.query('SELECT revision FROM public.pontal_initial_council_members WHERE seat=1')).rows[0]?.revision??null;
 const save=account=>asUser(admin,()=>db.query("SELECT public.pontal_initial_council_save(1,'Texto livre',$1,$2)",[vacancy,account]));
 await assert.rejects(()=>save(null),/CPF/);
 await assert.rejects(()=>save(ids[3]),/CPF/);
 await assert.rejects(()=>asUser(admin,()=>db.query("SELECT public.pontal_initial_council_save(1,'Texto livre',$1)",[vacancy])),/CPF/);
 await save(ids[0]);
 assert.deepEqual((await db.query('SELECT full_name, account_id FROM public.pontal_initial_council_members WHERE seat=1')).rows[0],{full_name:names[0],account_id:ids[0]});
 const register=data=>asUser(admin,()=>db.query('SELECT public.pontal_record_term($1) AS id',[data]));
 const year=Number((await db.query("SELECT extract(year FROM starts_on)::int y FROM public.pontal_management_terms WHERE kind='syndic' ORDER BY starts_on LIMIT 1")).rows[0]?.y??2026);
 const start=2100+year%2;
 const term={kind:'syndic',starts_on:start+'-01-01',ends_on:(start+2)+'-01-01',syndic:'Texto livre',syndic_lot_id:'20000000-0000-4000-8000-000000000001',syndic_account_id:ids[0],minutes_ref:'Ata de teste'};
 await assert.rejects(()=>register({...term,syndic_account_id:null}),/CPF/);
 const id=(await register(term)).rows[0].id;
 assert.equal((await db.query('SELECT syndic FROM public.pontal_management_terms WHERE id=$1',[id])).rows[0].syndic,names[0]);
 const council={kind:'council',starts_on:(start+1)+'-01-01',ends_on:(start+3)+'-01-01',account_1:ids[2],account_2:ids[0],account_3:ids[1],member_1:'Texto livre',minutes_ref:'Ata de teste',approval_required:2};
 await assert.rejects(()=>register({...council,account_1:null}),/distintos/);
 await assert.rejects(()=>register({...council,account_1:ids[1]}),/distintos/);
 await assert.rejects(()=>register({...council,account_1:ids[3]}),/CPF/);
 const councilId=(await register(council)).rows[0].id;
 assert.deepEqual((await db.query('SELECT council FROM public.pontal_management_terms WHERE id=$1',[councilId])).rows[0].council,[names[2],names[0],names[1]]);
});

test('Cargos adicionais preservam os acessos e permitem abrir, preencher e desocupar uma função',async()=>{
 for(const file of ['24_conselho_inicial','51_retratos_gestao','52_gestao_cadastrada']){
  await db.exec(await fs.readFile(new URL('../supabase/migracao_v0_3_'+file+'.sql',import.meta.url),'utf8'));
 }
 const person='00000000-0000-4352-8000-000000000098';
 await db.query("INSERT INTO auth.users(id,email,email_confirmed_at) VALUES($1,'novo-cargo@example.invalid',now())",[person]);
 await db.query('INSERT INTO public.owner_members(owner_id,user_id) VALUES($1,$2)',[ownerA,person]);
 await db.query("INSERT INTO public.pontal_personal_profiles(user_id,full_name,cpf,phone) VALUES($1,'PESSOA TESTE','39053344705','11900000000')",[person]);
 const save=async (uid,id,rev,title,account)=>(await asUser(uid,()=>db.query('SELECT public.pontal_board_post_save($1,$2,$3,$4) id',[id,rev,title,account]))).rows[0].id;
 const state=async uid=>(await asUser(uid,()=>db.query('SELECT public.pontal_initial_council_read() result'))).rows[0].result;
 const deputy=(await state(admin)).posts[0];
 assert.equal(deputy.title,'Subsíndico');
 assert.equal(deputy.name,null);
 await assert.rejects(()=>save(person,null,null,'Secretário',person),/administrativo/);
 await assert.rejects(()=>save(admin,null,null,'Sub sindico',null),/seção própria/);
 await assert.rejects(()=>save(admin,null,null,'Síndico',null),/seção própria/);
 await assert.rejects(()=>save(admin,null,null,'Tesoureiro','00000000-0000-4352-8000-000000000099'),/CPF/);
 await save(admin,deputy.id,1,'Nome alterado',person);
 const id=await save(admin,null,null,'Secretário',null);
 await assert.rejects(()=>save(admin,null,null,'  secretario ',null),/já está/);
 await save(admin,id,1,'Tesoureiro',person);
 await assert.rejects(()=>save(admin,id,1,'Tesoureiro',null),/cargo mudou/);
 const data=await state(person);
 assert.equal(data.posts[0].title,'Subsíndico');
 assert.equal(data.posts[0].name,'PESSOA TESTE');
 assert.equal(data.posts[1].title,'Tesoureiro');
 assert.equal(data.posts[1].name,'PESSOA TESTE');
 assert.ok(data.posts.every(p=>!('account_id' in p)&&!('revision' in p)&&!('cpf' in p)));
 await save(admin,id,2,'Tesoureiro',null);
 assert.equal((await state(admin)).posts[1].name,null);
 assert.equal((await asUser(person,()=>db.query('SELECT public.is_admin() ok'))).rows[0].ok,false);
 assert.equal((await db.query('SELECT count(*)::int n FROM public.pontal_board_history')).rows[0].n,4);
 for(const table of ['pontal_board_posts','pontal_board_history'])await assert.rejects(()=>asUser(person,()=>db.query('SELECT * FROM public.'+table)),/permission denied/);
});

test('WhatsApp 117 · esquema local do projeto, acesso privado, consentimento, reserva e custo',async()=>{
 const migration=await fs.readFile(new URL('../supabase/whatsapp_117.sql',import.meta.url),'utf8');
 await db.exec("DO $$ BEGIN IF NOT EXISTS(select from pg_roles where rolname='service_role') THEN CREATE ROLE service_role; END IF; END $$;");
 await db.exec(migration);await db.exec(migration);
 const call=async(op,arg={})=>(await db.query('select public.pontal_wa_run($1,$2) result',[op,arg])).rows[0].result;
 await assert.rejects(()=>asUser(userB,()=>call('summary')),/permission denied/);
 await assert.rejects(()=>asUser(admin,()=>call('jobs')),/permission denied/);
 await db.exec('SET ROLE anon');
 await assert.rejects(()=>call('roles'),/permission denied/);
 await db.exec('RESET ROLE');
 const actor=crypto.randomUUID(),owner=crypto.randomUUID(),phone='5561990010101';
 await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,'teste117@example.invalid',now())",[actor]);
 await db.query('insert into app_admins(user_id) values($1)',[actor]);
 await db.query('insert into pontal_technical_admins(user_id) values($1)',[actor]);
 await db.query("insert into pontal_personal_profiles(user_id,full_name,cpf,phone,birth_date) values($1,'Exemplo Teste','00000009691',$2,'1980-01-01')",[actor,phone.slice(2)]);
 await db.query("insert into owners(id,name,login_user_id,active,opening_balance_reviewed) values($1,'Conta Teste',$2,true,true)",[owner,actor]);
 await db.exec("insert into periods(id,due_date,status,closed_at) values('2095-10','2095-11-20','closed',now())");
 await db.query("insert into invoices(period_id,owner_id,due_date,current_amount) values('2095-10',$1,'2095-11-20',100)",[owner]);
 const service=()=>db.exec("select set_config('request.jwt.claim.sub','',false);set role service_role");
 await service();
 await assert.rejects(()=>db.query('select * from public.invoices'),/permission denied/);
 await assert.rejects(()=>db.query('select * from pontal_wa.dispatch'),/permission denied/);
 await service();
 assert.deepEqual(await call('jobs'),[]);
 assert.deepEqual(await call('roles',{actor}),{technical:true,admin:true});
 assert.equal((await call('reserve',{key:'pilot:1',phone,actor})).skip,'paused');
 const short=phone.slice(0,4)+phone.slice(5);
 const incoming=(n,body='Oi',id='short')=>call('inbound',{id,phone:n,body,time:Math.floor(Date.now()/1000)});
 for(const n of [null,'','+'+short,short.slice(2),'556198765432','556132001010']) {
  assert.equal(await incoming(n),false);
 }
 assert.equal(await incoming(short),true);
 assert.equal(await incoming(short),true);
 assert.equal(await incoming(phone,'Oi','full'),true);
 const received=(await call('summary')).inbox;
 assert.equal(received.length,2);
 assert.equal(received.find(m=>m.event_id==='short').phone,short);
 assert.equal(received.find(m=>m.event_id==='full').phone,phone);
 assert.deepEqual((await call('summary')).stats,[]);
 assert.equal((await call('summary')).paused,true);
 assert.equal(await call('inbound',{phone:short,body:null,id:'photo',media:'314',mime:'image/jpeg',caption:'Teste'}),true);
 const photo=(await call('summary')).inbox.find(m=>m.event_id==='photo');
 assert.equal(photo.attachment,'image/jpeg');
 assert.equal(photo.media_id,undefined);
 assert.equal(await call('media',{actor:userB,id:'photo'}),null);
 assert.deepEqual(await call('media',{actor,id:'photo'}),{media:'314',mime:'image/jpeg'});
 assert.equal(await call('ack',{actor,id:'photo'}),true);
 assert.equal(await call('media',{actor,id:'photo'}),null);
 for(const cmd of [' sair ', 'STOP', 'CANCELAR']) {
  assert.equal(await call('inbound',{phone:short,body:cmd,time:Math.floor(Date.now()/1000)-120,id:'cmd-'+cmd}),true);
 }
 await db.exec('begin;reset role');
 await db.query("update pontal_personal_profiles set phone=$1 where user_id=$2",[short.slice(2),userA]);
 await service();
 assert.equal(await incoming(short,'Oi','ambiguous'),false);
 await db.exec('rollback;begin;reset role');
 await db.query("update pontal_personal_profiles set phone='61932001010' where user_id=$1",[actor]);
 await service();
 assert.equal(await incoming('556132001010','Oi','fixed'),false);
 await db.exec('rollback');
 await db.exec("reset role;update pontal_wa.settings set paused=false;set role service_role");
 assert.equal(await incoming(short,'autorizo pontal','alias-opt-in'),false);
 assert.equal((await call('summary')).authorized,0);
 assert.equal((await call('reserve',{key:'pilot:1',phone:short,actor})).skip,'recipient');
 assert.equal((await call('reserve',{key:'pilot:1',phone,actor:userB})).skip,'recipient');
 const pilot=await call('reserve',{key:'pilot:1',phone,actor});
 assert.ok(pilot.id);
 assert.equal((await call('reserve',{key:'pilot:1',phone,actor})).skip,'duplicate');
 await call('status',{id:pilot.id,state:'uncertain'});
 await call('status',{id:pilot.id,state:'read',phone,provider:'test.1'});
 await call('status',{id:pilot.id,state:'accepted',provider:'test.1'});
 await call('status',{provider:'test.1',state:'delivered',phone,billable:false});
 assert.equal((await call('summary')).stats[0].estimated_mills,0);
 assert.equal((await call('summary')).stats[0].free_qty,1);
 await db.exec("begin;reset role;insert into pontal_wa.dispatch(dedup,kind,month_key,phone) values('pilot:sample','pilot','2000-01','test');set role service_role");
 assert.equal((await call('summary')).pilot,'read');
 await db.exec('rollback');
 assert.equal((await call('summary')).pilot,'read');
 await db.exec("reset role;update pontal_wa.settings set live_from=now()-interval '20 minutes';set role service_role");
 assert.deepEqual(await call('jobs'),[]);
 const time=Math.floor(Date.now()/1000)-60;
 await call('inbound',{id:'msg1',phone,time,body:'AUTORIZO PONTAL'});
 const key='invoice:'+owner+':2095-10';
 assert.deepEqual(await call('jobs'),[key]);
 const first=await call('source',{key});
 assert.equal(first.data.invoices.length,1);
 assert.equal(first.data.invoices[0].under_review,false);
 assert.equal(first.first_notice,true);
 await db.exec('begin');
 await incoming(short,'Se eu precisar, como faço para sair?','question');
 assert.deepEqual(await call('jobs'),[]);
 assert.equal((await call('summary')).inbox.find(x=>x.event_id==='question').review,true);
 assert.equal(await call('ack',{actor,id:'question'}),false);
 assert.equal(await call('stop',{actor:userB,id:'question'}),false);
 assert.equal(await call('ack',{actor,id:'question',decision:'not_opt_out'}),true);
 assert.deepEqual(await call('jobs'),[key]);
 await incoming(phone,'Peço a suspensão de mensagens','review');
 assert.equal(await call('stop',{actor,id:'review'}),true);
 assert.equal((await call('summary')).authorized,0);
 assert.deepEqual(await call('jobs'),[]);
 await db.exec('rollback;begin');
 assert.equal(await call('stop',{actor,phone:phone.slice(2)}),true);
 assert.deepEqual(await call('jobs'),[]);
 await db.exec('rollback;begin');
 await call('inbound',{phone:short,time:time+1,body:'Não quero mais receber',stop:true,id:'plain'});
 assert.equal((await call('summary')).authorized,0);
 assert.deepEqual(await call('jobs'),[]);
 await db.exec('rollback');
 await db.exec('reset role');
 const pay=(await db.query("insert into payments(owner_id,amount,paid_at) values($1,36,(now() at time zone 'America/Sao_Paulo')::date) returning id",[owner])).rows[0].id;
 await service();
 assert.equal((await call('reserve',{key,version:first.version})).skip,'changed');
 assert.ok((await call('jobs')).includes('payment:'+pay));
 const {version}=await call('source',{key});
 const reserved=await call('reserve',{key,version});
 assert.ok(reserved.id);
 assert.ok((await call('reserve',{key,version})).skip);
 await call('status',{id:reserved.id,state:'accepted',provider:'test.2'});
 assert.deepEqual(await call('jobs'),[]);
 await call('status',{id:reserved.id,state:'delivered',provider:'test.2',phone});
 assert.equal((await call('source',{key:'payment:'+pay})).first_notice,false);
 await call('inbound',{id:'msg2',phone:short,time:time+1,body:' sair '});
 await call('inbound',{id:'msg1',phone,time,body:'AUTORIZO PONTAL'});
 assert.deepEqual(await call('jobs'),[]);
 assert.equal((await call('summary')).authorized,0);
 await call('inbound',{id:'msg3',phone,time:time+2,body:'AUTORIZO PONTAL'});
 await db.exec("reset role;insert into pontal_wa.dispatch(dedup,kind,month_key,phone) select 'test'||i,'invoice',to_char(now() at time zone 'America/Sao_Paulo','YYYY-MM'),'test' from generate_series(1,283) i;set role service_role");
 const pkey='payment:'+pay;
 const src=await call('source',{key:pkey});
 assert.equal(src.first_notice,true);
 assert.equal((await call('reserve',{key:pkey,version:src.version})).skip,'budget');
 const stats=(await call('summary')).stats;
 assert.equal(stats.reduce((sum,r)=>sum+r.mills,0),9975);
 await db.exec('reset role');
});

test('WhatsApp · conta antiga, recusa, adesões repetidas, outra sessão e troca de telefone',async()=>{
 const sql=await fs.readFile(new URL('../supabase/whatsapp_preferencia_117.sql',import.meta.url),'utf8');
 await db.exec(sql);await db.exec(sql);
 const actor=crypto.randomUUID(),owner=crypto.randomUUID();
 await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,'preferencia@example.invalid',now())",[actor]);
 await db.query("insert into pontal_personal_profiles(user_id,full_name,cpf,phone,birth_date) values($1,'Morador Exemplo','00000009772','61900006341','1980-01-01')",[actor]);
 await db.query("insert into owners(id,name,login_user_id,active,opening_balance_reviewed) values($1,'Exemplo Preferência',$2,true,true)",[owner,actor]);
 await db.exec('update pontal_wa.settings set paused=true,live_from=null');
 const read=async(id=owner,choice=null,rev=null)=>(await db.query('select public.pontal_wa_preference($1,$2,$3) as result',[id,choice,rev])).rows[0].result;
 const choose=(choice,rev)=>asUser(actor,()=>read(owner,choice,rev));
 await db.exec('set role anon');
 await assert.rejects(()=>read(),/permission denied/);await db.exec('reset role');
 const start=await asUser(actor,()=>read(null));
 assert.equal(start.state,'ask');assert.equal(start.last4,'6341');assert.equal(start.owner,owner);
 assert.equal(JSON.stringify(start).includes('61900006341'),false);
 assert.equal(await asUser(userB,()=>read(owner,'yes',start.revision)),null);
 assert.equal(await asUser(admin,()=>read(owner)),null);
 await assert.rejects(()=>asUser(actor,()=>db.query('select * from pontal_wa.choices')),/permission denied/);
 await assert.rejects(()=>choose('yes',null),/inválida/);
 let pref=await choose('no',start.revision);
 assert.equal(pref.state,'no');assert.deepEqual(await choose(),pref);
 await assert.rejects(()=>choose('yes',start.revision),/alterada/);
 for(const answer of ['yes','no','yes','no','yes','no','yes']){
  const prev=pref;
  pref=await choose(answer,pref.revision);
  assert.equal(pref.state,answer);assert.equal(pref.paused,true);assert.notEqual(pref.revision,prev.revision);
  assert.deepEqual(await choose(answer,pref.revision),pref);
  assert.equal((await db.query('select authorized from pontal_wa.contacts where owner_id=$1',[owner])).rows[0].authorized,answer==='yes');
  assert.deepEqual((await db.query('select * from pontal_wa.candidates')).rows,[]);
 }
 assert.equal((await db.query("select count(*)::int n from pontal_wa.choices where user_id=$1 and event_id like 'app:finance-v1:%'",[actor])).rows[0].n,8);
 await db.query("insert into pontal_wa.choices(event_id,phone,owner_id,user_id,allowed,happened_at) values('external-stop','5561900006341',$1,$2,false,clock_timestamp())",[owner,actor]);
 assert.equal((await choose()).state,'no');
 await assert.rejects(()=>choose('yes',pref.revision),/alterada/);
 const latest=await choose();
 await db.query("update pontal_personal_profiles set phone='61900006342' where user_id=$1",[actor]);
 await assert.rejects(()=>choose('yes',latest.revision),/alterada/);
 assert.equal((await choose()).state,'ask');
 assert.equal((await choose()).last4,'6342');
 assert.equal((await db.query('select * from pontal_wa.dispatch where owner_id=$1',[owner])).rows.length,0);
});

test('119 · arquivo bancário privado, só para administração e para recebimento existente',async()=>{
 const sql=await fs.readFile(new URL('../supabase/comprovante_recebimento_119.sql',import.meta.url),'utf8');
 await db.exec(sql);await db.exec(sql);
 await db.exec("grant insert,select,update,delete on storage.objects to authenticated");
 const bucket=(await db.query("select * from storage.buckets where id='payment-proofs'")).rows[0];
 assert.equal(bucket.public,false);assert.equal(Number(bucket.file_size_limit),5242880);
 assert.deepEqual(bucket.allowed_mime_types,['image/jpeg','image/png','image/webp','application/pdf']);
 const pay=(await db.query('select * from public.payments limit 1')).rows[0];
 assert.ok(pay);
 const add=(user,name)=>asUser(user,()=>db.query("insert into storage.objects(bucket_id,name) values('payment-proofs',$1)",[name]));
 const list=user=>asUser(user,()=>db.query("select name from storage.objects where bucket_id='payment-proofs'"));
 const name=pay.id+'/banco';
 await assert.rejects(()=>add(userA,name),/row-level security/);
 await assert.rejects(()=>add(admin,crypto.randomUUID()+'/banco'),/row-level security/);
 await assert.rejects(()=>add(admin,pay.id+'/outro.pdf'),/row-level security/);
 await add(admin,name);
 assert.equal((await list(userB)).rows.length,0);assert.equal((await list(userA)).rows.length,0);
 assert.deepEqual((await list(admin)).rows,[{name}]);
 for(const cmd of ["update storage.objects set name='outro'","delete from storage.objects"]){
  const result=await asUser(admin,()=>db.query(cmd+" where bucket_id='payment-proofs' returning name"));
  assert.equal(result.rows.length,0);
 }
 assert.deepEqual((await db.query('select * from public.payments where id=$1',[pay.id])).rows[0],pay);
});

test('122 · aviso privado abre só a própria data, uma vez, com histórico',async()=>{
 const mig=await fs.readFile(new URL('../supabase/atendimento_121.sql',import.meta.url),'utf8');
 await db.exec(mig);await db.exec(mig);
 const {id:actor}=(await db.query("select id from auth.users where email='teste117@example.invalid'")).rows[0];
 const id=crypto.randomUUID();
 await db.query(`insert into pontal_alertas.items(id,author,title,body,mode,starts_on,recipients,preset)
 values($1,$2,'Data','Confira','popup',pontal_alertas.today(),array[$3::uuid],'corrigir_nascimento:'||$3::uuid::text)`,[id,admin,actor]);
 const alerts=async(u,ack=null)=>(await asUser(u,()=>db.query("select public.pontal_alertas_receber($1,current_date) a",[ack]))).rows[0].a.find(a=>a.id===id);
 const change=(u,date)=>asUser(u,()=>db.query('select public.pontal_corrigir_nascimento($1,$2)',[id,date]));
 assert.equal(await alerts(userB),undefined);
 assert.equal((await alerts(actor,id)).action,'birth');
 await assert.rejects(()=>change(userB,'1990-05-20'),/indisponível/);
 await assert.rejects(()=>change(actor,'2999-01-01'),/Confira/);
 await change(actor,'1990-05-20');
 assert.equal(await alerts(actor),undefined);
 await assert.rejects(()=>change(actor,'1991-05-20'),/indisponível/);
 assert.equal((await db.query("select after_data from pontal_registration_history where subject_id=$1 order by changed_at desc limit 1",[actor])).rows[0].after_data.birth_date,'1990-05-20');
});

test('121 · sugestão, terceiros, conferência administrativa, anexo sem dupla baixa',async()=>{
 const {owner_id:owner,phone}=(await db.query("select * from pontal_wa.contacts c join auth.users u on c.user_id=u.id where u.email='teste117@example.invalid'")).rows[0];
 const suggest=async f=>(await db.query('select pontal_wa.suggest_owner($1) id',[f])).rows[0].id;
 assert.equal(await suggest(phone),owner);
 assert.equal(await suggest(phone.slice(0,4)+phone.slice(5)),owner);
 const other='5562989898989';
 assert.equal(await suggest(other),null);
 const call=async(op,arg)=>{
  await db.exec("select set_config('request.jwt.claim.sub','',false);set role service_role");
  try{return(await db.query('select public.pontal_wa_run($1,$2) result',[op,arg])).rows[0].result;}
  finally{await db.exec('reset role');}
 };
 assert.equal(await call('inbound',{id:'wa121',media:'124',mime:'application/pdf',phone:other}),true);
 const pay=crypto.randomUUID(),record=(u,id)=>asUser(u,()=>db.query("select public.pontal_record_wa_payment('wa121',$1,$2,'2026-01-02',10,'Pix','Teste',array[]::text[],null) a",[id,owner]));
 await assert.rejects(()=>record(userB,pay),/restrito/);
 assert.equal((await record(admin,pay)).rows[0].a.ok,true);
 await assert.rejects(()=>record(admin,crypto.randomUUID()),/já tem recebimento/);
 assert.equal(await call('ack',{actor:admin,id:'wa121'}),false);
 await asUser(admin,()=>db.query("insert into storage.objects(bucket_id,name) values('payment-proofs',$1)",[pay+'/banco']));
 assert.equal(await call('ack',{actor:admin,id:'wa121'}),true);
});

test('103 · lembrete privado do autor, sem disparo pausado, duplicidade ou aviso a terceiros',async()=>{
 const base=await fs.readFile(new URL('../supabase/whatsapp_117.sql',import.meta.url),'utf8');
 await db.exec('begin');
 try{
  const id=crypto.randomUUID(),{id:u}=(await db.query("select id from auth.users where email='teste117@example.invalid'")).rows[0];
  await db.query(`insert into pontal_alertas.items(id,author,title,body,mode,starts_on,recipients,whatsapp)
   values($1,$2,'Revisar','Privado','once',pontal_alertas.today(),array[$2::uuid,$3::uuid],true)`,[id,u,userB]);
  await db.exec(base.slice(base.indexOf('create or replace view pontal_wa.personal'),base.indexOf('-- Identificação indicativa')).replace('extract(hour from k.dt) between 8 and 19','true'));
  const jobs=async()=>(await db.query('select * from pontal_wa.personal where source_id=$1',[id])).rows;
  await db.exec('update pontal_wa.settings set paused=true');
  assert.deepEqual(await jobs(),[]);
  await db.exec("update pontal_wa.settings set paused=false,live_from=now()-interval '1 minute';delete from pontal_wa.inbox;delete from pontal_wa.dispatch where dedup like 'test%'");
  const tasks=await jobs();assert.equal(tasks.length,1);assert.equal(tasks[0].user_id,u);
  await db.exec("select set_config('request.jwt.claim.sub','',false);set role service_role");
  const src=(await db.query("select public.pontal_wa_run('source' ,jsonb_build_object('key',$1::text)) j",[tasks[0].dedup])).rows[0].j;
  assert.equal(src.kind,'personal');assert.equal(src.body,undefined);
  assert.ok((await db.query("select public.pontal_wa_run('reserve',$1) j",[{key:tasks[0].dedup,version:src.version}])).rows[0].j.id);
  await db.exec('reset role');assert.deepEqual(await jobs(),[]);
 }finally{await db.exec('rollback');}
});

test('123 · só administração, contagem sem dados, revisão atual e documento obrigatório',async()=>{
 const rpc=(user,i=null,id=null,rev=null)=>asUser(user,async()=>(await db.query('select public.pontal_conferir_cadastros($1,$2,$3) r',[i,id,rev])).rows[0].r);
 await assert.rejects(()=>rpc(userB,0),/administrativo/);
 const summary=await rpc(admin);
 assert.deepEqual(Object.keys(summary).sort(),['missing','total']);
 assert.ok(summary.missing>0);
 const {card:missing}=await rpc(admin,summary.total-1);
 assert.equal(missing.document,null);
 await assert.rejects(()=>rpc(admin,null,missing.id,missing.revision),/incompleto/);
 const {card}=await rpc(admin,0);
 assert.ok(card.document?.front&&card.document.back);
 await assert.rejects(()=>rpc(admin,null,card.id,'stale'),/atualizado/);
 assert.equal((await rpc(admin,null,card.id,card.revision)).total,summary.total-1);
 await assert.rejects(()=>rpc(admin,null,card.id,card.revision),/atualizado/);
 await db.query("update public.pontal_personal_profiles set updated_at=now() where user_id=$1",[card.id]);
 assert.equal((await rpc(admin)).total,summary.total);
});

test('124 · imagem combinada exige os dois lados confirmados e arquivo da própria sessão',async()=>{
 const batch=crypto.randomUUID();
 const save=(u,both)=>asUser(u,()=>db.query('select public.pontal_identity_combined($1,$2) r',[batch,both]));
 await assert.rejects(()=>save(userA,true),/duas faces/);
 const path=userA+'/'+batch+'-frente.jpg';
 await db.query("insert into storage.objects(bucket_id,name) values('pontal-identity-documents',$1)",[path]);
 await assert.rejects(()=>save(userA,false),/duas faces/);
 await assert.rejects(()=>save(userB,true),/duas faces/);
 assert.equal((await save(userA,true)).rows[0].r.combined,false);
 await db.exec('begin');
 try{
  await db.query('delete from pontal_private.identity_documents where user_id=$1',[userA]);
  const doc=(await save(userA,true)).rows[0].r;
  assert.deepEqual(doc,{combined:true,front:path,back:path});
  await db.exec("set role authenticated");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[userB]);
  await assert.rejects(()=>db.query('select public.pontal_identity_documents($1)',[userA]),/restrito/);
 }finally{await db.exec('rollback');}
});

test('125 · avisos individuais, nome e correção da imagem pela própria conta',async()=>{
 const mig=await fs.readFile(new URL('../supabase/correcoes_125.sql',import.meta.url),'utf8');
 await db.exec(mig);await db.exec(mig);
 const ask=async(kind,user=userA)=>{
  const id=crypto.randomUUID();
  await db.query(`insert into pontal_alertas.items(id,author,title,body,mode,starts_on,recipients,preset)
   values($1,$2,'Correção','Confira','popup',pontal_alertas.today(),array[$3::uuid],$4||':'||$3::uuid::text)`,[id,admin,user,kind]);
  return id;
 };
 const card=async (item,u=userA)=>(await asUser(u,()=>db.query("select public.pontal_alertas_receber($1,(now() at time zone 'America/Sao_Paulo')::date) a",[item]))).rows[0].a.find(r=>r.id===item);
 const update=(item,name=null,batch=null,both=false,u=userA)=>asUser(u,()=>db.query('select public.pontal_corrigir_cadastro($1,$2,$3,$4)',[item,name,batch,both]));
 const photo=async(u=userA)=>(await asUser(u,()=>db.query('select public.pontal_identity_documents($1) r',[userA]))).rows[0].r;
 const allowed=async(path,op,u=userA)=>(await asUser(u,()=>db.query('select public.pontal_identity_storage_allowed($1,$2) r',[path,op]))).rows[0].r;
 const attach=path=>db.query("insert into storage.objects(bucket_id,name) values('pontal-identity-documents',$1)",[path]);
 const n=await ask('corrigir_nome');
 assert.equal(await card(n,userB),undefined);
 assert.equal((await card(n)).action,'name');
 await assert.rejects(()=>update(n,'Nome Fictício',null,false,userB),/indisponível/);
 await assert.rejects(()=>update(n,'Parcial'),/completo/);
 await assert.rejects(()=>update(n,null,crypto.randomUUID()),/completo/);
 await update(n,'Nome Completo Fictício');
 assert.equal(await card(n),undefined);
 await assert.rejects(()=>update(n,'Outro Nome'),/indisponível/);
 const first=await photo(),id=crypto.randomUUID(),prefix=userA+'/'+id;
 assert.equal(await allowed(prefix+'-verso.jpg','upload'),false);
 const back=await ask('corrigir_verso');
 assert.equal((await card(back)).action,'back');
 assert.equal(await allowed(prefix+'-frente.jpg','upload'),false);
 assert.equal(await allowed(prefix+'-verso.jpg','upload'),true);
 assert.equal(await allowed(prefix+'-verso.jpg','upload',userB),false);
 await assert.rejects(()=>update(back,null,id,true),/documento/);
 await assert.rejects(()=>update(back,null,id),/imagens/);
 await attach(prefix+'-verso.jpg');
 await update(back,null,id);
 assert.equal((await photo(admin)).front,first.front);
 assert.equal((await photo()).back,prefix+'-verso.jpg');
 assert.equal(await allowed(first.front,'read',admin),true);
 assert.equal(await allowed(first.front,'delete'),false);
 assert.equal(await allowed(first.back,'read',admin),false);
 assert.equal(await allowed(prefix+'-verso.jpg','upload'),false);
 const doc=await ask('corrigir_documento'),batch=crypto.randomUUID(),img=userA+'/'+batch+'-frente.jpg';
 assert.equal((await card(doc)).action,'document');
 assert.equal(await allowed(img,'upload'),true);
 await attach(img);
 await assert.rejects(()=>update(doc,null,batch),/imagens/);
 await update(doc,null,batch,true);
 assert.equal((await photo()).front,img);
 assert.equal((await photo()).combined,true);
 assert.equal(await allowed(img,'delete'),false);
 assert.equal(await card(doc),undefined);
 const complete=await ask('completar_cadastro',userB);
 assert.equal((await card(complete,userB)).action,'finish');
 await db.exec('begin');
 try{
  await db.query('delete from pontal_private.ranch_names where user_id=$1',[userB]);
  await db.query('insert into pontal_private.identity_documents(user_id,batch) values($1,gen_random_uuid()) on conflict(user_id) do update set batch=excluded.batch',[userB]);
  assert.equal((await card(complete,userB)).action,'finish');
  await db.query('insert into pontal_private.ranch_names(user_id,no_name) values($1,true)',[userB]);
  assert.equal(await card(complete,userB),undefined);
 }finally{await db.exec('rollback');}
});

test('125 · restrição só do destinatário, correção compatível, liberação e nova conferência',async()=>{
 const request=async(user,kind,expected=null)=>{
  const id=crypto.randomUUID();
  await db.query(`insert into pontal_alertas.items(id,author,title,body,mode,starts_on,recipients,preset)
   values($1,$2,'Revisão','Dados','popup',pontal_alertas.today(),array[$3::uuid],$4||':'||$3::uuid::text)`,[id,admin,user,kind]);
  await db.query('insert into pontal_atendimento.requests(item,account,expected) values($1,$2,pontal_atendimento.fingerprint($1,$3))',[id,user,expected]);
  return id;
 };
 const gate=async user=>(await asUser(user,()=>db.query('select public.pontal_pendencia_cadastro() g'))).rows[0].g;
 const access=(user,path)=>asUser(user,async()=>{
  await db.query("select set_config('request.path',$1,false)",[path]);
  return db.query('select pontal_atendimento.request_check()');
 });
 const review=async(...params)=>(await asUser(admin,()=>db.query('select public.pontal_conferir_cadastros($1,$2,$3) r',params))).rows[0].r;
 const date=await request(userA,'corrigir_nascimento','1985-02-28');
 assert.equal((await gate(userA)).item,date);
 assert.equal(await gate(userB),null);
 await access(userB,'/invoices');
 await assert.rejects(()=>access(userA,'/invoices'),/correção/);
 await assert.rejects(()=>access(userA,'/rpc/pontal_my_area'),/correção/);
 await access(userA,'/rpc/pontal_alertas_receber');
 await access(userA,'/rpc/pontal_pendencia_cadastro');
 await access(userA,'/rpc/pontal_corrigir_nascimento');
 const rev=(await db.query('select rev from pontal_atendimento.pending where user_id=$1',[userA])).rows[0].rev;
 await assert.rejects(()=>review(0,userA,rev),/incompleto/);
 const correct=d=>asUser(userA,()=>db.query('select public.pontal_corrigir_nascimento($1,$2)',[date,d]));
 await assert.rejects(()=>correct('1985-02-27'),/difere/);
 assert.equal((await gate(userA)).item,date);
 await correct('1985-02-28');
 assert.equal(await gate(userA),null);
 await access(userA,'/invoices');
 const after=await review(0,null,null);
 assert.equal(after.corrected,1);assert.equal(after.card.corrected,true);
 assert.equal(after.card.id,userA);assert.notEqual(after.card.revision,rev);
 assert.equal((await review(0,userA,after.card.revision)).corrected,0);
 const named=await request(userB,'corrigir_nome','Teste Completo de Revisão');
 const save=name=>asUser(userB,()=>db.query('select public.pontal_corrigir_cadastro($1,$2)',[named,name]));
 await assert.rejects(()=>save('Nome Incompleto'),/difere/);
 await save('TESTE COMPLETO DE REVISAO');
 assert.equal(await gate(userB),null);
 await db.query('delete from pontal_private.ranch_names where user_id=$1',[userA]);
 await request(userA,'completar_cadastro');
 assert.equal((await gate(userA)).ranch,true);
 await access(userA,'/rpc/pontal_save_ranch');
 await asUser(userA,()=>db.query("select public.pontal_save_ranch(null,true)"));
 assert.equal(await gate(userA),null);
 assert.equal((await review(0,null,null)).card.id,userA);
});

test('127 · consultar, manter ou aprovar a correção individual sem simular ação do morador',async()=>{
 const sql=await fs.readFile(new URL('../supabase/decisao_cadastro_127.sql',import.meta.url),'utf8');
 await db.exec(sql);await db.exec(sql);
 const newItem=async (user,kind)=>{
  await db.query('delete from pontal_alertas.items where author=$1 and preset=$2 and not enabled',[admin,kind+':'+user]);
  const id=crypto.randomUUID();
  await db.query(`insert into pontal_alertas.items(id,author,title,body,mode,starts_on,recipients,preset)
   values($1,$2,'Revisão','Confira o documento','popup',pontal_alertas.today(),array[$3::uuid],$4||':'||$3::uuid::text)`,[id,admin,user,kind]);
  await db.query('insert into pontal_atendimento.requests(item,account,expected) values($1,$2,pontal_atendimento.fingerprint($1,$3))',[id,user,'Exemplo']);
  return id;
 };
 const rev=async user=>(await db.query('select rev from pontal_atendimento.pending where user_id=$1',[user])).rows[0]?.rev;
 const first=await newItem(userA,'corrigir_documento'),other=await newItem(userB,'corrigir_verso');
 const version=await rev(userA);
 const decide=async(actor,action,token=null,revision=version,target=userA)=>
  (await asUser(actor,()=>db.query('select public.pontal_decidir_correcao($1,$2,$3,$4) result',[target,revision,action,token]))).rows[0].result;
 await assert.rejects(()=>decide(userB,'consultar'),/administrador/);
 await assert.rejects(()=>decide(userA,'aprovar'),/administrador/);
 await assert.rejects(()=>decide(admin,'aprovar',null,'antiga'),/atualizado/);
 const initial=await decide(admin,'consultar');
 assert.equal(initial.reason,'Confira o documento');assert.equal(initial.can_approve,true);
 await db.query("update pontal_alertas.items set body='Revise a identidade' where id=$1",[first]);
 await assert.rejects(()=>decide(admin,'aprovar',initial.snapshot),/alterado/);
 const {snapshot}=await decide(admin,'consultar');
 const check=async id=>(await db.query('select enabled,finished is null as blocked,expected is not null as expected from pontal_alertas.items join pontal_atendimento.requests on item=id where id=$1',[id])).rows[0];
 const before=await check(first);
 assert.equal((await decide(admin,'manter',snapshot)).waiting,2);
 assert.deepEqual(await check(first),before);
 const doc=async()=>(await db.query('select batch from pontal_private.identity_documents where user_id=$1',[userA])).rows[0].batch;
 const previous=await doc();
 assert.equal((await decide(admin,'aprovar',snapshot)).waiting,1);
 assert.equal(await doc(),previous);
 assert.deepEqual(await check(first),{enabled:false,blocked:false,expected:false});
 assert.deepEqual(await check(other),before);
 assert.equal(await rev(userA),undefined);
 assert.equal((await db.query('select * from pontal_alertas.seen where item=$1',[first])).rows.length,0);
 assert.equal((await asUser(userA,()=>db.query('select public.pontal_pendencia_cadastro() g'))).rows[0].g,null);
 await assert.rejects(()=>decide(admin,'aprovar',snapshot),/encerrado/);
 const history=await db.query("select after_data->>'decisao' as status from public.pontal_registration_history where before_data->>'item'=$1 and changed_by=$2 order by id",[first,admin]);
 assert.deepEqual(history.rows.map(x=>x.status),['mantido','aprovado']);
 await db.query('delete from pontal_private.ranch_names where user_id=$1',[userB]);
 const b=await rev(userB);
 const incomplete=await decide(admin,'consultar',null,b,userB);
 assert.equal(incomplete.can_approve,false);
 await assert.rejects(()=>decide(admin,'aprovar',incomplete.snapshot,b,userB),/obrigatório/);
 assert.deepEqual(await check(other),before);
});

test('130 · correção administrativa só na ficha em análise, com histórico, dados válidos e aprovação separada',async()=>{
 const sql=await fs.readFile(new URL('../supabase/editar_conferencia_130.sql',import.meta.url),'utf8');
 await db.exec(sql);await db.exec(sql);
 const edit=async(actor,rev,changes,snapshot=null)=> (await asUser(actor,()=>db.query('select public.pontal_editar_conferencia($1,$2,$3,$4) r',[userA,rev,changes,snapshot]))).rows[0].r;
 const rev=async()=>(await db.query('select rev from pontal_atendimento.pending where user_id=$1',[userA])).rows[0]?.rev;
 const profile=async user=>(await db.query('select * from public.pontal_personal_profiles where user_id=$1',[user])).rows[0];
 const before=await profile(userA),other=await profile(userB);
 await assert.rejects(()=>edit(admin,'antiga',{phone:'61912345678'}),/atualizado/);
 await db.query("update public.pontal_personal_profiles set updated_at=clock_timestamp() where user_id=$1",[userA]);
 const v=await rev();assert.ok(v);
 await assert.rejects(()=>edit(userB,v,{phone:'61912345678'}),/administrador/);
 await assert.rejects(()=>edit(userA,v,{phone:'61912345678'}),/administrador/);
 for(const invalid of [{cpf:'11111111111'},{cpf:'12345678910'},{phone:'12'},{full_name:'Só'},{birth_date:'2100-02-03'},{address:{cep:'a'}},{photo_path:'alterado'},{user_id:userB},{cpf:null}]){
  await assert.rejects(()=>edit(admin,v,invalid),/Confira|Informe/);
 }
 const address={street:'Rua Teste',number:'10',complement:'',city:'Brasília',district:'Teste',cep:'70000000',uf:'DF'};
 await assert.rejects(()=>edit(admin,v,{cpf:'12345678909'}),/CPF já utilizado/);
 const changes={full_name:'Pessoa de Exemplo',cpf:'00000132349',birth_date:'1990-01-02',phone:'61912345678',address};
 const result=await edit(admin,v,changes);
 assert.equal(result.card.id,userA);assert.equal(result.card.full_name,'PESSOA DE EXEMPLO');
 assert.equal(result.card.cpf,changes.cpf);assert.equal(result.card.phone,changes.phone);
 assert.equal(result.card.birth_date,changes.birth_date);assert.deepEqual(result.card.address,address);
 assert.equal(result.card.revision,await rev());assert.notEqual(result.card.revision,v);
 assert.equal((await profile(userA)).photo_path,before.photo_path);
 assert.deepEqual(await profile(userB),other);
 await assert.rejects(()=>edit(admin,v,{phone:'61911112222'}),/atualizado/);
 const audit=(await db.query("select * from public.pontal_registration_history where source='pontal_personal_profiles' and subject_id=$1 order by id desc limit 1",[userA])).rows[0];
 assert.equal(audit.changed_by,admin);assert.equal(audit.before_data.full_name,before.full_name);assert.equal(audit.after_data.cpf,changes.cpf);
 const id=crypto.randomUUID();
 await db.query("delete from pontal_alertas.items where preset='corrigir_nome:'||$1::text and not enabled",[userA]);
 await db.query(`insert into pontal_alertas.items(id,author,title,body,mode,starts_on,recipients,preset)
 values($1,$2,'Nome','Inclua sobrenome','popup',pontal_alertas.today(),array[$3::uuid],'corrigir_nome:'||$3::uuid::text)`,[id,admin,userA]);
 await db.query("insert into pontal_atendimento.requests(item,account,expected) values($1,$2,pontal_atendimento.fingerprint($1,'Nome Final'))",[id,userA]);
 const read=async version=>(await asUser(admin,()=>db.query("select public.pontal_decidir_correcao($1,$2,'consultar') r",[userA,version]))).rows[0].r.snapshot;
 const current=await rev();
 await assert.rejects(()=>edit(admin,current,{full_name:'Outro Nome'}),/Pedido alterado/);
 const kept=await edit(admin,current,{phone:'61912345670'},await read(current));
 assert.equal(kept.card.waiting,true);assert.equal(kept.resolved,false);
 const latest=await rev(),snapshot=await read(latest);
 await assert.rejects(()=>edit(admin,latest,{full_name:'Outro Nome'},snapshot),/difere/);
 const final=await edit(admin,latest,{full_name:'Nome Final'},snapshot);
 assert.equal(final.resolved,true);assert.equal(final.card.waiting,false);assert.equal(final.card.corrected,true);
 assert.equal(final.card.revision,await rev());
 assert.equal((await asUser(userA,()=>db.query('select public.pontal_pendencia_cadastro() g'))).rows[0].g,null);
 await asUser(admin,()=>db.query('select public.pontal_conferir_cadastros(null,$1,$2)',[userA,final.card.revision]));
 assert.equal(await rev(),undefined);
});

test('131 · reinstalação preserva as consultas do fechamento no celular e considera a transferência nos avisos',async()=>{
 await db.exec(await fs.readFile(new URL('../supabase/migracao_v0_3_66.sql',import.meta.url),'utf8'));
 for(const signature of ['pontal_private.pontal_monthly_closing_source()','pontal_wa.source(text)']){
  const {rows}=await db.query('select pg_get_functiondef($1::regprocedure) as body',[signature]);
  assert.match(rows[0].body,/invoice_deferrals/);
 }
});

test('132 · recursos guardados mantêm histórico e exigem conta técnica até no cliente antigo',async()=>{
 const sql=await fs.readFile(new URL('../supabase/migracao_v0_3_67.sql',import.meta.url),'utf8');
 await db.exec('BEGIN');
 try{
 await db.exec(`CREATE OR REPLACE FUNCTION pontal_private.conecta_access() RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;
 CREATE OR REPLACE FUNCTION public.pontal_resident_directory_read() RETURNS jsonb LANGUAGE plpgsql AS $$ BEGIN RETURN '{"ok":1}'::jsonb; END $$;
 CREATE OR REPLACE FUNCTION public.pontal_resident_directory_save(p_name text,p_photo boolean,p_whatsapp boolean,p_ranch boolean) RETURNS void LANGUAGE plpgsql AS $$ BEGIN RETURN; END $$;`);
 await db.query('DELETE FROM public.pontal_technical_admins WHERE user_id=$1',[admin]);
 const k='67000000-0000-4000-8000-000000000001';
 const save=(id,kind,v=0)=>asUser(admin,()=>db.query('SELECT public.pontal_community_save($1,$2,$3)',[id,v,{kind,title:'Exemplo',details:'Teste',category:'Ofereço',starts_on:'2027-02-01',ends_on:'2027-02-02'}]));
 const visible=()=>asUser(admin,()=>db.query('SELECT id FROM public.pontal_community_records where id=$1',[k]));
 await save(k,'carona');
 await db.exec(sql);await db.exec(sql);
 assert.equal((await visible()).rows.length,0);
 assert.deepEqual((await asUser(admin,()=>db.query('SELECT public.pontal_resident_directory_read() as result'))).rows[0].result,{});
 await db.exec('SAVEPOINT restricted');
 await db.exec('SET ROLE authenticated');
 await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[admin]);
 await assert.rejects(()=>db.query('SELECT public.pontal_community_save($1,1,$2)',[k,{kind:'carona'}]),/guardado/);
 await db.exec('ROLLBACK TO SAVEPOINT restricted;RESET ROLE');
 await save('67000000-0000-4000-8000-000000000002','achado');
 await save('67000000-0000-4000-8000-000000000003','ocorrencia');
 await db.query('insert into public.pontal_technical_admins(user_id) values ($1)',[admin]);
 assert.equal((await visible()).rows.length,1);await save(k,'carona',1);
 assert.equal((await asUser(admin,()=>db.query('SELECT public.pontal_resident_directory_read() as result'))).rows[0].result.ok,1);
 }finally{await db.exec('ROLLBACK;RESET ROLE');}
});

test('144 · despesa paga entra uma vez e a falha de comprovante desfaz a conta',async()=>{
 const migration=await fs.readFile(new URL('../supabase/despesa_paga_caixa.sql',import.meta.url),'utf8');
 await db.exec(migration);
 const id='81000000-0000-4000-8000-000000000001';
 const record=(actor,receipt=null,value=18.75)=>asUser(actor,()=>db.query(
  "select public.pontal_finance_paid_expense($1,'Torneira de teste','Materiais','2025-01-12',$2,$3,$4)",
  [id,value,receipt,receipt?'nota.pdf':null]));
 const count=async table=>(await db.query('select count(*)::int as n from public.'+table+' where id=$1',[id])).rows[0].n;
 await assert.rejects(()=>record(userA),/administrativo/);
 await assert.rejects(()=>record(admin,'documento-inexistente'),/Comprovante/);
 assert.equal(await count('finance_entries'),0);
 await db.query("insert into storage.objects(bucket_id,name) values('expense-receipts','nota-ficticia-144')");
 await record(admin,'nota-ficticia-144');
 await record(admin,'nota-ficticia-144');
 await assert.rejects(()=>record(admin,'nota-ficticia-144',20),/lançamento/);
 assert.equal(await count('finance_entries'),1);
 assert.equal(await count('finance_settlements'),1);
 const result=await db.query('select e.direction,e.amount-s.amount as balance,s.receipt_name from public.finance_entries e join public.finance_settlements s on e.id=s.entry_id where e.id=$1',[id]);
 assert.equal(result.rows[0].direction,'payable');
 assert.equal(Number(result.rows[0].balance),0);
 assert.equal(result.rows[0].receipt_name,'nota.pdf');
});

test('dados da fatura mostram somente rancho, recibo e assinatura da baixa autorizada',async()=>{
 const migration=await fs.readFile(new URL('../supabase/migrations/20261219130000_dados_do_pdf_da_fatura.sql',import.meta.url),'utf8');
 await db.exec(migration);
 await db.exec(migration);
 const payer='ec000000-0000-4000-8000-000000000001',otherAdmin='ec000000-0000-4000-8000-000000000002';
 const billOwner='ec010000-0000-4000-8000-000000000001';
 const red='ec020000-0000-4000-8000-000000000001',blue='ec020000-0000-4000-8000-000000000002';
 for(const id of [payer,otherAdmin])await db.query('insert into auth.users(id,email) values($1,$2)',[id,id+'@example.invalid']);
 await db.query('insert into public.app_admins(user_id) values($1)',[otherAdmin]);
 await db.query("insert into public.owners(id,login_user_id,name) values($1,$2,'Titular fictício')",[billOwner,payer]);
 await db.query("insert into pontal_private.ranch_names(user_id,ranch_name,no_name) values($1,'Rancho de Teste',false)",[payer]);
 await db.query("insert into pontal_private.invoice_signatures values($1,'Responsável A','red'),($2,'Responsável B','blue')",[admin,otherAdmin]);
 for(const [actor,id] of [[admin,red],[otherAdmin,blue]]){
  await asUser(actor,()=>db.query("select public.pontal_record_payment($1,$2,'2026-11-30',50,'Pix','Teste')",[id,billOwner]));
 }
 const read=(actor,owner,payment)=>asUser(actor,()=>db.query('select * from public.pontal_invoice_document_details($1,$2)',[owner,payment]));
 for(const [payment,signer,ink] of [[red,'Responsável A','red'],[blue,'Responsável B','blue']]){
  const [{issued_at,...data}]=(await read(payer,billOwner,payment)).rows;
  assert.ok(issued_at instanceof Date);
  assert.deepEqual(data,{ranch:'Rancho de Teste',signer,ink,receipt_id:payment});
 }
 assert.deepEqual((await read(userA,billOwner,red)).rows,[]);
 const [{receipt_id,signer,ink}]=(await read(admin,ownerA,red)).rows;
 assert.deepEqual([receipt_id,signer,ink],[null,null,null]);
 await db.exec('SET ROLE anon');
 try{await assert.rejects(()=>db.query('select * from public.pontal_invoice_document_details($1,$2)',[billOwner,red]),/permission denied/);}
 finally{await db.exec('RESET ROLE');}
});

test('conselho libera somente a versão atual com duas contas distintas e guarda a conferência vinculada',async()=>{
 const migration=await fs.readFile(new URL('../supabase/migrations/20261219143000_carimbos_conselho_fiscal.sql',import.meta.url),'utf8');
 await db.exec(migration);
 await db.exec(migration);
 const month='2199-11',actors=[1,2,3].map(n=>'ea000000-0000-4000-8000-00000000000'+n);
 for(const id of actors)await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[id,id+'@example.invalid']);
 const term=(await db.query("select id from public.pontal_management_terms where kind='council' and starts_on<=current_date and ends_on>current_date")).rows[0];
 assert.ok(term);
 await db.query("update public.pontal_management_terms set council_accounts=$1,council=array['Ana Maria Silva','Marcos José Pereira','Paulo Alves Lima'] where id=$2",[actors,term.id]);
 await db.query("insert into public.periods(id,due_date) values($1,'2199-12-20')",[month]);
 const status=()=>db.query('select status,financial_snapshot from public.periods where id=$1',[month]).then(r=>r.rows[0]);
 const close=()=>db.query("update public.periods set status='closed' where id=$1",[month]);
 const snapshot=()=>db.query('select public.pontal_financial_source() as source').then(r=>r.rows[0].source);
 const send=async()=>{const source=await snapshot();return asUser(admin,()=>db.query('select public.pontal_submit_council_review($1,$2,$3) id',[month,source,{title:'Fechamento de teste'}])).then(r=>r.rows[0].id);};
 const vote=(actor,id,decision='approve')=>asUser(actor,()=>db.query('select public.pontal_council_review_decision($1,$2,$3)',[id,decision,decision==='return'?'Conferir rubrica':'']));
 const reviews=actor=>asUser(actor,()=>db.query('select public.pontal_council_review_list() r')).then(r=>r.rows[0].r.filter(v=>v.period_id===month));

 await assert.rejects(close,/dois dos três/);
 const first=await send();
 await assert.rejects(()=>vote(userB,first),/fora do Conselho/);
 await vote(actors[0],first);
 await assert.rejects(()=>vote(actors[0],first),/duplicate key/);
 await assert.rejects(close,/dois dos três/);
 await vote(actors[1],first);
 const old=(await reviews(actors[0]))[0];
 assert.deepEqual(old.decisions.map(d=>[d.seat,d.name]),[[1,'Ana Maria Silva'],[2,'Marcos José Pereira']]);
 assert.equal(new Set(old.decisions.map(d=>d.code)).size,2);
 assert.ok(old.decisions.every(d=>/^CF-2199-11-\d{4,}$/.test(d.code)&&Date.parse(d.date)>0));
 assert.deepEqual(await reviews(userB),[]);
 await db.query('update public.periods set general_invoice=99 where id=$1',[month]);
 await assert.rejects(close,/versão atual/);
 assert.equal((await reviews(actors[2]))[0].current,false);

 const second=await send();
 assert.notEqual(first,second);
 await assert.rejects(()=>vote(actors[2],first),/desatualizada/);
 await vote(actors[0],second);
 await vote(actors[1],second,'return');
 await assert.rejects(close,/dois dos três/);
 await vote(actors[2],second);
 assert.equal(await send(),second);
 await close();
 assert.equal((await status()).status,'closed');
 assert.equal((await status()).financial_snapshot.council_review_id,second);
 const end=(await reviews(actors[2]))[0];
 assert.equal(end.closed,true);
 assert.ok(end.decisions.every(d=>!Object.hasOwn(d,'user_id')));
 const next='2199-12';
 await db.query("insert into public.periods(id,due_date,pump_inside_general,water_unit_confirmed) values($1,'2200-01-20',true,true)",[next]);
 await db.query("update public.owners set opening_balance_reviewed=true where active and not opening_balance_reviewed");
 const targets=(await db.query(`select o.id,
  coalesce((select sum((item->>'amount')::numeric) from jsonb_array_elements(prev.items) item where item->>'code'
    in ('rounding','rounding_carry','rounding_deferred')),0) as prior,
  coalesce(d.amount,0) as moved
  from public.owners o left join lateral (
   select i.id,i.items from public.invoices i where i.owner_id=o.id and i.period_id<$1 order by i.period_id desc limit 1
  ) prev on true left join public.invoice_deferrals d on d.id=prev.id
  where o.active and (exists(select from public.lots l where l.owner_id=o.id)
    or exists(select from public.financial_links f where f.owner_id=o.id)) order by o.id`,[next])).rows;
 const bills=targets.map((owner,i)=>{
  const fee=7500,prior=Math.round(Number(owner.prior)*100),moved=Math.round(Number(owner.moved)*100);
  const net=Math.max(fee-prior+moved,0),amount=Math.floor(net/100);
  const items=[['fee',fee],['rounding_discount',-Math.max(prior,0)],['rounding_carry',Math.max(prior-fee-moved,0)],
    ['rounding_previous',Math.max(-prior,0)+moved],['rounding_deferred',amount*100-net]]
   .filter(([,cents])=>cents).map(([code,cents])=>({code,amount:cents/100}));
  return {id:'ea000001-0000-4000-8000-'+String(i+1).padStart(12,'0'),period_id:next,owner_id:owner.id,
   items,current_amount:amount,previous_balance_at_issue:0,snapshot:{}};
 });
 const nextSource=await snapshot();
 const issue=()=>asUser(admin,()=>db.query('select public.pontal_close_reviewed_month($1,$2,$3,$4) r',[next,bills,{energyDifference:0},nextSource]));
 const nextReview=(await asUser(admin,()=>db.query('select public.pontal_submit_council_review($1,$2,$3) id',[next,nextSource,{title:'Segunda planilha de teste'}]))).rows[0].id;
 await vote(actors[0],nextReview);
 await assert.rejects(issue,/dois dos três/);
 assert.equal((await db.query('select id from public.invoices where period_id=$1',[next])).rows.length,0);
 await vote(actors[1],nextReview);
 assert.equal((await issue()).rows[0].r.invoices,targets.length);
 assert.equal((await db.query('select financial_snapshot from public.periods where id=$1',[next])).rows[0].financial_snapshot.council_review_id,nextReview);
 await db.exec('SET ROLE anon');
 try{await assert.rejects(()=>db.query('select public.pontal_council_review_list()'),/permission denied/);}
 finally{await db.exec('RESET ROLE');}
});

test('26.3 · lembrete mensal só aparece para a conta que o criou',async()=>{
 const id='70000000-0000-4000-8000-013200000003';
 const today=(await db.query('select pontal_alertas.today()::text as d')).rows[0].d;
 await asUser(admin,()=>db.query("select public.pontal_alertas_criar($1,'Teste mensal','Conferir conta','monthly',$2,'self',null,false)",[id,today]));
 const received=who=>asUser(who,()=>db.query("select public.pontal_alertas_receber() as msgs")).then(r=>JSON.stringify(r.rows[0].msgs).includes(id));
 assert.equal(await received(admin),true);
 assert.equal(await received(userA),false);
 assert.equal(await received(userB),false);
 await asUser(admin,()=>db.query("select public.pontal_alertas_ativar($1,false)",[id]));
 assert.equal(await received(admin),false);
});

test('26.5 · cópia da base de testes e restauração independente com cadastros e vínculos',async()=>{
 const snapshot=async instance=>(await instance.query('select o.id, o.name, l.id as lot_id, l.number from public.owners o left join public.lots l on l.owner_id=o.id order by o.id,l.id')).rows;
 const before=await snapshot(db);
 assert.ok(before.length>=2);
 const image=await db.dumpDataDir('gzip');
 const recovered=new PGlite({loadDataDir:image});
 try{
  assert.deepEqual(await snapshot(recovered),before);
  assert.equal((await recovered.query("select relrowsecurity from pg_class where oid='public.owners'::regclass")).rows[0].relrowsecurity,true);
  await recovered.exec("create table public.only_in_recovery(id int primary key)");
  assert.equal((await db.query("select to_regclass('public.only_in_recovery') as copy")).rows[0].copy,null);
 } finally {await recovered.close();}
});

test('133 · ficha confere só o vínculo escolhido, sem expor dados ou conceder edição de ficha aprovada',async()=>{
 const sql=await fs.readFile(new URL('../supabase/cadastro_unificado_133.sql',import.meta.url),'utf8');
 await db.exec(sql);await db.exec(sql);
 const read=(actor,owner=ownerA,user=userA)=>asUser(actor,()=>db.query(
  'select public.pontal_ficha_conferencia($1,$2) as card',[owner,user])).then(r=>r.rows[0].card);
 await assert.rejects(()=>read(userA),/administrador/);
 await assert.rejects(()=>read(userB),/administrador/);
 await assert.rejects(()=>read(admin,ownerA,admin),/administrador/);
 await assert.rejects(()=>read(admin,crypto.randomUUID()),/fora deste cadastro/);
 await db.exec('set role anon');
 try{await assert.rejects(()=>db.query('select public.pontal_ficha_conferencia($1,$2)',[ownerA,userA]),/permission denied/);}
 finally{await db.exec('reset role');}

 await db.exec('begin');
 try{
  await db.query('update public.owners set login_user_id=$1 where id=$2',[userA,ownerA]);
  const empty=crypto.randomUUID(),other=crypto.randomUUID();
  await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[empty,empty+'@example.invalid']);
  await db.query("insert into public.owners(id,login_user_id,name) values($1,$2,'Sem ficha')",[other,empty]);
  assert.equal(await read(admin,other,empty),null);
  await db.query("update public.pontal_personal_profiles set updated_at=clock_timestamp() where user_id=$1",[userA]);
  const source=await db.query('select rev,to_jsonb(updated_at) as updated_at from pontal_atendimento.pending where user_id=$1',[userA]);
  const card=await read(admin);
  assert.deepEqual(Object.keys(card).sort(),['revision','updated_at','waiting']);
  assert.equal(card.revision,source.rows[0].rev);
  assert.equal(card.updated_at,source.rows[0].updated_at);
  assert.equal(card.waiting,false);
  assert.deepEqual(await read(admin),card);

  const item=crypto.randomUUID();
  await db.query("delete from pontal_alertas.items where preset='corrigir_nome:'||$1::text and not enabled",[userA]);
  await db.query(`insert into pontal_alertas.items(id,author,title,body,mode,starts_on,recipients,preset)
   values($1,$2,'Revisão','Nome de teste','popup',pontal_alertas.today(),array[$3::uuid],'corrigir_nome:'||$3::uuid::text)`,[item,admin,userA]);
  await db.query('insert into pontal_atendimento.requests(item,account) values($1,$2)',[item,userA]);
  assert.equal((await read(admin)).waiting,true);
  await db.query('update pontal_atendimento.requests set finished=clock_timestamp() where item=$1',[item]);
  const after=await read(admin);
  assert.equal(after.waiting,false);
  await db.query('insert into pontal_atendimento.reviews(account,revision,checked_by) values($1,$2,$3)',[userA,after.revision,admin]);
  assert.equal(await read(admin),null);
 }finally{await db.exec('rollback;reset role');}
});

test('133 · edição de lote gera um registro por operação e o histórico continua restrito',async()=>{
 await db.exec('begin');
 try{
  const lot=crypto.randomUUID();
  const history=actor=>asUser(actor,()=>db.query(
   "select operation,actor,old_data,new_data from public.audit_log where table_name='lots' and record_id=$1 order by id",[lot]));
  await asUser(admin,()=>db.query("insert into public.lots(id,number,owner_id,built) values($1,'TESTE-133',$2,false)",[lot,ownerA]));
  await asUser(admin,()=>db.query('update public.lots set built=true where id=$1',[lot]));
  await asUser(admin,()=>db.query('delete from public.lots where id=$1',[lot]));
  const {rows}=await history(admin);
  assert.deepEqual(rows.map(r=>r.operation),['INSERT','UPDATE','DELETE']);
  assert.ok(rows.every(r=>r.actor===admin));
  assert.equal(rows[1].old_data.built,false);
  assert.equal(rows[1].new_data.built,true);
  assert.deepEqual((await history(userA)).rows,[]);
 }finally{await db.exec('rollback;reset role');}
});

test('188 · agendamento, destaque inclusivo, histórico e destinatários nas consultas e na abertura',async()=>{
 const sql=await fs.readFile(new URL('../supabase/avisos_agendados_134.sql',import.meta.url),'utf8');
 await db.exec('begin');
 try{
  await db.exec(sql);await db.exec(sql);
  const date="(statement_timestamp() at time zone 'America/Sao_Paulo')::date";
  await db.query('update public.owners set active=true,login_user_id=$1 where id=$2',[userA,ownerA]);
  await db.query('update public.owners set active=true,login_user_id=$1 where id=$2',[userB,ownerB]);
  const id=crypto.randomUUID();
  const visible=(actor)=>asUser(actor,async()=>{
   const table=(await db.query('select id from public.announcements where id=$1',[id])).rows.length===1;
   const area=(await db.query("select public.pontal_my_area()->'announcements' as rows")).rows[0].rows||[];
   return [table,area.some(row=>row.id===id)];
  });
  const popup=async(actor)=>(await asUser(actor,()=>db.query("select public.pontal_opening_notice_next()->>'title' as title"))).rows[0].title;
  await db.exec('update pontal_private.opening_notices set retired_at=now() where retired_at is null');
  await asUser(admin,()=>db.query(`insert into public.announcements(id,title,body,audience,target_owner_ids,publish_on,urgent_until)
    values ($1,'Festa 188','Exemplo','selected',$2,${date}+1,${date}+2)`,[id,[ownerA]]));
  await asUser(admin,()=>db.query('select public.pontal_opening_notice_admin($1,true)',[id]));
  assert.equal((await visible(admin))[0],true);
  assert.deepEqual(await visible(userA),[false,false]);
  assert.deepEqual(await visible(userB),[false,false]);
  assert.equal(await popup(userA),null);
  await db.query(`update public.announcements set audience='all' where id=$1`,[id]);
  assert.deepEqual(await visible(userB),[false,false]);
  await db.query(`update public.announcements set audience='selected',publish_on=${date},urgent_until=${date} where id=$1`,[id]);
  assert.deepEqual(await visible(userA),[true,true]);
  assert.deepEqual(await visible(userB),[false,false]);
  assert.equal(await popup(userA),'Festa 188');
  assert.equal(await popup(userB),null);
  await db.query(`update public.announcements set publish_on=${date}-2,urgent_until=${date}-1 where id=$1`,[id]);
  assert.deepEqual(await visible(userA),[true,true]);
  assert.deepEqual(await visible(userB),[false,false]);
  assert.equal(await popup(userA),null);
  await db.query("update public.announcements set audience='all',publish_on=null,urgent_until=null where id=$1",[id]);
  assert.deepEqual(await visible(userB),[true,true]);
  await assert.rejects(db.query(`update public.announcements set publish_on=${date}+1,urgent_until=${date} where id=$1`,[id]),/announcements_period_check/);
 }finally{await db.exec('rollback;reset role');}
});

test('193 · devolução individual após aprovação, três anexos novos e nova conferência',async()=>{
 const sql=await fs.readFile(new URL('../supabase/migrations/20261229184845_correcao_campos_conferencia.sql',import.meta.url),'utf8');
 await db.exec("alter table storage.objects add column if not exists created_at timestamptz default clock_timestamp(),add column if not exists metadata jsonb default '{}'::jsonb");
 await db.exec(sql);await db.exec(sql);
 await db.query('update public.owners set login_user_id=$1 where id=$2',[userA,ownerA]);
 await db.query("update public.pontal_personal_profiles set updated_at=clock_timestamp() where user_id=$1",[userA]);
 await db.query("update pontal_private.identity_documents set combined=false where user_id=$1",[userA]);
 const rpc=(actor,call,...args)=>asUser(actor,()=>db.query('select public.'+call+' as result',args)).then(r=>r.rows[0].result);
 const file=()=>rpc(admin,'pontal_ficha_conferencia($1,$2)',ownerA,userA);
 const gate=(actor=userA)=>rpc(actor,'pontal_pendencia_cadastro()');
 const review=(i=0,done=null,rev=null)=>rpc(admin,'pontal_conferir_cadastros($1,$2,$3)',i,done,rev);
 const ask=(rev,keys,reason='',actor=admin)=>rpc(actor,'pontal_pedir_correcao($1,$2,$3,$4)',userA,rev,keys,reason);
 const send=(id,values={},batch=null,actor=userA)=>rpc(actor,'pontal_enviar_correcao($1,$2,$3)',id,values,batch);
 const old=await file();await review(0,userA,old.revision);
 const approved=await file();assert.equal(approved.revision,null);
 const keys=['selfie','front','back'],rev=approved.request_revision;
 await assert.rejects(ask(old.revision,keys),/atualizada/);
 await assert.rejects(ask(rev,keys,'',userB),/administrativo/);
 await assert.rejects(ask(rev,['other']),/Explique/);
 await assert.rejects(ask(rev,['permissions']),/Marque/);
 await assert.rejects(ask(rev,[]),/Marque/);
 await assert.rejects(asUser(userB,()=>db.query("select pontal_atendimento.issue_fields($1,$2,$3,$4,'','')",[admin,userA,rev,keys])),/permission denied/);
 const gateB=await gate(userB);const state=await ask(rev,keys,'Use imagens legíveis.');
 assert.ok(state.waiting);assert.equal((await file()).waiting,true);
 await assert.rejects(ask(rev,keys),/em aberto/);
 const g=await gate();assert.deepEqual(g.fields,keys);assert.deepEqual(g.values,{});assert.match(g.reason,/legíveis/);
 assert.deepEqual(await gate(userB),gateB);
 const pathCheck=path=>asUser(userA,async()=>{await db.query("select set_config('request.path',$1,false)",[path]);await db.query('select pontal_atendimento.request_check()');});
 await assert.rejects(pathCheck('/invoices'),/correção/);await pathCheck('/rpc/pontal_enviar_correcao');
 await rpc(userA,'pontal_alertas_receber($1,pontal_alertas.today())'.replace('pontal_alertas.today()',"(now() at time zone 'America/Sao_Paulo')::date"),g.item);
 assert.equal((await gate()).item,g.item);
 const profile=async()=>(await db.query('select photo_path,phone from pontal_personal_profiles where user_id=$1',[userA])).rows[0];
 const before=await profile(),batch=crypto.randomUUID();
 const upload=(suffix,actor=userA,group=batch,tag=suffix)=>asUser(actor,()=>db.query("insert into storage.objects(bucket_id,name,metadata) values($1,$2,$3)",[suffix==='.jpg'?'pontal-responsible-portraits':'pontal-identity-documents',userA+'/'+group+suffix,{size:1234,mimetype:'image/jpeg',eTag:tag}]));
 await assert.rejects(upload('-frente.jpg',userB),/row-level|permission/);
 await upload('.jpg');await upload('-frente.jpg');
 await assert.rejects(send(g.item,{},batch,userB),/indisponível|vinculada/);
 await assert.rejects(send(g.item,{},batch),/novas fotos/);
 await assert.rejects(send(g.item,{phone:'61911112222'},batch),/itens/);
 assert.deepEqual(await profile(),before);
 await upload('-verso.jpg');
 await send(g.item,{},batch);assert.equal(await gate(),null);await pathCheck('/invoices');
 assert.deepEqual(await profile(),{photo_path:userA+'/'+batch+'.jpg',phone:before.phone});
 const doc=await rpc(admin,'pontal_identity_documents($1)',userA);
 assert.equal(doc.back,userA+'/'+batch+'-verso.jpg');assert.equal(doc.front,userA+'/'+batch+'-frente.jpg');
 await assert.rejects(send(g.item,{},batch),/indisponível/);
 const card=(await review()).card;
 assert.equal(card.id,userA);assert.equal(card.corrected,true);assert.deepEqual(card.requested,keys);
 await ask(card.revision,['front']);const front=(await gate()).item;
 const fresh=crypto.randomUUID();
 await assert.rejects(upload('-verso.jpg',userA,fresh),/row-level/);
 await upload('-frente.jpg',userA,fresh,'frente nova');await send(front,{},fresh);
 assert.equal((await rpc(admin,'pontal_identity_documents($1)',userA)).back,doc.back);
 const data={phone:'61912345215',full_name:'PESSOA EXEMPLO',birth_date:'1984-03-02',address:{street:'Rua Um',number:'15',district:'Centro',cep:'75000000',city:'Cidade',uf:'GO'},ranch:'Rancho novo',other:'Resposta de exemplo'};
 await ask((await file()).request_revision,Object.keys(data),'Confirme o vínculo.');
 const g2=await gate();assert.equal(g2.values.phone,before.phone);assert.ok(!('cpf' in g2.values));
 await assert.rejects(send(g2.item,{...data,phone:'999'}),/telefone/);
 await assert.rejects(send(g2.item,{...data,phone:before.phone}),/Altere/);
 await send(g2.item,data);
 const returned=(await review()).card;
 assert.equal(returned.response,data.other);assert.equal(returned.ranch,data.ranch);assert.equal(returned.phone,data.phone);
 await ask(returned.revision,['cpf']);const g3=await gate();
 await assert.rejects(send(g3.item,{cpf:'11111111111'}),/CPF/);
 const waiting=await file();
 const decide=(action,snapshot=null)=>rpc(admin,'pontal_decidir_correcao($1,$2,$3,$4)',userA,waiting.revision,action,snapshot);
 const detail=await decide('consultar');await decide('manter',detail.snapshot);assert.equal((await gate()).item,g3.item);
 await decide('aprovar',detail.snapshot);assert.equal(await gate(),null);
 assert.equal((await file()).revision,null);
});
