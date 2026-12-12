import {compressPortrait,prepareIdentityPhoto} from './cadastro-pessoal.js';

const bucketName='pontal-caretaker-documents';
const images=[
 {name:'photo',suffix:'foto',label:'Foto de identificação',prepare:compressPortrait},
 {name:'front',suffix:'frente',label:'Frente do documento de identidade',prepare:prepareIdentityPhoto},
 {name:'back',suffix:'verso',label:'Verso do documento de identidade',prepare:prepareIdentityPhoto},
];

export async function caretakerPhotoUrl(client,path){
 const {data}=await client.storage.from(bucketName).createSignedUrl(path,300);
 return data?.signedUrl||'';
}

export async function caretakerProfileForm(client,profile,h){
 const paths=images.map(({name})=>profile[name+'_path']).filter(Boolean);
 const links=paths.length?await client.storage.from(bucketName).createSignedUrls(paths,300):null;
 const urlFor=path=>links?.data?.find(link=>link.path===path)?.signedUrl;
 const photo=urlFor(profile.photo_path);
 return `<form id="caretaker-profile-form" data-user="${h(profile.user_id)}">
  ${photo?`<img class="profile-portrait" src="${h(photo)}" alt="Foto de identificação do caseiro" width="75" height="100" referrerpolicy="no-referrer">`:''}
  <label class="field">Nome completo<input name="full_name" required minlength="3" maxlength="160" autocomplete="off" value="${h(profile.full_name)}"></label>
  ${images.map(({name,label})=>{
   const path=profile[name+'_path'],url=urlFor(path);
   return `<div class="field"><label for="caretaker-${name}">${label}</label>
    <input id="caretaker-${name}" name="${name}" type="file" accept="image/*">
    ${path?`<small>${url?`<a href="${h(url)}" target="_blank" rel="noopener noreferrer">Ver imagem cadastrada</a>`:'Imagem cadastrada.'} Selecione outro arquivo para substituir.</small>`:''}</div>`;
  }).join('')}
  <button class="btn primary" type="submit">Salvar identificação</button></form>`;
}

export async function saveCaretakerProfile(client,form){
 const fullName=form.elements.full_name.value.trim();
 if(fullName.split(/\s+/).length<2)throw Error('Informe o nome completo do caseiro.');
 const selected=images.filter(({name})=>form.elements[name].files.length);
 const prepared=await Promise.all(selected.map(async image=>({
  suffix:image.suffix,body:await image.prepare(form.elements[image.name].files[0]),
 })));
 const user=form.dataset.user||null,batch=prepared.length?crypto.randomUUID():null;
 const uploads=prepared.map(({suffix,body})=>({path:`${user||'pre-cadastro'}/${batch}-${suffix}.jpg`,body}));
 const bucket=client.storage.from(bucketName);
 let saved;
 try{
  for(const {path,body} of uploads){
   const {error}=await bucket.upload(path,body,{contentType:'image/jpeg',upsert:false});
   if(error)throw Error('Não consegui enviar as imagens. Confira a conexão e tente novamente.');
  }
  const {data,error}=await client.rpc('pontal_save_caretaker_profile',{p_user:user,p_name:fullName,p_batch:batch});
  if(error)throw Error(error.message);
  saved=data;
 }catch(error){
  if(uploads.length)await bucket.remove(uploads.map(({path})=>path)).catch(()=>{});
  throw error;
 }
 if(saved?.replaced_paths?.length)await bucket.remove(saved.replaced_paths).catch(()=>{});
}
