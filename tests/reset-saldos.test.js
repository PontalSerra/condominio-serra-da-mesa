import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import {PGlite} from '@electric-sql/pglite';
test('retirada de saldos arquiva valores, preserva créditos e não apaga inserção manual posterior',async()=>{
 const db=new PGlite();try{
 await db.exec(`create table owners(id text primary key,opening_balance numeric,opening_balance_source text,opening_balance_reviewed boolean,opening_breakdown jsonb,opening_breakdown_note text);create table invoices(id text);create table pontal_balance_reset_log(id text primary key,request text,previous_values jsonb);insert into owners values('a',100,'Importado',false,'[]',null),('b',50,'Importado',false,'[]',null),('c',-20,'Crédito',true,'[]',null);`);
 const sql=await fs.readFile(new URL('../operations/zerar_saldos_anteriores_20261129.sql',import.meta.url),'utf8');
 // O script aponta explicitamente para public; as tabelas de teste já estão nesse schema.
 await db.exec(sql);assert.deepEqual((await db.query('select opening_balance::int as n from owners order by id')).rows.map(r=>r.n),[0,0,-20]);
 const log=(await db.query('select previous_values from pontal_balance_reset_log')).rows[0].previous_values;assert.equal(log.length,2);assert.equal(Number(log.find(r=>r.owner_id==='a').opening_balance),100);
 await db.exec("update owners set opening_balance=75 where id='a'");await db.exec(sql);assert.equal(Number((await db.query("select opening_balance from owners where id='a'")).rows[0].opening_balance),75);
 }finally{await db.close();}
});
