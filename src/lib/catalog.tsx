import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { produtos, type Produto } from "@/data/products";
import { valorParcela } from "@/lib/pricing";
import { brindeAtivo, precoComPromocao, promocaoAtiva, type Brinde, type Promocao } from "@/lib/promocoes";
import { signCatalogPhoto } from "@/lib/catalog-photo.functions";

export interface ProductOverride {
  product_id: string;
  nome: string | null;
  descricao: string | null;
  preco_vista: number | null;
  visivel: boolean;
  fotos_adicionais: string[];
  fotos_ocultas: string[];
  fotos_cores: Record<string, string>;
}

export function mergeProduct(product: Produto, override?: ProductOverride, promo?: Promocao): Produto {
  const normal = !override || override.preco_vista === null ? product.precoVista : Number(override.preco_vista);
  const precoVista = precoComPromocao(normal, promo);
  if (!override && precoVista === product.precoVista) return product;
  const emPromocao = promocaoAtiva(promo) && normal > 0;
  return { ...product, nome: override?.nome ?? product.nome, desc: override?.descricao ?? product.desc,
    precoVista, ...(emPromocao ? { precoAntes: normal } : {}), parcela: precoVista > 0 ? valorParcela(precoVista) : 0 };
}

const CatalogContext = createContext<{ products: Produto[]; overrides: Record<string, ProductOverride>; promocoes: Record<string, Promocao>; brindes: Record<string, Brinde>; refresh: () => Promise<boolean>; ready: boolean; healthy: boolean }>({
  products: produtos, overrides: {}, promocoes: {}, brindes: {}, refresh: async () => false, ready: false, healthy: false,
});

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [overrides, setOverrides] = useState<Record<string, ProductOverride>>({});
  const [promocoes, setPromocoes] = useState<Record<string, Promocao>>({});
  const [brindes, setBrindes] = useState<Record<string, Brinde>>({});
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  async function refresh() {
    const [{ data, error }, hidden] = await Promise.all([
      supabase.from("product_overrides").select("product_id,nome,descricao,preco_vista,visivel,fotos_adicionais,fotos_ocultas,fotos_cores"),
      supabase.rpc("hidden_product_ids"),
    ]);
    if (!error && !hidden.error) {
      const map: Record<string, ProductOverride> = Object.fromEntries((data ?? []).map((row) => [row.product_id, row as unknown as ProductOverride]));
      for (const id of (hidden.data ?? []) as string[]) if (!map[id]) map[id] = { product_id: id, nome: null, descricao: null, preco_vista: null, visivel: false, fotos_adicionais: [], fotos_ocultas: [], fotos_cores: {} };
      setOverrides(map); setFailed(false); }
    else setFailed(true);
    // Promoções não podem derrubar o catálogo: se falhar, os preços normais continuam valendo.
    const promos = await supabase.from("promocoes").select("product_id,preco_original,preco_promocional,ends_at");
    if (!promos.error) setPromocoes(Object.fromEntries((promos.data ?? []).filter((r) => promocaoAtiva(r as Promocao)).map((r) => [r.product_id, r as Promocao])));
    const gifts = await supabase.from("promocoes_brinde").select("product_id,brinde_product_id,brinde_cor,brinde_extra,ends_at");
    if (!gifts.error) setBrindes(Object.fromEntries((gifts.data ?? []).filter((r) => brindeAtivo(r as Brinde)).map((r) => [r.product_id, r as Brinde])));
    setReady(true);
    return !error && !hidden.error;
  }
  useEffect(() => { void refresh(); }, []);
  const products = useMemo(() => produtos.filter((p) => overrides[p.id]?.visivel !== false).map((p) => mergeProduct(p, overrides[p.id], promocoes[p.id])), [overrides, promocoes]);
  return <CatalogContext.Provider value={{ products, overrides, promocoes, brindes, refresh, ready, healthy: ready && !failed }}>{failed ? <div role="alert" className="bg-destructive p-2 text-center text-sm text-destructive-foreground">Não foi possível atualizar o catálogo. Compras pausadas até confirmar os preços. <button type="button" className="underline" onClick={() => void refresh()}>Tentar novamente</button></div> : null}{children}</CatalogContext.Provider>;
}

export const useCatalog = () => useContext(CatalogContext);

export async function resolveCatalogPhoto(path: string): Promise<string | null> {
  // Administrators read the bucket directly (covers hidden products); visitors go through the server check.
  const direct = await supabase.storage.from("catalog-photos").createSignedUrl(path, 3600);
  if (!direct.error) return direct.data.signedUrl;
  try { return (await signCatalogPhoto({ data: { path } })).url; } catch { return null; }
}
