import {PONTAL_ADDRESS} from './endereco-pontal.js';
const TOKEN = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;
export function formatCPF(value) {
 const digits=String(value||'').replace(/\D/g,'');
 return /^\d{11}$/.test(digits)?digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/,'$1.$2.$3-$4'):'';
}
export function cardVerificationURL(token,base) {
 if(!TOKEN.test(String(token||'')))throw Error('Código de verificação inválido.');
 const url=new URL('./verificar-carteirinha.html',base);
 url.search='';url.hash=token;
 return url.href;
}
export function verificationToken(hash) {
 const value=String(hash||'').replace(/^#/,'');
 return TOKEN.test(value)?value:null;
}
const date=value=>/^\d{4}-\d{2}-\d{2}$/.test(String(value))?value.split('-').reverse().join('/'):'—';
export function cardAddress(address={}){
 const a=address||{},cep=String(a.cep||'').replace(/\D/g,'').replace(/^(\d{5})(\d{3})$/,'$1-$2');
 return [[a.street,a.number].filter(Boolean).join(', '),a.complement,a.district,[a.city,a.uf].filter(Boolean).join(' / '),cep?'CEP '+cep:''].filter(Boolean).join(' · ');
}
export function memberCardHtml(card,{h,photoURL='',demo=false,qrId='member-card-qrcode'}={}) {
 const lots=[...new Set((card.lots||[]).map(l=>l.number))].sort((a,b)=>a.localeCompare(b,'pt-BR',{numeric:true}));
 const role=card.relationship==='co_owner'||card.relationship==='owner'||card.relationship==='responsible'?'TITULAR':card.kinship?(String(card.kinship).toLocaleLowerCase('pt-BR')==='familiar'?'ASSOCIADO FAMILIAR':'FAMILIAR — '+String(card.kinship).toLocaleUpperCase('pt-BR')):'ASSOCIADO AUTORIZADO';
 const phone=String(card.phone||'').replace(/\D/g,'').replace(/^(\d{2})(\d{4,5})(\d{4})$/,'($1) $2-$3');
 return `<article class="member-card modern-card model2-card" aria-label="Carteirinha digital pessoal">
  <header class="member-card-header model2-header"><div class="model2-brand"><div class="member-card-emblem"><img class="member-card-mark" src="assets/identidade/selo.svg" alt="" width="52" height="52"></div><div class="member-card-brand-group"><small>ASSOCIAÇÃO DOS CONDÔMINOS</small><div class="member-card-brand">Pontal da Serra</div><span>Serra da Mesa · Goiás</span></div></div><div class="model2-title">CARTEIRA DIGITAL DO ASSOCIADO</div>
   <div class="member-card-photo-frame">${photoURL?`<img class="member-card-photo" src="${h(photoURL)}" alt="Sua foto cadastrada" width="105" height="140" referrerpolicy="no-referrer">`:'<div class="member-card-photo member-card-photo-placeholder">Foto indisponível</div>'}<span>${h(role)}</span></div>
   <svg class="model2-wave" viewBox="0 0 1000 80" preserveAspectRatio="none" aria-hidden="true"><path d="M0 6 Q480 100 1000 10 L1000 80 L0 80Z" fill="#123f49"/><path d="M0 6 Q480 100 1000 10" fill="none" stroke="#c8ad6c" stroke-width="6"/></svg></header>
  <div class="member-card-identity">
   <div class="member-card-details"><div class="member-card-name"><small>NOME COMPLETO</small><h2>${h(card.full_name)}</h2>${card.ranch_name?`<p class="member-card-ranch"><small>RANCHO</small> ${h(card.ranch_name)}</p>`:''}</div><div class="member-card-data"><div><small>CPF</small><p class="member-card-cpf">${h(formatCPF(card.cpf))}</p></div><div><small>NASCIMENTO</small><p>${h(date(card.birth_date))}</p></div><div><small>TELEFONE</small><p>${h(phone||'Não informado')}</p></div><div><small>LOTE${lots.length>1?'S':''}</small><p>${lots.map(n=>`<span class="member-card-lot">${h(n)}</span>`).join('<span class="member-card-lot-join">e</span>')}</p></div></div><div class="member-card-address"><small>ENDEREÇO RESIDENCIAL</small><p>${h(cardAddress(card.address)||'Não informado')}</p></div></div>
   <aside class="member-card-verification"><div class="member-card-qr">${demo?'<span>DEMONSTRAÇÃO</span>':`<canvas id="${h(qrId)}" data-member-qr aria-label="QR Code de autenticidade"></canvas><span id="${h(qrId)}-status" class="member-card-qr-status" role="status">Verifique a autenticidade</span>`}</div><span class="member-card-seal">PONTAL<br><b>DA SERRA</b></span></aside>
  </div>
  <footer class="member-card-footer"><div><small>IDENTIFICAÇÃO</small><strong>${h(card.number)}</strong></div><span>Emitida em ${h(date(card.issued_on))}</span><div class="model2-location"><small>PONTAL DA SERRA</small><span>${h(PONTAL_ADDRESS).replace(' · CEP','<br>CEP')}</span></div></footer>
  ${demo?'<p class="member-card-demo">DADOS FICTÍCIOS · SEM VALIDADE CADASTRAL</p>':''}
 </article>`;
}
export function verificationHtml(result,{h}={}) {
 if(result?.valid!==true)return `<section class="card verification-result"><h2>Carteirinha não confirmada</h2><p>${h(result?.message||'Não foi possível confirmar este código.')}</p></section>`;
 return `<section class="card verification-result"><span class="pill green">REGISTRO ATIVO</span><h2>Carteirinha confirmada</h2><p>${h(result.message)}</p><dl><dt>Número da carteirinha</dt><dd>${h(result.number)}</dd><dt>Data de emissão</dt><dd>${h(date(result.issued_on))}</dd></dl><p class="mini muted">Consulta realizada agora. Esta página não divulga CPF, nome, foto ou lotes.</p></section>`;
}
