-- Carteirinha pessoal. O CPF e a foto só são retornados à própria conta.
BEGIN;
CREATE TABLE IF NOT EXISTS public.pontal_member_cards (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
 number text GENERATED ALWAYS AS ('PDS-'||upper(substr(replace(id::text,'-',''),1,12))) STORED UNIQUE,
 verification_token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
 identity_hash text NOT NULL,
 issued_at timestamptz NOT NULL DEFAULT now(),
 revoked_at timestamptz
);
ALTER TABLE public.pontal_member_cards ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pontal_member_cards FROM PUBLIC,anon,authenticated;

-- Fonte única e atual: perfil pessoal e vínculos ativos. Não consulta cobranças.
CREATE OR REPLACE FUNCTION public.pontal_member_card_identity(p_user uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE profile public.pontal_personal_profiles;lots jsonb;is_primary boolean;
 digit_index integer;position_index integer;total integer;
BEGIN
 IF p_user IS NULL THEN RETURN NULL;END IF;
 SELECT * INTO profile FROM public.pontal_personal_profiles WHERE user_id=p_user;
 IF NOT FOUND OR profile.full_name !~ '[[:alpha:]].*[[:space:]]+[[:alpha:]]'
  OR profile.cpf !~ '^[0-9]{11}$' OR profile.cpf=repeat(left(profile.cpf,1),11)
  OR profile.phone !~ '^[0-9]{10,11}$' OR profile.photo_path IS NULL
  OR split_part(profile.photo_path,'/',1)<>p_user::text
  OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='pontal-responsible-portraits' AND name=profile.photo_path)
 THEN RETURN NULL;END IF;
 FOR digit_index IN 10..11 LOOP
  total:=0;
  FOR position_index IN 1..digit_index-1 LOOP
   total:=total+substring(profile.cpf from position_index for 1)::integer*(digit_index+1-position_index);
  END LOOP;
  IF (total*10 % 11) % 10<>substring(profile.cpf from digit_index for 1)::integer THEN RETURN NULL;END IF;
 END LOOP;
 WITH linked AS (
  SELECT o.id FROM public.owners o WHERE o.active AND (o.login_user_id=p_user OR EXISTS(
   SELECT 1 FROM public.owner_members m WHERE m.owner_id=o.id AND m.user_id=p_user))
 ), linked_lots AS (
  SELECT l.id,l.number FROM public.lots l WHERE l.owner_id IN(SELECT id FROM linked)
   OR EXISTS(SELECT 1 FROM public.lot_access a WHERE a.lot_id=l.id AND a.owner_id IN(SELECT id FROM linked))
   OR EXISTS(SELECT 1 FROM public.financial_links f WHERE f.lot_id=l.id AND f.owner_id IN(SELECT id FROM linked))
 )
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',l.id,'number',l.number) ORDER BY l.number,l.id),'[]') INTO lots FROM linked_lots l;
 IF jsonb_array_length(lots)=0 THEN RETURN NULL;END IF;
 SELECT EXISTS(SELECT 1 FROM public.owners WHERE active AND login_user_id=p_user) INTO is_primary;
 RETURN jsonb_build_object('full_name',profile.full_name,'cpf',profile.cpf,'photo_path',profile.photo_path,
  'lots',lots,'relationship',CASE WHEN is_primary THEN 'responsible' ELSE 'linked' END);
END $$;
REVOKE ALL ON FUNCTION public.pontal_member_card_identity(uuid) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pontal_my_member_card() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid();identity jsonb;fingerprint text;card public.pontal_member_cards;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Entre na sua conta para abrir a carteirinha' USING ERRCODE='42501';END IF;
 identity:=public.pontal_member_card_identity(uid);
 IF identity IS NULL THEN RAISE EXCEPTION 'Complete seu cadastro com foto e confira os lotes vinculados para emitir a carteirinha';END IF;
 fingerprint:=encode(sha256(convert_to(identity::text,'UTF8')),'hex');
 INSERT INTO public.pontal_member_cards(user_id,identity_hash) VALUES(uid,fingerprint)
 ON CONFLICT(user_id) DO UPDATE SET identity_hash=EXCLUDED.identity_hash,
  verification_token=CASE WHEN pontal_member_cards.identity_hash IS DISTINCT FROM EXCLUDED.identity_hash
   THEN gen_random_uuid() ELSE pontal_member_cards.verification_token END,
  issued_at=CASE WHEN pontal_member_cards.identity_hash IS DISTINCT FROM EXCLUDED.identity_hash
   THEN now() ELSE pontal_member_cards.issued_at END
 RETURNING * INTO card;
 IF card.revoked_at IS NOT NULL THEN RAISE EXCEPTION 'Carteirinha suspensa. Consulte a administração';END IF;
 RETURN identity||jsonb_build_object('number',card.number,'verification_token',card.verification_token,
  'issued_on',(card.issued_at AT TIME ZONE 'America/Sao_Paulo')::date);
END $$;
REVOKE ALL ON FUNCTION public.pontal_my_member_card() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pontal_my_member_card() TO authenticated;

-- O QR possui um código aleatório. Sua consulta pública só confirma número e vigência.
CREATE OR REPLACE FUNCTION public.pontal_verify_member_card(p_token text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE card public.pontal_member_cards;identity jsonb;
 invalid jsonb:='{"valid":false,"message":"Carteirinha indisponível ou desatualizada. Peça ao titular para abrir a versão atual no aplicativo."}'::jsonb;
BEGIN
 IF p_token IS NULL OR p_token !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN RETURN invalid;END IF;
 SELECT * INTO card FROM public.pontal_member_cards WHERE verification_token=p_token::uuid AND revoked_at IS NULL;
 IF NOT FOUND THEN RETURN invalid;END IF;
 identity:=public.pontal_member_card_identity(card.user_id);
 IF identity IS NULL OR card.identity_hash IS DISTINCT FROM encode(sha256(convert_to(identity::text,'UTF8')),'hex') THEN RETURN invalid;END IF;
 RETURN jsonb_build_object('valid',true,'number',card.number,'issued_on',(card.issued_at AT TIME ZONE 'America/Sao_Paulo')::date,
  'checked_at',now(),'message','Registro ativo. Confira se o número abaixo coincide com o da carteirinha apresentada.');
END $$;
REVOKE ALL ON FUNCTION public.pontal_verify_member_card(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pontal_verify_member_card(text) TO anon,authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
