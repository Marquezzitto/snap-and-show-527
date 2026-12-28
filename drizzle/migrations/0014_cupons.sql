CREATE TABLE public.cupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo text NOT NULL UNIQUE,
  percentual integer NOT NULL DEFAULT 10,
  instagram text NOT NULL DEFAULT '',
  criado_em timestamptz NOT NULL DEFAULT now(),
  expira_em timestamptz NOT NULL,
  criado_por uuid,
  CONSTRAINT cupons_codigo_formato CHECK (codigo ~ '^[A-Z0-9-]{4,24}$'),
  CONSTRAINT cupons_percentual CHECK (percentual BETWEEN 1 AND 90),
  CONSTRAINT cupons_instagram_limite CHECK (length(instagram) <= 60)
);
ALTER TABLE public.cupons ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin reads coupons" ON public.cupons FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin inserts coupons" ON public.cupons FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin updates coupons" ON public.cupons FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin deletes coupons" ON public.cupons FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cupons TO authenticated;
GRANT ALL ON public.cupons TO service_role;
ALTER TABLE public.orders
  ADD COLUMN cupom_codigo text,
  ADD COLUMN desconto numeric(10,2) NOT NULL DEFAULT 0;
CREATE INDEX orders_cupom_codigo_idx ON public.orders (cupom_codigo) WHERE cupom_codigo IS NOT NULL;
COMMENT ON TABLE public.cupons IS 'Cupons pessoais de desconto, validos por 30 dias e de uso unico; lidos e validados somente pelo servidor.';
