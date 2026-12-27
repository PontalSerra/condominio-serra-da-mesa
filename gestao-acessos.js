import {inviteLink,registrationPreparationText} from './convite-link.js';

export function accountIds(owner,members=[]){return [...new Set([owner.login_user_id,...members.filter(m=>m.owner_id===owner.id).map(m=>m.user_id)].filter(Boolean))];}
export function accountBadge(owner,members,h){const n=accountIds(owner,members).length;return n?`<span class="pill green">${n} conta${n===1?'':'s'} vinculada${n===1?'':'s'}</span>`:'<span class="pill gray">Sem conta vinculada</span>';}
export function inviteStatus(invite,now=Date.now()){return invite.redeemed_at?'Vínculo concluído':invite.revoked?'Revogado':new Date(invite.expires_at).getTime()<=now?'Expirado':'Aguardando vínculo';}

// Apenas na confirmação de quem convida. O texto compartilhável não recebe o grupo.
function currentRepresentative(owner,group,key){
 if(!owner.id||group?.owner_id!==owner.id||group.can_manage!==true)return 'Indisponível';
 const userId=group[key]===null?owner.login_user_id:group[key];
 if(userId===null)return 'Sem definição';
 if(!userId||!Array.isArray(group.users))return 'Indisponível';
 const person=group.users.find(user=>user.user_id===userId);
 // A consulta pode preencher full_name com o e-mail da conta ainda sem nome.
 const name=person?.full_name?.trim().replace(/\s+/g,' ');
 if(!name||name.includes('@'))return 'Indisponível';
 return group[key]?name:name+' (padrão)';
}

export function inviteSummary({name,owner,lots,label,phone='',invites=[],group}){
 const clean=value=>String(value||'').trim().replace(/\s+/g,' ').toLocaleLowerCase('pt-BR');
 if(!clean(name))throw Error('Informe o nome de quem vai receber o convite.');
 const active=invites.some(item=>inviteStatus(item)==='Aguardando vínculo'&&clean(item.recipient_label)===clean(name));
 const where=lots.length?(lots.length===1?'Lote ':'Lotes ')+lots.join(' / '):'Sem lote vinculado';
 const billing=currentRepresentative(owner,group,'billing_user_id');
 const voting=currentRepresentative(owner,group,'voting_user_id');
 return ['Gerar convite para '+name.trim()+'?',label+(phone?' · '+phone:''),owner.name+' · '+where,
  'Contato de cobrança · '+billing,'Representante para votação · '+voting,
  'Este convite não muda o contato de cobrança nem o representante para votação.',
  [billing,voting].includes('Indisponível')?'Confira os vínculos no cadastro.':'',
  active?'Já há um convite válido com este nome. Gerar outro mantém o anterior válido.':''].filter(Boolean).join('\n');
}
export function representativeSummary(owner,info,fields,lots){
 if(!owner||!info?.can_manage||info.owner_id!==owner.id)throw Error('Confira o cadastro antes de continuar.');
 const person=id=>info.users.find(u=>u.user_id===id)?.full_name||'Vínculo pendente';
 const label=id=>id?person(id):owner.login_user_id?'Padrão · '+person(owner.login_user_id):'Sem representante definido';
 const lines=[];
 for(const [key,role] of [['billing_user_id','Cobrança'],['voting_user_id','Votação']]){
  const before=info[key]||'',after=fields[key];
  if(typeof after!=='string'||after&&!info.users.some(u=>u.user_id===after))throw Error('Confira os dois representantes antes de salvar.');
  if(before!==after)lines.push(role+' — '+label(before)+' → '+label(after));
 }
 if(!lines.length)return '';
 return ['Salvar as alterações de '+owner.name+'?',lots.length?'Lote(s) '+lots.join(' / '):'',...lines,
  'As votações abertas e a responsabilidade financeira permanecem como estão.'].filter(Boolean).join('\n');
}

export function mountInviteWhatsApp(root){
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

export function installationText(url,guide){return `COMO INSTALAR\n• iPhone: abra o endereço no Safari → Compartilhar → Adicionar à Tela de Início → Adicionar. Se aparecer “Abrir como App da Web”, deixe ativado.\n• Android: depois do cadastro, abra o Pontal no Chrome e toque em “Instalar aplicativo”. Se precisar, siga as instruções da própria página.\n\nVocê também pode usar pelo navegador. Instalar e criar conta são etapas diferentes.\nGuia completo: ${guide}\n\nDepois de vincular o convite, entre pelo ícone ou pelo endereço ${url}, usando seu e-mail e sua senha. O convite não é necessário a cada acesso.`;}
export function invitationText(name,label,url,guide,token){
 const link=inviteLink('convite.html',url,token);
 return `PONTAL DA SERRA — CONVITE INDIVIDUAL
Para ${label||name}

${registrationPreparationText()}

Abra o link abaixo e toque em “Criar minha conta”.
${link}

Escolha sua senha, confirme seu e-mail pelo link que receber e siga as etapas do cadastro. O Pontal vai orientar você.

Este convite é só seu e vale por 30 dias para um único cadastro. Guarde esta mensagem até terminar. Não compartilhe o link nem sua senha.`;
}
