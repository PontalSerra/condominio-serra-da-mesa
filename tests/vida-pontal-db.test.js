import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
const admin='00000000-0000-4000-8000-000000000001',a='00000000-0000-4000-8000-000000000002',b='00000000-0000-4000-8000-000000000003',outsider='00000000-0000-4000-8000-000000000004';
const id=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const jpeg=await fs.readFile(new URL('../assets/identidade/pontal-canoa.jpg',import.meta.url));
const img1='data:image/jpeg;base64,'+jpeg.toString('base64');
// Segundo JPEG válido com um segmento de comentário, sem dependência de um gerador externo.
const img2='data:image/jpeg;base64,'+Buffer.concat([jpeg.subarray(0,2),Buffer.from('fffe000341','hex'),jpeg.subarray(2)]).toString('base64');
const requiredPhoto=await fs.readFile(new URL('../supabase/migrations/20261226234100_achados_foto_obrigatoria.sql',import.meta.url),'utf8');
const migration=await fs.readFile(new URL('../supabase/migrations/20261220122000_vida_pontal_fotos_comentarios.sql',import.meta.url),'utf8');
test('Achados e perdidos · foto obrigatória, legado, substituição, comentários, exclusão e permissões',async()=>{
 const db=new PGlite();
 try{
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth;
 CREATE TABLE auth.users(id uuid PRIMARY KEY, raw_user_meta_data jsonb DEFAULT '{}');
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 GRANT USAGE ON SCHEMA auth TO authenticated,anon;
 CREATE TABLE public.pontal_personal_profiles(user_id uuid PRIMARY KEY,full_name text);
 CREATE TABLE public.owners(id uuid PRIMARY KEY,active boolean DEFAULT true,login_user_id uuid);
 CREATE TABLE public.owner_members(owner_id uuid,user_id uuid);
 CREATE TABLE public.app_admins(user_id uuid);
 CREATE TABLE public.pontal_technical_admins(user_id uuid);
 CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$SELECT EXISTS(SELECT 1 FROM public.app_admins WHERE user_id=auth.uid())$$;
 CREATE FUNCTION public.pontal_has_my_area() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$SELECT EXISTS(SELECT 1 FROM public.owners WHERE active AND login_user_id=auth.uid())$$;
 CREATE FUNCTION public.pontal_minha_conta_tecnica() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$SELECT EXISTS(SELECT 1 FROM public.pontal_technical_admins WHERE user_id=auth.uid())$$;
 CREATE SCHEMA pontal_ronda;
 CREATE FUNCTION pontal_ronda.is_caretaker() RETURNS boolean LANGUAGE sql AS $$SELECT false$$;
 CREATE FUNCTION public.can_view_owner(p uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$SELECT EXISTS(SELECT 1 FROM public.owners WHERE id=p AND login_user_id=auth.uid())$$;
 `);
 // Schemas e políticas das versões antecedentes; as funções auxiliares de acesso são simuladas.
 const read=path=>fs.readFile(new URL(path,import.meta.url),'utf8');
 await db.exec(await read('../supabase/migracao_v0_3_42_comunidade.sql'));
 const refer=await read('../supabase/migracao_v0_3_18.sql');
 await db.exec(refer.slice(refer.indexOf('CREATE TABLE IF NOT EXISTS public.pontal_professional_referrals'),refer.indexOf('CREATE POLICY pontal_referrals_remove')+refer.slice(refer.indexOf('CREATE POLICY pontal_referrals_remove')).indexOf(';')+1));
 await db.exec(`CREATE POLICY pontal_recursos_guardados ON public.pontal_community_records AS RESTRICTIVE FOR SELECT TO authenticated USING(kind IN ('achado','ocorrencia') OR public.pontal_minha_conta_tecnica());`);
 for(const [i,u] of [admin,a,b,outsider].entries()){
  await db.query('INSERT INTO auth.users(id) VALUES($1)',[u]);
  await db.query('INSERT INTO public.pontal_personal_profiles VALUES($1,$2)',[u,'Pessoa '+i]);
  if(i===1||i===2)await db.query('INSERT INTO public.owners(id,login_user_id) VALUES($1,$2)',[id(i+10),u]);
 }
 await db.query('INSERT INTO public.app_admins VALUES($1)',[admin]);await db.query('INSERT INTO public.pontal_technical_admins VALUES($1)',[admin]);
 const as=async(u,sql,params=[])=>{await db.exec('SET ROLE authenticated');await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[u]);try{return (await db.query(sql,params)).rows;}finally{await db.exec('RESET ROLE');}};
 const lost={kind:'achado',title:'Prancha de teste',details:'teste',category:'Perdido',starts_on:'2026-12-20',ends_on:'2026-12-20'};
 const save=(u,i,v,d)=>as(u,'SELECT public.pontal_community_save($1,$2,$3)',[id(i),v,d]);
 await save(a,1,0,lost); // legado, antes de migrar
 await assert.rejects(()=>db.exec(requiredPhoto),/recursos guardados/);
 await db.exec(migration);
 const photos=(u,i)=>as(u,'SELECT phase,jpeg FROM public.pontal_community_images WHERE record_id=$1',[id(i)]);
 const records=(u,i)=>as(u,'SELECT version FROM public.pontal_community_records WHERE id=$1',[id(i)]);
 const comments=(u,i)=>as(u,'SELECT id,body,author_name FROM public.pontal_vida_comments WHERE record_id=$1',[id(i)]);
 const comment=(u,i,body)=>as(u,'INSERT INTO public.pontal_vida_comments(record_id,body) VALUES($1,$2) RETURNING id',[id(i),body]);
 const remove=(u,i)=>as(u,'DELETE FROM public.pontal_community_records WHERE id=$1 RETURNING id',[id(i)]);
 // Versão anterior aceita um aviso sem foto, bem como a remoção isolada da foto.
 await save(a,6,0,{...lost,objeto:img1});
 await save(a,6,1,{...lost,remove_photo:'true'});assert.deepEqual(await photos(b,6),[]);
 await save(a,7,0,{...lost,objeto:img1});
 await comment(b,7,'Já existia');
 const definition=async()=> (await db.query("SELECT pg_get_functiondef(oid) AS body,proacl::text AS acl FROM pg_proc WHERE oid='public.pontal_community_save(uuid,integer,jsonb)'::regprocedure")).rows[0];
 const before=await definition();
 await db.exec(requiredPhoto);await db.exec(requiredPhoto);
 assert.equal((await definition()).acl,before.acl);
 assert.equal((await records(b,1)).length,1);assert.deepEqual(await photos(b,1),[]);
 await assert.rejects(()=>save(a,1,1,lost),/Adicione uma foto/);
 assert.equal((await records(a,1))[0].version,1);
 await comment(b,6,'Encontrei');assert.equal((await comments(a,6)).length,1);
 assert.equal((await remove(a,6)).length,1);assert.deepEqual(await comments(b,6),[]);
 await save(admin,7,1,{...lost,details:'Revisto',author_id:admin,author_name:'Outro'});
 assert.deepEqual(await as(b,'SELECT author_id,author_name,details FROM public.pontal_community_records WHERE id=$1',[id(7)]),[{author_id:a,author_name:'Pessoa 1',details:'Revisto'}]);
 assert.equal((await photos(b,7))[0].jpeg,img1);assert.equal((await comments(a,7))[0].body,'Já existia');
 for(const patch of [{},{objeto:null},{objeto:''},{objeto:' '},{objeto:'data:image/jpeg;base64,/9j/AAAA'},{objeto:img1.slice(0,-4)},{objeto:img1+'A'.repeat(200024)},{antes:img1},{remove_photo:true}]){
  await assert.rejects(()=>save(a,2,0,{...lost,...patch}),/foto/i);
 }
 assert.deepEqual(await records(a,2),[]);assert.deepEqual(await photos(a,2),[]);
 await assert.rejects(()=>save(outsider,2,0,{...lost,objeto:img1}),/sem acesso/);
 await assert.rejects(()=>save(b,2,0,{...lost,kind:'carona',category:'Ofereço'}),/guardado/);
 await assert.rejects(()=>as(a,'DELETE FROM public.pontal_community_images WHERE record_id=$1',[id(7)]),/permission denied/);
 await assert.rejects(()=>as(a,'INSERT INTO public.pontal_community_records(id) VALUES($1)',[id(2)]),/permission denied/);
 await save(a,1,1,{...lost,objeto:img1});assert.equal((await photos(b,1))[0].jpeg,img1);
 assert.deepEqual(await photos(outsider,1),[]);
 await assert.rejects(()=>save(b,1,2,{...lost,objeto:img2}),/Edição indisponível/);
 await assert.rejects(()=>save(a,1,2,{...lost,objeto:'data:text/html;base64,AAAA'}),/Foto inválida/);
 assert.equal((await records(a,1))[0].version,2);
 const [c]=await comment(b,1,' Vi na área de banho. ');
 assert.equal((await comments(a,1))[0].author_name,'Pessoa 2');assert.equal((await comments(a,1))[0].body,'Vi na área de banho.');
 await assert.rejects(()=>comment(outsider,1,'Intrusão'),/row-level security/);
 await assert.rejects(()=>as(b,'INSERT INTO public.pontal_vida_comments(record_id,body,author_id) VALUES($1,$2,$3)',[id(1),'X',a]),/permission denied/);
 await assert.rejects(()=>comment(b,1,'   '),/check constraint/);
 await assert.rejects(()=>comment(b,1,'x'.repeat(501)),/check constraint/);
 await save(a,1,2,{...lost,objeto:img2});assert.equal((await photos(b,1))[0].jpeg,img2);assert.equal((await comments(b,1)).length,1);
 await save(a,1,3,{...lost,details:'Ajustado'});assert.equal((await photos(b,1))[0].jpeg,img2);
 assert.deepEqual(await remove(b,1),[]);
 assert.deepEqual(await as(a,'DELETE FROM public.pontal_vida_comments WHERE id=$1 RETURNING id',[c.id]),[]);
 await assert.rejects(()=>save(a,1,4,{...lost,remove_photo:'true'}),/foto é obrigatória/);
 await assert.rejects(()=>save(admin,1,4,{...lost,remove_photo:true}),/foto é obrigatória/);
 await save(a,7,2,{...lost,objeto:null});await save(a,7,3,{...lost,objeto:''});
 assert.equal((await photos(b,7))[0].jpeg,img1);
 await assert.rejects(()=>save(a,1,3,{...lost,objeto:img1}),/registro mudou/);
 assert.equal((await records(a,1))[0].version,4);assert.equal((await photos(b,1))[0].jpeg,img2);assert.equal((await comments(a,1)).length,1);
 await save(a,1,4,{...lost,state:'encerrado',objeto:img1});assert.equal((await photos(b,1))[0].jpeg,img1);
 assert.equal((await remove(a,1)).length,1);assert.deepEqual(await comments(b,1),[]);assert.deepEqual(await photos(b,1),[]);
 // Novo aviso e moderação.
 await save(a,2,0,{...lost,objeto:img2});const [c2]=await comment(b,2,'Comentário');
 assert.equal((await as(b,'DELETE FROM public.pontal_vida_comments WHERE id=$1 RETURNING id',[c2.id])).length,1);
 const [c3]=await comment(b,2,'Outro');assert.equal((await as(admin,'DELETE FROM public.pontal_vida_comments WHERE id=$1 RETURNING id',[c3.id])).length,1);
 assert.equal((await remove(admin,2)).length,1);
 // A indicação não muda seus dados: comentários têm RLS própria ligada ao pai.
 await as(a,"INSERT INTO public.pontal_professional_referrals(id,name,trade,phone,consent) VALUES($1,'Teste','Pedreiro','61999999999',true)",[id(3)]);
 const [rc]=await as(b,"INSERT INTO public.pontal_vida_comments(referral_id,body) VALUES($1,'Recomendo') RETURNING id",[id(3)]);
 assert.equal((await as(a,'SELECT id FROM public.pontal_vida_comments WHERE referral_id=$1',[id(3)])).length,1);
 assert.deepEqual(await as(outsider,'SELECT id FROM public.pontal_vida_comments WHERE referral_id=$1',[id(3)]),[]);
 await assert.rejects(()=>as(outsider,"INSERT INTO public.pontal_vida_comments(referral_id,body) VALUES($1,'X')",[id(3)]),/row-level security/);
 assert.deepEqual(await as(a,'DELETE FROM public.pontal_vida_comments WHERE id=$1 RETURNING id',[rc.id]),[]);
 await as(a,'DELETE FROM public.pontal_professional_referrals WHERE id=$1',[id(3)]);
 assert.deepEqual(await as(b,'SELECT id FROM public.pontal_vida_comments WHERE referral_id=$1',[id(3)]),[]);
 // Visitantes e ocorrências privadas continuam sem comentários públicos;
 // obras mantêm fotos antes/depois e não podem ser apagadas por este recurso.
 await save(a,4,0,{...lost,kind:'ocorrencia'});await assert.rejects(()=>comment(a,4,'privado'),/row-level security/);
 await save(admin,5,0,{...lost,kind:'obra',antes:img1,depois:img2});assert.equal((await photos(admin,5)).length,2);assert.deepEqual(await remove(admin,5),[]);
 await assert.rejects(()=>comment(b,5,'guardado'),/row-level security/);
 assert.equal((await comment(admin,5,'Obra')).length,1);
 await db.exec('SET ROLE anon');try{await assert.rejects(()=>db.query('SELECT * FROM public.pontal_vida_comments'),/permission denied/);}finally{await db.exec('RESET ROLE');}
 await db.exec('SET ROLE anon');try{await assert.rejects(()=>db.query('SELECT public.pontal_community_save($1,0,$2)',[id(8),lost]),/permission denied/);}finally{await db.exec('RESET ROLE');}
 const rollback=requiredPhoto.replace('reverter CONSTANT boolean:=false','reverter CONSTANT boolean:=true');
 await db.exec(rollback);await db.exec(rollback);
 assert.deepEqual(await definition(),before);
 assert.equal((await photos(b,7))[0].jpeg,img1);assert.equal((await comments(a,7))[0].body,'Já existia');
 await save(a,8,0,lost);await db.exec(requiredPhoto);
 await assert.rejects(()=>save(a,8,1,lost),/Adicione uma foto/);
 }finally{await db.close();}
});
