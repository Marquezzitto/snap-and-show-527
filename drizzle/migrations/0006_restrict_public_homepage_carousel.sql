DROP POLICY "Public reads homepage carousel" ON public.homepage_carousel;
CREATE POLICY "Visitors read main homepage carousel" ON public.homepage_carousel FOR SELECT TO anon USING (id = 'main');
CREATE POLICY "Customers read main and admins read all carousels" ON public.homepage_carousel FOR SELECT TO authenticated USING (id = 'main' OR (select public.has_role((select auth.uid()), 'admin')));
