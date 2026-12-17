<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep the Marks Imports logo as a static file under `public/` so custom-domain deployments can serve it without editor-only asset URLs.
- Keep catalog products on dedicated `/produto/$productId` routes with distributor-image fallback, so each item has a direct link even without gallery photos.
- Send store notifications from server code through the linked Resend connector, so mail credentials never enter the browser.
- Keep verified product galleries and color-specific image mappings in shared catalog data, so the listing and product page display the same correct variant.
- Keep administrator catalog edits as role-protected overrides on the original catalog and revalidate prices during server-side checkout, so product pages, carts, and orders agree without replacing source products.
- Keep this storefront web-only until app installation is explicitly requested again, so no service worker or offline cache can serve stale prices or inventory.
- Store homepage carousel settings separately from the catalog, with admin-role protected writes and banner files in dedicated storage, so banner changes never affect products or prices.
- Restrict public carousel reads to the main storefront record and allow administrators to read other records, so future unpublished carousels do not become publicly accessible.
- Maintain the router-derived sitemap with explicit route inclusion decisions and paginated public catalog visibility reads; omit inferred timestamps so hidden products and private pages stay excluded.
- Keep imported supplier photo galleries and SKU image associations in shared catalog data with CDN asset pointers; merge by product code and preserve administrator additions and hidden photos so every storefront view agrees.
- Express seasonal storefront styling through global semantic tokens and a homepage image without modifying saved carousel settings, prices or inventory so seasonal changes stay presentation-only.

- Resolve order fulfillment server-side with the shared delivery helper and persist pickup in orders.frete_servico, so pickup never quotes or charges shipping and payment uses the stored total.
- Keep the authenticated /pedidos history inclusive of every payment state and linked to /pedido/$numero, so customers can always resume pending payments or find their order number.
- Remove unpaid orders from customer history through an owner-scoped atomic RPC, preserving payment records and resurfacing confirmed payments; repeat orders through current catalog validation into the cart, never by copying historical totals or charging automatically.

- Keep storefront search and ordering in optional URL parameters, with shared matching/sorting helpers and consultation prices last; show one globally sorted result grid so categories cannot override price order.
- Complete the five homepage carousel slots with catalog photos while preserving configured banners; hide the carousel during searches and keep all slots editable in the administrator editor.

- Render the seasonal promotion as a slide inside the homepage carousel, preserving the five editable product slides and shared navigation, so the banner never becomes a separate section.
- Process order cancellations through owner-scoped request and admin-only decision RPCs; restore stock once on approval and never imply that cancellation automatically refunds Mercado Pago payments.
