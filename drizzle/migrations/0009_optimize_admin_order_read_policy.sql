DROP POLICY "Admins read all orders" ON public.orders;
DROP POLICY "own orders select" ON public.orders;

CREATE POLICY "own orders select"
ON public.orders FOR SELECT
TO authenticated
USING (
  user_id = (select auth.uid())
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
);
