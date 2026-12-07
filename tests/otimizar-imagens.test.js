import test from 'node:test';
import assert from 'node:assert/strict';
import {optimizeImage,SOCIAL_IMAGE_LIMIT} from '../otimizar-imagens.js';
test('social image limit is 150 kB',()=>assert.equal(SOCIAL_IMAGE_LIMIT,150000));
test('PDF is never recompressed',async()=>{const file={size:5000000,type:'application/pdf'};assert.equal(await optimizeImage(file),file);});
test('small evidence photo remains unchanged',async()=>{const file={size:800000,type:'image/png'};assert.equal(await optimizeImage(file),file);});
test('empty files are refused',async()=>{await assert.rejects(optimizeImage({size:0}),/Escolha uma imagem/);});
