// Worker clássico para a câmera do Pontal. A foto não sai do dispositivo.
importScripts('./vendor/ocr/tesseract-core-lstm.js');
self.onmessage=async ({data:{wasm,model,image}})=>{
 try{
  const engine=await TesseractCore({wasmBinary:new Uint8Array(wasm)});
  const stream=new Blob([model]).stream().pipeThrough(new DecompressionStream('gzip'));
  engine.FS.writeFile('/eng.traineddata',new Uint8Array(await new Response(stream).arrayBuffer()));
  const reader=new engine.TessBaseAPI();
  if(reader.Init(null,'eng',1)===-1)throw Error('Modelo indisponível');
  reader.SetVariable('tessedit_pageseg_mode','11');
  reader.SetVariable('user_defined_dpi','220');
  engine.FS.writeFile('/input',new Uint8Array(image));
  if(reader.SetImageFile(1,0)===1)throw Error('Foto ilegível');
  reader.Recognize(null);
  self.postMessage(reader.GetUTF8Text());
 }catch{self.postMessage('');}
};
