import {registryStatus,sign,totals} from './mapa-cadastro.js';
import {accountIds,inviteStatus} from './gestao-acessos.js';
import {matchesRecipient} from './experiencia.js';

import {formatCPF} from './carteirinha.js';

export function phoneText(value){
 const raw=String(value||'').trim(),digits=raw.replace(/\D/g,'').replace(/^55(?=\d{10,11}$)/,'');
 return /^\d{10,11}$/.test(digits)?digits.replace(/^(\d{2})(\d{4,5})(\d{4})$/,'($1) $2-$3'):raw;
}
export function personalFields(profile,{h,fmtDate}){
 const field=(label,value)=>`<div><dt>${label}</dt><dd>${h(value||'Não informado')}</dd></div>`;
 const a=profile.address||{};
 const street=[a.street,a.number,a.complement].filter(Boolean).join(', ');
 const area=[a.district,[a.city,a.uf].filter(Boolean).join(' / ')].filter(Boolean).join(' · ');
 const zip=String(a.cep||'').replace(/^(\d{5})(\d{3})$/,'$1-$2');
 return `<dl class="personal-fields">
  ${field('CPF',formatCPF(profile.cpf)||profile.cpf)}
  ${field('Data de nascimento',profile.birth_date&&fmtDate(profile.birth_date))}
  ${field('Telefone',phoneText(profile.phone))}
  ${field('Endereço',typeof a==='string'?a:[street,area,zip&&'CEP '+zip].filter(Boolean).join('\n'))}
 </dl>`;
}

// Consulta apenas a conta aberta, com verificação de vínculo no servidor.
export function mountPersonFields(file,{load,valid,h,fmtDate}){
 for(const panel of file.querySelectorAll('.file-person[data-account]')){
  const host=panel.querySelector('.person-fields-host');
  let sequence=0;
  panel.ontoggle=async()=>{
   const turn=++sequence;
   host.replaceChildren();
   if(!panel.open||!valid())return;
   const active=()=>panel.open&&sequence===turn&&valid();
   host.textContent='Consultando dados pessoais…';
   try{
    const profile=await load(file.dataset.owner,panel.dataset.account);
    if(!active())return;
    host.innerHTML=personalFields(profile||{},{h,fmtDate})+(profile?.full_name?'':'<p>Esta pessoa ainda precisa concluir o cadastro.</p>');
   }catch{
    if(!active())return;
    host.textContent='Não foi possível consultar os dados. Feche e abra o nome para tentar novamente.';
   }
  };
 }
}

export const searchable=value=>String(value||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLocaleLowerCase('pt-BR').trim();
export const registryName=value=>String(value||'').trim().toLocaleUpperCase('pt-BR');
const current=t=>['current','post'].includes(t.state);
// O titular mantém a referência do cadastro mesmo com coproprietários. Cada outra pessoa mantém seu nome.
export function referenceName(owner,userId,fullName){
 if(userId && owner.login_user_id===userId && owner.name?.trim())return owner.name.trim();
 return fullName || owner.name;
}

// Um contato antigo pode ter ficado sem vínculo após o aceite do convite.
// Apenas a apresentação muda. Contas distintas e casos ambíguos ficam visíveis.
function matchesAccount(contact,users,ids){
 if(contact.user_id)return ids.includes(contact.user_id);
 if(contact.relationship!=='co_owner')return false;
 const phone=phoneText(contact.phone),name=registryName(contact.full_name).replace(/\s+/g,' ');
 if(!name||!/^\(\d{2}\) \d{4,5}-\d{4}$/.test(phone))return false;
 const matches=users.filter(u=>ids.includes(u.user_id)&&u.relationship===contact.relationship&&
  phoneText(u.phone)===phone&&registryName(u.full_name).replace(/\s+/g,' ')===name);
 return matches.length===1;
}

export function household(o,ctx){
 const {store,ownerships,accessOverview,portraitProfiles,directory,ownLots}=ctx;
 const group=ownerships.find(g=>g.owner_id===o.id);
 const overview=accessOverview.find(a=>a.owner_id===o.id);
 const positions=directory?.positions||[];
 const lots=ownLots(o.id);
 const peers=[];
 for(const access of store.lot_access||[]){
  const lot=store.lots.find(l=>l.id===access.lot_id);
  if(!lot||![lot.owner_id,access.owner_id].includes(o.id))continue;
  const other=store.owners.find(x=>x.id===(o.id===lot.owner_id?access.owner_id:lot.owner_id));
  if(other&&other.id!==o.id)peers.push({other,lot});
 }
 const ids=accountIds(o,store.owner_members);
 const people=ids.map(id=>{
  const u=group?.users?.find(p=>p.user_id===id);
  const a=overview?.users?.find(p=>p.user_id===id);
  const m=store.owner_members.find(p=>p.owner_id===o.id&&p.user_id===id);
  const profile=portraitProfiles.find(p=>p.user_id===id);
  const contact=group?.contacts?.find(p=>p.user_id===id);
  const primary=id===o.login_user_id;
  const owner=primary||[u,m,contact].some(p=>p?.relationship==='co_owner');
  const fullName=registryName(profile?.full_name||u?.full_name||contact?.full_name||a?.name);
  const name=registryName(primary?referenceName(o,id,fullName):fullName)||'Conta vinculada';
  return {id,name,fullName,primary,owner,kinship:u?.kinship||m?.kinship||contact?.kinship,account:a,member:!!m,
   roles:positions.filter(t=>t.user_id===id)};
 });
 if(!o.login_user_id)people.push({owner:true,primary:true,name:registryName(o.name),roles:[]});
 for(const contact of group?.contacts||[]){
  if(matchesAccount(contact,group.users||[],ids))continue;
  people.push({name:registryName(contact.full_name)||'Contato',owner:contact.relationship==='co_owner',kinship:contact.kinship,pending:true,contactPhone:contact.phone,roles:[]});
 }
 if(ctx.mapRegistry)for(const p of people)p.registration=registryStatus(p,{overview},ctx);
 const owners=people.filter(p=>p.owner).sort((a,b)=>Number(!!b.primary)-Number(!!a.primary)||a.name.localeCompare(b.name,'pt-BR'));
 const linked=people.filter(p=>!p.owner);
 const numbers=[...new Set(lots.map(l=>l.number))];
 const offices=people.flatMap(p=>p.roles.filter(current).map(t=>({name:p.name,title:t.title,owner:p.owner})));
 return {o,group,overview,people,owners,linked,peers,lots,numbers,offices};
}

// O número do lote é pesquisado separadamente. Ex.: 4 não encontra 14 nem 24.
// Usa a mesma interpretação de "9 A", "9-A" e "lote 9" adotada nos avisos.
export function matchesPerson({finder='',lots=''},query){
 return matchesRecipient({name:finder,lots:lots.split('|')},searchable(query).replace(/\s+/g,' '));
}

function accessLots({o,lots,peers}){
 const direct=new Set(lots.map(l=>l.id));
 return peers.filter(({lot})=>lot.owner_id!==o.id&&!direct.has(lot.id)).map(({lot})=>lot);
}

export function personList(groups,{h,directory,registryPhoto,mapRegistry}){
 const nodes=groups.map(g=>{
  const {o,people,owners,linked,numbers}=g;
  // Acesso para consulta não transforma o vizinho em titular na busca por lote.
  const access=accessLots(g).map(l=>l.number);
  const fields=[o.name,...numbers.map(n=>'lote '+n),...people.flatMap(p=>[p.name,p.fullName,p.kinship,...p.roles.map(r=>r.title)].filter(Boolean))];
  const names=owners.map(p=>`<strong>${h(p.name)}</strong>${sign(p.registration)}`+
   p.roles.filter(current).map(r=>`<small class="registry-post">${h(r.title)}</small>`).join('')).join('');
  const photo=registryPhoto?.(o.login_user_id);
  return `<li data-finder="${h(searchable(fields.join(' ')).replace(/\s+/g,' '))}" data-lots="${h(numbers.join('|'))}"><button type="button" class="registry-row" data-action="members" data-id="${h(o.id)}">
    <span class="registry-lot">${numbers.length?(numbers.length>1?'Lotes':'Lote'):access.length?'Acesso':'Sem lote'}<b>${h((numbers.length?numbers:access).join(', '))}</b></span>
    <span class="registry-names">${names}
    ${linked.map(p=>`<small>${h([p.name,p.kinship||'Pessoa autorizada',...p.roles.filter(current).map(r=>r.title)].join(' · '))}${sign(p.registration)}</small>`).join('')}
    ${access.length&&numbers.length?`<small>Também tem acesso · ${h(access.join(', '))}</small>`:''}
    ${o.active===false?'<small>Inativo</small>':''}</span>${photo||'<span aria-hidden="true">›</span>'}</button></li>`;
 });
 const seen=new Set(groups.flatMap(g=>g.people.map(p=>p.id)));
 for(const t of directory?.positions||[]){
  if(seen.has(t.user_id))continue;
  seen.add(t.user_id);
  const roles=directory.positions.filter(r=>r.user_id===t.user_id);
  nodes.push(`<li data-finder="${h(searchable([t.name,...roles.map(r=>r.title)].join(' ')))}"><details><summary>${h(registryName(t.name)||'Conta sem vínculo atual')} · ${h(roles.find(current)?.title||'Histórico da gestão')}</summary>${rolesHtml(roles,h)}</details></li>`);
 }
 return `<label class="field">Buscar pessoa, lote ou cargo<input type="search" id="person-search" autocomplete="off" placeholder="Nome, parentesco, lote ou cargo"></label>
 ${mapRegistry?totals(groups.filter(g=>g.o.active!==false).flatMap(g=>g.people)):""}
 <ul class="registry-list">${nodes.join('')}</ul><p role="status" id="person-empty" ${nodes.length?'hidden':''}>Nenhum cadastro encontrado.</p>`;
}
function rolesHtml(roles,h){
 const date=d=>d?.split('-').reverse().join('/');
 return roles.map(t=>{
  const info=t.state==='post'?'Cargo atual · registro de '+date(t.start):t.state==='changed'?'Registro anterior alterado em '+date(t.end)+' · não comprova exercício':t.state==='initial'?'Composição inicial · registro de '+date(t.start):
   ({past:'Mandato encerrado',future:'Mandato futuro',current:'Mandato atual'})[t.state]+' · '+date(t.start)+' a '+date(t.end);
  return `<p><strong>${h(t.title)}</strong><small>${h(info)}</small></p>`;
 }).join('');
}

export function personFile(g,ctx,ruleDetails){
 const {o,group,owners,linked,people,lots,peers,overview}=g;
 const {h,brl,fmtDate,feeDue,balance,directory,demo,ready}=ctx;
 const id=h(o.id);
 const action=(a,label,key=o.id,style='outline')=>`<button type="button" class="btn ${style}" data-action="${a}" data-id="${h(key)}" data-owner="${id}">${h(label)}</button>`;
 const lotLink=(l,access=false)=>{
  const built=l.built===true?'Construído':l.built===false?'Vazio':'Construção a conferir';
  const caption=access?'Acesso · cobrança em outra ficha':l.independent?'Casa independente · '+built:built;
  return `<button type="button" class="btn light file-lot" data-action="cadastro-lote" data-id="${h(l.id)}" data-owner="${id}">
   <span><strong>Lote ${h(l.number)}</strong><small>${caption}</small></span><span aria-hidden="true">›</span></button>`;
 };
 const lotLinks=[...lots.map(l=>lotLink(l)),...accessLots(g).map(l=>lotLink(l,true))].join('');
 // Uma conta pode ter papéis diferentes em outros cadastros. O atalho nunca une cobranças.
 const otherFiles=p=>{
  if(!p.id||!ctx.store?.owners)return '';
  const entries=ctx.store.owners.filter(other=>other.id!==o.id&&accountIds(other,ctx.store.owner_members).includes(p.id));
  if(!entries.length)return '';
  return '<h4>Outros vínculos desta pessoa</h4>'+entries.map(other=>{
   const linkedLots=ctx.ownLots(other.id).map(l=>l.number);
   return `<button type="button" class="file-peer" data-action="members" data-id="${h(other.id)}"><strong>${h(registryName(other.name))}</strong><small>${linkedLots.length?'Lote(s) '+h(linkedLots.join(', '))+' · ':''}Abrir ficha</small></button>`;
  }).join('');
 };
 const person=p=>{
  const a=p.account;
  const controls=p.id?`<div class="file-buttons">
   ${!demo?action('profiledata','Dados, edição e histórico',p.id):''}
   ${!demo&&!o.login_user_id&&a?.confirmed?action('setprimary','Definir como responsável',p.id):''}
   ${a&&!a.is_admin&&p.member&&!p.primary?action('removemember','Retirar vínculo',p.id,'red'):''}</div>`:'';
  const relationship=p.owner?(owners.length+peers.length>1?'Coproprietário':'Proprietário'):p.kinship?'Familiar · '+p.kinship:'Pessoa autorizada';
  const account=p.id&&!demo?` data-account="${h(p.id)}"`:'';
  const installed=account?ctx.iconStatus?.(p.id):null;
  const icon=typeof installed==='boolean'?'<small>'+(installed?'Uso pelo ícone confirmado':'Uso pelo ícone ainda não confirmado')+'</small>':'';
  const phone=p.primary?o.whatsapp:p.contactPhone;
  const details=account?'<div class="person-fields-host" aria-live="polite"></div>':`
   ${phone?`<p>${p.primary?'WhatsApp do cadastro financeiro':'Telefone informado'} <strong>${h(phoneText(phone))}</strong></p>`:''}
   <p>${demo?'Dados pessoais disponíveis apenas na conta real.':'CPF, nascimento, telefone e endereço ficam disponíveis quando a pessoa concluir o cadastro.'}</p>`;
  return `<details class="file-person"${account}><summary><strong>${h(p.name)}</strong><small>${h([relationship,...p.roles.filter(current).map(t=>t.title)].join(' · '))}${p.id?'':' · Sem conta vinculada'}</small></summary>
   ${p.id?`<div class="file-access">${ctx.userPortrait(p.id)}<div>${a?.email?'E-mail · '+h(a.email):'E-mail indisponível'}<small>${a?.confirmed?'E-mail confirmado':'Confirmação pendente ou indisponível'}</small>${a?.is_admin?'<small>Acesso administrativo</small>':''}${icon}</div></div>`:''}
   ${p.fullName&&p.fullName!==p.name?`<p>Nome completo · ${h(p.fullName)}</p>`:''}
   ${details}${controls}${otherFiles(p)}${p.roles.length?`<h4>Cargos e histórico</h4>${rolesHtml(p.roles,h)}`:''}</details>`;
 };
 const representative=type=>{
  const key=group?.[type+'_user_id']||o[type+'_contact_user_id']||o.login_user_id;
  return key?people.find(p=>p.id===key)?.name||'Conferir vínculo':'Sem conta definida';
 };
 const line=(label,value)=>`<div><dt>${label}</dt><dd>${h(value)}</dd></div>`;
 const pref=directory?.choices?.find(c=>c.owner===o.id&&c.user===(group?.billing_user_id||o.billing_contact_user_id||o.login_user_id));
 const state=!directory?'Consulta indisponível':!pref?'Sem contato habilitado para avisos':pref.state==='yes'?'Recebimento autorizado':pref.state==='ask'?'Aguardando escolha':'Sem autorização';
 const invites=overview?.invites||[];
 const history=invites.map(i=>`<div class="file-invite"><strong>${h(i.recipient_label||'Convite sem nome')}</strong>
  <small>${h(inviteStatus(i))} · validade até ${h(fmtDate(i.expires_at))}</small>
  ${inviteStatus(i)==='Aguardando vínculo'?action('revokeinvite','Revogar convite',i.id,'red'):''}</div>`).join('');
 return `<div class="person-file" data-owner="${id}">
  <h3>${owners.length+peers.length>1?'Proprietários':'Proprietário'}</h3>
  <p class="person-hint">Toque no nome para consultar os dados pessoais.</p>
  ${owners.map(person).join('')}
  ${!o.login_user_id&&people.some(p=>p.id)?'<p class="note">Conta responsável ainda não definida. Abra o nome de uma pessoa com e-mail confirmado para fazer a escolha.</p>':''}
  ${peers.map(({other,lot})=>`<button type="button" class="file-peer" data-action="members" data-id="${h(other.id)}"><strong>${h(registryName(other.name))}</strong><small>Lote ${h(lot.number)} · ${lot.owner_id===o.id?'Coproprietário com acesso':'Cobrança na outra ficha'} · Abrir ficha</small></button>`).join('')}
  ${linked.length?`<h3>Familiares e pessoas autorizadas</h3>${linked.map(person).join('')}`:''}
  <h3>Lotes vinculados</h3>
  ${lotLinks?`<div class="file-lots">${lotLinks}</div>`:'<p>Nenhum lote vinculado.</p>'}
  <div class="file-buttons">${action('cadastro-extrato','Faturas, pagamentos e consumo',o.id,'primary')}${o.active!==false?action('accessinvite','Gerar convite'):''}${action('owneredit','Editar cadastro financeiro')}</div>
  <details><summary>Acessos e convites</summary>
   <p>Toque no nome da pessoa para consultar a conta e os dados cadastrais.</p>
   ${history||'<p>Nenhum convite nesta consulta.</p>'}
   ${action('refreshaccess','Atualizar acessos')}
   <details><summary>Vínculo técnico por identificador</summary><form id="member-form"><input type="hidden" name="owner_id" value="${id}"><label class="field">UID do usuário adicional<input name="user_id" required></label><button class="btn light" type="submit">Autorizar este usuário</button></form></details>
  </details>
  <details><summary>Cobrança e votação</summary>
   <dl>${line('Contato de cobrança',representative('billing'))}${line('Representante para votação',representative('voting'))}</dl>
   ${group?.can_manage&&ready&&group.users?.length?action('ownroles','Escolher representantes'):'<p>É preciso ter uma conta confirmada neste cadastro.</p>'}
  </details>
  <details><summary>Avisos pelo WhatsApp</summary><p>${h(representative('billing'))}</p>
   <strong>${state}</strong>${pref?.review?'<p>Avisos em pausa para conferência.</p>':''}
   ${directory?.paused?'<p>Envios automáticos desligados.</p>':''}
   <p>O contato de cobrança pode aceitar ou cancelar os avisos em Faturas, na própria conta.</p></details>
  <details><summary>Regras de cobrança</summary>
   <dl>${line('Cadastro financeiro',registryName(o.name))}${line('WhatsApp cadastrado',o.whatsapp||'Não informado')}${line('Taxa mensal',brl(feeDue(o)))}${line(balance(o.id)<0?'Crédito disponível':'Saldo histórico',brl(Math.abs(balance(o.id))))}</dl>
   ${action('allocationrule','Editar regras de cobrança')}${ruleDetails}</details>
  <details><summary>Lotes e copropriedade</summary>${lots.map(l=>`<p><strong>Lote ${h(l.number)}</strong>${l.independent?' · Casa independente':''}</p><div class="file-buttons">${l.independent?'':action('lotedit','Editar lote',l.id)}${action('lotaccess','Coproprietários',l.id)}${action('financiallink','Casa independente',l.id)}</div>`).join('')||'<p>Sem lote de cobrança.</p>'}</details>
  </div>`;
}
