// Cada conta tem seu próprio histórico nesta instalação. Não usar a fila de
// sincronização do app, exportações administrativas ou cache de respostas.
const chunkSize=128;
let database;
function open(){
 if(!database)database=new Promise((resolve,reject)=>{
  const req=indexedDB.open('pontal-trilhas',1);
  req.onupgradeneeded=()=>{
   req.result.createObjectStore('trips',{keyPath:['user','id']});
   req.result.createObjectStore('chunks');
  };
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>resolve(req.result);
 }).catch(err=>{database=null;throw err;});
 return database;
}
async function transaction(write,run){
 const db=await open();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(['trips','chunks'],write?'readwrite':'readonly');
  tx.onabort=()=>reject(tx.error||Error('Armazenamento indisponível'));
  const req=run(tx.objectStore('trips'),tx.objectStore('chunks'));
  tx.oncomplete=()=>resolve(req?.result);
 });
}
const prefix=keys=>IDBKeyRange.bound(keys,[...keys,[]]);
export async function listTrips(user){
 if(!user)return [];
 return (await transaction(false,trips=>trips.getAll(prefix([user])))).sort((a,b)=>b.start-a.start);
}
export async function loadPoints({user,id}){
 return (await transaction(false,(_,chunks)=>chunks.getAll(prefix([user,id])))).flat();
}
export function saveTrip(trip){
 const {points,...data}=trip;
 const count=points?.length;
 const tail=count?points.slice(Math.floor((count-1)/chunkSize)*chunkSize):null;
 if(points)data.count=trip.count=count;
 return transaction(true,(trips,chunks)=>{
  trips.put(data);
  if(tail)chunks.put(tail,[data.user,data.id,Math.floor((count-1)/chunkSize)]);
 });
}
export function deleteTrip({user,id}){
 return transaction(true,(trips,chunks)=>{
  trips.delete([user,id]);
  chunks.delete(prefix([user,id]));
 });
}
