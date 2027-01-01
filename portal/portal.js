import {data,hora} from './dados.js?v=1.1.0';
import {iniciarFichas} from './guia.js?v=1.1.0';
import {prepararMidia} from './midia.js?v=1.1.0';
const $=q=>document.querySelector(q);
const origem=$('#hoje').dataset.origem;
const server=origem+'/functions/v1/portal-pontal?acao=';
const url='https://pontalserra.github.io/condominio-serra-da-mesa/portal/';
const ilustracoes=[
 ['Amanhecer no lago','Névoa entre as serras e reflexo dourado do sol na água','O lago de Serra da Mesa recebe, entre outras, as águas dos rios Tocantins, das Almas e Maranhão. Na ilustração, o sol mal passou da serra e a névoa ainda cobre a margem.'],
 ['A hora da pescaria','Canoa à sombra de uma árvore junto à água azul','O tucunaré atrai muitos pescadores a Serra da Mesa. Ele também está na marca do Pontal. Na beira do lago, a conversa sobre aquele peixe que escapou costuma durar mais que a pescaria.'],
 ['Noite de luar','Céu estrelado sobre uma canoa ao luar','Tem noite em que a Lua abre um caminho de luz sobre a água. Consulte a fase e os horários da Lua em Hoje no Pontal para planejar a próxima noite na varanda.'],
 ['Cores do Cerrado','Arara-canindé em um ipê-amarelo','O azul das costas e o amarelo do peito ajudam a reconhecer a arara-canindé. Nesta ilustração ela está entre as flores de um ipê-amarelo, outra cor marcante do Cerrado.']
];
const cards=[...document.querySelectorAll('[data-paisagem]')];
const paisagens=cards.map(b=>{
 const img=b.querySelector('img');
 return [b.querySelector('span').textContent,img.alt,b.dataset.paisagem,img.getAttribute('src')];
});
const album=paisagens.slice();
let slide=0,zoom=0,colecao=paisagens;
const menu=$('#menu'),hamb=$('#abre-menu');
function toggle(show){menu.classList.toggle('aberto',show);hamb.setAttribute('aria-expanded',String(show))}
hamb.onclick=()=>toggle(!menu.classList.contains('aberto'));
document.addEventListener('click',e=>{if(!hamb.contains(e.target))toggle(false)});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&menu.classList.contains('aberto')){toggle(false);hamb.focus();}
 if($('#foto').open&&['ArrowRight','ArrowLeft'].includes(e.key))openArt(zoom+(e.key==='ArrowRight'?1:-1));
});
for(const b of document.querySelectorAll('.sair'))b.onclick=()=>b.closest('dialog').close();
function notify(msg,title='Pontal da Serra'){
 $('#titulo-msg').textContent=title;$('#mensagem p').textContent=msg;
 if(!$('#mensagem').open)$('#mensagem').showModal();
}
$('#partilhar').onclick=async()=>{
 try{
  if(navigator.share)return await navigator.share({title:'Pontal da Serra',url});
  await navigator.clipboard.writeText(url);notify('O endereço do portal foi copiado.');
 }catch(e){if(e.name!=='AbortError')notify(url,'Endereço do portal')}
};
function contar(){
 const n=v=>String(v).padStart(2,'0');
 $('#contador').textContent=n(slide+1)+' / '+n(album.length);
}
function cover(i){
 slide=(i+album.length)%album.length;
 const [titulo,alt,,src]=album[slide],img=$('#vista');
 const mensal=slide===paisagens.length;
 img.onerror=slide===0?null:()=>cover(0);
 img.src=src;img.alt=mensal?'Foto de '+alt:alt;
 $('#desc-vista').textContent=mensal?titulo+' · '+alt:titulo;
 contar();
}
function openArt(i,grupo=colecao){
 colecao=grupo;
 zoom=(i+grupo.length)%grupo.length;
 const [title,alt,desc,src]=grupo[zoom];
 $('#arte').src=src||'img/pontal-'+zoom+'.webp';$('#arte').alt=alt;
 $('#ordem').textContent=(zoom+1)+' / '+grupo.length;
 $('#legenda').textContent=title;$('#contexto').textContent=desc;
 const a=$('#ref-arte');a.hidden=grupo!==ilustracoes||zoom===2;
 if(!a.hidden){
  a.href=zoom===3?'https://zoo.df.gov.br/arara-caninde-ara-ararauna':'https://goias.gov.br/turismo/conheca-goias/';
  a.textContent=zoom===3?'Conheça a arara-canindé · Zoo de Brasília':'Leia sobre o lago · Goiás Turismo';
 }
 if(!$('#foto').open)$('#foto').showModal();
}
cards.forEach((b,i)=>b.onclick=()=>openArt(i,paisagens));
for(const b of document.querySelectorAll('[data-foto]'))b.onclick=()=>openArt(+b.dataset.foto,ilustracoes);
for(const b of document.querySelectorAll('[data-dir]'))b.onclick=()=>{
 const delta=Number(b.dataset.dir);
 if($('#foto').open)openArt(zoom+delta);else cover(slide+delta);
};
let cam;
$('#passear').onclick=async()=>{
 const scene=$('#cenario');
 $('#passeio').showModal();
 try{
  if(!cam){scene.textContent='Preparando o passeio…';cam=(await import('./passeio.js')).passeio(scene)}
  if($('#passeio').open)cam.show();
 }catch{scene.textContent='Não foi possível abrir o passeio. Feche e tente novamente.'}
};
$('#passeio').onclose=()=>cam?.pause();
// Apenas a área reservada depende dos dois arquivos do aplicativo.
let cliente;
async function conectar(){
 const [{createClient}]=await Promise.all([import('../vendor/supabase.js'),import('../config.js')]);
 const config=window.PONTAL_CONFIG;
 if(config?.supabaseUrl!==origem||!config.supabaseAnonKey)throw Error('Configuração indisponível.');
 const client=createClient(origem,config.supabaseAnonKey,{auth:{detectSessionInUrl:false,autoRefreshToken:false}});
 client.auth.onAuthStateChange(ev=>{
  if(['SIGNED_OUT','USER_DELETED'].includes(ev)&&$('#privado').open)$('#privado').close();
 });
 return client;
}
async function token(){
 if(!cliente)cliente=conectar().catch(()=>{
  cliente=undefined;
  throw Error('Não foi possível abrir a área dos moradores. Confira a conexão e reabra a página.');
 });
 const {data:{session},error}=await (await cliente).auth.getSession();
 if(error||!session?.access_token)throw Object.assign(Error('Entre no aplicativo e depois volte a esta página.'),{status:401});
 return session.access_token;
}
async function api(name,body,priv=false){
 const isForm=body instanceof FormData;
 const controle=new AbortController();
 const falha=body?'Não foi possível confirmar a operação. Confira a conexão antes de repetir.':'Não foi possível carregar os dados. Confira a conexão e tente novamente.';
 const executar=async()=>{
  const headers={};
  if(priv)headers.Authorization='Bearer '+await token();
  if(controle.signal.aborted)throw Error(falha);
  if(body&&!isForm)headers['Content-Type']='application/json';
  let r,result;
  try{
   r=await fetch(server+name,{headers,method:body?'POST':'GET',body:body&&!isForm?JSON.stringify(body):body,cache:'no-store',signal:controle.signal});
   result=await r.json();
  }catch{throw Error(falha)}
  if(!r.ok)throw Object.assign(Error(result?.erro||falha),{status:r.status});
  if(!result||result.erro||(!body&&!Array.isArray(result.itens)))throw Error(falha);
  return result;
 };
 // O prazo cobre a obtenção da sessão e a leitura completa da resposta.
 let timer;
 const limite=new Promise((_,reject)=>{
  timer=setTimeout(()=>{controle.abort();reject(Error(falha))},isForm?90000:body?37000:10000);
 });
 try{return await Promise.race([executar(),limite])}finally{clearTimeout(timer)}
}
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&$('#privado').open&&!$('#redigir').open&&!$('#painel form'))privateArea();
});
window.onpagehide=()=>{if($('#privado').open)$('#privado').close()};

const form=$('#envio'),controls=form.elements;
let asMember=false;
function allowCover(){
 const enable=controls.publico.value==='todos'&&midia.foto();
 $('#autoriza-capa').hidden=!enable;
 if(!enable)controls.capa.checked=false;
}
const midia=prepararMidia(form,allowCover);
const padrao=controls.relato.placeholder;
controls.publico.onchange=()=>{
 allowCover();
 controls.consentimento.checked=false;
};
function compose(member=false,especie=''){
 if(asMember!==member){
  controls.consentimento.checked=false;controls.capa.checked=false;
 }
 asMember=member;
 if(especie&&!controls.relato.value&&!controls.assinatura.value&&!controls.arquivo.files.length){
  controls.categoria.value='memoria';
  controls.relato.placeholder=especie+' no Pontal. Que detalhe chamou sua atenção?';
 }
 allowCover();$('#redigir').showModal();
}
function dicaCategoria(){
 controls.relato.placeholder=({receita:'Conte o nome da receita, os ingredientes e como preparar.',memoria:'O que aconteceu nesse dia no Pontal?'})[controls.categoria.value]||padrao;
}
controls.categoria.onchange=dicaCategoria;
$('.escrever').onclick=()=>compose();
iniciarFichas(nome=>compose(false,nome));
const modalEnvio=$('#redigir');
let enviando=false;
modalEnvio.oncancel=e=>{if(enviando)e.preventDefault()};
modalEnvio.onclose=()=>{midia.pausar()};
form.onsubmit=async e=>{
 e.preventDefault();
 const b=form.querySelector('[type=submit]'),status=form.querySelector('.aviso');
 if(b.disabled||enviando)return;
 const fd=new FormData(form);
 const travar=estado=>{
  enviando=estado;
  for(const c of [...controls,modalEnvio.querySelector('.sair')])c.disabled=estado;
 };
 try{
  const file=midia.arquivo();fd.delete('arquivo');
  travar(true);midia.pausar();
  if(file)fd.append('arquivo',file,file.type==='image/jpeg'?'foto.jpg':'video.mp4');
  status.textContent='Enviando para revisão…';
  const r=await api('enviar',fd,asMember);
  if(!r.recebido)throw Error('O envio ainda não foi confirmado.');
  form.reset();midia.limpar();dicaCategoria();status.textContent='';modalEnvio.close();
  notify('A administração vai conferir o conteúdo antes de liberá-lo para o público que você escolheu.','Lembrança recebida');
 }catch(e){status.textContent=e.message}finally{travar(false)}
};

function node(tag,value,cls){
 const el=document.createElement(tag);
 if(value!=null)el.textContent=value;
 if(cls)el.className=cls;
 return el;
}
function button(label,handler,cls='acao'){
 const b=node('button',label,cls);b.type='button';b.onclick=async()=>{
  if(b.disabled)return;b.disabled=true;
  try{await handler(b)}catch(e){notify(e.message,'Não foi possível concluir')}finally{b.disabled=false}
 };
 return b;
}
const kinds={visita:'Recado',memoria:'Memória',receita:'Receita'};
function post(x,mode,state,reload){
 const a=node('article',null,'post'),box=node('div',null,'bloco');
 if(x.arquivo&&x.url){
  const photo=x.arquivo.endsWith('.jpg'),tag=node(photo?'img':'video');
  if(photo){tag.alt='Foto enviada por '+x.assinatura;tag.loading='lazy'}
  else{tag.controls=true;tag.playsInline=true;tag.preload='none'}
  tag.src=x.url;
  tag.onerror=()=>tag.replaceWith(button('Reabrir arquivo',reload,'link'));
  a.append(tag);
 }else if(x.arquivo)box.append(node('p','Arquivo indisponível.','aviso'));
 const title=node('h3',x.assinatura);
 const when=x.epoca?' · '+x.epoca:'';
 const who=x.publico==='todos'?'Público':'Só moradores';
 box.append(node('span',kinds[x.categoria]+when+(mode!=='livro'?' · '+who:''),'data'),title,node('p',x.relato));
 const meta='Enviado em '+data(x.criado,{dateStyle:'short'});
 box.append(node('small',meta+(x.capa&&mode!=='livro'?' · Capa autorizada':'')));
 if(mode==='interno'&&state.morador&&x.capa){
  const picked=state.voto===x.id;
  const vote=button(picked?'Seu voto neste mês':'Votar para a próxima capa',async()=>{
   if(picked)return;
   await api('votar',{id:x.id},true);await reload();
   notify('Você pode mudar seu voto até o fim do mês.','Voto registrado');
  });
  vote.setAttribute('aria-pressed',picked);box.append(vote);
 }
 if(mode==='revisar'){
  const actions=node('div',null,'botoes'),schedule=node('input');schedule.type='datetime-local';
  const decide=async status=>{
   const approve=status==='aprovado',when=approve&&schedule.value?new Date(schedule.value+':00-03:00').toISOString():null;
   if(approve&&when&&Date.parse(when)<=Date.now())throw Error('Escolha um horário futuro ou deixe a data em branco.');
   const message=approve?'Liberar para '+(x.publico==='todos'?'qualquer pessoa na internet':'os moradores')+(when?' em '+data(when)+' às '+hora(when):' agora')+'?':'Arquivar esta publicação e retirá-la de exibição?';
   if(!confirm(message))return;
   await api('decidir',{id:x.id,estado:status,quando:when},true);await privateArea(true);publicFeed();
  };
  if(x.estado==='pendente'){
   const label=node('label','Agendar para (opcional, hora de Brasília)');label.append(schedule);box.append(label);
   if(!x.arquivo||x.url)actions.append(button('Aprovar',()=>decide('aprovado'),'botao'));
  }
  if(x.estado==='aprovado')box.append(node('small',(Date.parse(x.publicar_em)>Date.now()?'Programado para ':'Publicado em ')+data(x.publicar_em,{dateStyle:'short',timeStyle:'short'})));
  if(x.estado!=='arquivado')actions.append(button('Arquivar',()=>decide('arquivado')));
  box.append(actions);
 }
 a.append(box);return a;
}
function list(host,mode,preset){
 const tabs=node('div',null,'filtros'),items=node('div'),pager=node('div',null,'botoes');
 host.replaceChildren(tabs,items,pager);
 const review=mode==='revisar',pub=mode==='livro';
 const choices=review?{pendente:'Para revisar',aprovado:'Aprovadas',arquivado:'Arquivadas'}:{'':'Tudo',visita:'Recados',memoria:'Linha do tempo',receita:'Receitas',foto:'Álbum'};
 if(!pub&&!review&&preset.morador)choices.capa='Votar na capa';
 let filter=review?'pendente':'',page=0,seq=0;
 async function refresh(first){
  const id=++seq;
  items.replaceChildren(node('p','Consultando…'));pager.replaceChildren();
  for(const b of tabs.children)b.setAttribute('aria-pressed',b.dataset.filter===filter);
  let result;
  try{
   result=first||await api(mode+'&pagina='+page+'&'+(review?'estado':'categoria')+'='+filter,undefined,!pub);
  }catch(e){
   if(id===seq)items.replaceChildren(node('p',e.message),button('Tentar novamente',()=>refresh(),'link'));
   return;
  }
  if(id!==seq||!host.isConnected)return;
  if(pub&&!page){
   const n=paisagens.length;
   if(result.destaque?.url){
    const first=album.length===n;
    album[n]=['Foto do mês',result.destaque.assinatura,'',result.destaque.url];
    if(slide===n||(first&&slide===0))cover(n);else contar();
   }else if(album.length>n){album.length=n;cover(slide%n)}
  }
  items.replaceChildren();
  if(result.itens.length){
   const grid=node('div',null,filter==='memoria'?'cronologia':'grade');
   for(const x of result.itens)grid.append(post(x,mode,result,()=>refresh()));
   items.append(grid);
  }else if(!page){
   const empty=node('div',null,'vazio');
   if(review)empty.append(node('p','Nenhuma publicação nesta fila.'));
   else if(!filter)empty.append(node('h3','Qual é a sua primeira lembrança do Pontal?'),node('p','Vale contar da primeira pescaria, daquele almoço em família ou de uma noite de prosa na varanda. As lembranças aprovadas para este espaço vão aparecer aqui.'));
   else empty.append(node('p',({capa:'Ainda não há fotos autorizadas para a votação.',receita:'O caderno está à espera da primeira receita.',memoria:'A linha do tempo começa com a primeira memória aprovada.',visita:'Ainda não há recados publicados.',foto:'Ainda não há fotos ou vídeos publicados.'})[filter]));
   items.append(empty);
  }
  const go=async delta=>{page+=delta;await refresh();tabs.scrollIntoView({block:'start'})};
  if(page)pager.append(button('Anterior',()=>go(-1)));
  if(result.mais)pager.append(button('Próxima',()=>go(1)));
 }
 for(const [key,name] of Object.entries(choices)){
  const b=button(name,()=>{filter=key;page=0;return refresh()});b.dataset.filter=key;tabs.append(b);
 }
 refresh(preset);
}
function publicFeed(){list($('#publico'),'livro')}
publicFeed();

function box(title){
 const details=node('details');details.append(node('summary',title));$('#painel').append(details);return details;
}
async function privateArea(reopen=false){
 const panel=$('#painel'),modal=$('#privado');
 if(!modal.open)modal.showModal();
 const load=node('p','Conferindo seu acesso…');panel.replaceChildren(load);
 try{
  const me=await api('interno',undefined,true);
  if(!modal.open||!load.isConnected)return;
  panel.replaceChildren();
  if(me.admin){
   const review=box('Revisar publicações · '+(me.pendentes>100?'100+':me.pendentes)+' na fila');
   const queue=node('div');review.append(queue);
   review.ontoggle=()=>{if(review.open)list(queue,'revisar')};
   review.open=me.pendentes>0||reopen===true;
   const rain=box('Informar a chuva medida no Pontal');
   const rainForm=node('form');
   rainForm.innerHTML='<div class="dupla"><label>De (Brasília)<input name="de" type="datetime-local" required></label><label>Até (Brasília)<input name="ate" type="datetime-local" required></label></div><label>Chuva acumulada em mm<input name="mm" type="number" required min="0" step="0.1" max="1500"></label><button class="botao">Publicar leitura do pluviômetro</button>';
   rain.append(rainForm);
   rainForm.onsubmit=async e=>{
    e.preventDefault();const fields=rainForm.elements,b=rainForm.querySelector('button');if(b.disabled)return;b.disabled=true;
    try{
     await api('chuva',{inicio:fields.de.value+':00-03:00',fim:fields.ate.value+':00-03:00',mm:Number(fields.mm.value)},true);
     rainForm.reset();rain.open=false;document.dispatchEvent(new Event('pontal:chuva'));notify('A leitura local foi publicada.');
    }catch(e){notify(e.message)}finally{b.disabled=false}
   };
   const failed=$('#hoje').dataset.pendentes;
   if(failed)panel.append(node('p','Atualização pendente de '+failed+'.','aviso'));
  }
  if(me.morador){
   const birthdays=box('Aniversariantes do mês');
   birthdays.append(node('p',me.festas.map(x=>x.dia+' · '+x.nome).join(' / ')||'Ainda não há aniversários autorizados para este mês.'));
   birthdays.append(button((me.aniversario?'Retirar autorização':'Autorizar meu nome e dia do aniversário')+' no portal dos moradores',async()=>{
    await api('aniversario',{aceito:!me.aniversario},true);privateArea();
   },'link'));
  }
  panel.append(node('p','Aqui você vê as lembranças públicas e as reservadas aos moradores. Cada morador pode escolher uma foto por mês para a próxima capa.','pequeno'),button('Enviar lembrança',()=>compose(true),'botao'));
  const listHost=node('div');panel.append(listHost);list(listHost,'interno',me);
 }catch(e){
  if(!modal.open||!load.isConnected)return;
  const login=node('a','Área do condômino','botao');login.href='../';login.target='_blank';login.rel='noopener';
  panel.replaceChildren(node('p',e.message),login,button('Já entrei, conferir acesso',privateArea,'link'));
 }
}
$('#privado').onclose=()=>{
 $('#painel').replaceChildren();
 if(location.hash==='#moradores')history.replaceState(null,'',location.pathname+location.search);
};
for(const b of document.querySelectorAll('.moradores'))b.onclick=()=>privateArea();
function openLink(){if(location.hash==='#moradores'&&!$('#privado').open)privateArea()}
window.addEventListener('hashchange',openLink);openLink();
