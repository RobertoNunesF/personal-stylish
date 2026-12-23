-- Convidados e limite diário de IA. Rodar uma vez no SQL Editor de cada projeto (teste e produção).

-- Lista de e-mails que podem criar conta. Só o dono altera, pelo SQL Editor.
CREATE TABLE public.convites (
  email TEXT PRIMARY KEY CHECK (email = lower(trim(email))),
  nome TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.convites ENABLE ROW LEVEL SECURITY;
-- Aceita o e-mail como for digitado e guarda em minúsculas, sem espaços.
CREATE FUNCTION public.normalizar_convite() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.email := lower(trim(NEW.email));
  RETURN NEW;
END;
$$;
CREATE TRIGGER normalizar_convite BEFORE INSERT OR UPDATE ON public.convites
  FOR EACH ROW EXECUTE FUNCTION public.normalizar_convite();
REVOKE EXECUTE ON FUNCTION public.normalizar_convite() FROM public, anon, authenticated;
REVOKE ALL ON public.convites FROM anon, authenticated;
GRANT SELECT ON public.convites TO authenticated;
-- Cada pessoa logada só consegue ver o próprio convite.
CREATE POLICY "Ver o próprio convite" ON public.convites FOR SELECT TO authenticated
  USING (email = lower(auth.jwt() ->> 'email'));

-- Hook "Before User Created": recusa o cadastro de quem não está na lista (e-mail e Google).
GRANT USAGE ON SCHEMA public TO supabase_auth_admin;
GRANT SELECT ON public.convites TO supabase_auth_admin;
CREATE POLICY "Auth consulta convites" ON public.convites FOR SELECT TO supabase_auth_admin USING (true);

CREATE FUNCTION public.permitir_cadastro(event JSONB) RETURNS JSONB
LANGUAGE plpgsql STABLE SET search_path = '' AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.convites WHERE email = lower(trim(event -> 'user' ->> 'email'))) THEN
    RETURN '{}'::jsonb;
  END IF;
  RETURN jsonb_build_object('error', jsonb_build_object(
    'http_code', 403, 'message', 'Este e-mail não foi convidado.'));
END;
$$;
GRANT EXECUTE ON FUNCTION public.permitir_cadastro(JSONB) TO supabase_auth_admin;
REVOKE EXECUTE ON FUNCTION public.permitir_cadastro(JSONB) FROM authenticated, anon, public;

-- Usos de IA por pessoa e por dia (horário de Brasília). Só leitura para o usuário.
CREATE TABLE public.uso_ia (
  user_id UUID NOT NULL REFERENCES auth.users ON DELETE CASCADE,
  dia DATE NOT NULL,
  usos INTEGER NOT NULL DEFAULT 0 CHECK (usos >= 0),
  PRIMARY KEY (user_id, dia)
);
ALTER TABLE public.uso_ia ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.uso_ia FROM anon, authenticated;
GRANT SELECT ON public.uso_ia TO authenticated;
CREATE POLICY "Ver os próprios usos" ON public.uso_ia FOR SELECT TO authenticated USING (user_id = auth.uid());

-- Só soma 1 ao contador de quem chama: ninguém zera nem mexe no de outra pessoa.
CREATE FUNCTION public.registrar_uso_ia() RETURNS INTEGER
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  INSERT INTO public.uso_ia (user_id, dia, usos)
  VALUES (auth.uid(), (now() AT TIME ZONE 'America/Sao_Paulo')::date, 1)
  ON CONFLICT (user_id, dia) DO UPDATE SET usos = public.uso_ia.usos + 1
  RETURNING usos;
$$;
REVOKE EXECUTE ON FUNCTION public.registrar_uso_ia() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.registrar_uso_ia() TO authenticated;
