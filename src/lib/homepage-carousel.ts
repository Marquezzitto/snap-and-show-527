import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getProductPhotos } from "@/data/productPhotos";
import { useCatalog } from "@/lib/catalog";
import {
  completarSlides,
  mesclarAutomaticos,
  semArtePromocao,
  type HomepageSlide,
} from "./homepage-carousel-model";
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
        ) {
          const auto = slide["auto"];
          result.push({
            id,
            productId,
            imagePath,
            ...(slide["promo"] === true ? { promo: true } : {}),
            ...(auto === "promo" || auto === "brinde" || auto === "natal" ? { auto } : {}),
          });
        }
      }
      return result;
    },
  });
  const defaults: HomepageSlide[] = products
    .filter((p) => getProductPhotos(p, overrides[p.id]).gallery.length > 0)
    .slice(0, 10)
    .map((p) => ({ id: `default-${p.id}`, productId: p.id, imagePath: "" }));
  // Slides automáticos de agora: promoções de preço, 2 por 1 e Natal (a posição é do admin).
  const autos: HomepageSlide[] = [
    ...products
      .filter((p) => promocoes[p.id] && p.precoAntes)
      .map((p) => ({
        id: `promo:${p.id}`,
        productId: p.id,
        imagePath: "",
        auto: "promo" as const,
      })),
    ...products
      .filter((p) => brindes[p.id])
      .map((p) => ({
        id: `brinde:${p.id}`,
        productId: p.id,
        imagePath: "",
        auto: "brinde" as const,
      })),
    { id: "natal", productId: "", imagePath: "", auto: "natal" as const },
  ];
  const slides =
    query.isPending || query.isError
      ? []
      : completarSlides(mesclarAutomaticos(query.data ?? [], autos), defaults);
  // Enquanto carrega (ou se falhar), o site mostra a ordem padrão em vez de ficar vazio.
  const paraExibir = query.isPending || query.isError ? mesclarAutomaticos([], autos) : slides;
  const visibleSlides = completarSlides(
    paraExibir.filter(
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
    const marcadores = slides.filter(
      (s) => s.auto && s.id !== "natal" && s.productId === productId,
    );
    if (antigos.length === 0 && marcadores.length === 0) return;
    await save(semArtePromocao(slides, productId).filter((s) => !marcadores.includes(s)));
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
