import {solarTimes} from '../temas.js';
const zone='America/Sao_Paulo';
export const data=(t,options={day:'2-digit',month:'2-digit'})=>new Date(t).toLocaleString('pt-BR',{timeZone:zone,...options});
export const hora=t=>data(t,{hour:'2-digit',minute:'2-digit'});
export const dia=t=>new Date(t-10800000).toISOString().slice(0,10);
const n=(x,d=1)=>x.toLocaleString('pt-BR',{maximumFractionDigits:d});
export const valor=(x,unit,d)=>Number.isFinite(x)?n(x,d)+unit:'—';
const hour=3600000;
export function faseLunar(angle){
 const idx=Math.floor((angle+22.5)/45)%8;
 return ['Nova','Crescente','Quarto crescente','Gibosa crescente','Cheia','Gibosa minguante','Quarto minguante','Minguante'][idx];
}
export function horarioLua(t,hoje){
 if(!Number.isFinite(Date.parse(t)))return 'sem horário';
 return hora(t)+(dia(Date.parse(t))===hoje?'':' de '+data(t));
}
export function paintDay(info={},now=Date.now(),loading=false){
 const el=id=>document.getElementById(id);
 function write(id,val,pending=false){
  const node=el(id);node.textContent=val;node.classList.toggle('pendente',pending);
 }
 const next=(id,sub,desc)=>{
  write(id,loading?'Consultando…':'Atualização pendente',true);write(sub,desc);
 };
 const today=dia(now),date=today+'T12:00:00-03:00';
 write('data',data(date,{weekday:'long',day:'numeric',month:'long'}));
 const sun=solarTimes(Date.parse(date));
 write('hora-sol',hora(sun.sunset));write('sol-dia','Nascer do sol às '+hora(sun.sunrise));
 const {tempo,lua,lago,chuva}=info;
 const h=(tempo?.valor?.horas||[]).find(r=>Number.isFinite(r.c)&&Date.parse(r.hora)<=now&&Date.parse(r.hora)+hour>now);
 if(h){
  write('graus',valor(h.c,' °C'));write('previsao',hora(h.hora)+' · Vento '+valor(Number.isFinite(h.vento)?h.vento*3.6:null,' km/h',0)+(tempo.pendente?' · Atualização pendente':''));
  write('tempo-info','Estimativa para o ponto de referência do Pontal. Chuva prevista para cada hora. Consulta de '+data(tempo.consulta)+' às '+hora(tempo.consulta)+'.'+(tempo.pendente?' Atualização pendente.':''));
 }else{
  next('graus','previsao','Previsão para o Pontal');
  write('tempo-info','Ainda não há previsão válida para esta hora.');
 }
 const rain=chuva?.valor;
 write('pluvio',rain?'Pluviômetro do Pontal · '+valor(rain.mm,' mm')+' entre '+data(rain.inicio)+' às '+hora(rain.inicio)+' e '+data(rain.fim)+' às '+hora(rain.fim)+'.':'Ainda não há leitura do pluviômetro no Pontal.');
 const lake=lago?.valor;
 if(lake&&Number.isFinite(lake.m)){
  const old=lago.pendente||Date.parse(today)-Date.parse(lake.dia)>2*86400000;
  const change=Number.isFinite(lake.variacao)?(lake.variacao===0?'Sem variação':(lake.variacao>0?'Subiu ':'Caiu ')+Math.abs(lake.variacao)+' cm')+' em 7 dias':'';
  write('nivel',lake.m.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})+' m');
  write('reservatorio',data(lake.dia+'T12:00Z')+(change?' · '+change:'')+(old?' · Atualização pendente':''));
  write('lago-info','Leitura de '+data(lake.dia+'T12:00Z',{dateStyle:'long'})+'. Volume útil de '+valor(lake.vol,'%',2)+'.'+(change?' '+change+'.':' Sem comparação disponível para sete dias.'));
 }else{
  next('nivel','reservatorio','Serra da Mesa');write('lago-info','Aguardando leitura do reservatório.');
 }
 const moon=lua?.valor;
 if(moon?.dia===today&&Number.isFinite(moon.angulo)){
  write('fase',faseLunar(moon.angulo));write('iluminada',valor((1-Math.cos(moon.angulo*Math.PI/180))*50,'% iluminada',0));
  write('lua-info','Nascer da Lua · '+horarioLua(moon.nasce,today)+' · Pôr da Lua · '+horarioLua(moon.poente,today)+'.'+(lua.pendente?' Atualização pendente.':''));
 }else{
  next('fase','iluminada','Fase da Lua');write('lua-info','Aguardando os horários da Lua para hoje.');
 }
}
