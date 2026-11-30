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
export function memberCardHtml(card,{h,photoURL='',demo=false,qrId='member-card-qrcode'}={}) {
 const lots=[...new Set((card.lots||[]).map(l=>l.number))].sort((a,b)=>a.localeCompare(b,'pt-BR',{numeric:true}));
 return `<article class="member-card vintage-card" aria-label="Carteirinha digital pessoal">
  <header class="member-card-header"><img class="member-card-mark" src="assets/icon-192.png" alt="" width="48" height="48"><div><div class="member-card-brand">PONTAL DA SERRA</div><div>CARTEIRA DE IDENTIFICAÇÃO</div></div></header>
  <div class="member-card-identity">
   ${photoURL?`<img class="member-card-photo" src="${h(photoURL)}" alt="Sua foto cadastrada" width="90" height="120" referrerpolicy="no-referrer">`:'<div class="member-card-photo member-card-photo-placeholder">Foto indisponível</div>'}
   <div class="member-card-details"><small>NOME COMPLETO</small><h2>${h(card.full_name)}</h2><small>CPF</small><p class="member-card-cpf">${h(formatCPF(card.cpf))}</p><small>LOTE(S) VINCULADO(S)</small><p>${lots.map(n=>`<span class="member-card-lot">${h(n)}</span>`).join('')}</p></div>
  </div>
  <div class="member-card-footer"><div><small>IDENTIFICAÇÃO CADASTRAL</small><strong>${h(card.number)}</strong><span>${({owner:'PROPRIETÁRIO',responsible:'PROPRIETÁRIO',co_owner:'COPROPRIETÁRIO',authorized:'AUTORIZADO',linked:'AUTORIZADO'})[card.relationship]||'AUTORIZADO'}</span><span>Emitida em ${h(date(card.issued_on))}</span></div>
   <div class="member-card-qr">${demo?'<span>DEMONSTRAÇÃO</span>':`<canvas id="${h(qrId)}" data-member-qr aria-label="QR Code de autenticidade"></canvas><span id="${h(qrId)}-status" class="member-card-qr-status" role="status">Verificar autenticidade</span>`}</div>
  </div>
  ${demo?'<p class="member-card-demo">DADOS FICTÍCIOS · SEM VALIDADE CADASTRAL</p>':''}
 </article>`;
}
export function verificationHtml(result,{h}={}) {
 if(result?.valid!==true)return `<section class="card verification-result"><h2>Carteirinha não confirmada</h2><p>${h(result?.message||'Não foi possível confirmar este código.')}</p></section>`;
 return `<section class="card verification-result"><span class="pill green">REGISTRO ATIVO</span><h2>Carteirinha confirmada</h2><p>${h(result.message)}</p><dl><dt>Número da carteirinha</dt><dd>${h(result.number)}</dd><dt>Data de emissão</dt><dd>${h(date(result.issued_on))}</dd></dl><p class="mini muted">Consulta realizada agora. Esta página não divulga CPF, nome, foto ou lotes.</p></section>`;
}
