// Só os arquivos públicos do leitor entram no cache. Os números do visor
// não identificam um aparelho. Nunca completar ou corrigir dígitos por aproximação.
const assets=[
 ['tesseract-core-lstm.wasm','220e2e87551edccb85519796a170469f8ab2a8055216789e3b8b1ada18b7bc2b'],
 ['eng.traineddata.gz','45b4cb346724ac1774f1c36f42f182b887bcdb28ebe63e6fff90ac41f3fcff91']
];
async function asset([name,expected]){
 const url=new URL('./vendor/ocr/'+name,location.href).href;
 const cache=await globalThis.caches?.open('pontal-ronda-ocr-v1').catch(()=>null);
 const cached=await cache?.match(url);
 const response=cached||await fetch(url,{cache:'no-store',credentials:'omit'});
 if(!response.ok)throw Error('Leitor indisponível');
 const bytes=await response.arrayBuffer();
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 if(hash!==expected){if(cached)await cache.delete(url);throw Error('Leitor incompleto');}
 if(!cached&&cache)await cache.put(url,new Response(bytes)).catch(()=>{});
 return bytes;
}
let preparing;
function load(){
 if(!preparing)preparing=Promise.all(assets.map(asset)).finally(()=>{preparing=null;});
 return preparing;
}
export async function prepararLeitor(){
 if(!globalThis.Worker||!globalThis.DecompressionStream||!globalThis.WebAssembly)return false;
 try{
  await load();
  const cache=await caches.open('pontal-ronda-ocr-v1');
  const files=await Promise.all(assets.map(([name])=>cache.match(new URL('./vendor/ocr/'+name,location.href).href)));
  return files.every(Boolean);
 }catch{return false;}
}
export function seriesDaPlaca(text,targets=[]){
 const ids=new Set(),known=new Set(targets.map(t=>t.serial_number?.toUpperCase().trim()).filter(Boolean));
 for(const line of text.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').split(/[\r\n]+/)){
  // Tesseract também devolve "NO" ou "N°" para Nº.
  const marker=/(?:^|\s)(?:SERIE|SERIAL(?:\s+NO)?|S\s*\/\s*N|N(?:[. ]?[º°O]|R)?[.°º]?|NUMERO)(?:\s*[:#-]\s*|\s+)([A-Z0-9][A-Z0-9._/-]{4,39})(?=\s|$)/g;
  for(const match of line.matchAll(marker)){
   const value=match[1];
   if(/\d/.test(value)&&!/[._/-]$/.test(value)&&!/^\d+[.,]\d+$/.test(value)&&!/^\s*(?:KWH|M3|M³|WH|LITROS)(?=\s|$|[.,])/.test(line.slice(match.index+match[0].length)))ids.add(value);
  }
  for(const token of line.split(/\s+/)){
   if(known.has(token)&&/[A-Z]/.test(token)&&/[0-9]/.test(token))ids.add(token);
  }
 }
 return [...ids];
}
async function photoText(blob){
 if(!globalThis.Worker||!globalThis.DecompressionStream||!globalThis.WebAssembly)return '';
 const [[wasm,model],image]=await Promise.all([load(),blob.arrayBuffer()]);
 // Faz uma cópia para não transferir o buffer compartilhado com outra chamada.
 const worker=new Worker('./ronda-ocr-worker.js');
 let timer;
 try{
  return await new Promise(resolve=>{
   timer=setTimeout(()=>resolve(''),7000);
   worker.onmessage=event=>resolve(event.data);
   worker.onerror=()=>resolve('');
   worker.postMessage({wasm,model,image},[image]);
  });
 }finally{clearTimeout(timer);worker.terminate();}
}
async function factoryCodes(blob){
 if(!globalThis.BarcodeDetector)return [];
 const codes=await new BarcodeDetector().detect(blob);
 return codes.map(c=>c.rawValue.trim().toUpperCase()).filter(s=>/^[A-Z0-9][A-Z0-9._/-]{4,39}$/.test(s)&&/[0-9]/.test(s));
}
export async function detectarSeries(blob,targets=[]){
 const [text,codes]=await Promise.all([photoText(blob).catch(()=>''),factoryCodes(blob).catch(()=>[])]);
 return [...new Set([...seriesDaPlaca(text,targets),...codes])];
}
