// O vínculo, a confirmação da conta e a ficha pessoal são sinais distintos.
// Falhas de leitura não podem apagar luzes nem simular um cadastro concluído.
export function registryStatus(p,group,ctx){
 if(!ctx.mapRegistry)return '';
 if(!ctx.mapRegistry.ready||!group.overview)return 'unknown';
 if(!p.id)return 'off';
 if(typeof p.account?.confirmed!=='boolean')return 'unknown';
 return p.account.confirmed&&ctx.mapRegistry.profiles.has(p.id)?'on':'pending';
}
const captions={on:'Com cadastro',off:'Sem cadastro',pending:'Cadastro pendente',unknown:'Sem informação'};
export function sign(status){
 return captions[status]?`<span class="lot-registration is-${status}"><span aria-hidden="true">${({on:'✓',off:'○',pending:'◷',unknown:'?'})[status]}</span> ${captions[status]}</span>`:'';
}
export function countRegistry(people){
 const unique=new Map();
 for(const p of people)unique.set(p.id||p.key||p,p);
 const rows=[...unique.values()];
 const count=rows.filter(p=>p.registration==='on').length;
 const unknown=!rows.length||rows.some(p=>!p.registration||p.registration==='unknown');
 return {count,total:rows.length,status:count?'on':unknown?'unknown':'off',unknown,
  fraction:!unknown&&count&&count<rows.length?count+'/'+rows.length:''};
}
export function totals(rows){
 const {count,total,unknown}=countRegistry(rows);
 if(!total)return '';
 return `<span class="registry-totals">${unknown?'Dados de cadastro incompletos':count+' de '+total+' com cadastro'}</span>`;
}
