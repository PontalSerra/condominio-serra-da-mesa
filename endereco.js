export const UFS='AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
export function addressFromForm(d){return Object.fromEntries(['cep','street','number','complement','district','city','uf'].map(k=>[k,String(d['address_'+k]||'').trim()]));}
export function addressErrors(address,birthDate,today=new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'})){
 const errors=[],a=address||{};
 if(!/^\d{8}$/.test(String(a.cep||'').replace(/\D/g,'')))errors.push('Informe o CEP com oito dígitos.');
 for(const [key,label] of [['street','endereço'],['number','número ou s/n'],['district','bairro'],['city','cidade']])if(!String(a[key]||'').trim())errors.push('Informe '+label+'.');
 if(!UFS.includes(a.uf))errors.push('Selecione a UF.');
 const birthError=birthDateError(birthDate,today);
 if(birthError)errors.push(birthError);
 return errors;
}
export function birthDateError(birthDate,today=new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'})){
 const date=/^\d{4}-\d{2}-\d{2}$/.test(birthDate||'')?new Date(birthDate+'T12:00:00Z'):null;
 if(!date||!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==birthDate||birthDate<'1900-01-01'||birthDate>today)return 'Informe uma data de nascimento válida.';
 return '';
}
export function addressForm(profile,{h,includeBirth=true}){
 const a=profile.address||{};
 const input=(key,label,attributes='')=>`<div class="field"><label for="profile-address-${key}">${label}</label><input id="profile-address-${key}" name="address_${key}" value="${h(a[key]||'')}" ${attributes}></div>`;
 const birth=`<div class="field"><label for="profile-birth">Data de nascimento</label><input id="profile-birth" type="date" name="birth_date" value="${h(profile.birth_date||'')}" required min="1900-01-01" autocomplete="bday"></div>`;
 return `${includeBirth?birth:''}<fieldset class="profile-address"><legend>Endereço residencial</legend><p class="mini muted">Comece pelo CEP e use Buscar endereço. Confira os dados e complete o número; complemento somente se houver.</p><div class="form-grid">${input('cep','CEP','required inputmode="numeric" maxlength="9" autocomplete="postal-code"')}<div class="field"><label>&nbsp;</label><button class="btn outline" id="profile-find-cep" type="button">Buscar endereço</button></div>${input('street','Endereço','required maxlength="200" autocomplete="address-line1"')}${input('number','Número (ou s/n)','required maxlength="30"')}${input('complement','Complemento: casa, apartamento, bloco…','maxlength="120" autocomplete="address-line2"')}${input('district','Bairro','required maxlength="100"')}${input('city','Cidade','required maxlength="100" autocomplete="address-level2"')}<div class="field"><label for="profile-uf">UF</label><select id="profile-uf" name="address_uf" required autocomplete="address-level1"><option value="">Selecione</option>${UFS.map(uf=>`<option ${a.uf===uf?'selected':''}>${uf}</option>`).join('')}</select></div></div><p id="profile-cep-status" class="mini muted" role="status">O preenchimento manual permanece disponível.</p></fieldset>`;
}
export function bindAddress(form,{fetcher=fetch}={}){
 const button=form.querySelector('#profile-find-cep');if(!button)return;
 const status=form.querySelector('#profile-cep-status'),cep=form.elements.address_cep;let controller=null;
 const edited=new Set();for(const key of ['street','district','city','uf'])form.elements['address_'+key].addEventListener('input',()=>edited.add(key));
 async function lookup(){
  const value=cep.value.replace(/\D/g,'');if(!/^\d{8}$/.test(value)){status.textContent='Informe os oito dígitos do CEP.';return;}
  controller?.abort();controller=new AbortController();const thisController=controller,signal=thisController.signal;button.disabled=true;status.textContent='Consultando CEP…';
  const timeout=setTimeout(()=>thisController.abort(),8000);
  try{
   const response=await fetcher('https://viacep.com.br/ws/'+value+'/json/',{signal,cache:'no-store',referrerPolicy:'no-referrer'});
   if(!response.ok)throw Error('Consulta indisponível');const data=await response.json();if(signal.aborted||cep.value.replace(/\D/g,'')!==value)return;
   if(data.erro)throw Error('CEP não localizado');
   for(const [key,field] of Object.entries({street:'logradouro',district:'bairro',city:'localidade',uf:'uf'}))if(!edited.has(key)||!form.elements['address_'+key].value){form.elements['address_'+key].value=data[field]||'';form.elements['address_'+key].dispatchEvent(new Event('change',{bubbles:true}));}
   status.textContent='Endereço consultado no ViaCEP. Confira e complete o número e o complemento.';
   form.elements.address_number.focus();
  }catch(error){if(!signal.aborted||cep.value.replace(/\D/g,'')===value)status.textContent='Não foi possível localizar o CEP. Preencha o endereço manualmente.';}
  finally{clearTimeout(timeout);if(controller===thisController)button.disabled=false;}
 }
 button.addEventListener('click',lookup);cep.addEventListener('blur',()=>{if(/^\d{8}$/.test(cep.value.replace(/\D/g,'')))lookup();});
}
