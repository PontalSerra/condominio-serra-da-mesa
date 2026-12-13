// Somente orientações públicas. Não interpretar documentos nem consultar contas.
const site='https://pontalserra.github.io/condominio-serra-da-mesa/';
const mapa='https://www.google.com/maps/search/?api=1&query=-14.2993753%2C-48.2711598';
const menu=[
 'Olá! Sou o atendente virtual do *Pontal da Serra*.',
 'Como posso ajudar? Pode escrever ou mandar um número.',
 '1. Ver a fatura ou pagar pelo Pix\n2. Mandar o comprovante\n3. Ver o recibo\n4. Entrar no aplicativo\n5. Ver a localização\n6. Falar com o síndico'
].join('\n\n');
const opcoes=['menu','pix','comprovante','recibo','acesso','mapa','sindico'];
const mensagens={
 menu,
 pix:'Abra o aplicativo e toque em *Faturas*. Marque a conta que quer pagar e toque em *Gerar Pix das faturas selecionadas*.\n\nConfira o valor e quem vai receber antes de pagar no banco.\n'+site,
 comprovante:'Mande aqui a foto ou o PDF do comprovante do banco. Se já mandou, não precisa enviar de novo. A Administração vai conferir o pagamento.',
 recibo:'Abra *Faturas* e toque em *Pagamentos e recibos*. O recibo aparece depois que a Administração registra o pagamento.\n'+site,
 acesso:'Se recebeu o convite do síndico, abra o link e siga os passos na tela. Se estiver na tela de entrada, toque em *Primeiro acesso — criar minha conta*.\n\nJá tem conta? Entre com seu e-mail e senha.\n'+site+'\n\nSem convite? Escreva *convite*.',
 senha:'Na tela de entrada, toque em *Esqueci minha senha*. Informe seu e-mail e abra o link que chegar nele. Não mande sua senha por aqui.\n'+site,
 mapa:'*Condomínio Pontal da Serra*\nFazenda Jambo, Niquelândia (GO).\n\nToque no link para abrir o mapa. Você também pode encaminhar o link à sua visita.\n'+mapa,
 anexo:'Recebemos seu arquivo. A Administração vai conferir. Se for um comprovante, o pagamento só fica confirmado depois da conferência.',
 convite:'Deixei seu pedido de convite para o síndico. Se ainda não informou, mande seu nome e o número do lote nesta conversa. Não envie senha.',
 sindico:'Sua mensagem ficou para o síndico. Se quiser, explique aqui o que precisa. Não precisa repetir o que já contou.',
 pessoal:'Deixei sua dúvida para o síndico conferir. Se quiser acrescentar alguma informação, escreva aqui. Não envie senha.',
 audio:'Por aqui só consigo ler mensagens de texto. Pode escrever sua dúvida ou digitar *menu* para ver as opções.',
 arquivo:'Não consegui abrir esse tipo de arquivo. Se for um comprovante, envie uma foto ou um PDF de até 5 MB.',
 obrigado:'Por nada! Quando precisar, escreva *menu*.'
};
function normalizar(t){
 return String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  .replace(/[^a-z0-9]+/g,' ').trim()
  .replace(/^(?:(?:oi|ola|bom dia|boa tarde|boa noite|por favor|por gentileza) )+/,'')
  .replace(/ (?:por favor|obrigad[oa])$/,'');
}
export function assunto(m){
 if(m.type==='image'||m.type==='document'){
  const f=m[m.type];
  return /^\d{1,32}$/.test(f?.id||'')&&['application/pdf','image/jpeg','image/png'].includes(f.mime_type)&&!(f.file_size>5242880)?'anexo':'arquivo';
 }
 if(m.type==='audio')return 'audio';
 const texto=m.type==='text'?m.text?.body:m.type==='interactive'?m.interactive?.button_reply?.title:null;
 if(!texto)return null;
 const t=normalizar(texto);
 if(/^[0-6]$/.test(t))return opcoes[Number(t)];
 if(t==='gostaria de receber orientacoes da administracao sobre o primeiro acesso ao aplicativo do condominio pontal da serra')return 'acesso';
 if(/^(oi+|ola|bom dia|boa tarde|boa noite|boa tarde tudo bem|tudo bem|ajuda|menu|inicio|opcoes|oi tudo bem|me ajuda|pode me ajudar|preciso de ajuda|tenho uma duvida|bom dia tudo bem|boa noite tudo bem|opa|bom diaa+|boa tardee+|boa noitee+|bom dia tudo bom|tudo bom|iniciar|comecar|boa|bom dia pessoal)$/.test(t))return 'menu';
 if(/^(obrigad[oa]|muito obrigad[oa]|valeu|agradeco|ok obrigado)$/.test(t))return 'obrigado';
 // Mensagens mistas, de cancelamento ou com problemas devem ficar para leitura humana.
 if(/\b(sair|bloqueia|pare|parar|cancele|cancelar|descadastrar|remover|nao mande|nao quero|nao envie|nao me envie|nao autorizei|nao autorizo|autorizo pontal|stop)\b/.test(t))return null;
 if(/\b(sindico|atendente|pessoa de verdade|falar com alguem|administracao|atendimento humano|humano|seu oliveira)\b/.test(t)&&!t.includes('convite'))return 'sindico';
 if(/^(como (eu )?(vejo|tiro|consigo|pego|faco para ver)( o| meu| o meu)? recibo|me manda (o |meu )?recibo)$/.test(t))return 'recibo';
 if(/^(como (eu )?(entro|faco para entrar) no aplicativo|primeira vez|primeiro acesso ao aplicativo)$/.test(t))return 'acesso';
 if(/^(qual (e )?(a )?chave( do)? pix|quero pagar (minha |a )?(fatura|conta) (com |pelo |por )?pix|me manda o pix|como eu pago|como posso pagar|preciso (do pix|pagar)|onde pago|quero a segunda via|onde vejo (a |minha )?fatura)$/.test(t))return 'pix';
 if(/^(onde vejo minha fatura e o pix para pagar|como faco para pagar|quero pagar|quero o pix|pix|pagar|faturas?|minha fatura|conta|boleto|segunda via|2 via|como pago|como pagar|pagar pelo pix|como faco o pix|qual a chave pix|chave pix|cad[e]? (a |minha )?fatura|ver fatura)( (a |minha |o )?(fatura|conta|condominio|pix|do mes|pelo pix|por pix))?$/.test(t))return 'pix';
 if(/^(pra onde mando|onde envio|pra quem mando|para quem envio|mandar|enviar) (o |meu )?comprovante( de pagamento)?$/.test(t))return 'comprovante';
 if(/^como envio o comprovante e vejo meu recibo$/.test(t))return 'comprovante_recibo';
 if(/^(eu )?(ja paguei|paguei|fiz o pix|ja fiz o pix|comprovante|onde mando|como envio|como mando|mandar|enviar|quero enviar|quero mandar|como faco para mandar)( (o |meu )?(comprovante|pix|a conta|a fatura))?( de pagamento)?$/.test(t))return 'comprovante';
 if(/^(onde (fica|vejo|pego|esta) |como (vejo|pego|baixo) |quero |ver |baixar |cade )?(o |meu |o meu )?recibos?( de pagamento)?$/.test(t))return 'recibo';
 if(/^(esqueci|perdi|trocar|recuperar|como trocar|como recuperar|mudar)? ?(a |minha |a minha )?senha( do aplicativo)?$/.test(t))return 'senha';
 if(/^(preciso de |pedir |quero |quero receber |me mande |manda |como faco para receber )?(um |meu |o |o meu )?convite( para o aplicativo)?$/.test(t))return 'convite';
 if(/^(como (faco |faco para )?(meu |o )?|quero |fazer |meu )?(primeiro acesso|entrar|entro|acessar|acesso|aplicativo|app|cadastro|me cadastrar|baixar o aplicativo|instalar o aplicativo|link)( (no |do |ao |o )?(aplicativo|app|pontal|condominio))?( do pontal)?$/.test(t))return 'acesso';
 if(/^(como compartilho a localizacao do pontal com uma visita|localizacao|mapa|gps|endereco|como chegar|onde fica|como chego|me manda a localizacao|qual o endereco|rota)( (o |do |no |ao )?(pontal|condominio)( da serra)?)?$/.test(t))return 'mapa';
 return 'pessoal';
}
export function resposta(tema){
 if(tema==='menu')return menu;
 const texto=tema==='comprovante_recibo'?mensagens.comprovante+'\n\n'+mensagens.recibo:mensagens[tema];
 if(!texto)return null;
 const ajuda=['sindico','pessoal','convite'].includes(tema)?'\n\nPara voltar às opções, digite *menu*.':tema==='obrigado'?'':'\n\nPara falar com o síndico, digite *6*.';
 return '*Pontal da Serra · Atendimento virtual*\n'+texto+ajuda;
}
export async function atender(m,input,rpc,send){
 const tema=assunto(m);
 if(!tema||input.stop||m.group_id||m.from==='15559174910'||!/^55[1-9]\d{9,10}$/.test(m.from)||
    !/^\d{10}$/.test(String(m.timestamp))||Math.abs(Date.now()/1000-Number(m.timestamp))>3600)
  return rpc('inbound',input);
 const ticket=await rpc('support_receive',{...input,topic:tema});
 if(!ticket?.reply)return;
 await enviarResposta(m.from,tema,ticket.reply,rpc,send);
}

// Nunca registrar credenciais, conteúdo de mensagens ou o telefone no diagnóstico.
export async function enviarResposta(phone,tema,key,rpc,send){
 const result={key,provider:null};
 try{
  const res=await send({messaging_product:'whatsapp',recipient_type:'individual',type:'text',
    to:phone,biz_opaque_callback_data:'p139:'+key,
    text:{preview_url:false,body:resposta(tema)}});
  result.http=res.status;
  const data=await res.json();
  if(res.ok&&data.messages?.[0]?.id)result.provider=data.messages[0].id;
  else{
   const err=data.error||{};
   result.error=Number.isInteger(err.code)?'meta_'+err.code:'response';
   if(Number.isInteger(err.error_subcode))result.subcode=err.error_subcode;
  }
 }catch(e){
  result.error=e?.message==='Credenciais ausentes'?'configuration':e?.name==='TimeoutError'?'timeout':result.http?'response':'network';
 }
 await rpc('support_result',result);
}
