import {electionClient} from './eleicoes-oficiais-acesso.js';
import {optimizeImage} from './otimizar-imagens.js';
const css="pontal-conecta{display:block;color:#193c32;background:#f7f2e6;border:1px solid #dfd7c2;border-radius:20px;padding:clamp(12px,3vw,24px);max-width:850px;margin:0 auto 18px;font-family:inherit;overflow:hidden}\npontal-conecta .conecta-hero{background:linear-gradient(90deg,rgba(14,56,45,.94),rgba(13,67,81,.69)),url('assets/boas-vindas/lago.webp') center/cover;color:#fff;border-radius:16px;padding:24px 18px;margin-bottom:14px}\npontal-conecta .conecta-hero h2{font-size:clamp(25px,5vw,34px);color:#fff;margin:6px 0}pontal-conecta .conecta-hero p{color:#fff;margin:5px 0}pontal-conecta .conecta-badge{display:inline-block;background:#f6d37c;color:#26392e;border-radius:99px;padding:5px 10px;font-size:12px;font-weight:800}\npontal-conecta form,pontal-conecta .community-item,pontal-conecta .conecta-presence{background:#fffdf7;border:1px solid #dfd7c2;padding:14px;border-radius:14px;margin:12px 0;box-shadow:0 2px 9px #355b3520}\npontal-conecta input,pontal-conecta select,pontal-conecta textarea{width:100%;font-size:16px;background:#fff;color:#193c32;border:1px solid #acb9a2;border-radius:10px;min-height:44px;padding:10px;margin:6px 0;box-sizing:border-box}\npontal-conecta .btn{min-height:44px;border-radius:11px;margin:4px 4px 4px 0;white-space:normal;color:#174c3c;border-color:#8ba897;background:#fff}\npontal-conecta .btn.primary{background:#24634a;border-color:#24634a;color:#fff}\npontal-conecta .conecta-status{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}\npontal-conecta .conecta-status button{flex:1 1 140px;min-height:54px;text-align:left;padding:10px;border:2px solid transparent;font-weight:700}\npontal-conecta .conecta-status button[aria-pressed=true]{border-color:#1b3e36;outline:2px solid #e2bf70;outline-offset:1px}\npontal-conecta .conecta-status .here{background:#d6edc9;color:#214e2c}pontal-conecta .conecta-status .going{background:#d7edf8;color:#17466b}pontal-conecta .conecta-status .returning{background:#ffe3c2;color:#723c13}pontal-conecta .conecta-status .none{background:#eae9e4;color:#37413c}\npontal-conecta .conecta-counts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:12px 0}pontal-conecta .conecta-counts div{border-radius:10px;background:#e7eed8;padding:8px;text-align:center;overflow-wrap:anywhere;font-size:12px;font-weight:700}pontal-conecta .conecta-counts div:nth-child(2){background:#d7edf8}pontal-conecta .conecta-counts div:nth-child(3){background:#ffe3c2}pontal-conecta .conecta-counts strong{display:block;font-size:23px}\npontal-conecta article[data-kind]{border-left:5px solid #438464}pontal-conecta article[data-kind=classificado]{border-left-color:#b86e3d}pontal-conecta article[data-kind=evento]{border-left-color:#347ba0}pontal-conecta article[data-kind=perdido]{border-left-color:#d5a72c}pontal-conecta article[data-kind=enquete]{border-left-color:#9274a6}\npontal-conecta .conecta-category{display:inline-block;background:#e1eddf;color:#25452f;border-radius:20px;padding:5px 10px;font-weight:700;font-size:13px}pontal-conecta .conecta-preview{display:flex;flex-wrap:wrap;gap:6px}pontal-conecta .conecta-preview img{width:75px;height:75px;object-fit:cover;border-radius:9px}pontal-conecta img{max-width:100%;height:auto}pontal-conecta .mini{color:#47594e}pontal-conecta .conecta-photo{margin:8px 0;border-radius:12px}pontal-conecta .conecta-notice{font-weight:700;color:#174c3c}pontal-conecta .conecta-notice:empty{display:none}pontal-conecta [hidden]{display:none!important}";
function installStyle(){if(document.getElementById('pontal-conecta-style'))return;const style=document.createElement('style');style.id='pontal-conecta-style';style.textContent=css;document.head.append(style);}
const statuses={none:'⚪ Não informar',here:'🟢 Estou no Pontal',going:'🔵 Estou indo para o Pontal',returning:'🟠 Estou voltando para casa'};
const kinds={mural:'Momentos / pescaria / pomar',ajuda:'Pedido de ajuda',oferta:'Oferta de ajuda',classificado:'Classificados',evento:'Eventos',perdido:'Achados e perdidos',enquete:'Enquetes informais'};
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;n.className=cls;return n;};
const btn=(text,fn,cls='btn outline')=>{const n=el('button',text,cls);n.type='button';n.addEventListener('click',e=>{e.stopPropagation();fn(n)});return n;};
const select=(choices,value)=>{const n=el('select');for(const [k,v] of Object.entries(choices)){const o=el('option',v);o.value=k;n.append(o);}n.value=value;return n;};
const date=v=>new Date(v).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
if(globalThis.customElements)customElements.define('pontal-conecta',class extends HTMLElement{
 connectedCallback(){if(!window.PONTAL_CONFIG?.supabaseUrl)return;installStyle();this.compact=this.hasAttribute('compact');this.className='no-print';this.filter=this.getAttribute('initial-filter')==='perdido'?'perdido':'all';this.photoCache=new Map();this.photoPending=new Map();this.manualPhotos=Boolean(navigator.connection?.saveData);this.load();}
 disconnectedCallback(){this.photoObserver?.disconnect();this.photoCache?.clear();this.photoPending?.clear();this.closePhoto?.();}
 async photoBlob(path){
  const cached=this.photoCache.get(path);
  if(cached&&Date.now()-cached.time<300000){this.photoCache.delete(path);this.photoCache.set(path,cached);return cached.blob;}
  this.photoCache.delete(path);
  if(this.photoPending.has(path))return this.photoPending.get(path);
  const task=(async()=>{const {data,error}=await this.api.storage.from('pontal-conecta').download(path);if(error)throw error;if(!data?.size||data.size>150000)throw Error('Foto indisponível.');
   if(this.isConnected){this.photoCache.set(path,{blob:data,time:Date.now()});while(this.photoCache.size>32)this.photoCache.delete(this.photoCache.keys().next().value);}
   return data;
  })();
  this.photoPending.set(path,task);try{return await task;}finally{this.photoPending.delete(path);}
 }
 async rpc(name,args){this.api??=await electionClient();const {data,error}=await this.api.rpc(name,args);if(error)throw error;return data;}
 async action(op,id=null,kind=null,text=null){await this.rpc('pontal_conecta_action',{p_op:op,p_id:id,p_kind:kind,p_text:text});}
 async load(note=''){if(!this.isConnected)return;this.photoObserver?.disconnect();this.media=null;this.replaceChildren(el('h2','Pontal Conecta'),el('p','Carregando comunidade…'));try{this.state=this.compact?{counts:await this.rpc('pontal_conecta_presence_summary')} :await this.rpc('pontal_conecta_read');this.polls=this.compact?[]:await this.rpc('pontal_conecta_poll_read');if(!this.isConnected)return;this.render(note);if(!this.compact){try{this.media=await this.rpc('pontal_conecta_media_list');if(!this.isConnected)return;const used=Number(this.media.used_slots||0)*150000/1000000;if(used>=70){this.manualPhotos=true;const c=this.querySelector('input[type=checkbox]');if(c)c.checked=true;this.append(el('p','Reserva de fotos acima de 70 MB: modo econômico ativado.','conecta-notice'));}this.showPhotos();const meter=el('p','Reserva de fotos sociais: '+used.toFixed(1)+' / 99,9 MB (limite máximo reservado).','mini muted');this.append(meter);if(this.media.expired?.length){const {error}=await this.api.storage.from('pontal-conecta').remove(this.media.expired);if(!error)await this.rpc('pontal_conecta_cleanup',{p_paths:this.media.expired});}}catch{this.append(el('p','Fotos temporariamente indisponíveis.','mini muted'));}}}catch{if(this.isConnected)this.replaceChildren(el('h2','Pontal Conecta'),el('p','Comunidade indisponível. Verifique a conexão ou suas permissões.','mini'),btn('Tentar novamente',()=>this.load()));}}
 async perform(node,fn){node.disabled=true;try{const note=await fn();await this.load(note||'Atualizado.');}catch(e){this.notice.textContent=e.message||'Não foi possível concluir.';node.disabled=false;}}
 render(note){
  if(this.compact){this.replaceChildren();this.renderPresence();return;}
  const hero=el('header','','conecta-hero');hero.append(el('span','Comunidade do Pontal','conecta-badge'),el('h2','Pontal Conecta'),el('p','Nossa vida no rancho, mais perto de todos.'),el('p','🌊 Serra da Mesa • Presença voluntária, sem GPS.'));this.replaceChildren(hero);
  this.notice=el('p',note,'conecta-notice');this.notice.setAttribute('role','status');this.append(this.notice);
  if(this.state.can_publish){const box=el('div','','conecta-presence');box.append(el('h3','🏡 Minha situação agora'));const row=el('div','','conecta-status');for(const [k,label] of Object.entries(statuses)){const b=btn(label,n=>this.perform(n,()=>this.action('presence',null,k)),'btn '+k);b.setAttribute('aria-pressed',String((this.state.mine||'none')===k));row.append(b);}box.append(row);this.append(box);}
  else {
   this.append(el('p','Para publicar, use seu cartão de morador adulto no Diretório de moradores.','mini'));
   const directory=el('button','Abrir Diretório de moradores','btn outline');directory.type='button';directory.dataset.action='conecta-directory';this.append(directory);
  }
  this.renderPresence();
  if(this.state.can_publish)this.composer();
  const economy=el('label',' Economia de internet — carregar fotos só ao tocar','field');const checkbox=el('input');checkbox.type='checkbox';checkbox.checked=this.manualPhotos;checkbox.style.cssText='width:auto;min-height:0;margin:0 6px 0 0';economy.prepend(checkbox);checkbox.addEventListener('change',()=>{this.manualPhotos=checkbox.checked;this.showPhotos();});this.append(economy);
  const filter=select({all:'Todas as publicações',...kinds},this.filter);filter.addEventListener('change',()=>{this.filter=filter.value;this.renderPosts();this.showPhotos();});this.append(filter);
  this.feed=el('div');this.append(this.feed);this.renderPosts();
 }
 renderPresence(){
  const groups=[['here','No rancho','🏡'],['going','Indo para o rancho','🚙'],['returning','Voltando para casa','🏠']];
  const counts=el('div','','resident-counts');
  const list=el('section','','resident-names');
  list.hidden=true;
  for(const [key,label,symbol] of groups){
   let people=(this.state.presence||[]).filter(person=>person.status===key);
   const toggle=btn('',async button=>{
    const wasOpen=button.getAttribute('aria-expanded')==='true';
    for(const other of counts.children)other.setAttribute('aria-expanded','false');
    list.hidden=wasOpen;
    if(wasOpen)return;
    button.setAttribute('aria-expanded','true');
    list.replaceChildren(el('h3',label));
    if(this.compact){
     const waiting=el('p','Consultando nomes…');list.append(waiting);
     try{people=await this.rpc('pontal_conecta_presence_summary',{p_status:key});}
     catch{waiting.textContent='Não foi possível consultar os nomes.';return;}
     if(!waiting.isConnected||button.getAttribute('aria-expanded')!=='true')return;
     waiting.remove();
    }
    if(!people.length)list.append(el('p','Ninguém informou essa situação.'));
    for(const person of people){
     const line=el('p',person.name);
     if(!this.compact&&/^\d{10,11}$/.test(person.whatsapp||'')){
      const contact=el('a','WhatsApp','btn outline');contact.href='https://wa.me/55'+person.whatsapp;
      contact.target='_blank';contact.rel='noopener noreferrer';line.append(' ',contact);
     }
     if(!this.compact)line.append(el('small','Lote(s): '+(person.lots||[]).join(', ')+' · '+date(person.updated_at)));
     list.append(line);
    }
   },'resident-count');
   toggle.dataset.status=key;
   const icon=el('span',symbol,'presence-icon');icon.setAttribute('aria-hidden','true');
   toggle.setAttribute('aria-expanded','false');toggle.append(icon,el('strong',String(this.compact?this.state.counts?.[key]||0:people.length)),el('span',label));counts.append(toggle);
  }
  this.append(counts,list);
  if(this.compact){const go=el('button','Abrir Pontal Conecta','btn light');go.type='button';go.dataset.action='nav';go.dataset.id='conecta';this.append(go);}
 }
 composer(){
  const form=el('form');form.addEventListener('submit',e=>{e.preventDefault();e.stopPropagation();});const category=select(kinds,'mural'),body=el('textarea');body.placeholder='O que deseja compartilhar? (legenda opcional para fotos)';body.maxLength=1500;body.rows=3;body.required=false;
  const files=el('input');files.type='file';files.accept='image/*';files.multiple=true;
  const label=el('label','Fotos opcionais (até 3; classificados até 4). O aplicativo reduz automaticamente.','field');label.append(files);
  const alternatives=el('textarea');alternatives.placeholder='Uma alternativa por linha (2 a 5)';alternatives.rows=4;alternatives.hidden=true;category.addEventListener('change',()=>{alternatives.hidden=category.value!=='enquete';label.hidden=category.value==='enquete';});
  const publish=btn('Publicar',b=>this.perform(b,async()=>{
   const text=body.value.trim();if(category.value==='enquete'&&!text)throw Error('Escreva a pergunta.');if(category.value==='enquete'){await this.rpc('pontal_conecta_poll_create',{p_text:text,p_options:alternatives.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)});return;}
   const chosen=[...files.files];if(!text&&!chosen.length)throw Error('Escreva algo ou selecione uma foto.');if(chosen.length>(category.value==='classificado'?4:3))throw Error('Muitas fotos selecionadas.');
   const optimized=[];for(const f of chosen)optimized.push(await optimizeImage(f,{social:true}));
   const result=await this.rpc('pontal_conecta_publish',{p_kind:category.value,p_text:text||'📷',p_count:optimized.length});
   let failures=0;for(let i=0;i<optimized.length;i++){const {error}=await this.api.storage.from('pontal-conecta').upload(result.paths[i],optimized[i],{contentType:'image/jpeg',upsert:false});if(error)failures++;}
   if(failures===optimized.length&&optimized.length&&!text){await this.action('delete_post',result.id);throw Error('Não foi possível enviar a foto. Tente novamente.');}if(failures){return 'Publicação salva, mas '+failures+' foto(s) não puderam ser enviadas.';}return 'Publicação enviada com sucesso.';
  }),'btn primary');
  const previews=el('div','','conecta-preview');let urls=[];files.addEventListener('change',()=>{for(const u of urls)URL.revokeObjectURL(u);urls=[];previews.replaceChildren();for(const file of [...files.files].slice(0,4)){const url=URL.createObjectURL(file);urls.push(url);const im=el('img');im.src=url;im.alt='Prévia da foto selecionada';im.addEventListener('load',()=>URL.revokeObjectURL(url),{once:true});previews.append(im);}});form.append(el('h3','🌿 Compartilhe um momento'),category,body,alternatives,label,previews,publish);this.append(form);
 }
 renderPosts(){
  this.feed.replaceChildren();const posts=(this.state.posts||[]).filter(p=>this.filter==='all'||p.kind===this.filter);
  if(!posts.length)this.feed.append(el('p','Nenhuma publicação nesta categoria.'));
  for(const p of posts){const card=el('article','','community-item');card.dataset.kind=p.kind;card.append(el('strong',p.name),el('p',kinds[p.kind],'conecta-category'),el('p',date(p.created_at),'mini'));const body=el('p',p.body==='📷'?'':p.body);body.style.whiteSpace='pre-wrap';card.append(body);if(p.kind==='enquete'){card.append(el('p','Consulta informal — não substitui votação oficial.','mini'));for(const o of (this.polls||[]).filter(o=>o.post_id===p.id)){const label=(o.mine?'✓ ':'')+o.label+' • '+o.votes+' voto(s)';card.append(this.state.can_publish?btn(label,b=>this.perform(b,()=>this.rpc('pontal_conecta_poll_vote',{p_post:p.id,p_option:o.id}))):el('p',label));}}const photos=el('div');photos.dataset.post=p.id;card.append(photos);
   const actions=el('div','','actions');if(this.state.can_publish){actions.append(btn((p.liked?'♥ ':'♡ ')+p.likes,b=>this.perform(b,()=>this.action(p.liked?'unlike':'like',p.id))),btn(p.reported?'Denunciado':'Denunciar',b=>{if(!p.reported&&confirm('Enviar denúncia à administração?'))this.perform(b,()=>this.action('report',p.id));}));}
   if(this.state.can_publish&&p.kind==='ajuda')actions.append(btn('Posso ajudar',b=>this.perform(b,()=>this.action('comment',p.id,null,'Posso ajudar.')),'btn primary'));if(p.can_delete)actions.append(btn('Excluir publicação',b=>{if(confirm('Excluir esta publicação?'))this.perform(b,()=>this.action('delete_post',p.id));}));card.append(actions);
   if(p.reports>0)card.append(el('p',p.reports+' denúncia(s) para moderação.','mini'));
   for(const c of p.comments||[]){const row=el('div','','listitem');row.append(el('strong',c.name+': '),el('span',c.body));if(c.can_delete)row.append(btn('Excluir comentário',b=>{if(confirm('Excluir este comentário do Pontal Conecta?'))this.perform(b,()=>this.action('delete_comment',c.id));}));card.append(row);}
   if(this.state.can_publish){const input=el('input');input.placeholder='Escreva um comentário';input.maxLength=500;const send=btn('Enviar comentário',b=>this.perform(b,async()=>{const text=input.value.trim();if(!text)throw Error('Escreva um comentário.');await this.action('comment',p.id,null,text);return 'Comentário enviado.';}),'btn primary');input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();send.click();}});card.append(input,send);}
   this.feed.append(card);
  }
 }
 showPhotos(){
  this.photoObserver?.disconnect();
  if(!this.media||!this.feed)return;
  const allowed=new Set(this.media.photos.map(p=>p.path));for(const path of this.photoCache.keys())if(!allowed.has(path))this.photoCache.delete(path);
  const version=Symbol();this.photoVersion=version;
  if(!this.manualPhotos&&'IntersectionObserver' in window)this.photoObserver=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){this.photoObserver.unobserve(e.target);e.target.click();}},{rootMargin:'100px',threshold:0});
  for(const host of this.feed.querySelectorAll('[data-post]')){
   host.replaceChildren();
   for(const photo of this.media.photos.filter(p=>p.post_id===host.dataset.post)){
    const button=btn(this.manualPhotos?'Ver foto':'Carregar foto',async b=>{
     if(b.disabled)return;b.disabled=true;b.textContent='Carregando foto…';
     try{
      const blob=await this.photoBlob(photo.path);if(!b.isConnected||this.photoVersion!==version)return;
      const img=el('img');img.alt='Foto da publicação — toque para ampliar';img.className='conecta-photo';img.loading='lazy';img.decoding='async';img.style.cssText='display:block;width:auto;max-width:100%;max-height:420px;object-fit:contain;border-radius:12px';
      const zoom=btn('',()=>this.openPhoto(blob));zoom.setAttribute('aria-label','Ampliar foto');zoom.style.cssText='display:block;width:100%;padding:0;border:0;background:transparent';
      zoom.append(img);const url=URL.createObjectURL(blob);img.onload=()=>URL.revokeObjectURL(url);img.onerror=()=>{URL.revokeObjectURL(url);if(zoom.isConnected){b.disabled=false;b.textContent='Tentar abrir foto';zoom.replaceWith(b);}};b.replaceWith(zoom);img.src=url;
     }catch{if(b.isConnected){b.disabled=false;b.textContent='Tentar abrir foto';}}
    });
    host.append(button);if(!this.manualPhotos){button.style.cssText='width:100%;min-height:100px;background:#e7eed8';this.photoObserver?.observe(button);}
   }
  }
 }
 openPhoto(blob){
  this.closePhoto?.();const dialog=el('dialog');dialog.style.cssText='width:min(94vw,900px);max-height:90vh;border:0;border-radius:14px;padding:12px;background:#fff';
  const img=el('img');img.alt='Foto ampliada';img.style.cssText='display:block;max-width:100%;max-height:75vh;margin:auto;object-fit:contain';const url=URL.createObjectURL(blob);
  const close=()=>{URL.revokeObjectURL(url);dialog.remove();this.closePhoto=null;};this.closePhoto=close;
  dialog.append(btn('Fechar foto',()=>dialog.close()),img);dialog.addEventListener('close',close,{once:true});document.body.append(dialog);img.src=url;dialog.showModal();
 }
});
