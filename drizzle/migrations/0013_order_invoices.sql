ALTER TABLE public.orders
  ADD COLUMN customer_document text NOT NULL DEFAULT '',
  ADD COLUMN invoice_number text,
  ADD COLUMN invoice_email_sent_at timestamptz;

ALTER TABLE public.orders
  ADD CONSTRAINT orders_customer_document_format
    CHECK (customer_document = '' OR customer_document ~ '^[0-9]{11}$|^[A-Z0-9]{12}[0-9]{2}$'),
  ADD CONSTRAINT orders_invoice_number_length
    CHECK (invoice_number IS NULL OR length(btrim(invoice_number)) BETWEEN 1 AND 80);

CREATE OR REPLACE FUNCTION public.admin_set_order_invoice(
  _numero text,
  _customer_document text,
  _invoice_number text
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE pedido public.orders%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Acesso administrativo necessário';
  END IF;
  IF _customer_document IS NULL OR _customer_document !~ '^[0-9]{11}$|^[A-Z0-9]{12}[0-9]{2}$'
    OR _invoice_number IS NULL OR length(btrim(_invoice_number)) NOT BETWEEN 1 AND 80 THEN
    RAISE EXCEPTION 'Documento ou número da nota fiscal inválido';
  END IF;

  SELECT * INTO pedido FROM public.orders WHERE numero = _numero FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pedido não encontrado'; END IF;

  IF pedido.customer_document IS DISTINCT FROM _customer_document
    OR pedido.invoice_number IS DISTINCT FROM btrim(_invoice_number) THEN
    UPDATE public.orders
      SET customer_document = _customer_document,
          invoice_number = btrim(_invoice_number),
          invoice_email_sent_at = NULL
      WHERE id = pedido.id;
  END IF;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_set_order_invoice(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_order_invoice(text, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_mark_order_invoice_emailed(
  _numero text,
  _invoice_number text
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE atualizadas integer;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Acesso administrativo necessário';
  END IF;
  UPDATE public.orders
    SET invoice_email_sent_at = now()
    WHERE numero = _numero
      AND invoice_number = _invoice_number
      AND customer_document <> '';
  GET DIAGNOSTICS atualizadas = ROW_COUNT;
  RETURN atualizadas = 1;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_mark_order_invoice_emailed(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_mark_order_invoice_emailed(text, text) TO authenticated;
