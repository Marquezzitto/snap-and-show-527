import { createFileRoute } from "@tanstack/react-router";

const BASE_URL = "https://marksimports.com.br";

const esc = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const money = (value: number) => `${value.toFixed(2)} BRL`;

/**
 * Lista de produtos para o Google Merchant Center (Shopping gratuito).
 * Preço, promoção, estoque e produtos ocultos vêm do mesmo banco do site, então a lista sempre acompanha a loja.
 */
export const Route = createFileRoute("/merchant-feed.xml")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async () => {
        try {
          const { createClient } = await import("@supabase/supabase-js");
          const { produtos } = await import("@/data/products");
          const { precoComPromocao, promocaoAtiva } = await import("@/lib/promocoes");
          const url = process.env["SUPABASE_URL"];
          const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
          if (!url || !key) throw new Error("Public catalog configuration unavailable");
          const client = createClient<import("@/integrations/supabase/types").Database>(url, key, {
            auth: { persistSession: false, autoRefreshToken: false },
            global: { fetch: (input, init) => {
              const headers = new Headers(init?.headers);
              if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
              headers.set("apikey", key);
              return fetch(input, { ...init, headers });
            } },
          });

          const hidden = new Set<string>();
          for (let offset = 0; ; ) {
            const { data, error } = await client.rpc("hidden_product_ids").range(offset, offset + 999);
            if (error) throw error;
            const page = (data ?? []) as string[];
            if (!page.length) break;
            page.forEach((id) => hidden.add(id));
            offset += page.length;
          }
          const [ajustes, promos, estoque] = await Promise.all([
            client.from("product_overrides").select("product_id,preco_vista"),
            client.from("promocoes").select("product_id,preco_original,preco_promocional,ends_at"),
            client.rpc("public_stock"),
          ]);
          if (ajustes.error) throw ajustes.error;
          if (promos.error) throw promos.error;
          if (estoque.error) throw estoque.error;
          const precoAjustado = new Map(ajustes.data.map((row) => [row.product_id, row.preco_vista]));
          const promoPorProduto = new Map(promos.data.map((row) => [row.product_id, row]));
          const quantidade = new Map(((estoque.data ?? []) as { codigo: string; quantidade: number }[]).map((row) => [row.codigo, Number(row.quantidade)]));

          const itens: string[] = [];
          for (const p of produtos) {
            // O Google exige foto; produtos ocultos ou sem foto ficam de fora.
            if (hidden.has(p.id) || !p.imagem || !/^https:\/\//.test(p.imagem)) continue;
            const ajuste = precoAjustado.get(p.id);
            const normal = ajuste == null ? p.precoVista : Number(ajuste);
            if (!(normal > 0)) continue; // "sob consulta": sem preço não entra
            const promo = promoPorProduto.get(p.id);
            const ativa = promocaoAtiva(promo);
            const atual = precoComPromocao(normal, promo);
            const qtd = p.codigo ? quantidade.get(p.codigo) : undefined;
            const disponivel = qtd === undefined || qtd > 0;
            const descricao = `${p.nome}. ${p.desc}`.replace(/\s+/g, " ").trim().slice(0, 4900);
            const linhas = [
              `<g:id>${esc(p.id)}</g:id>`,
              `<g:title>${esc(p.nome.slice(0, 150))}</g:title>`,
              `<g:description>${esc(descricao)}</g:description>`,
              `<g:link>${BASE_URL}/produto/${encodeURIComponent(p.id)}</g:link>`,
              `<g:image_link>${esc(p.imagem)}</g:image_link>`,
              `<g:availability>${disponivel ? "in_stock" : "out_of_stock"}</g:availability>`,
              ativa ? `<g:price>${money(normal)}</g:price>` : `<g:price>${money(atual)}</g:price>`,
              ativa && promo ? `<g:sale_price>${money(atual)}</g:sale_price>` : "",
              ativa && promo ? `<g:sale_price_effective_date>${new Date().toISOString()}/${new Date(promo.ends_at).toISOString()}</g:sale_price_effective_date>` : "",
              `<g:condition>new</g:condition>`,
              `<g:brand>Marks Imports</g:brand>`,
              `<g:identifier_exists>no</g:identifier_exists>`,
              `<g:product_type>${esc(p.categoria)}</g:product_type>`,
            ].filter(Boolean);
            itens.push(`<item>${linhas.join("")}</item>`);
          }
          if (!itens.length) return new Response("No products", { status: 404 });
          const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>Marks Imports</title><link>${BASE_URL}</link><description>Smartwatches e acessórios</description>${itens.join("")}</channel></rss>`;
          return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=900" } });
        } catch {
          return new Response("Feed temporarily unavailable", { status: 503, headers: { "Cache-Control": "no-store" } });
        }
      },
    },
  },
});
