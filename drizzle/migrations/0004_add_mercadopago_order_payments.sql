ALTER TABLE public.orders
  ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'not_requested',
  ADD COLUMN mp_preference_id TEXT,
  ADD COLUMN mp_payment_id TEXT,
  ADD COLUMN paid_at TIMESTAMPTZ;

ALTER TABLE public.orders
  ADD CONSTRAINT orders_payment_status_check
  CHECK (payment_status IN ('not_requested', 'pending', 'paid', 'refunded', 'charged_back'));

CREATE UNIQUE INDEX orders_mp_payment_id_idx
  ON public.orders (mp_payment_id)
  WHERE mp_payment_id IS NOT NULL;

CREATE INDEX orders_mp_preference_id_idx
  ON public.orders (mp_preference_id)
  WHERE mp_preference_id IS NOT NULL;