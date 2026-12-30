import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const sql=await fs.readFile(new URL('../supabase/migrations/20261220131800_mapa_lotes_moradores.sql',import.meta.url),'utf8');
const modelSql=await fs.readFile(new URL('../supabase/migrations/20261230060000_maquete_pontal_194.sql',import.meta.url),'utf8');
const groupingSql=await fs.readFile(new URL('../supabase/migrations/20261221233000_mapa_grupos_titularidade.sql',import.meta.url),'utf8');
test('178 · mapa comunitário: vínculo ativo, geometria e identificação mínimas, sem ampliar permissões',async()=>{
 const db=new PGlite();
 try{
 await db.exec(`
 CREATE ROLE anon; CREATE ROLE authenticated;
 CREATE SCHEMA auth; CREATE SCHEMA pontal_people; CREATE SCHEMA pontal_private; CREATE SCHEMA pontal_ronda;
 GRANT USAGE ON SCHEMA auth,pontal_people TO authenticated;
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 CREATE TABLE public.app_admins(user_id uuid); CREATE TABLE public.caretakers(user_id uuid);
 CREATE TABLE public.owners(id uuid PRIMARY KEY,name text,active boolean,login_user_id uuid,whatsapp text,opening_balance numeric);
 CREATE TABLE public.lots(id uuid PRIMARY KEY,number text,owner_id uuid,built boolean,solar_opt_in boolean);
 CREATE TABLE public.lot_access(lot_id uuid,owner_id uuid);
 CREATE TABLE public.owner_members(owner_id uuid,user_id uuid,relationship text);
 CREATE TABLE public.pontal_personal_profiles(user_id uuid PRIMARY KEY,full_name text,photo_path text,cpf text,phone text,address jsonb);
 CREATE TABLE public.pontal_owner_contacts(id uuid,owner_id uuid,relationship text,linked_user_id uuid,full_name text,phone text);
 CREATE TABLE pontal_private.ranch_names(user_id uuid,ranch_name text,no_name boolean);
 CREATE TABLE pontal_private.resident_directory(user_id uuid,share_photo boolean,share_ranch boolean);
 CREATE TABLE public.community_items(id uuid,published boolean,document_path text,lot_map_layout jsonb,updated_at timestamptz,body text);
 CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$SELECT EXISTS(SELECT 1 FROM public.app_admins WHERE user_id=auth.uid())$$;
 CREATE FUNCTION pontal_ronda.is_caretaker() RETURNS boolean LANGUAGE sql STABLE AS $$SELECT EXISTS(SELECT 1 FROM public.caretakers WHERE user_id=auth.uid())$$;
 CREATE FUNCTION pontal_ronda.navigation_resident(p_user uuid) RETURNS boolean LANGUAGE sql STABLE AS $$SELECT EXISTS(SELECT 1 FROM public.owners o WHERE o.active AND (o.login_user_id=p_user OR EXISTS(SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=p_user)))$$;
 CREATE FUNCTION public.can_view_owner(p_owner uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$SELECT EXISTS(SELECT 1 FROM public.owners o WHERE o.id=p_owner AND (o.login_user_id=auth.uid() OR EXISTS(SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=auth.uid())))$$;
 CREATE FUNCTION public.pontal_can_refer_professionals() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$SELECT auth.uid() IS NOT NULL AND NOT pontal_ronda.is_caretaker() AND (public.is_admin() OR EXISTS(SELECT 1 FROM public.owners o WHERE o.active AND public.can_view_owner(o.id)))$$;
 CREATE FUNCTION public.pontal_portrait_permission(p_path text,p_action text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$SELECT auth.uid() IS NOT NULL AND p_action='read' AND EXISTS(SELECT 1 FROM public.pontal_personal_profiles p WHERE p.photo_path=p_path AND (p.user_id=auth.uid() OR (pontal_ronda.navigation_resident(p.user_id) AND (public.is_admin() OR pontal_ronda.navigation_resident(auth.uid())))))$$;
 `);
 const owner=async(n,name,active,login)=>db.query('INSERT INTO public.owners VALUES($1,$2,$3,$4,$5,$6)',[id(n),name,active,login?id(login):null,'SECRET PHONE',1000]);
 await owner(10,'Nome social A',true,1);await owner(11,'Titular sem conta',true,null);await owner(12,'Titular B',true,2);await owner(13,'Inativo',false,5);
 const lot=async(n,number,owner)=>db.query('INSERT INTO public.lots VALUES($1,$2,$3,true,true)',[id(n),number,id(owner)]);
 await lot(20,'9-A',10);await lot(21,'9-B',11);await lot(22,'10',12);await lot(23,'11',13);
 await lot(24,'4',10);await lot(25,'5',10);
 await db.query('INSERT INTO public.lot_access VALUES($1,$2)',[id(20),id(12)]);
 await db.query("INSERT INTO public.owner_members VALUES($1,$2,'co_owner'),($3,$2,'co_owner'),($1,$4,'authorized')",[id(10),id(2),id(12),id(3)]);
 for(const [n,name] of [[1,'Nome civil A'],[2,'Pessoa B'],[3,'Familiar'],[5,'Inativo']]){
  await db.query('INSERT INTO public.pontal_personal_profiles VALUES($1,$2,$3,$4,$5,$6)',[id(n),name,id(n)+'/photo.jpg','SECRET CPF','SECRET PHONE',{street:'SECRET ADDRESS'}]);
 }
 await db.query("INSERT INTO pontal_private.ranch_names VALUES($1,'Rancho A',false),($2,'Rancho B',false)",[id(1),id(2)]);
 await db.query('INSERT INTO public.app_admins VALUES($1)',[id(4)]);
 await db.query('INSERT INTO public.caretakers VALUES($1)',[id(7)]);
 const plan={road:[[0,0],[2,0],[2,2]],lakeSide:[[0,0],[1,0],[2,1]],parcels:{9:[[0,0],[1,0],[1,1]],10:[[1,0],[2,0],[2,1]]},extra:'SECRET'};
 await db.query('INSERT INTO public.community_items VALUES($1,false,$2,$3,now(),$4)',[id(30),'PRIVATE-CROQUI',{path:'PRIVATE-CROQUI',plan,referencias_internas:'SECRET'},'SECRET DOCUMENT']);
 await db.exec(sql);
 await db.exec(groupingSql);
 await db.exec("UPDATE public.lots SET built=false WHERE number='5'");
 await db.exec(modelSql);
 const rpc=async(n)=>{await db.exec('SET ROLE authenticated');await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[n?id(n):'']);try{return (await db.query('SELECT public.pontal_resident_lot_map() AS data')).rows[0].data;}finally{await db.exec('RESET ROLE');}};
 const data=await rpc(1);assert.deepEqual(Object.keys(data).sort(),['lots','plan']);
 assert.deepEqual(Object.keys(data.plan).sort(),['lakeSide','parcels','road']);assert.equal(data.lots.length,6);
 const a=data.lots.find(l=>l.number==='9-A'),b=data.lots.find(l=>l.number==='9-B'),inactive=data.lots.find(l=>l.number==='11');
 assert.equal(a.people.length,2);assert.ok(a.people.some(p=>p.name==='Nome social A'&&p.ranch==='Rancho A'&&p.photo_path));assert.ok(a.people.some(p=>p.name==='Titular B'&&p.ranch==='Rancho B'&&p.photo_path));
 assert.equal(b.people[0].name,'Titular sem conta');assert.equal(b.people[0].photo_path,null);assert.deepEqual(inactive.people,[]);
 assert.equal(JSON.stringify(data).includes('SECRET'),false);assert.equal(JSON.stringify(data).includes('PRIVATE-CROQUI'),false);assert.equal(JSON.stringify(data).includes('Nome civil A'),false);assert.equal(JSON.stringify(data).includes('Familiar'),false);
 const four=data.lots.find(l=>l.number==='4'),five=data.lots.find(l=>l.number==='5');
 assert.equal(four.map_group,five.map_group);assert.ok(four.map_group);
 assert.deepEqual(four.people,five.people);assert.equal(four.built,true);assert.equal(five.built,false);
 assert.notEqual(a.map_group,four.map_group);assert.notEqual(b.map_group,four.map_group);
 assert.equal(inactive.map_group,null);
 for(const lot of data.lots){assert.deepEqual(Object.keys(lot).sort(),['built','map_group','number','people']);assert.ok(lot.map_group===null||/^\d+$/.test(lot.map_group));for(const p of lot.people)assert.deepEqual(Object.keys(p).sort(),['name','photo_path','ranch']);}
 for(const u of [2,3,4])assert.deepEqual(await rpc(u),data);
 for(const u of [null,5,6,7])await assert.rejects(()=>rpc(u),/apenas para moradores/);
 await db.query('INSERT INTO pontal_private.resident_directory VALUES($1,false,false)',[id(1)]);
 const opted=await rpc(2);const p=opted.lots.find(l=>l.number==='9-A').people.find(p=>p.name==='Nome social A');assert.equal(p.photo_path,null);assert.equal(p.ranch,null);
 await db.exec('SET ROLE anon');try{await assert.rejects(()=>db.query('SELECT public.pontal_resident_lot_map()'),/permission denied/);}finally{await db.exec('RESET ROLE');}
 await db.exec('SET ROLE authenticated');try{await assert.rejects(()=>db.query('SELECT * FROM public.owners'),/permission denied/);await assert.rejects(()=>db.query('SELECT * FROM public.pontal_personal_profiles'),/permission denied/);await assert.rejects(()=>db.query('SELECT * FROM public.community_items'),/permission denied/);}finally{await db.exec('RESET ROLE');}
 // Voltar ao contrato anterior e reaplicar deve manter as permissões.
 await db.exec(groupingSql);
 assert.equal('built' in (await rpc(4)).lots[0],false);
 await db.exec(modelSql);
 assert.deepEqual(await rpc(2),opted);
 // Remoção de vínculo impede novas consultas.
 await db.query('UPDATE public.owners SET active=false WHERE id=$1',[id(10)]);await assert.rejects(()=>rpc(1),/apenas para moradores/);
 }finally{await db.close();}
});
