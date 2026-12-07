// Social photos never retain the original or EXIF. Evidence uses a conservative policy.
export const SOCIAL_IMAGE_LIMIT=150000;
export async function optimizeImage(file,{social=false}={}){
 if(!file?.size)throw Error('Escolha uma imagem.');
 if(!file.type.startsWith('image/')){if(social)throw Error('Selecione uma fotografia.');return file;}
 if(!social && file.size<=1000000)return file;
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;await image.decode();
  const long=Math.max(image.naturalWidth,image.naturalHeight);if(!long)throw Error('Imagem inválida.');
  const limit=social?SOCIAL_IMAGE_LIMIT:4500000;
  for(const max of social?[1280,1080,900,720,540]:[long]){
   const scale=Math.min(1,max/long), canvas=document.createElement('canvas');
   canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
   const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('Não foi possível preparar a imagem.');
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
   for(const q of social?[.88,.78,.68,.58,.48]:[.96,.93,.90]){
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',q));
    if(blob&&blob.size<=limit&&(social||blob.size<file.size)){
     return new File([blob],(file.name||'foto').replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg'});
    }
   }
  }
  if(!social)return file;
  throw Error('Não foi possível preparar essa foto. Escolha outra imagem.');
 }catch(e){if(!social)return file;throw e;}finally{URL.revokeObjectURL(url);}
}
