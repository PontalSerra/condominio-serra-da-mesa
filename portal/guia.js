// Os dias do portal sempre mudam à meia-noite de Brasília.
import {solarTimes} from '../temas.js';
import {dia,hora,data,faseLunar,valor,horarioLua} from './dados.js?v=1.1.0';

const umaHora=3600000;
const id=nome=>document.getElementById(nome);
const valido=t=>Number.isFinite(Date.parse(t));
export const naPiracema=d=>d>='2026-11-01' && d<='2027-02-28';

// Cada previsão corresponde à hora que começa no instante informado pelo MET.
// Descartar horas vencidas, manter lacunas e jamais transformar ausência em zero.
export function janela(leituras,agora,amanha=false,inicio=''){
 const diaAlvo=dia(agora+(amanha?24*umaHora:0));
 const sol=solarTimes(Date.parse(diaAlvo+'T12:00:00Z'));
 const mapa=new Map();
 for(const item of leituras||[]){
  const t=Date.parse(item.hora);
  if(Number.isFinite(t)&&t+umaHora>agora&&dia(t)===diaAlvo&&Number.isFinite(item.c))mapa.set(t,item);
 }
 const opcoes=Array.from(mapa.keys()).sort((a,b)=>a-b);
 const cedo=Math.floor(sol.sunrise/umaHora)*umaHora;
 const primeira=amanha&&mapa.has(cedo)?cedo:opcoes[0];
 const atual=mapa.has(Number(inicio))?Number(inicio):primeira;
 const linhas=[];
 if(!opcoes.length)return {diaAlvo,sol,opcoes,atual,linhas};
 const ate=Math.min(atual+6*umaHora,Date.parse(diaAlvo+'T00:00:00-03:00')+24*umaHora);
 for(let t=atual;t<ate;t+=umaHora)linhas.push({t,medida:mapa.get(t)});
 return {diaAlvo,sol,opcoes,atual,linhas};
}

// Projeção esquemática do disco. O terminador é meia elipse de raio |cos(fase)|.
export function disco(angulo){
 if(!Number.isFinite(angulo))return '';
 const a=((angulo%360)+360)%360;
 if(a===0)return '';
 const raio=Math.abs(45*Math.cos(a*Math.PI/180)).toFixed(3);
 const borda=a<180?0:1;
 const lado=a>90&&a<270?borda:1-borda;
 return 'M50 5 A45 45 0 0 '+borda+' 50 95 A'+raio+' 45 0 0 '+lado+' 50 5Z';
}
function luaHoje(lua,hoje,aguarda){
 const m=lua?.valor;
 const ok=m?.dia===hoje&&Number.isFinite(m.angulo);
 id('luz').setAttribute('d',ok?disco(m.angulo):'');
 document.querySelector('.disco').toggleAttribute('hidden',!ok);
 id('lua-titulo').textContent='Lua de hoje'+(ok?' · '+faseLunar(m.angulo).toLocaleLowerCase('pt-BR'):'');
 id('lua-horas').textContent=ok?
  'Nascer · '+horarioLua(m.nasce,hoje)+'\nPôr da Lua · '+horarioLua(m.poente,hoje)+(lua.pendente?'\nAtualização pendente':''):
  (aguarda?'Consultando…':'Atualização pendente');
 const ativa=naPiracema(hoje);
 for(const nome of ['aviso-defeso','norma-go','periodo-defeso'])id(nome).hidden=!ativa;
 id('periodo-defeso').textContent=ativa?'Defeso até 28/02/2027':'';
}
function celula(linha,rotulo,cabecalho=false){
 const el=document.createElement(cabecalho?'th':'td');
 if(cabecalho)el.scope='row';
 else el.dataset.rotulo=['','Temp.','Vento','Chuva'][linha.children.length];
 el.textContent=rotulo;
 linha.append(el);
}
function tabela(periodo,tempo,carregando){
 const {sol,diaAlvo,atual,opcoes,linhas}=periodo;
 const escolha=id('a-partir');
 const chave=opcoes.join(',');
 if(escolha.dataset.opcoes!==chave){
  escolha.replaceChildren(...opcoes.map(t=>new Option(hora(t),String(t))));
  escolha.dataset.opcoes=chave;
 }
 escolha.disabled=!linhas.length;
 escolha.value=String(atual);
 id('dia-lago').textContent=data(diaAlvo+'T12:00Z',{weekday:'short',day:'2-digit',month:'2-digit'});
 id('amanhecer').textContent=hora(sol.sunrise);
 id('entardecer').textContent=hora(sol.sunset);
 id('tabela-horas').hidden=!linhas.length;
 document.querySelector('.de-hora label').hidden=escolha.hidden=!linhas.length;
 const status=id('janela');
 const resumo=linhas.length?linhas.length+(linhas.length===1?' horário':' horários'):(carregando?'Consultando…':'Previsão indisponível para este dia.');
 if(status.textContent!==resumo)status.textContent=resumo;
 const rows=linhas.map(({t,medida:r})=>{
  const tr=document.createElement('tr');
  celula(tr,hora(t),true);
  celula(tr,valor(r?.c,' °C'));
  celula(tr,valor(Number.isFinite(r?.vento)?r.vento*3.6:null,' km/h',0));
  celula(tr,valor(r?.mm,' mm'));
  return tr;
 });
 id('prever-horas').replaceChildren(...rows);
 const incompleta=linhas.some(({medida:r})=>!Number.isFinite(r?.vento)||!Number.isFinite(r?.mm));
 const consulta=tempo?.consulta;
 const fonte=valido(consulta)?' · Consulta em '+data(consulta)+' às '+hora(consulta):'';
 id('estimativa').textContent='Previsão do MET Norway para a região do Pontal'+fonte+'. Horário de Brasília.'+
  (incompleta?' Traço indica dado indisponível.':'')+(tempo?.pendente?' Atualização pendente.':'');
}
export function iniciarGuia(){
 let info={},amanha=false,escolha='',ultimoDia='',carregando=true;
 const botoes=document.querySelectorAll('[data-dia]');
 function pintar(agora=Date.now()){
  const hoje=dia(agora);
  if(ultimoDia!==hoje){amanha=false;escolha='';ultimoDia=hoje}
  for(const b of botoes)b.setAttribute('aria-pressed',String(Boolean(+b.dataset.dia)===amanha));
  const periodo=janela(info.tempo?.valor?.horas,agora,amanha,escolha);
  if(escolha&&String(periodo.atual)!==escolha)escolha='';
  tabela(periodo,info.tempo,carregando);
  luaHoje(info.lua,hoje,carregando);
 }
 for(const b of botoes)b.addEventListener('click',()=>{
  const proximo=b.dataset.dia==='1';
  if(proximo!==amanha){amanha=proximo;escolha='';pintar()}
 });
 id('a-partir').addEventListener('change',e=>{escolha=e.currentTarget.value;pintar()});
 return (dados,agora,espera=false)=>{info=dados;carregando=espera;pintar(agora)};
}

const fichas=[
 {
  nome:'Arara-canindé',classe:'arara',especie:'Ara ararauna',
  alt:'Ilustração da arara com peito dourado, asas azuis e linhas pretas no rosto branco.',
  dica:'Procure o azul das asas e o amarelo do peito. De perto, repare nas linhas finas de penas pretas ao redor dos olhos.',
  curiosidade:'Viu uma passar? Olhe de novo. É comum as canindés voarem aos pares, com as asas quase se tocando.',
  fonte:'Zoológico de Brasília',link:'https://www.zoo.df.gov.br/arara-caninde-ara-ararauna'
 },
 {
  nome:'Ipê-amarelo-do-cerrado',classe:'ipe',especie:'Handroanthus ochraceus',
  alt:'Ilustração de um ramo de ipê com flores amarelas em forma de trombeta e botões fechados.',
  dica:'O amarelo aparece em cachos nas pontas dos galhos. De lado, cada flor lembra uma pequena trombeta.',
  curiosidade:'Vale ficar de olho na copa por alguns minutos. As flores atraem abelhas e beija-flores.',
  fonte:'ICMBio · Cerrado em Flores (PDF)',link:'https://www.gov.br/icmbio/pt-br/centrais-de-conteudo/publicacoes/publicacoes-diversas/outros/CerradoemFlores.pdf#page=12'
 },
 {
  nome:'Tucano-toco',classe:'tucano',especie:'Ramphastos toco',
  alt:'Ilustração de um tucano preto, de garganta branca e bico alaranjado com a ponta preta.',
  dica:'O bico grande, alaranjado e com uma mancha preta na ponta, se destaca entre as folhas das árvores frutíferas.',
  curiosidade:'Às vezes dá para ouvi-lo antes de vê-lo. Seu chamado grave lembra um mugido, daí o apelido goiano de tucano-boi.',
  fonte:'Zoológico de Brasília',link:'https://zoo.df.gov.br/tucano'
 },
 {
  nome:'Pequizeiro',classe:'pequi',especie:'Caryocar brasiliense',
  alt:'Ilustração de uma folha com três partes e de um pequi aberto, com a polpa amarela à vista.',
  dica:'Mesmo sem fruto, uma pista está na ponta do ramo. Cada folha se divide em três partes largas, de bordas recortadas.',
  curiosidade:'As flores claras parecem pequenos pincéis. Quando aparece o pequi, a casca verde esconde a polpa amarela, tão conhecida no arroz goiano.',
  fonte:'Guia do pequi · ISPN (PDF)',link:'https://www.portalsdr.ba.gov.br/_portal/anexos/anexo_acervo_digital/ISPN_boas_praticas_manejo_aproveitamento_extrativismo_sustentavel_Pequi.pdf#page=9'
 }
];
export function iniciarFichas(registrar){
 let atual=0;
 const modal=id('ficha');
 function abrir(i){
  atual=(i+fichas.length)%fichas.length;
  const f=fichas[atual];
  id('numero-ficha').textContent='Cerrado · '+(atual+1)+' de '+fichas.length;
  id('retrato').className='prancha '+f.classe;
  id('retrato').setAttribute('aria-label',f.alt);
  id('nome-especie').textContent=f.nome;
  id('cientifico').textContent=f.especie;
  id('dica').textContent=f.dica;
  id('curiosidade').textContent=f.curiosidade;
  id('referencia').textContent=f.fonte;
  id('referencia').href=f.link;
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
 }
 for(const b of document.querySelectorAll('[data-especie]'))b.onclick=()=>abrir(+b.dataset.especie);
 id('anterior-ficha').onclick=()=>abrir(atual-1);
 id('proxima-ficha').onclick=()=>abrir(atual+1);
 modal.addEventListener('keydown',e=>{
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();abrir(atual+(e.key==='ArrowRight'?1:-1))}
 });
 id('registrar').onclick=()=>{modal.close();registrar(fichas[atual].nome)};
}
