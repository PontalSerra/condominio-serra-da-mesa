export const registrationChecklist=Object.freeze([
 'Um e-mail que você consiga abrir no celular.',
 'Nome completo, CPF, data de nascimento, telefone com DDD e endereço.',
 'Uma foto do rosto (você também pode tirar uma selfie na hora).',
 'Documento de identidade: frente e verso, em mãos ou em arquivo.',
 'Nome do rancho, se tiver.'
]);
export function registrationPreparationText(){
 return 'Antes de começar, tenha à mão:\n'+registrationChecklist.map(item=>'• '+item).join('\n');
}
export function registrationPreparationHtml(){
 return '<div class="registration-preparation"><p><strong>Antes de começar, tenha à mão:</strong></p><ul>'+registrationChecklist.map(item=>'<li>'+item+'</li>').join('')+'</ul></div>';
}

export const normalizeInvite=value=>String(value||'').replace(/[\s-]/g,'').toLowerCase();

export function validInviteCode(value){
 const normalized=normalizeInvite(value);
 return /^[a-f0-9]{64}$/.test(normalized)?normalized:'';
}

export function codeFromInviteLink(hash){
 return validInviteCode(new URLSearchParams(hash.replace(/^#/,'')).get('convite'));
}

export function inviteLink(path,base,code='',route=''){
 const url=new URL(path,base);
 const validCode=validInviteCode(code);
 url.hash=[route,validCode&&'convite='+validCode].filter(Boolean).join('&');
 return url.href;
}
