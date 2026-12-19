ALTER TABLE public.orders ADD COLUMN customer_hidden boolean NOT NULL DEFAULT false;
CREATE FUNCTION public.hide_unpaid_order(_numero text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Autenticação necessária'; END IF;
 UPDATE public.orders SET customer_hidden = true WHERE numero = _numero AND user_id = auth.uid() AND payment_status IN ('not_requested','pending') AND paid_at IS NULL AND mp_payment_id IS NULL AND customer_hidden = false;
 RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.hide_unpaid_order(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hide_unpaid_order(text) TO authenticated;
COMMENT ON COLUMN public.orders.customer_hidden IS 'Customer history removal only; retain payment records and show any subsequently confirmed payment.';
