import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('teste eleitoral privado autoriza somente a conta técnica incluída na lista', async () => {
  const db = new PGlite();
  const authorized = '10000000-0000-4000-8000-000000000001';
  const otherTechnician = '10000000-0000-4000-8000-000000000002';
  try {
    await db.exec(`
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE SCHEMA auth;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
        $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      CREATE TABLE public.pontal_technical_admins(user_id uuid PRIMARY KEY);
    `);
    const migration = await readFile(new URL('../supabase/migracao_eleicoes_teste_privado.sql', import.meta.url), 'utf8');
    await db.exec(migration);
    await db.exec(migration);
    await db.query('INSERT INTO public.pontal_technical_admins VALUES ($1),($2)', [authorized, otherTechnician]);
    await db.query('INSERT INTO public.pontal_election_rehearsal_members VALUES ($1)', [authorized]);

    await db.exec('SET ROLE anon');
    await assert.rejects(db.query('SELECT public.pontal_election_rehearsal_access()'), /permission denied/);
    await db.exec('RESET ROLE; SET ROLE authenticated');
    const setAccount = id => db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [id]);
    const checkAccess = async () => (await db.query('SELECT public.pontal_election_rehearsal_access() AS allowed')).rows[0].allowed;
    await setAccount(otherTechnician);
    assert.equal(await checkAccess(), false);
    await setAccount(authorized);
    assert.equal(await checkAccess(), true);
    await assert.rejects(db.query('SELECT * FROM public.pontal_election_rehearsal_members'), /permission denied/);
    await db.exec('RESET ROLE');
    await db.query('DELETE FROM public.pontal_technical_admins WHERE user_id=$1', [authorized]);
    await db.exec('SET ROLE authenticated');
    assert.equal(await checkAccess(), false);
  } finally {
    await db.close();
  }
});
