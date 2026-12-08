import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

test('eleição oficial protege a urna e valida mandato menor, candidatura e aclamação', async () => {
  const db = new PGlite();
  const technical = '30000000-0000-4000-8000-000000000001';
  const voter = '30000000-0000-4000-8000-000000000002';
  const digest = code => createHash('sha256').update(code).digest('hex');
  const as = async (role, id, execute) => {
    await db.exec('SET ROLE ' + role);
    await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [id ?? '']);
    try { return await execute(); } finally { await db.exec('RESET ROLE'); }
  };
  const manage = (action,id,data) => as('authenticated',technical,async () =>
    (await db.query('SELECT public.pontal_official_election_manage($1,$2,$3) AS id',[action,id,data])).rows[0].id);
  const minutes = { rules_ref:'Aprovação em assembleia',minutes_ref:'Ata de exemplo',present:3,assembly_confirmed:'yes' };

  try {
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth; CREATE SCHEMA storage;
      CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb NOT NULL DEFAULT '{}');
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
        $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      GRANT USAGE ON SCHEMA auth TO authenticated;
      GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;
      CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      CREATE TABLE storage.objects(id uuid DEFAULT gen_random_uuid(),bucket_id text,name text);
      ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    `);
    const sql = async name => readFile(new URL('../supabase/'+name,import.meta.url),'utf8');
    await db.exec((await sql('INSTALAR_OU_ATUALIZAR.sql')).replace('create extension if not exists pgcrypto;',''));
    await db.exec(await sql('migracao_eleicoes_piloto.sql'));
    await db.exec(await sql('migracao_eleicoes_oficiais.sql'));
    await db.exec(await sql('migracao_eleicoes_oficiais.sql'));

    await db.query('INSERT INTO auth.users(id) VALUES ($1),($2)',[technical,voter]);
    await db.query('INSERT INTO public.app_admins(user_id) VALUES ($1)',[technical]);
    await db.query('INSERT INTO public.pontal_technical_admins(user_id) VALUES ($1)',[technical]);
    await db.query("INSERT INTO public.owners(name,login_user_id) VALUES ('Candidatura de exemplo',$1)",[voter]);
    await db.query(`INSERT INTO public.pontal_management_terms(kind,starts_on,ends_on,syndic,syndic_account_id,council,council_accounts,minutes_ref,created_by)
      VALUES('syndic',date_trunc('year',CURRENT_DATE)::date,(date_trunc('year',CURRENT_DATE)+interval '2 years')::date,
      'TITULAR EM EXERCÍCIO',$1,'{}','{}','Ata fictícia',$1)`,[technical]);

    const dates = (await db.query(`SELECT (now()+interval '1 day')::text AS deadline,
      (now()+interval '2 days')::text AS finish`)).rows[0];
    const draft = { office:'syndic',starts_on:'2027-07-01',ends_on:'2027-12-31',
      applications_end:dates.deadline,minimum_present:3,candidates:['TITULAR EM EXERCÍCIO'],
      current_payments:'yes' };
    await assert.rejects(manage('draft',null,draft),/prazo menor/);
    const election = await manage('draft',null,{...draft,short_reason:'Substituição após vacância'});
    const acclaim = await manage('draft',null,{...draft,short_reason:'Substituição após vacância'});
    await assert.rejects(manage('nominations',election,minutes),/aprovação/);

    await db.query(`INSERT INTO public.pontal_deliberations
      (kind,title,body,document_hash,notice,ends_at,minimum_present,minimum_yes,created_by,closed_at,effective_on,result)
      VALUES('statute','Estatuto de teste','Regulamento de teste','exemplo','Convocação de teste',now()-interval '1 day',1,1,$1,now(),(now() AT TIME ZONE 'America/Sao_Paulo')::date,'{"status":"approved"}')`,[technical]);
    await manage('nominations',election,minutes);
    await assert.rejects(manage('draft',election,{...draft,short_reason:'Substituição após vacância'}),/prazo de inscrição/);
    const app = (await as('authenticated',voter,()=>db.query('SELECT public.pontal_official_election_apply($1) AS id',[election]))).rows[0].id;
    await assert.rejects(as('authenticated',voter,()=>db.query('SELECT public.pontal_official_election_apply($1)',[election])),/já enviada/);

    const codes = ['a'.repeat(32),'b'.repeat(32),'c'.repeat(32)];
    const opening = {...minutes,vote_ends_at:dates.finish,credentials:codes.map(digest)};
    await db.query("UPDATE public.pontal_official_elections SET applications_end=now()-interval '1 minute' WHERE id=$1 OR id=$2", [election,acclaim]);
    await assert.rejects(manage('open',election,opening),/pendentes/);
    await assert.rejects(manage('review',election,{application:app,decision:'accepted'}),/quitação/);
    await manage('review',election,{application:app,decision:'accepted',current_payments:'yes'});
    await assert.rejects(manage('acclaim',election,minutes),/candidatura única/);
    await manage('open',election,opening);
    await manage('open',election,opening);
    const untilClosure=(await as('authenticated',technical,()=>db.query('SELECT public.pontal_official_elections_read() AS info'))).rows[0].info.elections.find(item=>item.id===election);
    assert.equal(untilClosure.totals,undefined);
    assert.equal(untilClosure.issuance_digest,undefined);

    const getBallot = code => as('anon',null,()=>db.query('SELECT public.pontal_official_election_ballot($1,$2) AS ballot',[election,code]));
    const cast = (code,choices) => as('anon',null,()=>db.query('SELECT public.pontal_official_election_cast($1,$2,$3) AS ok',[election,code,choices]));
    assert.deepEqual((await getBallot('d'.repeat(32))).rows[0].ballot,{});
    assert.equal((await getBallot(codes[0])).rows[0].ballot.candidates.length,2);
    await assert.rejects(cast(codes[0],[1,2]),/Confira/);
    assert.equal((await cast(codes[0],[1])).rows[0].ok,true);
    await assert.rejects(cast(codes[0],[2]),/já utilizado/);
    await cast(codes[1],[2]);
    await cast(codes[2],[]);
    await assert.rejects(as('authenticated',technical,()=>db.query('SELECT * FROM public.pontal_official_election_credentials')),/permission denied/);
    await assert.rejects(manage('close',election,minutes),/Aguarde/);

    await db.query("UPDATE public.pontal_official_elections SET vote_ends_at=now()-interval '1 minute' WHERE id=$1",[election]);
    await manage('close',election,minutes);
    await manage('acclaim',acclaim,minutes);
    const records=(await as('authenticated',voter,()=>db.query('SELECT public.pontal_official_elections_read() AS info'))).rows[0].info.elections;
    const result=records.find(item=>item.id===election).result;
    assert.equal(result.ballots,3);
    assert.equal(result.blank,1);
    assert.deepEqual(result.winners,[]);
    assert.deepEqual(result.tally.map(row=>row.votes),[1,1]);
    assert.equal(records.find(item=>item.id===acclaim).result.method,'acclamation');
    assert.equal((await db.query('SELECT count(*)::integer AS n FROM public.pontal_official_election_credentials')).rows[0].n,0);
  } finally {
    await db.close();
  }
});
