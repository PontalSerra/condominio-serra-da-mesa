import {compressPortrait,prepareIdentityPhoto,PORTRAITS_BUCKET,IDENTITY_BUCKET,validCPF} from './cadastro-pessoal.js';
import {addressForm,addressFromForm,bindAddress,birthDateError} from './endereco.js';

const labels={selfie:'Selfie do rosto',front:'Frente da identidade',back:'Verso da identidade',
 full_name:'Nome completo',birth_date:'Data de nascimento',cpf:'CPF',phone:'Telefone com DDD',
 address:'Endereço residencial',ranch:'Nome do rancho',other:'Outro motivo'};
const pictures=['selfie','front','back'];
function submitOnce(form,save){
 const notice=form.querySelector('[role=alert]');
 form.onsubmit=async event=>{
  event.preventDefault();event.stopPropagation();
  if(form.dataset.saving)return;
  notice.textContent='';
  const controls=[...form.elements].filter(el=>!el.disabled);
  const data=new FormData(form);
  form.dataset.saving='1';for(const el of controls)el.disabled=true;
  try{await save(data);}
  catch(err){
   notice.textContent=err.message||'Confira a conexão e tente novamente.';
   notice.scrollIntoView({block:'nearest'});
  }finally{delete form.dataset.saving;for(const el of controls)el.disabled=false;}
 };
}
export function requestCorrection({card,h,showModal,back,send}){
 const pair=!card.document||card.document.combined;
 const group=keys=>keys.map(k=>'<label class="fix-choice"><input type="checkbox" name="keys" value="'+k+'"><span>'+labels[k]+'</span></label>').join('');
 const view=showModal('Pedir correção','<form class="fix-form" id="ask-correction">'+
  '<p>Marque o que <strong>'+h(card.full_name)+'</strong> precisa corrigir.</p>'+
  '<fieldset><legend>Fotos</legend>'+group(pictures)+(pair?'<small>Como não há duas imagens separadas, a identidade exige os dois lados.</small>':'')+'</fieldset>'+
  '<fieldset><legend>Dados da ficha</legend>'+group(Object.keys(labels).slice(3))+'</fieldset>'+
  '<label class="field">Orientação para o morador<textarea name="reason" maxlength="500" rows="3" placeholder="Explique o que precisa mudar. Evite incluir números de documentos."></textarea></label>'+
  '<p class="mini" data-hint>O pedido é individual. Para continuar no Pontal, o morador precisará responder na próxima entrada.</p>'+
  '<p role="alert"></p><div class="actions"><button type="submit" class="btn primary">Enviar pedido</button><button type="button" class="btn outline" data-cancel>Cancelar</button></div></form>');
 const form=view.querySelector('form'),reason=form.elements.reason;
 form.onchange=({target})=>{
  if(pair&&['front','back'].includes(target.value))for(const key of ['front','back'])form.querySelector('[value='+key+']').checked=target.checked;
  reason.required=form.querySelector('[value=other]').checked;
  form.querySelector('[data-hint]').textContent=reason.required?
   'Explique o que deve ser esclarecido. O morador precisa responder. Somente a administração altera os vínculos e as permissões.':
   'O pedido é individual. Para continuar no Pontal, o morador precisará responder na próxima entrada.';
 };
 form.querySelector('[data-cancel]').onclick=back;
 submitOnce(form,async data=>{
  const keys=data.getAll('keys'),note=data.get('reason').trim();
  if(!keys.length)throw Error('Marque pelo menos um item.');
  if(keys.includes('other')&&note.length<5)throw Error('Descreva o outro motivo na orientação.');
  if(!confirm('Pedir correção a '+card.full_name+'?\n\n'+keys.map(k=>labels[k]).join('\n')+'\n\nA pessoa precisará responder para continuar usando o Pontal.'))return;
  await send({p_account:card.id,p_rev:card.revision,p_fields:keys,p_reason:note},form);
 });
}
function photoField(k){
 const face=k==='selfie';
 return '<fieldset data-picture="'+k+'"><legend>'+labels[k]+'</legend><p class="mini">'+
  (face?'Mostre o rosto inteiro, de frente e em local iluminado.':'Fotografe somente o '+(k==='front'?'lado da frente':'verso')+', sem reflexos e com as quatro bordas visíveis.')+
  '</p><div data-preview></div><div class="actions"><button class="btn outline" type="button" data-pick="camera">'+
  (face?'Tirar selfie':k==='front'?'Fotografar frente':'Fotografar verso')+'</button><button class="btn light" type="button" data-pick="gallery">Escolher foto</button></div>'+
  '<input type="file" accept="image/*" capture="'+(face?'user':'environment')+'" hidden data-file="camera">'+
  '<input type="file" accept="image/*" hidden data-file="gallery"><small role="status">Falta a foto.</small></fieldset>';
}
export function correctionEntry({gate,h,guidePage,sb,user,valid,done}){
 const {fields,values:v={}}=gate;
 const input=(k,attrs)=>'<label class="field">'+labels[k]+'<input name="'+k+'" '+attrs+' required value="'+h(v[k]||'')+'"></label>';
 const field=k=>{
  if(pictures.includes(k))return photoField(k);
  switch(k){
   case 'full_name':return input(k,'maxlength="160" minlength="3"');
   case 'phone':return input(k,'type="tel" maxlength="24"');
   case 'cpf':return input(k,'inputmode="numeric" maxlength="18"');
   case 'birth_date':return input(k,'type="date" min="1900-01-01"');
   case 'address':return addressForm(v,{h,includeBirth:false});
   case 'ranch':return '<label class="field">Nome do rancho<input name="ranch" maxlength="100" value="'+h(v.ranch||'')+'"></label>'+
     '<label class="fix-choice"><input type="checkbox" name="none" '+(v.ranch===''?'checked':'')+'>Meu rancho não tem nome específico</label>';
   case 'other':return '<label class="field">Resposta à administração<textarea name="other" required minlength="3" maxlength="500" rows="3"></textarea></label>';
   default:throw Error('Atualize o Pontal para abrir este pedido.');
  }
 };
 guidePage('<form class="fix-form" id="send-correction" autocomplete="off"><div class="eyebrow">Conferência do cadastro</div>'+
  '<h2>Corrija sua ficha</h2><div class="note fix-note">'+h(gate.reason)+'</div>'+fields.map(field).join('')+
  '<p>Ao enviar, você volta a usar o Pontal. A administração vai conferir as correções.</p>'+
  '<p role="alert"></p><button type="submit" class="btn primary">Enviar correções</button>'+
  '<button type="button" class="btn light" data-action="logout">Sair da conta</button></form>');
 const form=document.getElementById('send-correction'),files=new Map();
 if(fields.includes('address'))bindAddress(form);
 if(fields.includes('ranch')){
  const none=form.elements.none,ranch=form.elements.ranch;
  none.onchange=()=>{ranch.disabled=none.checked;ranch.required=!none.checked;};none.onchange();
 }
 for(const box of form.querySelectorAll('[data-picture]')){
  const key=box.dataset.picture;
  let seq=0;
  for(const btn of box.querySelectorAll('[data-pick]')){
   const control=box.querySelector('[data-file='+btn.dataset.pick+']');
   btn.onclick=()=>control.click();
   control.onchange=async()=>{
    const file=control.files[0];if(!file)return;
    const n=++seq,status=box.querySelector('[role=status]'),preview=box.querySelector('[data-preview]');
    files.delete(key);preview.replaceChildren();status.textContent='Preparando foto…';
    try{
     const blob=await (key==='selfie'?compressPortrait(file):prepareIdentityPhoto(file));
     if(n!==seq||!form.isConnected)return;
     const img=new Image(),url=URL.createObjectURL(blob);img.alt=labels[key];
     img.onload=img.onerror=()=>URL.revokeObjectURL(url);img.src=url;preview.append(img);
     files.set(key,blob);status.textContent='Foto pronta. Confira a imagem antes de enviar.';
    }catch(e){if(n===seq)status.textContent=e.message;}
   };
  }
 }
 submitOnce(form,async data=>{
  const requested=fields.filter(k=>pictures.includes(k)),changes={};
  for(const k of fields){
   if(pictures.includes(k)){
    if(!files.has(k))throw Error('Falta enviar a foto de '+labels[k].toLocaleLowerCase('pt-BR')+'.');
    continue;
   }
   let s=String(data.get(k)||'').trim();
   if(k==='full_name')s=s.replace(/\s+/g,' ').toUpperCase();
   if(k==='cpf'){s=s.replace(/\D/g,'');if(!validCPF(s))throw Error('Confira o CPF.');}
   if(k==='phone')s=s.replace(/\D/g,'').replace(/^55(?=\d{10,11}$)/,'');
   if(k==='birth_date'&&birthDateError(s))throw Error(birthDateError(s));
   if(k==='ranch'&&data.has('none'))s='';
   if(k==='address'){s=addressFromForm(Object.fromEntries(data));s.cep=s.cep.replace(/\D/g,'');}
   if(s===v[k])throw Error('Confira e altere o campo '+labels[k]+'. Se já estiver certo, fale com a administração.');
   changes[k]=s;
  }
  const batch=requested.length?crypto.randomUUID():null,uploaded=[];
  const check=()=>{if(!form.isConnected||!valid())throw Error('Reabra o cadastro antes de continuar.');};
  try{
   for(const key of requested){
    check();
    const isFace=key==='selfie',bucket=sb.storage.from(isFace?PORTRAITS_BUCKET:IDENTITY_BUCKET);
    const path=user+'/'+batch+(isFace?'.jpg':key==='front'?'-frente.jpg':'-verso.jpg');
    const {error}=await bucket.upload(path,files.get(key),{contentType:'image/jpeg',upsert:false});
    if(error)throw Error('Falha ao enviar '+labels[key]+'. Confira a conexão e tente novamente.');
    uploaded.push([bucket,path]);
   }
   check();
   const {error}=await sb.rpc('pontal_enviar_correcao',{p_item:gate.item,p_data:changes,p_batch:batch});
   if(error)throw Error(error.message);
  }catch(err){
   if(valid())await Promise.allSettled(uploaded.map(([b,path])=>b.remove([path])));
   throw err;
  }
  if(valid())await done();
 });
}
