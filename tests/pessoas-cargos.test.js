import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';

test('135 · ficha privada, cargo por conta, troca de conselheiro e situação de avisos sem telefone',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`create role anon;create role authenticated;create schema auth;create schema pontal_wa;
  create function auth.uid() returns uuid language sql as $$select '00000000-0000-0000-0000-000000000001'::uuid$$;
  create function public.is_admin() returns boolean language sql as $$select current_setting('qa.admin',true)='yes'$$;
  create table pontal_initial_council_members(seat int,account_id uuid,updated_at timestamptz,registered_at timestamptz);
  create table pontal_management_terms(syndic_account_id uuid,kind text,council_accounts uuid[],starts_on date,ends_on date);
  create table pontal_board_posts(account_id uuid,title text,updated_at timestamptz);
  create table pontal_board_history(previous_entry jsonb,new_entry jsonb,changed_at timestamptz);
  create table pontal_personal_profiles(user_id uuid,full_name text);
  create table pontal_wa.contacts(owner_id uuid,user_id uuid,phone text,authorized bool,consent_at timestamptz);
  create table pontal_wa.inbox(review_phone text,handled_at timestamptz);
  create table pontal_wa.settings(singleton bool,paused bool,live_from timestamptz);
  insert into pontal_wa.contacts values(gen_random_uuid(),auth.uid(),'secret',true,now());
  insert into pontal_management_terms values(auth.uid(),'syndic','{}','2000-01-01','2002-01-01');
  insert into pontal_initial_council_members values(1,auth.uid(),now(),now());
  insert into pontal_board_posts values(auth.uid(),'Subsíndico',now());`);
  await db.exec(await readFile(new URL('../supabase/pessoas_135.sql',import.meta.url),'utf8'));
  const read=async()=> (await db.query('select public.pontal_people_directory() as d')).rows[0].d;
  await db.exec('update pontal_initial_council_members set account_id=gen_random_uuid();set role anon');
  await assert.rejects(read,/permission denied/);
  await db.exec('set role authenticated');
  await assert.rejects(read,/administrativa/);
  await db.exec("set qa.admin='yes'");
  const data=await read();
  assert.equal(data.positions.length,4);
  assert.equal(data.positions.find(t=>t.title==='Síndico').end,'2001-12-31');
  assert.equal(data.positions.filter(t=>t.state==='changed').length,1);
  assert.equal(data.choices[0].state,'yes');
  assert.equal(data.paused,true);
  assert.ok(!JSON.stringify(data).includes('secret'));
  await assert.rejects(db.query('select * from pontal_people.seat_changes'),/permission denied/);
 }finally{await db.close()}
});
