// Painel público independente. Gerar o trecho de index.html com qa-portal/embutir-hoje.cjs.
import {paintDay} from './dados.js?v=1.1.0';
import {iniciarGuia} from './guia.js?v=1.1.0';

const id=nome=>document.getElementById(nome);
const secao=id('hoje');
const url=secao.dataset.origem+'/functions/v1/portal-pontal?acao=hoje';
const guia=iniciarGuia();
const botoes=[id('atualizar'),...document.querySelectorAll('[data-repetir]')];
let dados={},ocupado=false,ultima=0,erro=false,repeticao=0,chuvaNova=false;

function mostrar(aguardar){
 const agora=Date.now();
 paintDay(dados,agora,aguardar);
 guia(dados,agora,aguardar);
 const faltam=['tempo','lago','lua'].filter(k=>!dados[k]?.valor||dados[k].pendente);
 if(dados.chuva?.pendente)faltam.push('chuva');
 secao.dataset.pendentes=faltam.join(', ');
 const incompleto=!aguardar&&(erro||faltam.length>0||id('graus').classList.contains('pendente')||id('fase').classList.contains('pendente'));
 id('nova-consulta').hidden=!incompleto;
 id('repetir-horas').hidden=aguardar||(!erro&&!id('graus').classList.contains('pendente')&&!id('fase').classList.contains('pendente'));
 id('estado-dia').textContent=erro?'Falha na consulta. Confira sua conexão.':'Alguns dados ainda estão indisponíveis.';
}

// O prazo inclui a leitura do corpo. Não depende de AbortSignal.timeout no celular.
async function consultar(){
 const controle=new AbortController();
 let timer;
 const limite=new Promise((_,reject)=>{
  timer=setTimeout(()=>{controle.abort();reject(Error('Consulta demorada'))},8000);
 });
 const ler=async()=>{
  const r=await fetch(url,{signal:controle.signal,cache:'no-store',credentials:'omit'});
  if(!r.ok)throw Error('Falha na consulta');
  const info=await r.json();
  if(!info||typeof info!=='object'||Array.isArray(info)||info.erro)throw Error('Resposta inválida');
  if(info.tempo?.valor&&!Array.isArray(info.tempo.valor.horas))throw Error('Previsão inválida');
  return info;
 };
 try{return await Promise.race([ler(),limite])}finally{clearTimeout(timer)}
}

async function atualizar(repetir=true){
 if(ocupado)return;
 clearTimeout(repeticao);
 ocupado=true;
 for(const b of botoes){b.disabled=true;b.textContent='Atualizando…'}
 try{
  dados=await consultar();
  erro=false;
 }catch{
  erro=true;
  // Manter apenas as leituras da página atual, identificadas como pendentes.
  for(const v of Object.values(dados))if(v&&typeof v==='object')v.pendente=true;
  if(repetir&&navigator.onLine!==false)repeticao=setTimeout(()=>atualizar(false),1500);
 }finally{
  ultima=Date.now();
  ocupado=false;
  for(const b of botoes){b.disabled=false;b.textContent=b.id==='atualizar'?'Atualizar dados':'Tentar novamente'}
  try{mostrar(false)}catch{
   dados={};erro=true;mostrar(false);
  }
  if(chuvaNova){chuvaNova=false;atualizar()}
 }
}

function retomar(){
 if(document.hidden)return;
 if(ultima)mostrar(false);
 if(erro||Date.now()-ultima>60000)atualizar();
}
for(const b of botoes)b.onclick=()=>atualizar();
document.addEventListener('pontal:chuva',()=>{if(ocupado)chuvaNova=true;else atualizar()});
document.addEventListener('visibilitychange',retomar);
window.addEventListener('pageshow',e=>{if(e.persisted)retomar()});
window.addEventListener('online',()=>{if(erro)atualizar()});
setInterval(()=>{
 if(document.hidden)return;
 if(ultima)mostrar(false);
 if(Date.now()-ultima>900000)atualizar();
},60000);
mostrar(true);
id('abrir-condicoes').hidden=true;
id('atualizar').hidden=false;
atualizar();
