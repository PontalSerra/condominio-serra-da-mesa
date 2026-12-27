import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=name=>readFileSync(new URL('../supabase/'+name,import.meta.url),'utf8');
const sql=read('migracao_v0_3_129_medidores.sql');
const body=name=>{
 const start=sql.indexOf('CREATE OR REPLACE FUNCTION public.'+name+'(');
 const end=sql.indexOf('END $$;',start);
 assert.ok(start>=0&&end>start);
 return sql.slice(start,end);
};
const ids=body('pontal_ronda_meter_ids'),learn=body('pontal_ronda_learn_meter');

test('Ronda · o instalador termina com a migração de séries dentro de sua transação',()=>{
 const installer=read('INSTALAR_OU_ATUALIZAR.sql');
 assert.ok(installer.trimEnd().endsWith(sql.trimEnd()));
 assert.equal(installer.split('CREATE OR REPLACE FUNCTION public.pontal_ronda_learn_meter(').length,2);
 assert.match(sql,/REVOKE ALL ON FUNCTION public\.pontal_ronda_meter_ids\(text\),\s*public\.pontal_ronda_learn_meter\(text,uuid,uuid,text\) FROM PUBLIC,anon;/);
 assert.match(sql,/GRANT EXECUTE ON FUNCTION public\.pontal_ronda_meter_ids\(text\),\s*public\.pontal_ronda_learn_meter\(text,uuid,uuid,text\) TO authenticated;/);
 assert.doesNotMatch(sql,/GRANT\s+(?:ALL|SELECT|UPDATE|INSERT|DELETE)\b/i);
});

test('Ronda · apenas identificação de medidores individuais da rota autorizada e aberta',()=>{
 for(const fn of [ids,learn]){
  assert.match(fn,/SECURITY DEFINER SET search_path=''/);
  assert.match(fn,/pontal_ronda\.collector\(\) OR pontal_ronda\.manager\(\)/);
  for(const check of ["p.status='draft'",'r.period_id=p_period','r.applied_at IS NULL','r.published_at IS NULL',
   "m.status='active'","t.kind IN ('water','energy')",'m.kind=t.kind','m.lot_id=t.lot_id','t.absence_reason IS NULL',
   't.period_id=p_period','pontal_ronda.serial_key(t.code)','pontal_ronda.serial_key(m.code)'])assert.ok(fn.includes(check),check);
 }
 assert.match(ids,/jsonb_build_object\('meter_id',e.meter_id,'serial_number',e.serial\)/);
 assert.doesNotMatch(ids,/to_jsonb|owner_id|captured_by|path\b.*FROM|approved_value|previous_value/);
});

test('Ronda · somente foto recebida da própria conta e série única, sem remapear lote, código ou leitura',()=>{
 for(const check of ['v_user uuid:=auth.uid()','t.meter_id=p_meter','f.id=p_photo','f.captured_by=v_user',
  'f.period_id=t.period_id','f.meter_id=t.meter_id','f.received_at IS NOT NULL','f.retired_at IS NULL',
  'f.deleted_at IS NULL','pg_advisory_xact_lock(175471,41)','FOR UPDATE OF m','v_existing<>v_serial',
  "pontal_ronda.serial_key(serial_number)=''","v_serial !~ '[0-9]'","'^[A-Z0-9][A-Z0-9._/-]{4,39}$'"])assert.ok(learn.includes(check),check);
 assert.match(sql,/CREATE UNIQUE INDEX IF NOT EXISTS ronda_unique_meter_serial_129\s+ON pontal_ronda\.meters \(pontal_ronda\.serial_key\(serial_number\)/);
 assert.match(sql,/upper\(regexp_replace\(p_input COLLATE "C"/);
 assert.deepEqual([...sql.matchAll(/\bUPDATE\s+[\w.]+\s+SET\s+([^\n]+)/gi)].map(m=>m[1]),['serial_number=v_serial']);
 assert.doesNotMatch(sql,/\b(?:INSERT INTO|DELETE FROM|TRUNCATE|DROP TABLE)\b/i);
});
