-- Rodar UMA vez no SQL Editor do Supabase novo. Tudo ou nada.
BEGIN;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('garments', 'garments', false, 10485760, ARRAY['image/jpeg','image/png','image/gif','image/webp'])
ON CONFLICT (id) DO NOTHING;

CREATE TABLE public.garments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users ON DELETE CASCADE,
  image_path TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT 'Peça',
  category TEXT NOT NULL DEFAULT 'outro',
  color TEXT,
  pattern TEXT,
  fabric TEXT,
  occasions TEXT[] NOT NULL DEFAULT '{}',
  season TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.garments TO authenticated;
GRANT ALL ON public.garments TO service_role;
ALTER TABLE public.garments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own garments" ON public.garments FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.outfits (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users ON DELETE CASCADE,
  title TEXT NOT NULL,
  request TEXT NOT NULL,
  description TEXT,
  styling_tips TEXT,
  garment_ids UUID[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.outfits TO authenticated;
GRANT ALL ON public.outfits TO service_role;
ALTER TABLE public.outfits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own outfits" ON public.outfits FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users read own garment images" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'garments' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Users upload own garment images" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'garments' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Users delete own garment images" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'garments' AND auth.uid()::text = (storage.foldername(name))[1]);

ALTER TABLE public.garments ADD COLUMN IF NOT EXISTS image_hash text;
CREATE UNIQUE INDEX IF NOT EXISTS garments_user_image_hash_key ON public.garments (user_id, image_hash) WHERE image_hash IS NOT NULL;

COMMIT;
