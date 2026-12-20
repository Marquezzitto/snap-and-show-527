CREATE TABLE public.promocoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id text NOT NULL UNIQUE,
  preco_original numeric(10,2) NOT NULL,
  preco_promocional numeric(10,2) NOT NULL,
  ends_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT promocoes_id_limit CHECK (length(product_id) BETWEEN 1 AND 80),
  CONSTRAINT promocoes_precos CHECK (preco_promocional > 0 AND preco_original > preco_promocional)
);
ALTER TABLE public.promocoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public reads active promotions" ON public.promocoes FOR SELECT TO anon, authenticated USING (ends_at > now());
CREATE POLICY "Admin reads all promotions" ON public.promocoes FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin inserts promotions" ON public.promocoes FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin updates promotions" ON public.promocoes FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin deletes promotions" ON public.promocoes FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
GRANT SELECT ON public.promocoes TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.promocoes TO authenticated;
GRANT ALL ON public.promocoes TO service_role;
