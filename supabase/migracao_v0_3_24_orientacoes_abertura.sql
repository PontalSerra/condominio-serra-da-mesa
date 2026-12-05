BEGIN;

-- Mantém as posições já percorridas. Cada frase repetida abaixo passa a ensinar uma ação concreta.
UPDATE pontal_private.opening_campaign_cards AS card
SET title=tip.title, body=tip.body
FROM (VALUES
 ('01','Comece pelo Início','No Início, você encontra seus lotes, a fatura mais recente e os últimos avisos. Use essa tela como ponto de partida.'),
 ('03','Baixe uma fatura em PDF','Em Faturas, abra a cobrança que quer guardar. Toque em Imprimir / salvar PDF e escolha a opção de salvar do seu aparelho.'),
 ('08','Ache o Estatuto','O menu Estatuto traz o texto para leitura e o botão Abrir Estatuto (PDF). Assim você pode consultar uma regra quando surgir uma dúvida.'),
 ('14','Quem está na gestão','Em Gestão, confira quem integra a administração e o Conselho Fiscal, além das datas dos mandatos registrados.'),
 ('16','Onde estão os documentos do mês','Em Explicação do mês, escolha a competência. Ali aparecem os documentos que a administração publicou para aquele mês.'),
 ('17','Veja a data do pagamento','Abra Pagamentos e consulte Meus pagamentos. A lista mostra os recebimentos que a administração já registrou no seu cadastro.'),
 ('18','Avise que voltou do lago','Quando chegar, abra Vida no Pontal e toque em Já voltei no seu plano de navegação. O horário da volta fica registrado.'),
 ('19','Consulte os documentos da energia solar','Em Energia Solar, procure Documentos do investimento solar para abrir notas fiscais, garantias e comprovantes divulgados.'),
 ('22','Veja os projetos da comunidade','Em Projetos, confira o que está em votação, o que já foi aprovado e os demais resultados, conforme os registros publicados.'),
 ('24','Os pagamentos da sua cota solar','Em Meu investimento, veja a sua cota da energia solar, quanto já foi recebido e quanto ainda falta para completar a contribuição.'),
 ('25','Dê uma olhada na agenda','Em Vida no Pontal, procure as publicações da categoria Agenda para conferir as datas e orientações de eventos divulgados.'),
 ('26','Leitura anterior e atual','Em Meu consumo, compare a leitura anterior com a atual na linha do mês. A diferença é o consumo registrado no período.'),
 ('27','Fatura em retificação','Se aparecer Em retificação, aguarde o novo fechamento antes de gerar o pagamento dessa fatura.'),
 ('28','Pagamento parcial e saldo','Ao abrir a fatura, observe os abatimentos e o saldo que falta pagar. Pagamentos registrados reduzem o saldo daquela cobrança.'),
 ('29','Mostre a carteirinha na horizontal','Em Minha carteirinha, toque em Abrir carteirinha na horizontal para exibir sua identificação com mais espaço na tela.'),
 ('30','Conheça o diretório de moradores','Em Vida no Pontal, abra o diretório. Dá para buscar os cartões publicados por nome, lote ou nome do rancho.'),
 ('31','Instale o Pontal no celular','No rodapé, abra Instalação e primeiro acesso. O guia mostra como colocar o ícone do Pontal na tela inicial do seu celular.'),
 ('co-01','Confira seus lotes vinculados','No Início, a área Meus lotes mostra os números que você pode consultar com a sua conta. Se algum estiver faltando, fale com a administração.'),
 ('co-02','Ache os comunicados anteriores','Quando precisar voltar a um recado, abra Avisos no menu. O mural reúne os comunicados que estão disponíveis para o seu acesso.')
) AS tip(seed_key,title,body)
WHERE card.seed_key=tip.seed_key
  AND (card.title,card.body) IS DISTINCT FROM (tip.title,tip.body);

-- As mensagens são textos. A arte fixa é fornecida pela interface e independe do cadastro.
INSERT INTO pontal_private.opening_campaign_cards(seed_key,title,body)
VALUES
 ('guia-01','Instale o Pontal no iPhone','Abra o Pontal no Safari. No menu Compartilhar, escolha Adicionar à Tela de Início e confirme. O ícone fica junto dos outros apps.'),
 ('guia-02','Pague mais de uma fatura com um Pix','Em Faturas, marque as cobranças em aberto que deseja pagar. Toque em Gerar Pix das faturas selecionadas para reunir os valores.'),
 ('guia-03','Fotos dos medidores','Em Meu consumo, procure Fotos das leituras publicadas. As imagens do seu cadastro ficam disponíveis por 30 dias após a publicação.'),
 ('guia-04','Cuide do seu cartão no diretório','Em Vida no Pontal, quem tem acesso à publicação pode escolher se quer mostrar seu cartão e quais dados opcionais inclui.'),
 ('guia-05','Confirme o e-mail do primeiro acesso','Depois de criar a conta, abra o link de confirmação que chegou por e-mail. Confira também a pasta de spam. Depois, use o convite para vincular seus lotes.'),
 ('guia-06','Acompanhe a prestação de contas','Em Explicação do mês, selecione a competência publicada para acompanhar os custos do condomínio e os critérios usados no cálculo.'),
 ('guia-07','Entenda o QR Code da carteirinha','O QR Code em Minha carteirinha permite conferir o número da carteirinha e se o cadastro está ativo.'),
 ('guia-08','Antes de sair de barco','Em Vida no Pontal, toque em Registrar saída. Informe o barco, o destino ou a direção, quantas pessoas vão e a previsão de volta.'),
 ('guia-09','Leia o vencimento de cada cobrança','Confira o vencimento na própria fatura. Ele aparece junto da competência, que é o mês a que a cobrança se refere.'),
 ('guia-10','Recupere sua senha','Na tela de entrada, toque em Recuperar minha senha e informe o e-mail da sua conta. Siga as orientações que chegarem por e-mail.'),
 ('guia-11','Energia em kWh','Em Meu consumo, o consumo de energia aparece em kWh. Compare as diferenças de leitura de meses distintos para acompanhar a variação.'),
 ('guia-12','Acompanhe uma votação aberta','Se houver votação e sua conta estiver habilitada, abra o projeto, leia a proposta e confira o prazo antes de registrar seu voto.'),
 ('guia-13','Atualize seu próprio cadastro','Na área individual, toque em Meu cadastro para consultar seus dados. Quando a edição exigir autorização, use a opção oferecida na tela.'),
 ('guia-14','Copie o Pix no celular','Depois de gerar o Pix, use Copiar código Pix. No app do banco, abra Pix Copia e Cola e confira recebedor e valor antes de confirmar.'),
 ('guia-15','Atalho para o Pontal no Android','No Android, abra o Pontal no navegador e procure Instalar aplicativo ou Adicionar à tela inicial. O guia no rodapé mostra o caminho.'),
 ('guia-16','Acompanhe a confirmação do pagamento','Depois do Pix, consulte Faturas ou Pagamentos. O saldo e a situação da fatura são atualizados quando o recebimento é registrado.'),
 ('guia-17','Escolha quem acompanha a volta','Ao registrar uma saída de barco, abra Quem avisar se eu atrasar e selecione as pessoas que combinaram acompanhar sua volta.'),
 ('guia-18','As unidades do hidrômetro','Em Meu consumo, veja a unidade exibida junto da água. A fatura mostra o valor cobrado para o mês correspondente.'),
 ('guia-19','Quando aparecer um crédito','O Início e a área de faturas podem mostrar Crédito disponível. Abra Pagamentos para consultar o extrato do seu cadastro.'),
 ('guia-20','Chegue ao Pontal pelo computador','Você também pode abrir o Pontal no navegador do computador. Entre com a mesma conta que usa no celular.'),
 ('guia-21','Entre com digital ou Face ID','No rodapé, abra Digital / Face ID. Em aparelho compatível, toque em Ativar acesso com este aparelho para criar sua chave de acesso.'),
 ('guia-22','Escolha o cadastro que deseja consultar','Quem tem acesso a mais de um cadastro pode escolher o responsável na área individual. Confira o nome selecionado antes de consultar as faturas.'),
 ('guia-23','Use um convite individual para cada pessoa','Em Meu cadastro, se a opção de convidar estiver disponível, gere um convite para o familiar correspondente. Cada pessoa usa a própria conta.'),
 ('guia-24','Veja as informações de acesso ao condomínio','Em Vida no Pontal, procure Avisos e condições de acesso para consultar os recados publicados sobre a chegada e a circulação no condomínio.'),
 ('guia-25','Confira os registros do caseiro e da bomba','Na Explicação do mês, consulte a competência publicada para encontrar os custos do caseiro e da bomba e como entram na cobrança.'),
 ('guia-26','Acompanhe a situação da energia solar','Em Meu investimento, os gráficos mostram valores previstos, recebidos e a receber. Use a legenda para identificar cada valor.'),
 ('guia-27','Ajuste o que aparece no seu cartão','No diretório, abra Meu cartão no diretório para rever a publicação. Foto, WhatsApp e nome do rancho aparecem conforme as escolhas disponíveis no cartão.'),
 ('guia-28','Acompanhe a conferência do Conselho Fiscal','Em Gestão, consulte os registros que estiverem disponíveis para seu perfil. Conselheiros habilitados também encontram as planilhas enviadas para conferência.'),
 ('guia-29','Consulte documentos gerais','Em Vida no Pontal, a categoria Documentos reúne os arquivos e anexos gerais publicados pela administração.'),
 ('guia-30','O que levar para completar o cadastro','Tenha em mãos seu CPF, telefone, endereço e documento de identidade. O aplicativo orienta a selfie e as fotos do documento.'),
 ('guia-31','Onde encontrar contatos úteis','Em Vida no Pontal, procure a categoria Contatos úteis quando precisar de um contato divulgado pela administração.'),
 ('guia-32','Guarde o seu convite em particular','Abra o link recebido para o seu cadastro. Se outra pessoa da família precisar de acesso, peça um convite próprio para ela.'),
 ('guia-33','Ative ou retire uma chave de acesso','Em Digital / Face ID, veja as chaves cadastradas na sua conta. Use Remover chave se quiser retirar uma delas.'),
 ('guia-34','Confira os dados antes de publicar uma indicação','Ao indicar um profissional em Vida no Pontal, confira o nome, o serviço, a região e o telefone autorizado para contato.'),
 ('guia-35','Entenda a parte coletiva da cobrança','Em Explicação do mês, consulte as despesas comuns e os critérios de divisão exibidos no demonstrativo publicado.'),
 ('guia-36','Mude o tema do aplicativo','Use o controle de tema no topo da tela para escolher a aparência disponível que fique mais confortável para você.'),
 ('guia-37','Consulte as regras de convivência','Em Vida no Pontal, procure Normas de convivência para ler as orientações complementares divulgadas pela comunidade.'),
 ('guia-38','Antes da visita, confira as condições do lago','Em Vida no Pontal, use os atalhos de Serra da Mesa e região para consultar fontes oficiais de tempo, nível do reservatório e regras de pesca.'),
 ('guia-39','Se aparecer uma volta sem confirmação','Abra o plano indicado no aviso do Pontal. Confira a previsão e procure a pessoa que combinou acompanhar o retorno.'),
 ('guia-40','Atualize o Pontal quando houver nova versão','No rodapé, toque em Verificar atualização. Se aparecer uma versão nova, siga a indicação do aplicativo para aplicá-la.'),
 ('guia-41','Dê um nome ao rancho, se quiser','Quando o cadastro perguntar pelo nome do rancho, informe como ele é conhecido ou marque que o rancho não tem um nome específico.'),
 ('guia-42','Como tirar a selfie do cadastro','Faça a selfie com o rosto visível, sem chapéu ou outro acessório que o cubra. Escolha um lugar claro para facilitar a identificação.'),
 ('guia-43','Fotografe frente e verso do documento','Na etapa de identificação, enquadre as duas faces do documento conforme o aplicativo pedir. Confira se as informações estão legíveis e sem cortes.'),
 ('guia-44','Acompanhe o saldo anterior em conferência','Se o Início mostrar Saldo em conferência, consulte as faturas já emitidas para ver quais cobranças estão disponíveis.'),
 ('guia-45','Volte à conta do mês pelo início','Na página Início, o quadro da última fatura identifica a competência e o valor exibido. Toque em Ver minhas faturas para abrir a lista.'),
 ('guia-46','Encontre os comprovantes do mês','Em Explicação do mês, procure os arquivos que a administração publicou, como a conta de energia e os registros de medidores.'),
 ('guia-47','Caso tenha autorização para coletar leituras','Toque em Fazer leituras, confira a competência e prepare a ronda antes de ir aos medidores. Use a lista de pendências para conferir o que ainda falta.'),
 ('guia-48','Envie as fotos da ronda quando voltar à internet','Se você faz leituras e há fotos aguardando envio, volte à ronda na mesma conta e toque em Enviar fotos quando estiver conectado.'),
 ('guia-49','Receba avisos da navegação, se desejar','No plano de navegação em Vida no Pontal, abra Receber avisos pelo WhatsApp para ver a opção de adesão e as condições de envio.'),
 ('guia-50','Volte a uma decisão publicada','Em Projetos, abra a proposta para consultar os resultados que já foram apurados e divulgados.'),
 ('guia-51','Confira do que a sua fatura é composta','Em Faturas, toque em Abrir fatura e leia a descrição de cada item. Compare os valores com os documentos em Explicação do mês.'),
 ('guia-52','Veja se tem uma prévia do mês','Se a administração publicar uma prévia, abra a competência em Explicação do mês para conferir. Use a fatura emitida para pagar.')
ON CONFLICT(seed_key) DO NOTHING;

ALTER TABLE pontal_private.opening_campaign_state
 ADD COLUMN IF NOT EXISTS cycle_started_at timestamptz;

-- Para uma sequência que já começou, a atualização é a primeira data disponível.
UPDATE pontal_private.opening_campaign_state
SET cycle_started_at=statement_timestamp()
WHERE cycle_started_at IS NULL AND (last_seen>0 OR card_id IS NOT NULL);

CREATE OR REPLACE FUNCTION public.pontal_opening_campaign_entry(p_entry uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid(); current_state pontal_private.opening_campaign_state;
 next_card bigint; next_featured bigint; is_owner boolean; display_name text; custom_greeting text;
 entry_time timestamptz:=statement_timestamp();
BEGIN
 IF p_entry IS NULL OR NOT pontal_private.can_view_opening_notice(NULL) THEN RETURN NULL; END IF;
 INSERT INTO pontal_private.opening_campaign_state(user_id) VALUES(uid) ON CONFLICT DO NOTHING;
 SELECT * INTO current_state FROM pontal_private.opening_campaign_state s WHERE s.user_id=uid FOR UPDATE;
 IF current_state.entry_key IS DISTINCT FROM p_entry THEN
   IF current_state.skip_next THEN
     UPDATE pontal_private.opening_campaign_state SET entry_key=p_entry,skip_next=false,card_id=NULL,featured_id=NULL WHERE user_id=uid;
     RETURN NULL;
   END IF;
   SELECT n.id INTO next_featured
   FROM pontal_private.opening_notices n
   WHERE n.announcement_id IS NOT NULL AND n.retired_at IS NULL AND n.starts_at<=now()
    AND NOT EXISTS(SELECT FROM pontal_private.opening_notice_receipts r WHERE r.notice_id=n.id AND r.user_id=uid)
    AND pontal_private.can_view_opening_notice(n.announcement_id)
   ORDER BY n.starts_at DESC,n.id DESC LIMIT 1;
   IF next_featured IS NULL THEN
     SELECT c.id INTO next_card FROM pontal_private.opening_campaign_cards c
     WHERE c.id>current_state.last_seen ORDER BY c.id LIMIT 1;
     IF next_card IS NULL AND current_state.cycle_started_at<=entry_time-interval '10 days' THEN
       SELECT c.id INTO next_card FROM pontal_private.opening_campaign_cards c ORDER BY c.id LIMIT 1;
       IF next_card IS NOT NULL THEN
         current_state.last_seen:=0;
         current_state.cycle_started_at:=entry_time;
       END IF;
     ELSIF next_card IS NOT NULL AND current_state.cycle_started_at IS NULL THEN
       current_state.cycle_started_at:=entry_time;
     END IF;
   END IF;
   UPDATE pontal_private.opening_campaign_state
   SET entry_key=p_entry,card_id=next_card,featured_id=next_featured,
       last_seen=current_state.last_seen,cycle_started_at=current_state.cycle_started_at
   WHERE user_id=uid RETURNING * INTO current_state;
 END IF;
 IF current_state.featured_id IS NOT NULL THEN
   RETURN (SELECT jsonb_build_object('id',n.id,'kind','featured','title',a.title,'body',a.body)
     FROM pontal_private.opening_notices n JOIN public.announcements a ON a.id=n.announcement_id
     WHERE n.id=current_state.featured_id AND n.retired_at IS NULL
       AND pontal_private.can_view_opening_notice(a.id));
 END IF;
 IF current_state.card_id IS NULL THEN RETURN NULL; END IF;
 SELECT EXISTS(SELECT FROM public.owners o WHERE o.active AND (
   o.login_user_id=uid OR EXISTS(SELECT FROM public.owner_members m
     WHERE m.owner_id=o.id AND m.user_id=uid AND m.relationship='co_owner')
 )) INTO is_owner;
 SELECT array_to_string((regexp_split_to_array(btrim(p.full_name), '[[:space:]]+'))[1:CASE WHEN is_owner THEN 2 ELSE 1 END], ' ')
 INTO display_name FROM public.pontal_personal_profiles p WHERE p.user_id=uid;
 IF is_owner AND current_state.last_seen=0 THEN
   SELECT g.greeting INTO custom_greeting FROM pontal_private.opening_greetings g WHERE g.user_id=uid;
 END IF;
 RETURN (SELECT jsonb_build_object('id',c.id,'kind','campaign','welcome',current_state.last_seen=0,
   'name',display_name,'owner_style',is_owner,'greeting',custom_greeting,'title',c.title,'body',c.body)
 FROM pontal_private.opening_campaign_cards c WHERE c.id=current_state.card_id);
END;
$$;

COMMIT;
