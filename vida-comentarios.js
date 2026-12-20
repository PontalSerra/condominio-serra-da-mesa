// Comentários vinculados a uma publicação, com a mesma autorização de leitura.
const demoKey='pontal_vida_comentarios_demo_116';
const pageSize=30;
const readDemo=()=>{try{return JSON.parse(localStorage.getItem(demoKey))||[];}catch{return [];}};
const writeDemo=rows=>localStorage.setItem(demoKey,JSON.stringify(rows));
export const communityCanComment=r=>r.audience==='moradores'&&['achado','agenda','interrupcao','carona','encomenda','obra'].includes(r.kind);
export function commentPanel(type,id,h,enabled=true){
 return `<details class="vida-comments" data-vida-comments="${type}" data-parent="${h(id)}"><summary>Comentários</summary>
 <div data-comment-list aria-live="polite"></div><button type="button" class="btn light" data-comment-more hidden>Ver mais comentários</button>
 ${enabled?`<form data-comment-form><label>Escreva um comentário<textarea name="body" rows="2" maxlength="500" required placeholder="Digite aqui…"></textarea></label><button type="submit" class="btn primary">Comentar</button></form>`:''}
 <p data-comment-status role="status"></p></details>`;
}
export function removeDemoComments(type,id){
 const key=type==='record'?'record_id':'referral_id';
 writeDemo(readDemo().filter(c=>c[key]!==id));
}
export function mountVidaComments(root,{sb,user,admin,h}){
 for(const panel of root.querySelectorAll('[data-vida-comments]')){
  const key=panel.dataset.vidaComments==='record'?'record_id':'referral_id',id=panel.dataset.parent;
  const list=panel.querySelector('[data-comment-list]'),more=panel.querySelector('[data-comment-more]'),status=panel.querySelector('[data-comment-status]');
  let limit=pageSize,loaded=false,loading=false,rows=[];
  const msg=value=>{status.textContent=value;};
  async function load(){
   if(loading)return;
   loading=true;more.disabled=true;msg('Carregando comentários…');
   try{
    if(sb){
     const {data,error}=await sb.from('pontal_vida_comments').select('id,author_id,author_name,body,created_at').eq(key,id).order('created_at',{ascending:false}).order('id',{ascending:false}).range(0,limit);
     if(error)throw Error(error.message);
     rows=data||[];
    }else rows=readDemo().filter(c=>c[key]===id).sort((a,b)=>b.created_at.localeCompare(a.created_at)||b.id.localeCompare(a.id)).slice(0,limit+1);
    if(!panel.isConnected)return;
    list.innerHTML=rows.slice(0,limit).map(c=>`<article class="vida-comment"><strong>${h(c.author_name)}</strong><small> · ${h(new Date(c.created_at).toLocaleDateString('pt-BR'))}</small><p>${h(c.body)}</p>${admin||c.author_id===user?`<button type="button" class="btn light sm" data-comment-remove="${h(c.id)}">Excluir comentário</button>`:''}</article>`).join('')||'<p class="muted">Ainda não há comentários.</p>';
    more.hidden=rows.length<=limit;loaded=true;msg('');
   }catch(error){msg('Não foi possível consultar os comentários. Feche e abra novamente.');loaded=false;}
   finally{loading=false;more.disabled=false;}
  }
  panel.addEventListener('toggle',()=>{if(panel.open&&!loaded)void load();});
  more.addEventListener('click',()=>{limit+=pageSize;void load();});
  panel.addEventListener('click',async event=>{
   const button=event.target.closest('[data-comment-remove]');if(!button||button.disabled)return;
   if(!confirm('Excluir este comentário?'))return;
   button.disabled=true;
   try{
    const c=rows.find(c=>c.id===button.dataset.commentRemove);
    if(!c||(!admin&&c.author_id!==user))throw Error('Exclusão indisponível.');
    if(sb){const {data,error}=await sb.from('pontal_vida_comments').delete().eq('id',c.id).select('id');if(error||!data?.length)throw Error('Não foi possível excluir o comentário.');}
    else writeDemo(readDemo().filter(r=>r.id!==c.id));
    await load();msg('Comentário excluído.');
   }catch(error){msg(error.message);}finally{button.disabled=false;}
  });
  const form=panel.querySelector('[data-comment-form]');
  form?.addEventListener('submit',async event=>{
   event.preventDefault();event.stopPropagation();
   if(form.dataset.saving)return;
   const body=form.elements.body.value.trim(),button=form.querySelector('button');
   if(!body||body.length>500){msg('Escreva um comentário de até 500 caracteres.');return;}
   form.dataset.saving='true';button.disabled=true;
   try{
    const row={[key]:id,body};
    if(sb){const {error}=await sb.from('pontal_vida_comments').insert(row);if(error)throw Error(error.message);}
    else writeDemo([{...row,id:crypto.randomUUID(),author_id:user,author_name:'Pessoa de exemplo',created_at:new Date().toISOString()},...readDemo()]);
    form.reset();await load();msg('Comentário publicado.');
   }catch(error){msg('Não foi possível publicar o comentário. '+error.message);}
   finally{delete form.dataset.saving;button.disabled=false;}
  });
 }
}
