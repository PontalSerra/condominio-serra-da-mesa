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
