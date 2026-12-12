BEGIN;

CREATE OR REPLACE FUNCTION public.pontal_alertas_painel_edicao() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.pontal_minha_conta_tecnica() THEN RAISE EXCEPTION 'Acesso exclusivo do perfil técnico'; END IF;
 RETURN jsonb_build_object(
  'accounts',coalesce((SELECT jsonb_agg(a ORDER BY label,id) FROM pontal_alertas.accounts() a),'[]'::jsonb),
  'items',coalesce((SELECT jsonb_agg(jsonb_build_object('id',i.id,'title',i.title,'body',i.body,
    'mode',i.mode,'enabled',i.enabled,'whatsapp',i.whatsapp,'shared',cardinality(i.recipients)>1,
    'starts_on',i.starts_on) ORDER BY i.created_at DESC)
    FROM pontal_alertas.items i
    WHERE i.author=auth.uid() AND (i.mode<>'popup' OR EXISTS (
     SELECT 1 FROM unnest(i.recipients) AS target(account)
     JOIN auth.users u ON u.id=target.account
     WHERE NOT EXISTS (SELECT 1 FROM pontal_alertas.seen s
       WHERE s.account=target.account AND s.item=i.id AND s.occurrence=i.starts_on)
    ))),'[]'::jsonb));
END;
$$;

CREATE OR REPLACE FUNCTION public.pontal_alertas_editar(
 p_id uuid,p_title text,p_body text,p_mode text,p_date date,p_audience text,p_whatsapp boolean
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 item pontal_alertas.items%ROWTYPE;
 target_ids uuid[];
 syndic uuid;
BEGIN
 IF NOT public.pontal_minha_conta_tecnica() THEN RAISE EXCEPTION 'Acesso exclusivo do perfil técnico'; END IF;
 SELECT * INTO item FROM pontal_alertas.items WHERE id=p_id AND author=auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Aviso ou lembrete indisponível para edição'; END IF;
 IF p_title IS NULL OR length(trim(p_title)) NOT BETWEEN 1 AND 120
 OR p_body IS NULL OR length(trim(p_body)) NOT BETWEEN 1 AND 2000 THEN
  RAISE EXCEPTION 'Confira o título e a mensagem';
 END IF;

 IF item.mode='popup' THEN
  IF NOT EXISTS (
   SELECT 1 FROM unnest(item.recipients) AS target(account)
   JOIN auth.users u ON u.id=target.account
   WHERE NOT EXISTS (SELECT 1 FROM pontal_alertas.seen s
     WHERE s.account=target.account AND s.item=item.id AND s.occurrence=item.starts_on)
  ) THEN RAISE EXCEPTION 'Todos os destinatários já confirmaram a leitura deste aviso'; END IF;
  UPDATE pontal_alertas.items SET title=trim(p_title),body=trim(p_body) WHERE id=item.id;
  RETURN;
 END IF;

 IF p_mode IS NULL OR p_mode NOT IN ('once','monthly','last','penultimate') THEN
  RAISE EXCEPTION 'Selecione a frequência do lembrete';
 END IF;
 IF p_date IS NULL OR (p_date<pontal_alertas.today()
   AND (p_date<>item.starts_on OR p_mode<>item.mode)) THEN
  RAISE EXCEPTION 'Escolha hoje ou uma data futura para a nova programação';
 END IF;

 IF p_audience='self' THEN
  target_ids:=ARRAY[auth.uid()];
 ELSIF p_audience='shared' THEN
  target_ids:=item.recipients;
  IF cardinality(target_ids)=1 THEN
   SELECT t.syndic_account_id INTO syndic FROM public.pontal_management_terms t
   WHERE kind IN ('syndic','legacy') AND starts_on<=pontal_alertas.today()
    AND ends_on>pontal_alertas.today() AND syndic_account_id IS NOT NULL
   ORDER BY starts_on DESC,id LIMIT 1;
   IF syndic IS NULL OR syndic=auth.uid() THEN
    RAISE EXCEPTION 'A conta do síndico precisa estar vinculada ao mandato vigente';
   END IF;
   target_ids:=ARRAY[auth.uid(),syndic];
  END IF;
 ELSE
  RAISE EXCEPTION 'Selecione quem recebe o lembrete';
 END IF;

 UPDATE pontal_alertas.items SET title=trim(p_title),body=trim(p_body),mode=p_mode,
  starts_on=p_date,recipients=target_ids,whatsapp=coalesce(p_whatsapp,false)
 WHERE id=item.id;
END;
$$;

REVOKE ALL ON FUNCTION public.pontal_alertas_painel_edicao() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_alertas_painel_edicao() TO authenticated;
REVOKE ALL ON FUNCTION public.pontal_alertas_editar(uuid,text,text,text,date,text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_alertas_editar(uuid,text,text,text,date,text,boolean) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
