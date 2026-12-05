CREATE TABLE IF NOT EXISTS pontal_private.opening_campaign_cards (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 seed_key text UNIQUE,
 title text NOT NULL CHECK(char_length(btrim(title)) BETWEEN 2 AND 80),
 body text NOT NULL CHECK(char_length(btrim(body)) BETWEEN 2 AND 800)
);
CREATE TABLE IF NOT EXISTS pontal_private.opening_campaign_state (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 last_seen bigint NOT NULL DEFAULT 0,
 skip_next boolean NOT NULL DEFAULT false,
 entry_key uuid,
 card_id bigint REFERENCES pontal_private.opening_campaign_cards(id),
 featured_id bigint REFERENCES pontal_private.opening_notices(id) ON DELETE SET NULL,
 CHECK(card_id IS NULL OR featured_id IS NULL)
);
ALTER TABLE pontal_private.opening_campaign_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE pontal_private.opening_campaign_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pontal_private.opening_campaign_cards,pontal_private.opening_campaign_state FROM PUBLIC,anon,authenticated;

INSERT INTO pontal_private.opening_campaign_cards(seed_key,title,body)
VALUES
 ('04','Contas e novidades à mão','Aqui o peixe pode até escapar. Já as contas, as leituras e as novidades do Pontal ficam à mão.'),
 ('01','Contas do rancho','As contas do rancho agora ficam à mão. Pode abrir o Pontal no celular e conferir com calma.'),
 ('02','Veja o que já pagou','Na aba Faturas, dá pra conferir o que já foi pago e o que ainda está em aberto.'),
 ('03','Contas mês a mês','A história da pescaria a gente conta na beira do lago. As contas do rancho ficam no Pontal, mês por mês.'),
 ('05','Água e luz no celular','Quando quiser conferir o que o rancho usou de água e luz, é só abrir Meu consumo.'),
 ('06','Faturas antigas','Se bater aquela dúvida sobre a conta do mês passado, dá pra resolver ali mesmo no histórico de faturas.'),
 ('07','Combine a volta','Vai sair de barco? Anote no Pontal pra onde vai, combine a hora da volta e confirme quando chegar.'),
 ('08','Um passeio pelo aplicativo','Tem coisa útil por aqui, da conta do rancho às indicações dos vizinhos. Dá uma voltinha pelo app e veja o que ajuda no seu dia a dia.'),
 ('09','Como a conta foi calculada','Quer conferir de onde veio o valor da fatura? No Pontal, você pode ver a cobrança e a explicação do cálculo do mês.'),
 ('10','Vencimento e Pix','Ao abrir a fatura, você já encontra o valor, o vencimento e o Pix da cobrança em aberto.'),
 ('11','Indique um bom profissional','Um bom serviço merece indicação. Se você conhece alguém de confiança, pode compartilhar o contato em Vida no Pontal, com a autorização da pessoa.'),
 ('12','Acompanhe a Energia Solar','A aba Energia Solar mostra como anda o projeto do condomínio. Dá pra conferir as cotas e os pagamentos pelos gráficos.'),
 ('13','Compare as leituras','Quer comparar a água ou a luz de um mês com a de outro? Abre Meu consumo e confere as leituras do rancho.'),
 ('14','Faturas e projetos','Agora dá pra conferir as faturas, os projetos do condomínio e os assuntos do Pontal pelo celular.'),
 ('15','Carteirinha digital','Em Minha carteirinha, a identificação digital fica guardada no app pra quando você precisar.'),
 ('16','Os detalhes da conta','Quer ver o que pesou na conta do rancho neste mês? Do consumo à cobrança, dá pra conferir os detalhes por aqui.'),
 ('17','Pagamentos anteriores','Se quiser tirar a dúvida sobre o que já foi pago, o histórico de faturas está à mão.'),
 ('18','Registre a saída de barco','Antes de botar o barco na água, dá pra registrar a saída no Pontal. Na chegada, é só tocar em Já voltei.'),
 ('19','Quanto falta para o projeto solar','Quer saber quanto já entrou e quanto falta receber no projeto de energia solar? Dá pra acompanhar os números na própria aba do projeto.'),
 ('20','Indicações de vizinhos','Se precisar de alguém pra fazer um serviço no rancho, vale dar uma olhada nas indicações dos vizinhos em Vida no Pontal.'),
 ('21','A fatura do mês','Pode começar pela fatura do mês. Ali já dá pra ver o valor, o vencimento e se o pagamento foi registrado.'),
 ('22','Consumo e faturas','Quando quiser conferir o consumo do rancho ou tirar uma dúvida sobre a fatura, os dois caminhos estão no menu principal do Pontal.'),
 ('23','Gere o Pix da fatura','Precisou pagar a conta? Abra Faturas, selecione a cobrança em aberto e gere o Pix.'),
 ('24','Gráficos de Energia Solar','Em Energia Solar, dá pra acompanhar o que já foi pago e o que ainda falta receber no projeto. Os gráficos ajudam a bater o olho e entender.'),
 ('25','Vida no Pontal','O Pontal tem conta do rancho, indicação de profissional e até um lugar pra registrar a saída e a volta da pescaria. Vai explorando com calma.'),
 ('26','Consumo por mês','Tem um jeito fácil de conferir quanto o rancho usou de água e luz. Abre Meu consumo e escolhe o mês.'),
 ('27','O valor da cobrança','Se aparecer uma dúvida sobre o valor cobrado, abra a fatura e dê uma olhada na explicação do cálculo do mês.'),
 ('28','Confira a quitação','Quer saber se aquela conta já foi quitada? Abre o histórico no Pontal e confere como está o pagamento.'),
 ('29','Sua identificação à mão','A carteirinha digital fica em Minha carteirinha. Se precisar mostrar sua identificação, já sabe onde achar.'),
 ('30','Compartilhe bons serviços','Conhece alguém bom de serviço? Em Vida no Pontal, você pode consultar as indicações do pessoal e deixar a sua também.'),
 ('31','O Pontal na mão','Seja pra conferir uma conta ou acompanhar um projeto do condomínio, o Pontal já está na mão.'),
 ('co-01','Informações do lote','Dá pra conferir as informações do lote pelo celular e acompanhar o que acontece no condomínio.'),
 ('co-02','Os três caminhos do Pontal','Quando quiser consultar o consumo, conferir uma fatura ou ver como anda a energia solar, tá tudo ali no menu do Pontal.')
ON CONFLICT(seed_key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.pontal_opening_campaign_entry(p_entry uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid(); current_state pontal_private.opening_campaign_state;
 next_card bigint; next_featured bigint; is_owner boolean; display_name text; custom_greeting text;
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
   END IF;
   UPDATE pontal_private.opening_campaign_state SET entry_key=p_entry,card_id=next_card,featured_id=next_featured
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

CREATE OR REPLACE FUNCTION public.pontal_opening_campaign_seen(p_id bigint,p_kind text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid(); current_state pontal_private.opening_campaign_state;
BEGIN
 IF NOT pontal_private.can_view_opening_notice(NULL) THEN RETURN; END IF;
 SELECT * INTO current_state FROM pontal_private.opening_campaign_state s WHERE s.user_id=uid FOR UPDATE;
 IF p_kind='campaign' AND current_state.card_id=p_id THEN
   UPDATE pontal_private.opening_campaign_state SET last_seen=p_id,card_id=NULL,skip_next=true WHERE user_id=uid;
 ELSIF p_kind='featured' AND current_state.featured_id=p_id THEN
   PERFORM public.pontal_opening_notice_ack(p_id);
   UPDATE pontal_private.opening_campaign_state SET featured_id=NULL,skip_next=true WHERE user_id=uid;
 END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.pontal_opening_campaign_add(p_title text,p_body text) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE new_id bigint;
BEGIN
 IF auth.uid() IS NULL OR public.is_admin() IS NOT TRUE THEN
   RAISE EXCEPTION 'Acesso administrativo necessário.' USING ERRCODE='42501';
 END IF;
 IF p_title IS NULL OR p_body IS NULL OR char_length(btrim(p_title)) NOT BETWEEN 2 AND 80
    OR char_length(btrim(p_body)) NOT BETWEEN 2 AND 800 THEN
   RAISE EXCEPTION 'Confira o título e a mensagem.';
 END IF;
 INSERT INTO pontal_private.opening_campaign_cards(title,body) VALUES(btrim(p_title),btrim(p_body)) RETURNING id INTO new_id;
 RETURN new_id;
END;
$$;
REVOKE ALL ON FUNCTION public.pontal_opening_campaign_entry(uuid),public.pontal_opening_campaign_seen(bigint,text),
 public.pontal_opening_campaign_add(text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_opening_campaign_entry(uuid),public.pontal_opening_campaign_seen(bigint,text),
 public.pontal_opening_campaign_add(text,text) TO authenticated;
NOTIFY pgrst, 'reload schema';
