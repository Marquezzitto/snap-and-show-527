ALTER TABLE public.orders ADD COLUMN fulfillment_status text NOT NULL DEFAULT 'received', ADD COLUMN fulfillment_note text NOT NULL DEFAULT '';
ALTER TABLE public.orders ADD CONSTRAINT orders_fulfillment_status_check CHECK (fulfillment_status IN ('received','approved','preparing','sent','in_transit','ready_pickup','delivered'));
ALTER TABLE public.orders ADD CONSTRAINT orders_fulfillment_note_length CHECK (length(fulfillment_note) <= 1000);
CREATE OR REPLACE FUNCTION public.update_order_fulfillment(_numero text, _status text, _note text DEFAULT '') RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE pedido public.orders%ROWTYPE;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin'::public.app_role) THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 IF _status IS NULL OR _status NOT IN ('received','approved','preparing','sent','in_transit','ready_pickup','delivered') OR _note IS NULL OR length(_note)>1000 THEN RAISE EXCEPTION 'Dados inválidos'; END IF;
 SELECT * INTO pedido FROM public.orders WHERE numero=_numero FOR UPDATE;
 IF NOT FOUND OR pedido.payment_status <> 'paid' OR pedido.customer_hidden OR pedido.cancellation_status IN ('requested','cancelled') THEN RAISE EXCEPTION 'Apenas pedidos pagos e ativos podem ser atualizados'; END IF;
 IF (pedido.frete_servico = 'Retirada no local' AND _status IN ('sent','in_transit')) OR (pedido.frete_servico IS DISTINCT FROM 'Retirada no local' AND _status='ready_pickup') THEN RAISE EXCEPTION 'Etapa incompatível com a entrega do pedido'; END IF;
 UPDATE public.orders SET fulfillment_status=_status, fulfillment_note=btrim(_note) WHERE id=pedido.id;
 RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.update_order_fulfillment(text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_order_fulfillment(text,text,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.admin_cancel_order(_numero text, _reason text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE pedido public.orders%ROWTYPE; stock_keys text[];
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin'::public.app_role) THEN RAISE EXCEPTION 'Acesso administrativo necessário'; END IF;
 IF _reason IS NULL OR length(btrim(_reason))<5 OR length(_reason)>1000 THEN RAISE EXCEPTION 'Informe o motivo'; END IF;
 SELECT * INTO pedido FROM public.orders WHERE numero=_numero FOR UPDATE;
 IF NOT FOUND OR pedido.customer_hidden THEN RAISE EXCEPTION 'Pedido indisponível'; END IF;
 IF pedido.cancellation_status='cancelled' THEN RETURN 'cancelled'; END IF;
 UPDATE public.orders SET cancellation_status='cancelled', cancellation_reason=btrim(_reason), cancellation_decided_at=now(), cancellation_decided_by=auth.uid() WHERE id=pedido.id;
 IF pedido.cancellation_stock_restored_at IS NULL THEN
 SELECT array_agg(e.codigo) INTO stock_keys FROM public.estoque e WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(pedido.itens) i WHERE e.codigo=i->>'codigo' OR e.codigo=(i->>'codigo')||':'||(i->>'cor'));
 IF stock_keys IS NOT NULL THEN UPDATE public.estoque e SET quantidade=e.quantidade+q.quantidade,updated_at=now() FROM public.order_stock_quantities(pedido.itens,stock_keys) q WHERE e.codigo=q.codigo; END IF;
 UPDATE public.orders SET cancellation_stock_restored_at=now() WHERE id=pedido.id;
 END IF;
 RETURN 'cancelled';
END; $$;
REVOKE ALL ON FUNCTION public.admin_cancel_order(text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_cancel_order(text,text) TO authenticated;
