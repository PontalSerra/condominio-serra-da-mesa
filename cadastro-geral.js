import {formatCPF} from './carteirinha.js';
import {accountIds} from './gestao-acessos.js';
import {compareLots, comparePeople} from './ordenacao.js';

const relationshipLabels = {
  owner: 'Titular',
  co_owner: 'Coproprietário',
  authorized: 'Pessoa autorizada'
};
const relationshipLabel = link => link.relationship === 'authorized' && link.kinship ? 'Familiar' : relationshipLabels[link.relationship];

export function directoryPeople({owners, members, ownerships, access, portraits, lotsFor}) {
  const byAccount = new Map();
  const people = [];
  const ownershipById = new Map(ownerships.map(row => [row.owner_id, row]));
  const accessById = new Map(access.map(row => [row.owner_id, row]));
  const portraitById = new Map(portraits.map(row => [row.user_id, row]));

  for (const owner of owners) {
    const info = ownershipById.get(owner.id);
    const ids = new Set([...accountIds(owner, members), ...(accessById.get(owner.id)?.users || []).map(user => user.user_id)]);
    const linkedAccounts = new Map((accessById.get(owner.id)?.users || []).map(user => [user.user_id, user]));
    const linkedProfiles = new Map((info?.users || []).map(user => [user.user_id, user]));
    const lots = lotsFor(owner.id);
    const contacts = info?.contacts || [];
    const link = {owner, lots, hasCoowners: info?.has_coowners};

    if (!owner.login_user_id) people.push({id: 'owner-' + owner.id, name: owner.name, phone: owner.whatsapp,
      links: [{...link, relationship: 'owner', contacts}]});

    for (const userId of ids) {
      const account = linkedAccounts.get(userId);
      const summary = linkedProfiles.get(userId);
      const portrait = portraitById.get(userId);
      const primary = owner.login_user_id === userId;
      const member = members.find(row => row.owner_id === owner.id && row.user_id === userId);
      const relationship = summary?.relationship || (member?.relationship === 'co_owner' ? 'co_owner' : primary ? 'owner' : 'authorized');
      const name = portrait?.full_name || summary?.full_name || account?.name || (primary ? owner.name : 'Conta vinculada');
      const person = byAccount.get(userId) || {id: 'user-' + userId, userId, name, email: account?.email, links: []};
      const contact = contacts.find(row => row.user_id === userId);
      person.links.push({...link, relationship, primary, contact, contacts: primary ? contacts : [],
        kinship: member?.kinship || summary?.kinship || contact?.kinship,
        billing: userId === (owner.billing_contact_user_id || owner.login_user_id),
        voting: userId === (owner.voting_contact_user_id || owner.login_user_id)});
      byAccount.set(userId, person);
    }

    for (const [index, contact] of contacts.entries()) {
      if (ids.has(contact.user_id)) continue;
      people.push({id: 'contact-' + owner.id + '-' + index, name: contact.full_name, phone: contact.phone,
        links: [{...link, relationship: contact.relationship, kinship: contact.kinship}]});
    }
  }

  return [...people, ...byAccount.values()].map(person => ({
    ...person,
    lots: [...new Set(person.links.flatMap(link => link.lots))].sort(compareLots)
  })).sort(comparePeople);
}

export function directoryRows(people, query, h) {
  const normalize = value => String(value).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR').trim();
  const search = normalize(query);
  const lotSearch = /^(?:lote\s+)?(\d+\s*-?\s*[a-z]?)$/.exec(search);
  const matches = people.filter(person => !search || (lotSearch
    ? person.lots.some(lot => normalize(lot).replace(/[\s-]/g, '') === lotSearch[1].replace(/[\s-]/g, ''))
    : [person.name, ...person.links.map(link => link.owner.name)].some(value => normalize(value).includes(search))));
  return matches.map(person => {
    const relationships = [...new Set(person.links.map(relationshipLabel).filter(Boolean))];
    const note = person.links.every(link => link.owner.active === false) ? 'Cadastro inativo' :
      person.id.startsWith('owner-') ? 'Cadastro do lote sem titular vinculado' : !person.userId ? 'Contato sem conta vinculada' : '';
    return `<tr><td><strong>${h(person.name)}</strong>${note ? `<small>${note}</small>` : ''}</td>
      <td>${h(person.lots.join(', ') || '—')}</td><td>${h(relationships.join(' / '))}</td>
      <td><button class="btn sm outline" data-action="directoryprofile" data-id="${h(person.id)}" aria-label="Ver ficha de ${h(person.name)}">Ver ficha</button></td></tr>`;
  }).join('') || '<tr><td colspan="4" class="empty">Nenhum cadastro encontrado.</td></tr>';
}

const profileLabels = {
  full_name: 'Nome completo', cpf: 'CPF', phone: 'Telefone', birth_date: 'Data de nascimento',
  address: 'Endereço residencial', cep: 'CEP', street: 'Logradouro', number: 'Número',
  complement: 'Complemento', district: 'Bairro', city: 'Cidade', uf: 'UF', updated_at: 'Última atualização'
};
const addressKeys = ['cep', 'street', 'number', 'complement', 'district', 'city', 'uf'];

export function directoryProfileHtml(person, profile, photo, {h, fmtDate}) {
  const field = (key, value) => {
    const label = Object.hasOwn(profileLabels, key) ? profileLabels[key] :
      key.replaceAll('_', ' ').replace(/^./u, char => char.toLocaleUpperCase('pt-BR'));
    return `<div><dt>${h(label)}</dt><dd>${format(value, key)}</dd></div>`;
  };
  const format = (value, key) => {
    if (value === null || value === undefined || value === '') return 'Não informado';
    if (key === 'birth_date' || key === 'updated_at') return h(fmtDate(value));
    if (key === 'cpf') return h(formatCPF(value) || value);
    if (key === 'cep') return h(String(value).replace(/^(\d{5})(\d{3})$/, '$1-$2'));
    if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
    if (Array.isArray(value)) return value.length ? `<ul>${value.map(item => `<li>${format(item)}</li>`).join('')}</ul>` : 'Não informado';
    if (typeof value === 'object') {
      const keys = Object.keys(value);
      return keys.length ? `<dl class="directory-fields">${keys.map(child => field(child, value[child])).join('')}</dl>` : 'Não informado';
    }
    return h(value);
  };
  const {full_name, cpf, phone, birth_date, address, updated_at, photo_path, user_id, ...additional} = profile;
  const hasProfile = !!full_name;
  const addressFields = Object.fromEntries(addressKeys.map(key => [key, address?.[key]]));
  return `<article class="directory-profile">
    ${photo ? `<img class="profile-portrait" src="${h(photo)}" alt="Foto 3×4 do cadastro" width="120" height="160" referrerpolicy="no-referrer">` :
      `<p class="mini muted">${photo_path ? 'Foto indisponível no momento.' : 'Foto ainda não cadastrada.'}</p>`}
    ${hasProfile ? '' : '<p class="note">Esta pessoa ainda não preencheu o cadastro pessoal.</p>'}
    <dl class="directory-fields">${field('full_name', full_name || person.name)}${field('cpf', cpf)}
      ${field('phone', phone || person.phone)}${field('E-mail da conta', person.email)}
      ${field('birth_date', birth_date)}${field('updated_at', updated_at)}</dl>
    <h3>Endereço residencial</h3>
    <dl class="directory-fields">${Object.entries({...addressFields, ...address}).map(([key, value]) => field(key, value)).join('')}</dl>
    ${Object.keys(additional).length ? `<h3>Outros dados pessoais</h3><dl class="directory-fields">${Object.entries(additional).map(([key, value]) => field(key, value)).join('')}</dl>` : ''}
    <h3>Vínculos e lotes</h3>
    ${person.links.map(link => {
      const {owner, lots, hasCoowners, primary, contact, contacts, kinship, billing, voting} = link;
      return `<dl class="directory-fields">
      ${field('Cadastro do lote', owner.name)}${field('Lotes', [...lots].sort(compareLots).join(', '))}
      ${field('Vínculo', relationshipLabel(link))}${kinship ? field('Parentesco', kinship) : ''}
      ${field('Situação do cadastro', owner.active === false ? 'Inativo' : 'Ativo')}
      ${owner.whatsapp ? field('WhatsApp no cadastro do lote', owner.whatsapp) : ''}
      ${contact?.phone ? field('Telefone informado no vínculo', contact.phone) : ''}
      ${typeof hasCoowners === 'boolean' ? field('Tem coproprietário', hasCoowners) : ''}
      ${primary ? field('Conta principal', true) : ''}${billing ? field('Contato para cobrança', true) : ''}${voting ? field('Representante para votação', true) : ''}
      ${contacts?.length ? field('Pessoas informadas neste cadastro', contacts.map(row => ({
        full_name: row.full_name, phone: row.phone, Vínculo: relationshipLabel(row), ...(row.kinship ? {Parentesco: row.kinship} : {})
      }))) : ''}
    </dl>`;
    }).join('')}
  </article>`;
}
