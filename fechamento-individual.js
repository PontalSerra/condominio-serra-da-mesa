import {competenceText} from './cobrancas-individuais.js';
import {monthlyPhoneHtml} from './fechamento-celular.js';
import {makeReportPdf} from './report-pdf.js';

export function mountMemberClosing(app, getClient, {supabaseUrl,supabaseAnonKey}, ui) {
 const form=app.querySelector('#member-reports-mount');
 if(!form||!supabaseUrl||!supabaseAnonKey||app.querySelector('[data-member-closing]'))return;
 const button=document.createElement('button');
 button.type='button';
 button.className='btn sm outline member-closing-button';
 button.dataset.memberClosing='';
 button.textContent='Fechamento dos lotes';
 button.disabled=true;
 form.append(button);
 async function checkRelease(){
  try{
   const {data,error}=await (await getClient()).rpc('pontal_monthly_closing_is_released');
   if(error)throw error;
   if(data===true)button.disabled=false;
   else button.textContent='Fechamento dos lotes · aguardando liberação';
  }catch{
   button.textContent='Fechamento dos lotes · indisponível';
  }
 }
 checkRelease();
 button.addEventListener('click',()=>{
  const dialog=document.createElement('dialog');
  dialog.className='modal closing-phone-member';
  dialog.setAttribute('aria-labelledby','member-closing-title');
  dialog.innerHTML=`<header><h2 id="member-closing-title">Fechamento dos lotes</h2><form method="dialog"><button class="close" aria-label="Fechar">×</button></form></header>
   <div class="closing-member-controls" hidden><label for="member-closing-period">Competência</label><select id="member-closing-period"></select><button type="button" class="btn sm outline">Atualizar</button></div>
   <div class="closing-member-content" aria-live="polite"></div>`;
  app.append(dialog);
  dialog.showModal();
  const controls=dialog.querySelector('.closing-member-controls');
  const period=controls.querySelector('select');
  const update=controls.querySelector('button');
  const output=dialog.querySelector('.closing-member-content');
  let request,generatedLink=null;
  dialog.addEventListener('close',()=>{request?.abort();if(generatedLink)URL.revokeObjectURL(generatedLink);dialog.remove();},{once:true});

  async function load(){
   request?.abort();
   const active=new AbortController();
   request=active;
   output.textContent='Consultando os pagamentos…';
   try{
    const client=await getClient();
    const {data,error}=await client.auth.getSession();
    if(error||!data.session?.access_token)throw Error('Entre novamente no Pontal para consultar.');
    const response=await fetch(supabaseUrl+'/functions/v1/monthly-closing',{
     method:'POST',signal:active.signal,cache:'no-store',
     headers:{Authorization:'Bearer '+data.session.access_token,apikey:supabaseAnonKey,'Content-Type':'application/json'},
     body:JSON.stringify({period:period.value||null}),
    });
    if(response.status===423){
     button.disabled=true;
     button.textContent='Fechamento dos lotes · aguardando liberação';
     controls.hidden=true;
     output.textContent='Fechamento dos lotes aguardando liberação.';
     return;
    }
    if(!response.ok)throw Error('Não foi possível consultar o fechamento. Toque em Atualizar para tentar novamente.');
    const {periods,report}=await response.json();
    if(active.signal.aborted||!dialog.open||!dialog.isConnected)return;
    period.replaceChildren(...periods.map(value=>new Option(competenceText(value)||value,value,false,value===report?.period)));
    controls.hidden=periods.length===0;
    if(report){
     const expected=['Lote','Energia','Água','Condomínio','Rateios','Total','Situação'];
     if(!expected.every((label,index)=>report.headers?.[index]===label)||report.headers.length!==expected.length)throw Error('O relatório público não está anonimizado. Solicite revisão à administração.');
     output.innerHTML=monthlyPhoneHtml(report,ui)+'<div class="actions no-print"><button class="btn primary" type="button" data-member-pdf>Gerar PDF para salvar no celular</button></div>';
     output.querySelector('[data-member-pdf]').addEventListener('click',event=>{
      if(generatedLink)URL.revokeObjectURL(generatedLink);
      const pdf=new Blob([makeReportPdf(report)],{type:'application/pdf'});
      generatedLink=URL.createObjectURL(pdf);
      const link=document.createElement('a');link.href=generatedLink;link.target='_blank';link.rel='noopener';link.className='btn outline';link.textContent='Abrir PDF · salvar ou compartilhar';
      event.currentTarget.replaceWith(link);
     });
    }else output.innerHTML='<p>Nenhum fechamento disponível.</p>';
   }catch(error){
    if(active.signal.aborted||!dialog.isConnected)return;
    controls.hidden=false;
    output.textContent=error.message;
   }
  }
  period.addEventListener('change',load);
  update.addEventListener('click',load);
  load();
 });
}
