import {electionClient} from './eleicoes-oficiais-acesso.js';
import {optimizeImage} from './otimizar-imagens.js';
const statuses={none:'⚪ Não informar',here:'🟢 Estou no Pontal',going:'🔵 Estou indo para o Pontal',returning:'🟠 Estou voltando para casa'};
const kinds={mural:'Momentos / pescaria / pomar',ajuda:'Pedido de ajuda',oferta:'Oferta de ajuda',classificado:'Classificados',evento:'Eventos',perdido:'Achados e perdidos',enquete:'Enquetes informais'};
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;n.className=cls;return n;};
const btn=(text,fn,cls='btn outline')=>{const n=el('button',text,cls);n.type='button';n.addEventListener('click',e=>{e.stopPropagation();fn(n)});return n;};
const select=(choices,value)=>{const n=el('select');for(const [k,v] of Object.entries(choices)){const o=el('option',v);o.value=k;n.append(o);}n.value=value;return n;};
const date=v=>new Date(v).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
if(globalThis.customElements)customElements.define('pontal-conecta',class extends HTMLElement{
 async connectedCallback(){this.hidden=true;this.style.display='none';if(!window.PONTAL_CONFIG?.supabaseUrl)return;try{if(await this.rpc('pontal_conecta_pilot_enabled')!==true||!this.isConnected)return;this.hidden=false;this.style.display='';this.compact=this.hasAttribute('compact');this.className='card no-print conecta-pilot';this.filter='all';this.load();}catch{/* closed by default */}}
 async rpc(name,args){this.api??=await electionClient();const {data,error}=await this.api.rpc(name,args);if(error)throw error;return data;}
 async action(op,id=null,kind=null,text=null){await this.rpc('pontal_conecta_action',{p_op:op,p_id:id,p_kind:kind,p_text:text});}
 async load(note=''){if(!this.isConnected)return;this.replaceChildren(el('h2','Pontal Conecta'),el('p','Carregando comunidade…'));try{this.state=await this.rpc('pontal_conecta_read');this.polls=this.compact?[]:await this.rpc('pontal_conecta_poll_read');if(!this.isConnected)return;this.render(note);if(!this.compact){try{this.media=await this.rpc('pontal_conecta_media_list');if(!this.isConnected)return;this.showPhotos();const used=Number(this.media.used_slots||0)*150000/1000000;const meter=el('p','Reserva de fotos sociais: '+used.toFixed(1)+' / 99,9 MB (limite máximo reservado).','mini muted');this.append(meter);if(this.media.expired?.length){const {error}=await this.api.storage.from('pontal-conecta').remove(this.media.expired);if(!error)await this.rpc('pontal_conecta_cleanup',{p_paths:this.media.expired});}}catch{this.append(el('p','Fotos temporariamente indisponíveis.','mini muted'));}}}catch{if(this.isConnected)this.replaceChildren(el('h2','Pontal Conecta'),el('p','Comunidade indisponível. Verifique a conexão ou suas permissões.','mini'),btn('Tentar novamente',()=>this.load()));}}
 async perform(node,fn){node.disabled=true;try{const note=await fn();await this.load(note||'Atualizado.');}catch(e){this.notice.textContent=e.message||'Não foi possível concluir.';node.disabled=false;}}
 render(note){
  this.replaceChildren();const banner=el('header','','conecta-banner');banner.append(el('span','PILOTO PRIVADO','conecta-pilot-label'),el('h2','Pontal Conecta'),el('p','Nossa vida no rancho, mais perto de todos.'));this.append(banner,el('p','Compartilhamento voluntário, sem GPS. Somente sua conta tem acesso ao piloto.','mini'));
  this.notice=el('p',note,'mini');this.notice.setAttribute('role','status');this.append(this.notice);
  if(this.state.can_publish){const s=select(statuses,this.state.mine||'none');const label=el('label','Minha situação','field');label.append(s);this.append(label,btn('Atualizar situação',b=>this.perform(b,()=>this.action('presence',null,s.value)),'btn primary'));}
  else this.append(el('p','Para participar, publique seu cartão de morador adulto no Diretório de moradores.','mini'));
  const presence=this.state.presence||[];
  this.append(el('p',['here','going','returning'].map(k=>statuses[k]+' ('+presence.filter(p=>p.status===k).length+')').join(' • ')));
  for(const p of presence){const line=el('div','','community-item');line.append(el('strong',statuses[p.status]+' — '+p.name),el('p','Lote(s): '+(p.lots||[]).join(', ')+' • '+date(p.updated_at),'mini'));
   if(/^\d{10,11}$/.test(p.whatsapp||'')){const a=el('a','WhatsApp','btn outline');a.href='https://wa.me/55'+p.whatsapp;a.target='_blank';a.rel='noopener noreferrer';line.append(a);}this.append(line);}
  if(this.compact){const go=el('button','Abrir Vida no Pontal','btn outline');go.type='button';go.dataset.action='nav';go.dataset.id='vida';this.append(go);return;}
  if(this.state.can_publish)this.composer();
  const filter=select({all:'Todas as publicações',...kinds},this.filter);filter.addEventListener('change',()=>{this.filter=filter.value;this.renderPosts();this.showPhotos();});this.append(filter);
  this.feed=el('div');this.append(this.feed);this.renderPosts();
 }
 composer(){
  const form=el('form');form.addEventListener('submit',e=>{e.preventDefault();e.stopPropagation();});const category=select(kinds,'mural'),body=el('textarea');body.placeholder='O que deseja compartilhar?';body.maxLength=1500;body.rows=3;body.required=true;
  const files=el('input');files.type='file';files.accept='image/*';files.multiple=true;
  const label=el('label','Fotos opcionais (até 3; classificados até 4). O aplicativo reduz automaticamente.','field');label.append(files);
  const alternatives=el('textarea');alternatives.placeholder='Uma alternativa por linha (2 a 5)';alternatives.rows=4;alternatives.hidden=true;category.addEventListener('change',()=>{alternatives.hidden=category.value!=='enquete';label.hidden=category.value==='enquete';});
  const publish=btn('Publicar',b=>this.perform(b,async()=>{
   let text=body.value.trim();if(!text&&category.value!=='enquete'&&files.files.length)text='Foto compartilhada';if(!text)throw Error('Escreva sua publicação ou escolha uma foto.');if(category.value==='enquete'){await this.rpc('pontal_conecta_poll_create',{p_text:text,p_options:alternatives.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)});return;}
   const chosen=[...files.files];if(chosen.length>(category.value==='classificado'?4:3))throw Error('Muitas fotos selecionadas.');
   const optimized=[];for(const f of chosen)optimized.push(await optimizeImage(f,{social:true}));
   const result=await this.rpc('pontal_conecta_publish',{p_kind:category.value,p_text:text,p_count:optimized.length});
   let failures=0;for(let i=0;i<optimized.length;i++){const {error}=await this.api.storage.from('pontal-conecta').upload(result.paths[i],optimized[i],{contentType:'image/jpeg',upsert:false});if(error)failures++;}
   if(failures){return 'Publicação salva, mas '+failures+' foto(s) não puderam ser enviadas.';}
  }),'btn primary');
  form.append(el('h3','Nova publicação'),category,body,alternatives,label,publish);this.append(form);
 }
 renderPosts(){
  this.feed.replaceChildren();const posts=(this.state.posts||[]).filter(p=>this.filter==='all'||p.kind===this.filter);
  if(!posts.length)this.feed.append(el('p','Nenhuma publicação nesta categoria.'));
  for(const p of posts){const card=el('article','','community-item conecta-post');card.dataset.kind=p.kind;card.append(el('strong',p.name),el('p',kinds[p.kind]+' • '+date(p.created_at),'conecta-category mini'));const body=el('p',p.body);body.style.whiteSpace='pre-wrap';card.append(body);if(p.kind==='enquete'){card.append(el('p','Consulta informal — não substitui votação oficial.','mini'));for(const o of (this.polls||[]).filter(o=>o.post_id===p.id)){const label=(o.mine?'✓ ':'')+o.label+' • '+o.votes+' voto(s)';card.append(this.state.can_publish?btn(label,b=>this.perform(b,()=>this.rpc('pontal_conecta_poll_vote',{p_post:p.id,p_option:o.id}))):el('p',label));}}const photos=el('div');photos.dataset.post=p.id;card.append(photos);
   const actions=el('div','','actions');if(this.state.can_publish){actions.append(btn((p.liked?'♥ ':'♡ ')+p.likes,b=>this.perform(b,()=>this.action(p.liked?'unlike':'like',p.id))),btn(p.reported?'Denunciado':'Denunciar',b=>{if(!p.reported&&confirm('Enviar denúncia à administração?'))this.perform(b,()=>this.action('report',p.id));}));}
   if(this.state.can_publish&&p.kind==='ajuda')actions.append(btn('Posso ajudar',b=>this.perform(b,()=>this.action('comment',p.id,null,'Posso ajudar.')),'btn primary'));if(p.can_delete)actions.append(btn('Excluir',b=>{if(confirm('Excluir esta publicação?'))this.perform(b,()=>this.action('delete_post',p.id));}));card.append(actions);
   if(p.reports>0)card.append(el('p',p.reports+' denúncia(s) para moderação.','mini'));
   for(const c of p.comments||[]){const row=el('div','','listitem');row.append(el('strong',c.name+': '),el('span',c.body));if(c.can_delete)row.append(btn('Excluir comentário',b=>this.perform(b,()=>this.action('delete_comment',c.id))));card.append(row);}
   if(this.state.can_publish){const input=el('input');input.placeholder='Escreva um comentário';input.maxLength=500;const submit=btn('Comentar',b=>this.perform(b,async()=>{const value=input.value.trim();if(!value)throw Error('Digite um comentário.');await this.action('comment',p.id,null,value);return 'Comentário publicado.';}));input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();submit.click();}});card.append(input,submit);}
   this.feed.append(card);
  }
 }
 showPhotos(){if(!this.media||!this.feed)return;for(const host of this.feed.querySelectorAll('[data-post]')){host.replaceChildren();for(const photo of this.media.photos.filter(p=>p.post_id===host.dataset.post)){const button=btn('Ver foto',async b=>{b.disabled=true;try{const {data,error}=await this.api.storage.from('pontal-conecta').createSignedUrl(photo.path,120);if(error)throw error;const img=el('img');img.src=data.signedUrl;img.alt='Foto da publicação';img.style.cssText='max-width:100%;height:auto;border-radius:8px';b.replaceWith(img);}catch{b.disabled=false;b.textContent='Tentar abrir foto';}});host.append(button);}}}
});
