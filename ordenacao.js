const collator=new Intl.Collator('pt-BR',{numeric:true,sensitivity:'base'});
const split=value=>String(value||'').split(/\s*(?:\/|,|;)\s*/).filter(Boolean);
const key=value=>{const s=String(value).trim().toUpperCase(),m=/^(\d+)\s*-?\s*([A-Z]?)$/.exec(s);if(!m)return[Infinity,s];const n=Number(m[1]),suffix=m[2];return[(suffix&&[9,18].includes(n)?n-0.5:n),suffix];};
export function compareLots(a,b){const x=key(a),y=key(b);return x[0]-y[0]||collator.compare(x[1],y[1])||collator.compare(String(a),String(b));}
export function firstLot(lots){return [...lots].filter(Boolean).sort(compareLots)[0]||'';}
export function comparePeople(a,b,mode='name'){
 const x=firstLot(a.lots||[]),y=firstLot(b.lots||[]);
 const lotOrder=x&&y?compareLots(x,y):x?-1:y?1:0;
 return (mode==='lot'?lotOrder:0)||collator.compare(a.name||'',b.name||'')||lotOrder||collator.compare(a.id||'',b.id||'');
}
export function sortReport(report,mode='name',lotLookup=()=>[]){
 if(!report)return report;
 const headers=report.headers||[],name=headers.findIndex(x=>/respons[aá]vel|propriet[aá]rio|cond[oô]mino|^nome$|^unidade$/i.test(x)),lot=headers.findIndex(x=>/^lote/i.test(x));
 const rows=[...(report.rows||[])];
 if(name>=0||lot>=0)rows.sort((a,b)=>comparePeople({name:name>=0?String(a[name]??''):'',lots:lot>=0?split(a[lot]):lotLookup(a[name])},{name:name>=0?String(b[name]??''):'',lots:lot>=0?split(b[lot]):lotLookup(b[name])},mode));
 return {...report,rows,sections:report.sections?.map(s=>sortReport(s,mode,lotLookup)),sortMode:mode};
}
