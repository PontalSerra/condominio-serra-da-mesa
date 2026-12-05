import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {usageReportHtml} from '../uso-temporario.js';

const admin = '10000000-0000-4000-8000-000000000001';
const resident = '20000000-0000-4000-8000-000000000002';
const relative = '20000000-0000-4000-8000-000000000003';
const outsider = '20000000-0000-4000-8000-000000000004';
const visit = '30000000-0000-4000-8000-000000000001';
const owner = '40000000-0000-4000-8000-000000000001';

test('piloto respeita a janela, separa visitas de logins e restringe o relatório', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE SCHEMA auth; CREATE SCHEMA pontal_private; CREATE SCHEMA pontal_ronda;
    CREATE TABLE auth.users(id uuid PRIMARY KEY,created_at timestamptz DEFAULT now(),
      confirmation_sent_at timestamptz,recovery_sent_at timestamptz,invited_at timestamptz,email_change_sent_at timestamptz);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql STABLE AS $$SELECT auth.uid()='${admin}'$$;
    CREATE FUNCTION pontal_ronda.navigation_resident(p_user uuid) RETURNS boolean LANGUAGE sql STABLE AS
      $$SELECT p_user IN ('${resident}','${relative}')$$;
    CREATE TABLE public.owners(id uuid PRIMARY KEY,login_user_id uuid,name text);
    CREATE TABLE public.access_invites(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id uuid,
      created_by uuid,redeemed_by uuid,redeemed_at timestamptz);
    CREATE TABLE public.pontal_personal_profiles(user_id uuid PRIMARY KEY,full_name text,photo_path text,birth_date date,address jsonb);
    CREATE TABLE pontal_private.identity_documents(user_id uuid PRIMARY KEY);
    CREATE TABLE pontal_private.ranch_names(user_id uuid PRIMARY KEY);
  `);
  await db.query("INSERT INTO auth.users(id,confirmation_sent_at) VALUES ($1,null),($2,now()-interval '15 minutes'),($3,now()-interval '25 minutes'),($4,null)",
    [admin,resident,relative,outsider]);
  await db.query("INSERT INTO public.pontal_personal_profiles VALUES ($1,'Titular Exemplo','a','1980-01-01','{}'),($2,'Familiar Exemplo','b','1981-01-01','{}')",
    [resident,relative]);
  await db.query("INSERT INTO public.owners VALUES($1,$2,'Titular Exemplo')",[owner,resident]);
  await db.query('INSERT INTO public.access_invites(owner_id,created_by,redeemed_by,redeemed_at) VALUES($1,$2,$3,now())',
    [owner,resident,relative]);
  const migrate = await readFile(new URL('../supabase/migracao_v0_3_24_uso_temporario.sql', import.meta.url),'utf8');
  await db.exec(migrate);
  await db.exec(migrate);

  async function asUser(user, query, args = []) {
    await db.exec('SET ROLE authenticated');
    await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[user]);
    try {
      return (await db.query(query,args)).rows[0]?.value;
    } finally {
      await db.exec('RESET ROLE');
    }
  }

  const record = (user,event,period = null) => asUser(user,'SELECT public.pontal_record_app_usage($1,$2,$3) AS value',[visit,event,period]);
  const report = (...args) => asUser(admin, args.length
    ? 'SELECT public.pontal_app_usage_report($1) AS value'
    : 'SELECT public.pontal_app_usage_report() AS value',args);

  assert.equal(await record(resident,'inicio'),false);
  await assert.rejects(asUser(resident,'SELECT public.pontal_app_usage_report() AS value'),/administrativo/);
  await assert.rejects(asUser(admin,'SELECT * FROM pontal_private.app_usage_events'),/permission denied/);
  const stopped = await report();
  assert.equal(stopped.active,false);
  assert.equal(stopped.email.recent_count,2);
  assert.ok(stopped.email.last_confirmation);
  assert.equal(stopped.accounts.length,0);

  const startWindow = async days => {
    await db.query(
      `INSERT INTO pontal_private.app_usage_window
       SELECT true,started_at,started_at+$1 * interval '1 day',started_at+($1+7) * interval '1 day'
       FROM (SELECT now()-interval '1 minute' AS started_at) AS pilot`,[days]
    );
  };
  await assert.rejects(startWindow(61),/check constraint/);
  await startWindow(60);
  assert.equal(await record(outsider,'inicio'),false);
  assert.equal(await record(resident,'registration'),false);

  await db.query('INSERT INTO pontal_private.identity_documents VALUES($1)',[relative]);
  assert.deepEqual((await report()).registrations,[]);
  await db.query('INSERT INTO pontal_private.ranch_names VALUES($1)',[relative]);
  const registration = (await report()).registrations[0];
  assert.equal(registration.name,'Familiar Exemplo');
  assert.equal(registration.indicated_by,'Titular Exemplo');
  assert.ok(registration.recorded_at);

  assert.equal(await record(resident,'login'),true);
  assert.equal(await record(resident,'faturas'),true);
  assert.equal(await record(resident,'invoice','2026-11'),true);
  assert.equal(await record(resident,'invoice','2026-14'),false);
  assert.equal(await record(resident,'logout'),true);
  assert.equal(await record(resident,'logout'),true);
  const active = await report();
  assert.equal(active.accounts.length,1);
  assert.deepEqual(active.accounts.map(a=>[a.name,a.visits,a.logins,a.logouts]),[['Titular Exemplo',1,1,1]]);
  assert.ok((await report(resident)).events.some(e=>e.event==='invoice'&&e.period==='2026-11'));
  const summary = usageReportHtml(active,String);
  assert.match(summary,/Familiar Exemplo<\/strong> concluiu o cadastro/);
  assert.match(summary,/Último e-mail de confirmação/);
  assert.match(summary,/Referência conservadora/);
  await assert.rejects(asUser(resident,'SELECT public.pontal_stop_app_usage() AS value'),/administrativo/);
  await asUser(admin,'SELECT public.pontal_stop_app_usage() AS value');
  assert.equal(await record(resident,'avisos'),false);
  assert.equal((await report()).accounts.length,1);
  await db.exec("UPDATE pontal_private.app_usage_window SET started_at=now()-interval '2 days',ends_at=now()-interval '1 day',purge_at=now()-interval '1 hour'");
  assert.equal((await report()).accounts.length,0);
  assert.deepEqual((await report(resident)).events,[]);
});
