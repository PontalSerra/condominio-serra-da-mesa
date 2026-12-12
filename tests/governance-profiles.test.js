import test from 'node:test';
import assert from 'node:assert/strict';
import {termDates,termLastDay,validateTerm,governanceForm,governanceView} from '../governanca.js';
import {profileForm,profileComplete,profileErrors} from '../cadastro-pessoal.js';
const h=s=>String(s??'').replaceAll('<','&lt;');
test('mandatos bienais alternam os órgãos e exibem 31/12 como último dia',()=>{
 const syndic={kind:'syndic',...termDates(2026)},council={kind:'council',...termDates(2027),member_1:'Nome A',member_2:'Nome B',member_3:'Nome C',approval_required:2};
 validateTerm(syndic,[]);validateTerm(council,[syndic]);validateTerm({kind:'syndic',...termDates(2028)},[syndic,council]);
 assert.equal(termLastDay(syndic.ends_on),'2027-12-31');
 assert.throws(()=>validateTerm({...council,...termDates(2026)},[syndic]),/alternados/);
 assert.throws(()=>validateTerm({...syndic,starts_on:'2026-02-01'},[]),/janeiro/);
 assert.throws(()=>validateTerm(syndic,[syndic]),/intervalo/);
 assert.throws(()=>validateTerm({...council,ends_on:'2028-01-01'},[]),/dois anos/);
 const form=governanceForm('govterm','council',{h});assert.ok(!form.includes('name="syndic_link"'));assert.ok(form.includes('name="member_1"'));
 const view=governanceView('gestao',{terms:[{...council,council:['Nome A','Nome B','Nome C']}],available:true},{h,fmtDate:s=>s,today:'2027-11-01',brl:String});assert.ok(view.includes('2028-12-31'));
});
test('cadastro incompleto não libera o primeiro acesso; foto é exigida em cada conta',()=>{
 const profile={full_name:'Nome Completo',cpf:'52998224725',phone:'61999999999',photo_path:'fake/portrait.jpg',birth_date:'1980-01-01',address:{cep:'70000000',street:'Rua fictícia',number:'1',district:'Bairro fictício',city:'Cidade fictícia',uf:'DF'}};
 assert.equal(profileComplete(profile),true);
 for(const field of ['full_name','cpf','phone','photo_path'])assert.equal(profileComplete({...profile,[field]:''}),false);
 assert.equal(profileComplete({...profile,full_name:'Nome'}),false);
 assert.equal(profileComplete({...profile,cpf:'11111111111'}),false);
 assert.deepEqual(profileErrors({full_name:'Nome Completo',cpf:'529.982.247-25',phone:'+55 (61) 99999-9999',birth_date:profile.birth_date,address:profile.address}),[]);
 const options={h,lots:['4','5'],principal:false,demo:false};
 const form=profileForm({full_name:'Oliveira e família'},options);
 assert.match(form, /id="profile-name"[^>]*value=""/);
 assert.doesNotMatch(form,/Oliveira e família/);
 assert.match(profileForm(profile,options),/id="profile-name"[^>]*value="Nome Completo"/);
 assert.ok(form.includes('Tirar selfie'));assert.ok(form.includes('name="cpf"'));assert.ok(form.includes('name="phone"'));assert.ok(form.includes('name="full_name"'));assert.ok(form.includes('4, 5'));
});

test('Gestão apresenta as pessoas do Conselho antes do síndico com posições próprias para os retratos',()=>{
 const council=['Nome A','Nome B','Nome C'];
 const syndic={id:'s',kind:'syndic',syndic:'Nome do síndico',syndic_lot_number:'9-A',...termDates(2026)};
 const term={id:'c',kind:'council',council,...termDates(2027)};
 const opts={h,fmtDate:s=>s,today:'2027-04-01',brl:String,admin:true};
 const html=governanceView('gestao',{terms:[syndic,term],available:true},opts);
 assert.ok(html.indexOf('Nome C')<html.indexOf('Nome do síndico'));
 for(const key of ['term:c:1','term:c:2','term:c:3','term:s:0'])assert.ok(html.includes(`data-management-portrait="${key}"`));
 assert.match(html,/Lote 9-A/);
 const legacy=governanceView('gestao',{terms:[{...syndic,kind:'legacy',council}]},opts);
 assert.ok(legacy.indexOf('Nome C')<legacy.indexOf('Nome do síndico'));
});
