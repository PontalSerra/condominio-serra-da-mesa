// ZIP sem recomprimir os JPEGs. O diretório central usa nomes UTF-8.
export function photoZip(files) {
 const encoder=new TextEncoder(), parts=[], directory=[];
 let offset=0, directorySize=0;
 for(const {name,bytes} of files){
  const file=encoder.encode(name);
  let crc=-1;
  for(const byte of bytes){
   crc^=byte;
   for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xEDB88320:0);
  }
  crc=(crc^-1)>>>0;
  const make=(size,fields)=>{
   const a=new Uint8Array(size+file.length),v=new DataView(a.buffer);
   for(const [at,value,width=2] of fields)width===4?v.setUint32(at,value,true):v.setUint16(at,value,true);
   a.set(file,size);return a;
  };
  const local=make(30,[[0,0x04034b50,4],[4,20],[6,0x800],[12,33],[14,crc,4],[18,bytes.length,4],[22,bytes.length,4],[26,file.length]]);
  const central=make(46,[[0,0x02014b50,4],[4,20],[6,20],[8,0x800],[14,33],[16,crc,4],[20,bytes.length,4],[24,bytes.length,4],[28,file.length],[42,offset,4]]);
  parts.push(local,bytes);directory.push(central);offset+=local.length+bytes.length;directorySize+=central.length;
 }
 const end=new Uint8Array(22),v=new DataView(end.buffer);
 v.setUint32(0,0x06054b50,true);v.setUint16(8,files.length,true);v.setUint16(10,files.length,true);
 v.setUint32(12,directorySize,true);v.setUint32(16,offset,true);
 return new Blob([...parts,...directory,end],{type:'application/zip'});
}
