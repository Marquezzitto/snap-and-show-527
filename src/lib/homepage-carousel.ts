import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getProductPhotos } from "@/data/productPhotos";
import { useCatalog } from "@/lib/catalog";
import { completarSlides, semArtePromocao, type HomepageSlide } from "./homepage-carousel-model";
import { brindeAtivo, promocaoAtiva } from "./promocoes";

export const BANNER_BUCKET = "homepage-banners";

export function useHomepageCarousel() {
  const queryClient = useQueryClient();
  const { products, overrides, promocoes, brindes } = useCatalog();
  const query = useQuery({
    queryKey: ["homepage-carousel"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("homepage_carousel")
        .select("slides")
        .eq("id", "main")
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const result: HomepageSlide[] = [];
      for (const slide of Array.isArray(data.slides) ? data.slides : []) {
        if (typeof slide !== "object" || slide === null || Array.isArray(slide)) continue;
        const id = slide["id"],
          productId = slide["productId"],
          imagePath = slide["imagePath"];
        if (
          typeof id === "string" &&
          typeof productId === "string" &&
          typeof imagePath === "string"
        )
          result.push(
            slide["promo"] === true
              ? { id, productId, imagePath, promo: true }
              : { id, productId, imagePath },
          );
      }
      return result;
    },
  });
  const defaults: HomepageSlide[] = products
    .filter((p) => getProductPhotos(p, overrides[p.id]).gallery.length > 0)
    .slice(0, 10)
    .map((p) => ({ id: `default-${p.id}`, productId: p.id, imagePath: "" }));
  const slides =
    query.isPending || query.isError ? [] : completarSlides(query.data ?? [], defaults);
  const visibleSlides = completarSlides(
    slides.filter(
      (slide) =>
        (slide.productId === "" || products.some((p) => p.id === slide.productId)) &&
        // A arte de uma promoção só aparece enquanto a promoção (preço ou 2 por 1) está ativa.
        (!slide.promo ||
          promocaoAtiva(promocoes[slide.productId]) ||
          brindeAtivo(brindes[slide.productId])),
    ),
    defaults,
  );
  async function save(next: HomepageSlide[]) {
    const { error } = await supabase.from("homepage_carousel").upsert({
      id: "main",
      slides: next.map((s) => ({ ...s })),
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;
    queryClient.setQueryData(["homepage-carousel"], next);
  }
  /** Tira do carrossel a arte de uma promoção encerrada e apaga o arquivo enviado. */
  async function removerArtePromocao(productId: string) {
    const antigos = slides.filter((s) => s.promo && s.productId === productId);
    if (antigos.length === 0) return;
    await save(semArtePromocao(slides, productId));
    const arquivos = antigos.map((s) => s.imagePath).filter((x) => x && !/^https:\/\//i.test(x));
    if (arquivos.length > 0) await supabase.storage.from(BANNER_BUCKET).remove(arquivos);
  }
  return {
    slides,
    visibleSlides,
    removerArtePromocao,
    products,
    overrides,
    save,
    loading: query.isPending,
    error: query.isError,
    retry: query.refetch,
  };
}

export async function resolveBanner(path: string) {
  if (/^https:\/\//i.test(path)) return path;
  const { data, error } = await supabase.storage.from(BANNER_BUCKET).createSignedUrl(path, 3600);
  if (error) throw error;
  return data.signedUrl;
}
