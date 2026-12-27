// A série identifica o medidor físico. Nunca usar estes valores como leituras de consumo.
export const individualMeter=t=>!!t?.meter_id&&!!t.lot_number&&['water','energy'].includes(t.kind);
const normalized=value=>typeof value==='string'?value.trim().toUpperCase():'';
export function validSerial(value){
 const serial=normalized(value);
 return /^[A-Z0-9][A-Z0-9._/-]{4,39}$/.test(serial)&&/[0-9]/.test(serial)?serial:'';
}

// A ausência da chave indica que o cadastro não pôde ser verificado.
// Uma chave vazia, por sua vez, permite oferecer o primeiro cadastro.
export function joinMeterIds(targets,ids){
 const serials=new Map();
 for(const row of Array.isArray(ids)?ids:[]){
  if(!row?.meter_id||typeof row.serial_number!=='string')continue;
  serials.set(row.meter_id,serials.has(row.meter_id)?null:normalized(row.serial_number));
 }
 return targets.map(t=>{
  if(!individualMeter(t))return t;
  const {serial_number,...rest}=t;
  const serial=serials.get(t.meter_id);
  return serial==null||t.absence_reason?rest:{...rest,serial_number:serial};
 });
}

const conflict='A série e a etiqueta indicam medidores diferentes. Confira a placa e tire outra foto.';
const duplicate='A identificação corresponde a mais de um medidor. Peça ajuda à administração.';
const used='Este medidor já foi fotografado ou não está disponível nesta ronda.';
function otherMeter(targets,target,serial){
 return targets.some(t=>t.meter_id!==target.meter_id&&
   (normalized(t.code)===serial||normalized(t.serial_number)===serial||normalized(t.pendingSerial)===serial));
}

export function validateNewSerial(value,target,targets){
 const serial=validSerial(value);
 if(!serial)throw Error('Confira a série da placa. Use de 5 a 40 caracteres, com pelo menos um algarismo.');
 if(!individualMeter(target)||target.absence_reason||target.serial_number!==''||target.photo?.received_at)
  throw Error('Cadastro indisponível. Confira o medidor e atualize a ronda.');
 if(otherMeter(targets,target,serial))throw Error('A série ou o código já pertence a outro medidor. Confira a placa.');
 return serial;
}

// Sem etiqueta só se aprende um vínculo novo. Uma série lida que já identifique
// algum medidor ou código nunca pode ser redirecionada pelo seletor.
export function firstMeterChoices(targets,available,detected){
 const readings=[...new Set((Array.isArray(detected)?detected:[]).map(validSerial).filter(Boolean))];
 if(readings.length>1||readings.some(serial=>otherMeter(targets,{},serial)))return [];
 return available.flatMap(item=>{
  const t=targets.find(x=>x.meter_id===item.meter_id);
  if(!individualMeter(t)||t.serial_number!==''||t.absence_reason||t.photo?.received_at||t.pendingSerial)return [];
  const same=targets.filter(x=>x.lot_number===t.lot_number&&x.kind===t.kind);
  if(same.length>1&&(!t.label||same.some(x=>x.meter_id!==t.meter_id&&normalized(x.label)===normalized(t.label))))return [];
  const label='Lote '+t.lot_number+' · '+(t.kind==='water'?'Água':'Energia')+(same.length>1?' · '+t.label:'');
  return [{target:t,label,suggestion:readings[0]||''}];
 });
}

// Todos os medidores são comparados antes de filtrar os pendentes. Um já fotografado
// não pode tornar uma série duplicada aparentemente única.
export function matchMeter(targets,available,detected,tagId=null){
 const readings=[...new Set((Array.isArray(detected)?detected:[]).map(validSerial).filter(Boolean))];
 const tag=tagId?targets.find(t=>t.meter_id===tagId):null;
 const usable=t=>t&&!t.absence_reason&&!t.photo?.received_at&&available.some(item=>item.meter_id===t.meter_id);
 if(tagId&&!usable(tag))return {blocked:used};
 if(tag&&!individualMeter(tag))return {target:tag};
 const matches=targets.filter(t=>individualMeter(t)&&readings.includes(validSerial(t.serial_number)));
 if(tag&&matches.some(t=>t.meter_id!==tagId))return {blocked:conflict};
 if(matches.length>1)return {blocked:duplicate};
 const target=tag||matches[0];
 if(!target)return {manual:true};
 if(!usable(target))return {blocked:used};
 if(readings.some(n=>otherMeter(targets,target,n)))return {blocked:tag?conflict:duplicate};
 // A etiqueta própria pode aparecer na mesma imagem que a série.
 const numbers=readings.filter(n=>n!==normalized(target.code)||n===validSerial(target.serial_number));
 if(!tag&&(numbers.length!==1||numbers[0]!==validSerial(target.serial_number)))return {manual:true};
 if(target.serial_number&&numbers.length&&!numbers.includes(validSerial(target.serial_number)))return {blocked:conflict};
 return {target,offer:target.serial_number==='',suggestion:target.serial_number===''&&numbers.length===1?numbers[0]:''};
}

// A digitação só substitui uma leitura ausente. Um QR ou uma série legível
// continuam sujeitos à conferência da própria foto, inclusive em caso de conflito.
export function canEnterSerial(available,detected,tagId){
 return !tagId&&Array.isArray(detected)&&!detected.length&&
  available.some(t=>individualMeter(t)&&!t.absence_reason&&!t.photo?.received_at&&!t.pendingSerial&&validSerial(t.serial_number));
}
export function matchEnteredSerial(targets,available,detected,tagId,value){
 if(!canEnterSerial(available,detected,tagId))
  return {blocked:'Não é possível confirmar por digitação. Confira a foto e a etiqueta.'};
 const serial=validSerial(value);
 if(!serial)return {blocked:'Digite a série completa da placa, incluindo zeros e sinais.'};
 // A mesma busca da câmera verifica duplicatas na rota inteira, inclusive
 // fotos recebidas, códigos de etiqueta e séries em espera de confirmação.
 const match=matchMeter(targets,available,[serial]);
 if(match.blocked)return match;
 if(!match.target||match.target.pendingSerial)
  return {blocked:'Série não encontrada entre os medidores pendentes. Confira a placa ou use a etiqueta.'};
 return {target:match.target};
}

export async function readPlate(blob,targets){
 let timer;
 try{
  const detect=import('./ronda-reconhecer.js').then(m=>m.detectarSeries(blob,targets));
  const result=await Promise.race([detect,new Promise(resolve=>{timer=setTimeout(()=>resolve([]),10000);})]);
  return Array.isArray(result)?result:[];
 }catch{return [];}finally{clearTimeout(timer);}
}
