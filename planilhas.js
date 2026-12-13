let loading;
export function loadSheets(){
 if(globalThis.XLSX)return Promise.resolve(globalThis.XLSX);
 if(!loading)loading=new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  const fail=()=>{loading=null;script.remove();reject(Error('Não foi possível abrir as planilhas. Confira a conexão e tente de novo.'));};
  script.src=new URL('./vendor/xlsx.full.min.js',document.baseURI).href;
  script.onload=()=>globalThis.XLSX?resolve(globalThis.XLSX):fail();
  script.onerror=fail;
  document.head.append(script);
 });
 return loading;
}
