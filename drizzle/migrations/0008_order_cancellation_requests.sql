ALTER TABLE public.orders
  ADD COLUMN cancellation_status text NOT NULL DEFAULT 'none',
  ADD COLUMN cancellation_reason text,
  ADD COLUMN cancellation_requested_at timestamp with time zone,
  ADD COLUMN cancellation_decided_at timestamp with time zone,
  ADD COLUMN cancellation_decided_by uuid,
  ADD COLUMN cancellation_stock_restored_at timestamp with time zone;

ALTER TABLE public.orders
  ADD CONSTRAINT orders_cancellation_status_check
  CHECK (cancellation_status IN ('none', 'requested', 'cancelled', 'rejected')) NOT VALID;

ALTER TABLE public.orders
  VALIDATE CONSTRAINT orders_cancellation_status_check;

CREATE INDEX orders_cancellation_requested_idx
  ON public.orders (cancellation_requested_at DESC)
  WHERE cancellation_status = 'requested';

COMMENT ON COLUMN public.orders.cancellation_status IS 'Cancellation request workflow: none, requested, cancelled or rejected. Approval never refunds a Mercado Pago payment automatically.';
COMMENT ON COLUMN public.orders.cancellation_stock_restored_at IS 'Set when stock is restored by the approved cancellation; prevents duplicate restoration.';

CREATE POLICY "Admins read all orders"
ON public.orders FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE FUNCTION public.request_order_cancellation(_numero text, _motivo text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Autenticação necessária';
  END IF;
  IF char_length(trim(_motivo)) < 5 THEN
    RAISE EXCEPTION 'Informe o motivo do cancelamento';
  END IF;

  UPDATE public.orders
  SET cancellation_status = 'requested',
      cancellation_reason = left(trim(_motivo), 1000),
      cancellation_requested_at = now(),
      cancellation_decided_at = NULL,
      cancellation_decided_by = NULL
  WHERE numero = _numero
    AND user_id = auth.uid()
    AND customer_hidden = false
    AND cancellation_status IN ('none', 'rejected')
    AND payment_status NOT IN ('refunded', 'charged_back');

  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.request_order_cancellation(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_order_cancellation(text, text) TO authenticated;

CREATE FUNCTION public.resolve_order_cancellation(_numero text, _decisao text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  pedido public.orders%ROWTYPE;
  stock_keys text[];
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Acesso administrativo necessário';
  END IF;
  IF _decisao NOT IN ('approve', 'reject') THEN
    RAISE EXCEPTION 'Decisão inválida';
  END IF;

  SELECT * INTO pedido
  FROM public.orders
  WHERE numero = _numero
  FOR UPDATE;

  IF NOT FOUND OR pedido.cancellation_status <> 'requested' THEN
    RETURN 'not_requested';
  END IF;

  IF _decisao = 'reject' THEN
    UPDATE public.orders
    SET cancellation_status = 'rejected',
        cancellation_decided_at = now(),
        cancellation_decided_by = auth.uid()
    WHERE id = pedido.id;
    RETURN 'rejected';
  END IF;

  UPDATE public.orders
  SET cancellation_status = 'cancelled',
      cancellation_decided_at = now(),
      cancellation_decided_by = auth.uid()
  WHERE id = pedido.id;

  IF pedido.cancellation_stock_restored_at IS NULL THEN
    SELECT array_agg(e.codigo) INTO stock_keys
    FROM public.estoque e
    WHERE EXISTS (
      SELECT 1 FROM jsonb_array_elements(pedido.itens) i
      WHERE e.codigo = i->>'codigo'
         OR e.codigo = (i->>'codigo') || ':' || (i->>'cor')
    );

    IF stock_keys IS NOT NULL THEN
      UPDATE public.estoque e
      SET quantidade = e.quantidade + q.quantidade,
          updated_at = now()
      FROM public.order_stock_quantities(pedido.itens, stock_keys) q
      WHERE e.codigo = q.codigo;
    END IF;

    UPDATE public.orders
    SET cancellation_stock_restored_at = now()
    WHERE id = pedido.id;
  END IF;

  RETURN 'cancelled';
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_order_cancellation(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resolve_order_cancellation(text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.hide_unpaid_order(_numero text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Autenticação necessária';
  END IF;
  UPDATE public.orders
  SET customer_hidden = true
  WHERE numero = _numero
    AND user_id = auth.uid()
    AND payment_status IN ('not_requested','pending')
    AND paid_at IS NULL
    AND mp_payment_id IS NULL
    AND customer_hidden = false
    AND cancellation_status NOT IN ('requested', 'cancelled');
  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.hide_unpaid_order(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hide_unpaid_order(text) TO authenticated;
