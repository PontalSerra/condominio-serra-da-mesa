let connection;
function database(){
 if(!connection)connection=new Promise((resolve,reject)=>{
  const req=indexedDB.open('pontal-ronda',1);
  req.onupgradeneeded=()=>{
   req.result.createObjectStore('routes',{keyPath:'user'});
   req.result.createObjectStore('queue',{keyPath:'id'}).createIndex('route',['user','period']);
  };
  req.onerror=()=>{connection=null;reject(req.error);};
  req.onsuccess=()=>resolve(req.result);
 });
 return connection;
}
async function transaction(table,operation,write=false){
 const db=await database();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(table,write?'readwrite':'readonly');
  const request=operation(tx.objectStore(table));
  tx.oncomplete=()=>resolve(request.result);
  tx.onabort=()=>reject(tx.error||Error('Não foi possível gravar os dados da ronda no aparelho.'));
 });
}
export const routeGet=user=>transaction('routes',table=>table.get(user));
export const routeSave=route=>transaction('routes',table=>table.put(route),true);
export const routeForget=user=>transaction('routes',table=>table.delete(user),true);
export const queueGet=(user,period)=>transaction('queue',table=>table.index('route').getAll([user,period]));
export const queueSave=row=>transaction('queue',table=>table.put(row),true);
// Uma nova captura só substitui o rascunho que a pessoa acabou de conferir.
export const replaceDraft=(row,previous)=>transaction('queue',table=>{
 const req=table.get(row.id);
 req.onsuccess=()=>{
  const old=req.result;
  if(!old?.unknown||old.user!==row.user||old.period!==row.period||old.captured!==previous.captured||
     old.chosen!==previous.chosen||old.tagId!==previous.tagId){
   table.transaction.abort();return;
  }
  table.put(row);
 };
 return req;
},true);
export const queueRemove=id=>transaction('queue',table=>table.delete(id),true);
