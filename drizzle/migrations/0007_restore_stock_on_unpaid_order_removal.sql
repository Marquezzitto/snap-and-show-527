CREATE FUNCTION public.order_stock_quantities(_itens jsonb, _keys text[]) RETURNS TABLE(codigo text, quantidade integer) LANGUAGE sql IMMUTABLE SET search_path = public AS $$
 WITH items AS (SELECT value->>'codigo' AS code, value->>'cor' AS color, (value->>'qtd')::integer AS qty FROM jsonb_array_elements(_itens)), color_codes AS (SELECT DISTINCT code FROM items WHERE (code || ':' || color) = ANY(_keys))
 SELECT k.key, SUM(i.qty)::integer FROM unnest(_keys) AS k(key) JOIN items i ON k.key = i.code || ':' || i.color OR (k.key = i.code AND NOT EXISTS (SELECT 1 FROM color_codes c WHERE c.code = i.code)) GROUP BY k.key
$$;
REVOKE ALL ON FUNCTION public.order_stock_quantities(jsonb,text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.order_stock_quantities(jsonb,text[]) TO service_role;
CREATE FUNCTION public.restore_removed_order_stock() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE stock_keys text[];
BEGIN
 IF OLD.customer_hidden = false AND NEW.customer_hidden = true THEN
  IF NEW.payment_status NOT IN ('not_requested','pending') OR NEW.paid_at IS NOT NULL OR NEW.mp_payment_id IS NOT NULL THEN RAISE EXCEPTION 'Pedidos com pagamento confirmado não podem ser excluídos'; END IF;
  SELECT array_agg(e.codigo) INTO stock_keys FROM public.estoque e WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(OLD.itens) i WHERE e.codigo = i->>'codigo' OR e.codigo = (i->>'codigo') || ':' || (i->>'cor'));
  UPDATE public.estoque e SET quantidade = e.quantidade + q.quantidade, updated_at = now() FROM public.order_stock_quantities(OLD.itens, stock_keys) q WHERE e.codigo = q.codigo;
 END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.restore_removed_order_stock() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER restore_stock_on_customer_removal AFTER UPDATE OF customer_hidden ON public.orders FOR EACH ROW EXECUTE FUNCTION public.restore_removed_order_stock();
