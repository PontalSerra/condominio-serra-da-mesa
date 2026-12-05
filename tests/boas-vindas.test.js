import test from 'node:test';
import assert from 'node:assert/strict';
import {welcomeGreeting} from '../boas-vindas.js';

test('saudação de abertura mantém só os nomes e tratamentos combinados', () => {
  assert.equal(welcomeGreeting('NOME COMPOSTO', 'Chega mais, amigo!'),'Chega mais, amigo!');
  assert.equal(welcomeGreeting(null),'Chega mais! Bom ter você aqui.');
  assert.match(welcomeGreeting('  ANA  MARIA  SOBRENOME '),/Ana Maria/);
  assert.doesNotMatch(welcomeGreeting('  ANA  MARIA  SOBRENOME '),/Sobrenome/);
});

test('saudação de familiar usa só o primeiro nome e tom neutro', () => {
  assert.equal(welcomeGreeting('NOME FICTÍCIO',null,false),'Olá, Nome!');
  assert.doesNotMatch(welcomeGreeting('ELENITA DA'),/ da[!,]/);
});

test('as orientações preservam o avanço e recomeçam só ao fim do ciclo e depois de dez dias', async t => {
  const {PGlite} = await import('@electric-sql/pglite');
  const {readFile} = await import('node:fs/promises');
  const {randomUUID} = await import('node:crypto');
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE SCHEMA auth; CREATE SCHEMA pontal_private;
    CREATE TABLE auth.users(id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$SELECT nullif(current_setting('pontal.test_user',true),'')::uuid$$;
    CREATE TABLE public.owners(id uuid PRIMARY KEY,active boolean,login_user_id uuid);
    CREATE TABLE public.owner_members(owner_id uuid,user_id uuid,relationship text);
    CREATE TABLE public.pontal_personal_profiles(user_id uuid,full_name text);
    CREATE TABLE public.announcements(id uuid PRIMARY KEY,title text,body text);
    CREATE TABLE pontal_private.opening_notices(
      id bigint PRIMARY KEY,announcement_id uuid,retired_at timestamptz,starts_at timestamptz);
    CREATE TABLE pontal_private.opening_notice_receipts(notice_id bigint,user_id uuid);
    CREATE TABLE pontal_private.opening_greetings(user_id uuid,greeting text);
    CREATE FUNCTION pontal_private.can_view_opening_notice(uuid) RETURNS boolean
      LANGUAGE sql STABLE AS $$SELECT auth.uid() IS NOT NULL$$;
    CREATE FUNCTION public.pontal_opening_notice_ack(p_id bigint) RETURNS void
      LANGUAGE sql AS $$INSERT INTO pontal_private.opening_notice_receipts VALUES(p_id,auth.uid())$$;
    CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql STABLE AS $$SELECT false$$;
  `);

  async function loadMigration(file) {
    await db.exec(await readFile(new URL('../supabase/'+file,import.meta.url),'utf8'));
  }

  const existing = randomUUID(), newcomer = randomUUID();
  await db.query('INSERT INTO auth.users VALUES ($1),($2)',[existing,newcomer]);
  await loadMigration('migracao_v0_3_24_sequencia_abertura.sql');
  const switchUser = user => db.query("SELECT set_config('pontal.test_user',$1,false)",[user]);
  async function openEntry(key = randomUUID()) {
    return (await db.query('SELECT public.pontal_opening_campaign_entry($1) AS tip',[key])).rows[0].tip;
  }
  const markSeen = tip => db.query('SELECT public.pontal_opening_campaign_seen($1,$2)',[tip.id,tip.kind]);

  await switchUser(existing);
  let before;
  for (let i=0;i<33;i++) {
    before = await openEntry();
    assert.ok(before);
    await markSeen(before);
    assert.equal(await openEntry(),null);
  }
  assert.equal(await openEntry(),null);

  const migration = 'migracao_v0_3_24_orientacoes_abertura.sql';
  const cycleStarted = async user => (await db.query(
    'SELECT cycle_started_at FROM pontal_private.opening_campaign_state WHERE user_id=$1',[user]
  )).rows[0].cycle_started_at;
  await loadMigration(migration);
  const initialExisting = await cycleStarted(existing);
  assert.ok(initialExisting);
  await loadMigration(migration);
  assert.deepEqual(await cycleStarted(existing),initialExisting);
  const updated = (await db.query('SELECT id,seed_key,title,body FROM pontal_private.opening_campaign_cards ORDER BY id')).rows;
  assert.equal(updated.length,85);
  assert.equal(new Set(updated.map(card => card.title)).size,85);
  assert.equal(new Set(updated.map(card => card.body)).size,85);
  assert.equal(updated[32].id,before.id);

  const announcement=randomUUID();
  await db.query('INSERT INTO public.announcements VALUES ($1,$2,$3)',[announcement,'Comunicado em destaque','Aviso aos moradores.']);
  await db.query("INSERT INTO pontal_private.opening_notices VALUES(1,$1,null,now()-interval '1 minute')",[announcement]);
  const priority = await openEntry();
  assert.equal(priority.kind,'featured');
  await markSeen(priority);
  assert.equal(await openEntry(),null);

  const nextKey = randomUUID();
  const next = await openEntry(nextKey);
  assert.equal(next.id,updated[33].id);
  assert.deepEqual(await openEntry(nextKey),next);
  assert.equal(next.welcome,false);

  await switchUser(newcomer);
  const first = await openEntry();
  assert.equal(first.kind,'featured');
  assert.equal(await cycleStarted(newcomer),null);
  await markSeen(first);
  assert.equal(await openEntry(),null);
  let firstTipTime;
  for (const [i,card] of updated.entries()) {
    const next = await openEntry();
    assert.equal(next.id,card.id);
    assert.equal(next.welcome,i===0);
    if(i===0)firstTipTime=await cycleStarted(newcomer);
    await markSeen(next);
    assert.equal(await openEntry(),null);
  }
  assert.equal(await openEntry(),null);
  assert.ok(firstTipTime);
  assert.deepEqual(await cycleStarted(newcomer),firstTipTime);

  await db.query(
    "UPDATE pontal_private.opening_campaign_state SET cycle_started_at=now()-interval '9 days 23 hours' WHERE user_id=$1",
    [newcomer]
  );
  assert.equal(await openEntry(),null);

  await db.query(
    "UPDATE pontal_private.opening_campaign_state SET cycle_started_at=now()-interval '10 days' WHERE user_id=$1",
    [newcomer]
  );
  const eligibleCycleStart=await cycleStarted(newcomer);
  const restartKey=randomUUID();
  const restarted=await openEntry(restartKey);
  assert.equal(restarted.id,updated[0].id);
  assert.equal(restarted.welcome,true);
  assert.deepEqual(await openEntry(restartKey),restarted);
  const newCycleStart=await cycleStarted(newcomer);
  assert.ok(newCycleStart>eligibleCycleStart);
  assert.deepEqual(await cycleStarted(existing),initialExisting);

  await markSeen(restarted);
  assert.equal(await openEntry(),null);
  await db.query(
    "UPDATE pontal_private.opening_campaign_state SET cycle_started_at=now()-interval '11 days' WHERE user_id=$1",
    [newcomer]
  );
  assert.equal((await openEntry()).id,updated[1].id);
});

test('todas as mensagens de abertura usam a arte que o aplicativo já mantém em cache', async () => {
  const {readFile} = await import('node:fs/promises');
  const read = file=>readFile(new URL('../'+file,import.meta.url),'utf8');
  const [css,script,cache] = await Promise.all(['boas-vindas.css','boas-vindas.js','sw.js'].map(read));
  assert.deepEqual([...css.matchAll(/url\("([^"]+)"\)/g)].map(match=>match[1]),['assets/identidade/pontal-lago.webp']);
  assert.doesNotMatch(script,/<img\b/);
  assert.equal([...cache.matchAll(/assets\/identidade\/pontal-lago\.webp/g)].length,1);
  assert.doesNotMatch(cache,/assets\/boas-vindas\//);
});
