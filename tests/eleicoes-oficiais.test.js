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
    // A atualização precisa preservar urnas com votos já recebidos.
    await db.exec(await sql('migracao_eleicoes_remotas.sql'));
    await db.exec(await sql('migracao_eleicoes_remotas.sql'));
    await cast(codes[1],[2]);
    await cast(codes[2],[]);
    await assert.rejects(as('authenticated',technical,()=>db.query('SELECT * FROM public.pontal_official_election_credentials')),/permission denied/);
    await assert.rejects(manage('close',election,minutes),/Aguarde/);

    await db.query("UPDATE public.pontal_official_elections SET vote_ends_at=now()-interval '1 minute' WHERE id=$1",[election]);
    await manage('close',election,minutes);
    await manage('acclaim',acclaim,minutes);
    const records=(await as('authenticated',voter,()=>db.query('SELECT public.pontal_official_elections_read() AS info'))).rows[0].info.elections;
    const result=records.find(item=>item.id===election).result;
    assert.equal(result.minutes_ref,minutes.minutes_ref);
    assert.equal(result.present,minutes.present);
    assert.equal(result.ballots,3);
    assert.equal(result.blank,1);
    assert.deepEqual(result.winners,[]);
    assert.deepEqual(result.tally.map(row=>row.votes),[1,1]);
    assert.equal(records.find(item=>item.id===acclaim).result.method,'acclamation');
    assert.equal((await db.query('SELECT count(*)::integer AS n FROM public.pontal_official_election_credentials')).rows[0].n,0);
    const remote=await manage('draft',null,{...draft,short_reason:'Substituição após vacância'});
    const owner=(await db.query('select id from public.owners where login_user_id=$1',[voter])).rows[0].id;
    const second='30000000-0000-4000-8000-000000000003';
    const delegate='30000000-0000-4000-8000-000000000004';
    await db.query('insert into auth.users(id,email_confirmed_at) values ($1,now()),($2,now())',[second,delegate]);
    await db.query('update auth.users set email_confirmed_at=now() where id in ($1,$2)',[technical,voter]);
    const addOwner=async(name,user)=>(await db.query('insert into public.owners(name,login_user_id) values ($1,$2) returning id',[name,user])).rows[0].id;
    const other=await addOwner('Titular B',second),third=await addOwner('Titular C',technical);
    await db.query("insert into public.lots(number,owner_id) values ('4',$1),('5',$1),('6',$2),('7',$3)",[owner,other,third]);
    await db.query("insert into public.owner_members(owner_id,user_id) values($1,$2),($3,$4)",[other,delegate,owner,second]);
    await db.query('update public.owners set voting_contact_user_id=$2 where id=$1',[other,delegate]);
    await db.query("update public.pontal_official_elections set applications_end=now()-interval '1 minute' where id=$1",[remote]);
    const config={...minutes,owner_ids:[owner,other,third],vote_ends_at:dates.finish};
    const roster=await as('authenticated',technical,()=>db.query('select public.pontal_remote_election_roster() as people'));
    assert.equal(roster.rows[0].people.filter(p=>p.ready).length,3);
    await assert.rejects(as('authenticated',voter,()=>db.query('select public.pontal_remote_election_roster()')),/exclusivo/);
    await assert.rejects(manage('open_remote',remote,{...config,owner_ids:[owner,owner,third]}),/lista/);
    await assert.rejects(manage('open_remote',remote,{...config,owner_ids:[owner,other]}),/quórum/);
    await manage('open_remote',remote,config);
    const readRemote=async who=>(await as('authenticated',who,()=>db.query('select public.pontal_official_elections_read() as s'))).rows[0].s.elections.find(e=>e.id===remote);
    const vote=async(who,seat,choices)=>as('authenticated',who,()=>db.query('select public.pontal_remote_election_cast($1,$2,$3)',[remote,seat,choices]));
    assert.equal((await readRemote(voter)).my_seats.length,1);
    assert.equal((await readRemote(second)).my_seats.length,0);
    assert.equal((await readRemote(delegate)).my_seats[0].owner_id,other);
    await assert.rejects(vote(second,other,[1]),/indisponível/);
    await assert.rejects(vote(second,owner,[1]),/indisponível/);
    await assert.rejects(vote(voter,owner,[2]),/opções/);
    await assert.rejects(vote(voter,owner,null),/opções/);
    await assert.rejects(as('anon',null,()=>db.query('select public.pontal_remote_election_cast($1,$2,$3)',[remote,owner,[]])),/permission denied/);
    await assert.rejects(as('authenticated',technical,()=>db.query('select * from public.pontal_remote_election_seats')),/permission denied/);
    await vote(voter,owner,[1]);
    await vote(voter,owner,[]); // confirmação perdida e repetida com outra seleção
    await vote(delegate,other,[]);
    const mine=await readRemote(voter);
    assert.equal(mine.my_seats[0].voted,true);
    assert.equal(mine.totals,undefined);assert.equal(mine.ballots,undefined);
    assert.equal(mine.result.tally,undefined);
    await db.query("update public.pontal_official_elections set vote_ends_at=now()-interval '1 second' where id=$1",[remote]);
    await assert.rejects(vote(technical,third,[1]),/prazo/);
    await manage('close',remote,minutes);
    await vote(voter,owner,[1]); // reconexão depois do encerramento
    const closed=await readRemote(delegate);
    assert.equal(closed.result.minutes_ref,minutes.minutes_ref);
    assert.equal(closed.result.ballots,2);assert.equal(closed.result.blank,1);
    assert.equal(closed.result.tally[0].votes,1);assert.equal(closed.my_seats[0].voted,true);
    const council=await manage('draft',null,{...draft,office:'council',short_reason:'Substituição após vacância',candidates:['A um','B dois','C três','D quatro']});
    await db.query("update public.pontal_official_elections set applications_end=now()-interval '1 minute' where id=$1",[council]);
    await assert.rejects(manage('open',council,opening),/Atualize/);
    await assert.rejects(manage('open_remote',council,{...config,present:2}),/quórum/);
    await manage('open_remote',council,config);
    const councilVote=(choices)=>as('authenticated',voter,()=>db.query('select public.pontal_remote_election_cast($1,$2,$3)',[council,owner,choices]));
    await assert.rejects(councilVote([1,1]),/opções/);
    await assert.rejects(councilVote([1,2,3,4]),/opções/);
    await councilVote([1,3,4]);await councilVote([1,3,4]);
    const tally=(await db.query('select ballots,totals from public.pontal_official_elections where id=$1',[council])).rows[0];
    assert.equal(tally.ballots,1);assert.deepEqual(tally.totals,[1,0,1,1]);
  } finally {
    await db.close();
  }
});
