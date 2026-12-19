import test from 'node:test';
import assert from 'node:assert/strict';
import {councilApprovalDocument,councilCanClose,councilStampsHtml,currentCouncilReview} from '../carimbos-conselho.js';
import {makeReportPdf} from '../report-pdf.js';

const stamp=(seat,decision='approve')=>({seat,name:'Fulano de Teste '+seat,decision,date:'2026-12-03T00:11:00Z',code:'CF-2026-11-000'+seat});
const review={id:'atual',period_id:'2026-11',created_at:'2026-12-03',current:true,decisions:[stamp(1),stamp(2),stamp(3)]};
test('quórum conta pessoas distintas da versão atual e o fechamento aponta para a versão registrada',()=>{
 assert.equal(councilCanClose({...review,decisions:[stamp(1),stamp(1),stamp(3,'return')]}),false);
 assert.equal(councilCanClose({...review,decisions:[stamp(1),stamp(3),stamp(2,'return')]}),true);
 assert.equal(councilCanClose({...review,current:false}),false);
 const closed={...review,id:'fechada',created_at:'2026-12-02',closed:true};
 assert.equal(currentCouncilReview({id:'2026-11',status:'closed'},[review,closed]),closed);
});
test('carimbos têm assento, data de Brasília e identificador individual no HTML e no PDF',()=>{
 const council=councilApprovalDocument(review);
 assert.deepEqual(council.stamps.map(s=>s.signature),['Fulano 1','Fulano 2','Fulano 3']);
 const uppercase=councilApprovalDocument({...review,decisions:[{...stamp(1),name:'FÁBIO ANTÔNIO D’ÁVILA'}]});
 assert.equal(uppercase.stamps[0].signature,'Fábio D’Ávila');
 assert.equal(uppercase.stamps[0].name,'FÁBIO ANTÔNIO D’ÁVILA');
 assert.deepEqual(council.stamps.map(s=>s.date),['02/12/2026','02/12/2026','02/12/2026']);
 const html=councilStampsHtml(council,String);
 for(let i=1;i<=3;i++)assert.ok(html.includes('council-stamp-'+i));
 assert.ok(html.includes('council-stamp-hand">02/12/2026'));
 const pdf=Buffer.from(makeReportPdf({title:'Fechamento',portrait:true,council})).toString('ascii');
 for(const s of council.stamps)assert.ok(pdf.includes(Buffer.from('ID da conferência: '+s.code,'latin1').toString('hex')));
 assert.match(pdf,/\/BaseFont \/Caveat-Regular/);
 assert.match(pdf,/\/BaseFont \/BadScript-Regular/);
 assert.match(pdf,/\/BaseFont \/NothingYouCouldDo/);
 assert.ok(['F3','F5','F6'].every(key=>pdf.includes('BT /'+key+' ')));
 assert.match(pdf,/ W\* n /);
 assert.match(pdf,/0\.12 0\.12 0\.13 RG/);
});
