import fs from 'node:fs/promises';
let schema=await fs.readFile('supabase/schema.sql','utf8');
schema=schema.replace(/(create policy (\w+) on ([\w.]+))/gi,(_,full,name,table)=>`DROP POLICY IF EXISTS ${name} ON ${table};\n${full}`);
const parts=[schema];for(const file of ['migracao_v0_2.sql','migracao_v0_3_1.sql','importacao_privada.sql','migracao_v0_3_2.sql','migracao_v0_3_4.sql','migracao_v0_3_5.sql','migracao_v0_3_6.sql','migracao_v0_3_7.sql','migracao_v0_3_8.sql','migracao_v0_3_9.sql','migracao_v0_3_10.sql','migracao_v0_3_12.sql','migracao_v0_3_12_mandatos.sql','migracao_v0_3_12_perfis.sql','migracao_v0_3_13.sql','migracao_v0_3_14.sql','migracao_v0_3_14_perfis.sql','migracao_v0_3_14_historico.sql','migracao_v0_3_15.sql','migracao_v0_3_16.sql','migracao_v0_3_17.sql','migracao_v0_3_18.sql','migracao_v0_3_19.sql','migracao_v0_3_20.sql','migracao_v0_3_21.sql','migracao_v0_3_22.sql','migracao_v0_3_23.sql'])parts.push(await fs.readFile('supabase/'+file,'utf8'));
const base='-- Pontal da Serra 0.3.23: atualização completa sem dados reais.\n-- Uma transação, reaplicável no projeto existente.\nBEGIN;\n'+parts.map(part=>part.replace(/^(?:BEGIN|COMMIT);[ \t]*$/gm,'')).join('\n\n')+'\nCOMMIT;\n';

// Reproduzir as seções posteriores que já acompanhavam o instalador versionado.
const sql=async suffix=>(await fs.readFile('supabase/migracao_v0_3_'+suffix+'.sql','utf8')).trim();
const technical=(await sql('39_painel')).split('ALTER TABLE public.announcements')[0].trim();
const sections=[
 await sql('41_ronda'),await sql('42_comunidade'),await sql('42_destaques'),
 '\n-- 0.3.66\nBEGIN;\n'+await sql('66')+'\nCOMMIT;',
 '\n-- 0.3.67 · Apenas a administração técnica acessa os recursos reservados.\nBEGIN;\n'+technical+'\n\n'+await sql('67')+'\nCOMMIT;',
 '\n'+(await fs.readFile('supabase/migrations/20261228110000_encargos_190.sql','utf8')).trim(),
 '\n'+(await fs.readFile('supabase/migrations/20261228140000_encargos_conciliacao_191.sql','utf8')).trim(),
 '\nBEGIN;\n'+(await fs.readFile('supabase/migrations/20261230134500_recebimento_solar_196.sql','utf8')).trim()+'\nCOMMIT;',
 '\nBEGIN;\n'+(await fs.readFile('supabase/migrations/20261231214000_trilha_navegacao_199.sql','utf8')).trim()+'\nCOMMIT;',
 '\nBEGIN;\n'+(await fs.readFile('supabase/migrations/20270102123000_ronda_por_lote_201.sql','utf8')).trim()+'\nCOMMIT;',
 '\n'+await sql('129_medidores')
];
await fs.writeFile('supabase/INSTALAR_OU_ATUALIZAR.sql',base+sections.join('\n')+'\n');
