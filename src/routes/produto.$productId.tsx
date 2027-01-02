import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Heart, Share2, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { produtos } from "@/data/products";
import { getProductPhotos } from "@/data/productPhotos";
import { brl, PARCELAS } from "@/lib/pricing";
import { useCart } from "@/lib/cart";
import { useEstoque } from "@/lib/estoque";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { WHATSAPP } from "@/components/site/WhatsAppBubble";
import { Button } from "@/components/ui/button";
import { useCatalog } from "@/lib/catalog";
import { precoComPromocao, textoBrinde } from "@/lib/promocoes";
import { CatalogImage } from "@/components/site/CatalogImage";
import { useFavorites } from "@/lib/favorites";
import { SugestoesProduto } from "@/components/site/SugestoesProduto";

export const Route = createFileRoute("/produto/$productId")({
  staticData: { sitemap: true },
  loader: async ({ params }) => {
    const product = produtos.find((p) => p.id === params.productId);
    if (!product) throw notFound();
    // Preço atual para o Google: considera ajuste do administrador e promoção ativa. Se falhar, usa o preço do catálogo.
    let precoSeo = product.precoVista;
    let disponivel = true;
    let validoAte: string | undefined;
    try {
      const { supabase } = await import("@/integrations/supabase/client");
      const [ajuste, promo] = await Promise.all([
        supabase.from("product_overrides").select("preco_vista").eq("product_id", product.id).maybeSingle(),
        supabase.from("promocoes").select("product_id,preco_original,preco_promocional,ends_at").eq("product_id", product.id).maybeSingle(),
      ]);
      const normal = ajuste.data?.preco_vista == null ? product.precoVista : Number(ajuste.data.preco_vista);
      precoSeo = precoComPromocao(normal, promo.data ?? undefined);
      if (promo.data?.ends_at && new Date(promo.data.ends_at).getTime() > Date.now()) validoAte = new Date(promo.data.ends_at).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
      // Sem registro de estoque = estoque não controlado (disponível); quantidade 0 = esgotado.
      const { data: estoque } = await supabase.rpc("public_stock");
      const linha = (estoque ?? []).find((r: { codigo: string; quantidade: number }) => r.codigo === product.codigo);
      if (linha && Number(linha.quantidade) <= 0) disponivel = false;
    } catch {
      /* mantém o preço do catálogo */
    }
    return { ...product, precoSeo, disponivel, validoAte };
  },
  head: ({ loaderData }) => {
    const nome = loaderData?.nome ?? "Produto";
    const desc = `${nome}. ${loaderData?.desc ?? "Veja as fotos e opções disponíveis na Marks Imports."}`;
    const url = `https://marksimports.com.br/produto/${loaderData?.id ?? ""}`;
    const imagem = loaderData?.imagem ?? "https://marksimports.com.br/og-marks.jpg";
    const preco = loaderData?.precoSeo ?? 0;
    return {
      meta: [
        { title: `${nome} — Marks Imports` },
        { name: "description", content: desc },
        { property: "og:title", content: `${nome} — Marks Imports` },
        { property: "og:description", content: loaderData?.desc ?? "Veja as fotos e opções disponíveis na Marks Imports." },
        { property: "og:type", content: "product" },
        { property: "og:url", content: url },
        { property: "og:image", content: imagem },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:image", content: imagem },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: loaderData
        ? [
            {
              type: "application/ld+json",
              children: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "Product",
                name: nome,
                description: loaderData.desc,
                image: [imagem],
                category: loaderData.categoria,
                brand: { "@type": "Brand", name: "Marks Imports" },
                ...(loaderData.codigo ? { sku: loaderData.codigo } : {}),
                ...(preco > 0
                  ? { offers: {
                        "@type": "Offer",
                        url,
                        priceCurrency: "BRL",
                        price: preco.toFixed(2),
                        ...(loaderData.validoAte ? { priceValidUntil: loaderData.validoAte } : {}),
                        itemCondition: "https://schema.org/NewCondition",
                        availability: loaderData.disponivel ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
                        seller: { "@type": "Organization", name: "Marks Imports" },
                        // Devolução em 7 dias; frete da devolução por conta do cliente (exceto erro da loja).
                        // Frete grátis em compras a partir de R$ 420; entrega a partir de 2 dias úteis (varia por região).
                        shippingDetails: {
                          "@type": "OfferShippingDetails",
                          shippingRate: { "@type": "MonetaryAmount", value: 0, currency: "BRL" },
                          shippingDestination: { "@type": "DefinedRegion", addressCountry: "BR" },
                          shippingConditions: {
                            "@type": "ShippingConditions",
                            orderValue: { "@type": "MonetaryAmount", minValue: 420, currency: "BRL" },
                          },
                          deliveryTime: {
                            "@type": "ShippingDeliveryTime",
                            transitTime: { "@type": "QuantitativeValue", minValue: 2, unitCode: "DAY" },
                          },
                        },
                        hasMerchantReturnPolicy: {
                          "@type": "MerchantReturnPolicy",
                          applicableCountry: "BR",
                          returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
                          merchantReturnDays: 7,
                          returnMethod: "https://schema.org/ReturnByMail",
                          returnFees: "https://schema.org/ReturnShippingFees",
                        },
                      },
                    }
                  : {}),
              }),
            },
          ]
        : [],
    };
  },
  component: ProdutoPagina,
  errorComponent: () => <UnavailableProduct />,
  notFoundComponent: () => <UnavailableProduct />,
});

function ProdutoPagina() {
  const original = Route.useLoaderData();
  const { products, overrides, healthy } = useCatalog();
  const p = products.find((item) => item.id === original.id);
  if (!p) return <UnavailableProduct />;
  return <AvailableProduct p={p} override={overrides[p.id]} healthy={healthy} />;
}

function UnavailableProduct() {
  return <div className="min-h-screen bg-background text-foreground"><SiteHeader /><main className="mx-auto max-w-3xl px-4 py-16 text-center"><h1 className="text-2xl font-bold">Produto indisponível</h1><p className="mt-3 text-muted-foreground">Este produto não está disponível no momento.</p><Link to="/" className="mt-5 inline-block text-accent underline">Voltar à loja</Link></main></div>;
}

function AvailableProduct({ p, override, healthy }: { p: typeof produtos[number]; override: import("@/lib/catalog").ProductOverride | undefined; healthy: boolean }) {
  const { brindes, products: catalogo } = useCatalog();
  const { favorites, toggle } = useFavorites();
  async function share() {
    const data = { title: `${p.nome} — Marks Imports`, text: p.nome, url: location.href };
    try { if (navigator.share) await navigator.share(data); else {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(data.url);
      else { const field = document.createElement("textarea"); field.value = data.url; field.style.position = "fixed"; field.style.opacity = "0"; document.body.appendChild(field); field.select(); const copied = document.execCommand("copy"); field.remove(); if (!copied) throw new Error("Não foi possível copiar"); }
      toast.success("Link copiado!");
    } }
    catch (error) { if (error instanceof Error && error.name !== "AbortError") toast.error("Não foi possível compartilhar."); }
  }
  const { gallery: fotos, colors: fotosPorCor } = getProductPhotos(p, override);
  const [foto, setFoto] = useState(0);
  const [cor, setCor] = useState(p.cores[0] ?? "");
  const [tam, setTam] = useState(p.tamanhos[0] ?? "");
  const [quantidade, setQuantidade] = useState(1);
  const { estoque } = useEstoque();
  const { add, setOpen } = useCart();
  useEffect(() => { const imagemInicial = fotosPorCor[p.cores[0] ?? ""]; setFoto(imagemInicial ? Math.max(0, fotos.indexOf(imagemInicial)) : 0); setCor(p.cores[0] ?? ""); setTam(p.tamanhos[0] ?? ""); setQuantidade(1); }, [p.id]);
  const geral = p.codigo ? estoque[p.codigo] : undefined;
  const qtd = p.codigo && cor && estoque[`${p.codigo}:${cor}`] !== undefined ? estoque[`${p.codigo}:${cor}`] : geral;
  const esgotado = qtd !== undefined && qtd <= 0;
  const fotoAtual = fotos[foto] ?? fotos[0];

  return <div className="min-h-screen bg-background pb-16 text-foreground md:pb-0">
    <SiteHeader />
    <main className="mx-auto max-w-6xl px-4 pb-20 pt-6 sm:px-6">
      <nav className="mb-6 flex items-center gap-2 text-sm text-muted-foreground" aria-label="Navegação">
        <Link to="/" className="hover:text-accent">Produtos</Link><span>/</span><span>{p.categoria}</span><span>/</span><span className="truncate text-foreground">{p.nome}</span>
      </nav>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-12">
        <section aria-label={`Fotos de ${p.nome}`} className="min-w-0">
          <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-border bg-card">
            {fotoAtual ? <CatalogImage src={fotoAtual} alt={`${p.nome} — foto ${foto + 1}`} className="h-full w-full object-contain p-4" /> : <span className="text-muted-foreground">Foto indisponível</span>}
            {fotos.length > 1 && <>
              <Button size="icon" variant="secondary" aria-label="Foto anterior" onClick={() => setFoto((foto - 1 + fotos.length) % fotos.length)} className="absolute left-3 top-1/2 -translate-y-1/2"><ChevronLeft className="h-5 w-5" /></Button>
              <Button size="icon" variant="secondary" aria-label="Próxima foto" onClick={() => setFoto((foto + 1) % fotos.length)} className="absolute right-3 top-1/2 -translate-y-1/2"><ChevronRight className="h-5 w-5" /></Button>
            </>}
          </div>
          {fotos.length > 1 && <div className="mt-3 flex gap-2 overflow-x-auto pb-2" aria-label="Miniaturas das fotos">
             {fotos.map((src, index) => <Button key={`${src}-${index}`} type="button" size="icon" variant="ghost" onClick={() => setFoto(index)} aria-label={`Ver foto ${index + 1}`} aria-pressed={foto === index} className={`h-16 w-16 shrink-0 overflow-hidden rounded-md border bg-card p-0 ${foto === index ? "border-accent" : "border-border"}`}><CatalogImage src={src} alt="" loading="lazy" className="h-full w-full object-contain p-1" /></Button>)}
          </div>}
        </section>
        <section>
          <p className="text-xs font-semibold uppercase text-accent">{p.categoria} · Cód. {p.codigo ?? "—"}</p>
          <h1 className="mt-2 text-3xl font-black sm:text-4xl">{p.nome}</h1>
          <div className="mt-3 flex gap-2"><Button type="button" variant="outline" size="sm" onClick={() => toggle(p.id)}><Heart className={`mr-2 h-4 w-4 ${favorites.includes(p.id) ? "fill-current" : ""}`} />{favorites.includes(p.id) ? "Favoritado" : "Favoritar"}</Button><Button type="button" variant="outline" size="sm" onClick={() => void share()}><Share2 className="mr-2 h-4 w-4" />Compartilhar</Button></div>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{p.desc}</p>
          <div className="mt-7 border-y border-border py-5">
            {p.precoVista > 0 ? <><p className="text-sm text-muted-foreground">À vista</p>{p.precoAntes && <p className="text-base text-muted-foreground line-through">{brl(p.precoAntes)}</p>}<p className="text-4xl font-black">{brl(p.precoVista)}</p><p className="mt-1 text-sm text-accent">ou {PARCELAS}x de {brl(p.parcela)} no cartão</p>{brindes[p.id] && <p className="mt-3 rounded-xl border border-accent/40 bg-accent/10 px-3 py-2 text-sm font-semibold text-accent">2 por 1: ganhe de brinde {textoBrinde(catalogo.find((x) => x.id === brindes[p.id]?.brinde_product_id)?.nome ?? "um brinde", brindes[p.id]!)}</p>}</> : <p className="text-xl font-bold">Preço sob consulta</p>}
          </div>
          {p.cores.length > 0 && <fieldset className="mt-6"><legend className="mb-2 text-sm font-semibold">Cor: {cor}</legend><div className="flex flex-wrap gap-2">{p.cores.map((c) => {
            const disponivel = p.codigo ? estoque[`${p.codigo}:${c}`] : undefined;
             const imagemCor = fotosPorCor[c];
              return <Button key={c} type="button" variant={cor === c ? "default" : "outline"} onClick={() => { setCor(c); setQuantidade(1); setFoto(imagemCor ? Math.max(0, fotos.indexOf(imagemCor)) : 0); }} className={`h-auto min-h-12 gap-2 px-2 ${disponivel === 0 ? "opacity-60 line-through" : ""}`}>{imagemCor && <CatalogImage src={imagemCor} alt="" loading="lazy" className="h-9 w-9 shrink-0 rounded-sm bg-card object-contain" />}<span>{c}{disponivel !== undefined && ` · ${disponivel} un.`}</span></Button>;
          })}</div></fieldset>}
          {p.tamanhos.length > 1 && <div className="mt-6"><label htmlFor="tamanho" className="mb-2 block text-sm font-semibold">Tamanho</label><select id="tamanho" value={tam} onChange={(e) => setTam(e.target.value)} className="w-full rounded-md border border-border bg-secondary px-3 py-2 text-foreground">{p.tamanhos.map((t) => <option key={t} value={t}>{t}</option>)}</select></div>}
          <p className={`mt-6 text-sm ${esgotado ? "font-semibold text-destructive" : "text-muted-foreground"}`}>{qtd === undefined ? "Estoque sob consulta" : esgotado ? "Sem estoque" : `Em estoque: ${qtd} ${qtd === 1 ? "unidade" : "unidades"}`}</p>
          {p.precoVista > 0 && !esgotado && <div className="mt-5 flex items-center gap-3"><label htmlFor="quantidade" className="text-sm font-medium">Quantidade</label><input id="quantidade" type="number" min="1" max={Math.min(qtd ?? 50, 50)} value={quantidade} onChange={(e) => setQuantidade(Math.max(1, Math.min(Number(e.target.value) || 1, qtd ?? 50, 50)))} className="w-20 rounded-md border border-border bg-secondary px-3 py-2 text-foreground" /></div>}
          {p.precoVista > 0 ? <Button className="mt-5 w-full gap-2" size="lg" disabled={esgotado || !healthy} onClick={() => { add({ id: p.id, cor, tam }, quantidade); toast.success(`${p.nome} adicionado ao carrinho`); setOpen(true); }}><ShoppingBag className="h-4 w-4" />{!healthy ? "Aguardando preços atualizados" : esgotado ? "Sem estoque" : "Adicionar ao carrinho"}</Button> : <Button asChild className="mt-5 w-full" size="lg"><a href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Olá! Tenho interesse neste produto: ${p.nome}`)}`} target="_blank" rel="noopener noreferrer">Consultar preço no WhatsApp</a></Button>}
          <a href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Olá! Tenho interesse neste produto: ${p.nome}`)}`} target="_blank" rel="noopener noreferrer" className="mt-3 block text-center text-sm text-accent underline">Perguntar sobre este produto pelo WhatsApp</a>
          <Link to="/" className="mt-6 inline-flex items-center gap-1 text-sm text-accent"><ChevronLeft className="h-4 w-4" /> Voltar aos produtos</Link>
        </section>
      </div>
      <SugestoesProduto p={p} tamanho={tam} estoque={estoque} />
    </main><SiteFooter />
  </div>;
}
