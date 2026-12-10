import {inviteLink} from './convite-link.js';

export function accountIds(owner,members=[]){return [...new Set([owner.login_user_id,...members.filter(m=>m.owner_id===owner.id).map(m=>m.user_id)].filter(Boolean))];}
export function accountBadge(owner,members,h){const n=accountIds(owner,members).length;return n?`<span class="pill green">${n} conta${n===1?'':'s'} vinculada${n===1?'':'s'}</span>`:'<span class="pill gray">Sem conta vinculada</span>';}
export function inviteStatus(invite,now=Date.now()){return invite.redeemed_at?'Vínculo concluído':invite.revoked?'Revogado':new Date(invite.expires_at).getTime()<=now?'Expirado':'Aguardando vínculo';}

export function mountInviteWhatsApp(root){
 const generate=root.querySelector('[data-action="accessinvite"]');
 if(generate)generate.textContent='Convidar pelo WhatsApp';
 const invitation=root.querySelector('textarea.invite-copy[readonly]');
 const copy=root.querySelector('[data-action="copy"]');
 if(!invitation?.value||!copy||root.querySelector('[data-invite-whatsapp]'))return;
 const share=document.createElement('a');
 share.className='btn primary';
 share.dataset.inviteWhatsapp='';
 share.target='_blank';
 share.rel='noopener noreferrer';
 share.href='https://wa.me/?text='+encodeURIComponent(invitation.value);
 share.textContent='Abrir WhatsApp';
 const actions=document.createElement('div');
 actions.className='actions';
 copy.before(actions);
 copy.classList.replace('primary','outline');
 actions.append(share,copy);
}

const householdInviteKinds={
 co_owner:{label:'Coproprietário',description:'Para quem também é dono do lote, inclusive se for parente.',relationship:'co_owner'},
 family:{label:'Familiar do titular',description:'Para parentes que entram pelo vínculo familiar.',relationship:'authorized'},
 authorized:{label:'Pessoa autorizada',description:'Para outros convidados com acesso concedido pelo titular.',relationship:'authorized'},
};

export function householdInviteLabel(kind){
 return Object.hasOwn(householdInviteKinds,kind)?householdInviteKinds[kind].label:'';
}

export function householdInviteRelationship(kind,kinship=''){
 const label=householdInviteLabel(kind);
 if(!label)throw Error('Selecione o vínculo da pessoa com o lote.');
 const relative=kind==='family'?kinship.trim():'';
 if(kind==='family'&&!relative)throw Error('Informe o parentesco com o titular.');
 return {label,relationship:householdInviteKinds[kind].relationship,kinship:relative};
}

export function householdInviteFields(){
 const kinds=Object.entries(householdInviteKinds).map(([kind,{label,description}])=>`
  <label class="invite-kind"><input type="radio" name="relationship" value="${kind}" required>
   <span><strong>${label}</strong><small>${description}</small></span></label>`).join('');
 const relatives=['Sobrinha','Sobrinho','Filha','Filho','Esposa','Esposo','Companheira','Companheiro','Mãe','Pai','Irmã','Irmão','Neta','Neto','Avó','Avô','Tia','Tio'];
 return `<fieldset class="profile-photo invite-kinds"><legend>Qual é o vínculo da pessoa com o lote?</legend>${kinds}</fieldset>
  <div class="field" id="invite-kinship-field" hidden><label for="invite-kinship">Parentesco com o titular</label>
   <input id="invite-kinship" name="kinship" list="invite-kinship-options" placeholder="Ex.: sobrinha, filho, esposa" maxlength="50" disabled>
   <datalist id="invite-kinship-options">${relatives.map(k=>`<option value="${k}">`).join('')}</datalist></div>`;
}

export function installationText(url,guide){return `COMO INSTALAR\n• iPhone: abra o endereço no Safari → Compartilhar → Adicionar à Tela de Início → Adicionar. Se aparecer “Abrir como App da Web”, deixe ativado.\n• Android: abra a página do convite no Chrome e toque em “Instalar aplicativo”. Se precisar, siga as instruções da própria página.\n\nVocê também pode usar pelo navegador. Instalar e criar conta são etapas diferentes.\nGuia completo: ${guide}\n\nDepois de vincular o convite, entre pelo ícone ou pelo endereço ${url}, usando seu e-mail e sua senha. O convite não é necessário a cada acesso.`;}
export function invitationText(name,label,url,guide,token){return `PONTAL DA SERRA — CONVITE INDIVIDUAL\nPara: ${label||name}\nCadastro financeiro: ${name}\n\n1. Abra ${inviteLink('convite.html',url,token)} e toque em “Instalar aplicativo”. O celular solicitará a confirmação, quando esse recurso estiver disponível.\n2. Toque em “Criar minha conta”. O código já está preenchido. Informe seu e-mail e crie uma senha com pelo menos 12 caracteres.\n3. Confirme o e-mail recebido. Volte ao link individual, toque em “Já tenho conta” e entre. Se aparecer “Vincular meu acesso”, toque em “Vincular meus dados”.\n\nCódigo individual: ${token}\nVálido por 30 dias, para uma utilização. Entregue somente à pessoa indicada. Cada familiar usa conta e convite próprios.\n\n${installationText(url,guide)}`;}
