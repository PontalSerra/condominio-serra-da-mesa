import test from 'node:test';
import assert from 'node:assert/strict';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import {cardVerificationURL,formatCPF,memberCardHtml,verificationHtml,verificationToken,cardAddress} from '../carteirinha.js';
const token='d3516986-8f64-47d5-89bb-c065f9f7eb2e';
const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
test('QR legível contém somente URL e código aleatório, inclusive em subpasta',()=>{
 const url=cardVerificationURL(token,'https://pontalserra.github.io/condominio-serra-da-mesa/index.html?x=1#old');
 assert.equal(url,'https://pontalserra.github.io/condominio-serra-da-mesa/verificar-carteirinha.html#'+token);
 assert.equal(new URL(url).search,'');assert.equal(verificationToken(new URL(url).hash),token);
 const qr=QRCode.create(url,{errorCorrectionLevel:'M'}),scale=4,margin=4,size=(qr.modules.size+2*margin)*scale,rgba=new Uint8ClampedArray(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const row=Math.floor(y/scale)-margin,col=Math.floor(x/scale)-margin;
  const dark=row>=0&&col>=0&&row<qr.modules.size&&col<qr.modules.size&&qr.modules.get(row,col),offset=(y*size+x)*4;
  rgba[offset]=rgba[offset+1]=rgba[offset+2]=dark?0:255;rgba[offset+3]=255;
 }
 assert.equal(jsQR(rgba,size,size).data,url);
 assert.throws(()=>cardVerificationURL('CPF-52998224725','https://example.invalid/app/'));
 assert.equal(verificationToken('#<script>'),null);
});
test('carteirinha mostra CPF integral formatado, foto e lotes sem duplicatas',()=>{
 const html=memberCardHtml({full_name:'EXEMPLO <script>',cpf:'52998224725',number:'PDS-EXEMPLO',lots:[{number:'18-B'},{number:'2'},{number:'18-A'},{number:'2'}],issued_on:'2026-11-30',relationship:'linked'},{h,photoURL:'https://example.invalid/foto?a=1&b=2'});
 assert.equal(formatCPF('52998224725'),'529.982.247-25');
 assert.match(html,/529\.982\.247-25/);assert.match(html,/EXEMPLO &lt;script&gt;/);assert.match(html,/a=1&amp;b=2/);
 assert.match(html,/ASSOCIADO AUTORIZADO/);assert.match(html,/30\/11\/2026/);
 assert.equal((html.match(/member-card-lot">2</g)||[]).length,1);
 assert.ok(html.indexOf('member-card-lot">2<')<html.indexOf('member-card-lot">18-A<'));
});
test('consulta pública não renderiza dados pessoais, mesmo se recebidos por engano',()=>{
 const html=verificationHtml({valid:true,number:'PDS-EXEMPLO',issued_on:'2026-11-30',message:'Registro ativo',full_name:'NOME SECRETO',cpf:'52998224725',photo_path:'foto-privada',lots:[{number:'LOTE SECRETO'}]},{h});
 assert.match(html,/REGISTRO ATIVO/);assert.match(html,/PDS-EXEMPLO/);assert.doesNotMatch(html,/NOME SECRETO|52998224725|foto-privada|LOTE SECRETO/);
 assert.doesNotMatch(verificationHtml({valid:false,message:'Sem conexão'},{h}),/REGISTRO ATIVO|Carteirinha confirmada/);
});

test('QR da carteirinha tem identificador interpolado para tela comum e tela inteira',()=>{const card={lots:[],full_name:'Pessoa Exemplo',cpf:'52998224725'};const html=memberCardHtml(card,{h,qrId:'full-qr'});assert.match(html,/id="full-qr"/);assert.match(html,/id="full-qr-status"/);assert.doesNotMatch(html,/\$\{h/);});

test('modelo aprovado identifica titular, parentesco, endereço e separa dois lotes por e',()=>{const data={full_name:'Pessoa Exemplo',cpf:'52998224725',birth_date:'2000-01-02',phone:'61999990000',address:{street:'Rua Exemplo',number:'12',district:'Centro',city:'Cidade',uf:'DF',cep:'70000000'},lots:[{number:'4'},{number:'5'}],relationship:'co_owner'};let html=memberCardHtml(data,{h});assert.match(html,/CARTEIRA DIGITAL DO ASSOCIADO/);assert.match(html,/TITULAR/);assert.match(html,/02\/01\/2000/);assert.match(html,/Fazenda Jambo/);assert.match(html,/Lagoa Serra da Mesa/);assert.match(html,/member-card-lot">4<\/span><span class="member-card-lot-join">e<\/span><span class="member-card-lot">5/);assert.match(html,/Rua Exemplo, 12/);html=memberCardHtml({...data,relationship:'authorized',kinship:'Sobrinha'},{h});assert.match(html,/FAMILIAR — SOBRINHA/);assert.doesNotMatch(html,/TITULAR/);});
