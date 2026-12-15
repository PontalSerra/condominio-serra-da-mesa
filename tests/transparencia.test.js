import test from 'node:test';
import assert from 'node:assert/strict';
import {reportHtml} from '../transparencia.js';

const ui={
 h:String,nf:String,fmtDate:date=>date||'—',labelMonth:()=> 'Janeiro de 2025',
 brl:value=>Number(value||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}),
};
const report={
 period_id:'2025-01',status:'closed',dates:{},energy:{},water:{divisor:1000,confirmed:true},
 caretaker:{salary:1800,salary_in_fee:true,utilities:15,provisions:{thirteenth:150,vacation:200,total:350}},
 groups:{
  caretaker:{count:20,quotas:20,amount:0},lighting:{count:20,quotas:20,amount:180},
  provision:{count:20,quotas:20,amount:200},extra:{count:0,quotas:0,amount:0},
 },
 expenses:[],totals:{lighting:180,provision13:195,vacation:5,monthly:380},
};
const bill={
 current_amount:19,items:[{code:'lighting',amount:9,label:'Iluminação e consumos do caseiro'},{code:'provision13',amount:10,label:'13º e férias'}],
 snapshot:{allocation_rules:{lighting:{weight:1},provision:{weight:1}}},
};
test('explicação com planilha distingue provisão de referência e total faturado',()=>{
 const html=reportHtml(report,{...bill,snapshot:{manual_billing:{consolidated_columns:true}}},ui);
 assert.match(html,/Provisão calculada sobre o salário-base[\s\S]*?350,00/);
 assert.match(html,/13º e férias nas faturas[\s\S]*?200,00/);
 assert.match(html,/Iluminação pública, energia e água do caseiro/);
 assert.match(html,/Minha parcela[\s\S]*?9,00/);
 assert.doesNotMatch(html,/Casa do caseiro e salário separado|Minhas cotas|deslize a tabela/);
});
test('rateio calculado mantém custo, participantes, cotas e parcela em blocos',()=>{
 const html=reportHtml(report,bill,ui);
 assert.match(html,/class="allocation-group"/);
 assert.match(html,/Participantes<\/dt><dd>20/);
 assert.match(html,/Cotas totais<\/dt><dd>20/);
 assert.match(html,/Minhas cotas<\/dt><dd>1/);
 assert.match(html,/Minha parcela<\/dt><dd>R\$\s9,00/);
 assert.doesNotMatch(html,/deslize a tabela/);
});
