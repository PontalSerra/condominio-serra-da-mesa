export const manualFields={
 energy:'Energia elétrica',water:'Água',fee:'Taxa de condomínio',salary:'Salário do caseiro',
 caretakerUtilities:'Consumos da casa do caseiro',lighting:'Iluminação e áreas comuns',
 provision13:'Provisão de 13º',vacation:'Provisão de férias + 1/3',legacyExtra:'Outros rateios e despesas',solar:'Energia solar'
};
export const sheetRounding='sheetRounding';
export const sheetRoundingLabel='Arredondamento da planilha';
export function sheetItemLabel(code){
 return {lighting:'Iluminação pública, energia e água do caseiro',provision13:'13º salário e férias'}[code]||manualFields[code];
}
const cents=value=>Math.round((Number(value)+Number.EPSILON)*100);
export function manualRoster(data,p,financialLots){
 if(p.revision_open){
  return data.invoices.filter(i=>i.period_id===p.id).map(i=>{
   const owner=data.owners.find(o=>o.id===i.owner_id);
   return {owner:owner||{id:i.owner_id,name:i.snapshot?.owner_name||'Cadastro histórico'},
    lots:i.snapshot?.lot_numbers?.map(number=>({number}))||(owner?financialLots(data,owner.id):[])};
  });
 }
 return data.owners.filter(o=>o.active!==false).map(owner=>({owner,lots:financialLots(data,owner.id)})).filter(r=>r.lots.length);
}
export function manualCalculation(data,p,reference,financialLots){
 const plan=p.manual_billing,roster=manualRoster(data,p,financialLots),keys=Object.keys(manualFields);
 const errors=[];
 if(!plan)errors.push('Salve a planilha manual para retificar esta competência.');
 if(!roster.length)errors.push('Nenhum responsável encontrado para o fechamento manual.');
 if(plan&&Object.keys(plan.rows||{}).length!==roster.length)errors.push('A lista de responsáveis mudou. Confira a planilha manual novamente.');
 const result=roster.map(({owner,lots})=>{
  const row=plan?.rows?.[owner.id]||{};
  if(plan&&keys.some(k=>typeof row[k]!=='number'||!Number.isFinite(row[k])||row[k]<0))errors.push('Confira os valores manuais de '+owner.name+'.');
  const items=keys.map(code=>({code,label:plan?.consolidated_columns?sheetItemLabel(code):manualFields[code],amount:Number(row[code])||0,detail:plan?.consolidated_columns?'':'Lançamento manual'}));
  if(Object.hasOwn(row,sheetRounding)){
   const adjustment=row[sheetRounding];
   if(typeof adjustment!=='number'||!Number.isFinite(adjustment)||Math.abs(adjustment)>0.09||cents(adjustment)/100!==adjustment)errors.push('Confira o arredondamento da planilha de '+owner.name+'.');
   items.push({code:sheetRounding,label:sheetRoundingLabel,amount:Number(adjustment)||0});
  }
  const previous=data.invoices.filter(i=>i.owner_id===owner.id&&i.period_id<p.id).sort((a,b)=>b.period_id.localeCompare(a.period_id))[0];
  const credit=(previous?.items||[]).filter(i=>['rounding','rounding_carry'].includes(i.code)).reduce((sum,i)=>sum+cents(i.amount),0);
  const base=items.reduce((sum,i)=>sum+cents(i.amount),0);
  if(credit)items.push({code:'rounding_discount',label:'Desconto do arredondamento anterior',amount:-credit/100});
  if(credit>base)items.push({code:'rounding_carry',label:'Crédito de arredondamento a utilizar',amount:(credit-base)/100});
  return {owner,lots,items,total:Math.max(0,base-credit)/100};
 });
 return {...reference,result,errors,manual:true,missing:[],lightingError:false,unallocated:false,unallocatedLighting:false};
}
export function manualAmount(value,code){
 const input=String(value??'').trim();
 if(!(code===sheetRounding?/^-?0([.,]0[0-9])?$/:/^\d{1,8}([.,]\d{1,2})?$/).test(input))throw Error('Preencha com valores de até duas casas decimais. Use zero quando não houver cobrança.');
 return Number(input.replace(',','.'));
}
