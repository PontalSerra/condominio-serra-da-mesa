// O ponto é o da rota do Pontal, arredondado conforme as regras do MET.
const point='lat=-14.2994&lon=-48.2712';
const headers={'User-Agent':'PontalDaSerra/1.0 github.com/PontalSerra/condominio-serra-da-mesa'};
const asNum=x=>x!=null&&String(x).trim()!==''&&Number.isFinite(Number(String(x).replace(',','.')))?Number(String(x).replace(',','.')):null;
export const dia=(t=Date.now())=>new Date(t-10800000).toISOString().slice(0,10);
const day=86400000;
async function source(url,ms=11000){
 const r=await fetch(url,{headers,signal:AbortSignal.timeout(ms)});
 if(!r.ok) throw Error('fonte '+r.status);
 return r;
}
export function forecast(data){
 const hours=data.properties.timeseries.slice(0,48).map(e=>{
  const instant=e.data.instant.details,mm=e.data.next_1_hours?.details.precipitation_amount;
  return {hora:e.time,c:asNum(instant.air_temperature),vento:asNum(instant.wind_speed),mm:asNum(mm)};
 }).filter(v=>v.c!==null&&Date.parse(v.hora)+3600000>Date.now());
 if(!hours.length)throw Error('sem horas válidas');
 return {horas:hours,modelo:data.properties.meta.updated_at};
}
const norm=s=>s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f"']/g,'').replace(/[^a-z0-9]+/g,'');
export async function reservoir(stream){
 let index,tail='',rows=[];
 const read=l=>{
  if(!l.trim())return;
  if(!index){
   const h=l.split(';').map(norm);
   index=[/^din(instante|medicao|data)|^data/,/^(nomreservatorio|nomusina|nomeusina)/,/^val(nivelmontante|cotamontante|nivelreservatorio|cotamon)/,/^val(volumeutil|volutil|percentualvolumeutil|porcentagemvolumeutil)/].map(re=>h.findIndex(s=>re.test(s)));
   if(index.includes(-1))throw Error('colunas ONS '+h.join(',').slice(0,400));
   return;
  }
  if(!/mesa/i.test(l))return;
  const cells=l.split(';').map(x=>x.replaceAll('"','').trim());
  const [dt,nome,h,v]=index.map(i=>cells[i]);
  if(!['serradamesa','serramesa','uheserradamesa'].includes(norm(nome||'')))return;
  const d=dt.slice(0,10).replace(/^(\d\d)\/(\d\d)\/(\d{4})$/,'$3-$2-$1');
  const m=asNum(h),vol=asNum(v);
  if(/^\d{4}-\d\d-\d\d$/.test(d)&&m>0&&m<1000&&vol!==null&&vol>=0&&vol<=110&&d<=dia())rows.push({dia:d,m,vol});
 };
 for await(const s of stream.pipeThrough(new TextDecoderStream())){
  const lines=(tail+s).split('\n');tail=lines.pop();lines.forEach(read);
 }
 read(tail);return rows;
}
export function result(rows){
 rows=rows.slice().sort((a,b)=>b.dia.localeCompare(a.dia));
 if(!rows.length)throw Error('Serra da Mesa sem leitura');
 const last=rows[0],before=new Date(Date.parse(last.dia)-7*day).toISOString().slice(0,10);
 const old=rows.find(r=>r.dia===before);
 return {...last,variacao:old?Math.round((last.m-old.m)*100):null,anterior:old?.dia||null};
}
async function lake(){
 const year=+dia().slice(0,4);
 const from=async y=>reservoir((await source('https://ons-aws-prod-opendata.s3.amazonaws.com/dataset/dados_hidrologicos_di/DADOS_HIDROLOGICOS_RES_'+y+'.csv',26000)).body);
 let rows=[];
 try{rows=await from(year)}catch(e){if(dia().slice(5)>'01-12')throw e;}
 if(dia().slice(5)<='01-12'){try{rows.push(...await from(year-1))}catch(e){if(!rows.length)throw e;}}
 return result(rows);
}
async function met(key){
 const url=key==='tempo'?'locationforecast/2.0/compact?'+point:'sunrise/3.0/moon?'+point+'&date='+dia()+'&offset=-03%3A00';
 const r=await source('https://api.met.no/weatherapi/'+url);
 const data=await r.json(),p=data.properties;
 if(key==='tempo')return forecast(data);
 if(asNum(p.moonphase)===null)throw Error('fase lunar');
 return {dia:dia(),nasce:p.moonrise?.time||null,poente:p.moonset?.time||null,angulo:asNum(p.moonphase)};
}
export async function region(db){
 const path='portal_web_dados';
 const current=await db(path+'?select=*');
 const update=async rec=>{
  const k=rec.nome;
  if(k==='chuva'||Date.parse(rec.tentar_apos)>Date.now())return rec;
  const now=new Date().toISOString(),url=path+'?nome=eq.'+k;
  const later=ms=>new Date(Date.now()+ms).toISOString();
  const lock=await db(url+'&tentar_apos=lte.'+now,'PATCH',{tentar_apos:later(90000)});
  if(!lock.length)return rec;
  try{
   const dados=k==='lago'?await lake():await met(k);
   const exp=k==='lua'?Math.max(600000,Date.parse(dia()+'T03:00:00Z')+day-Date.now()):k==='lago'?4*3600000:3600000;
   const [saved]=await db(url,'PATCH',{dados,coletado:now,tentar_apos:later(exp),falha:false});
   return saved;
  }catch(e){
   console.warn('portal / '+k+': '+String(e.message).slice(0,460));
   const [saved]=await db(url,'PATCH',{tentar_apos:later(900000),falha:true});
   return saved;
  }
 };
 const rows=await Promise.all(current.map(update));
 return Object.fromEntries(rows.map(r=>[r.nome,{valor:r.dados,consulta:r.coletado,pendente:r.falha}]));
}
