import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getProductPhotos } from "@/data/productPhotos";
import { useCatalog } from "@/lib/catalog";
import { completarSlides, type HomepageSlide } from "./homepage-carousel-model";

export const BANNER_BUCKET = "homepage-banners";

export function useHomepageCarousel() {
  const queryClient = useQueryClient();
  const { products, overrides } = useCatalog();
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
          result.push({ id, productId, imagePath });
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
    slides.filter((slide) => products.some((p) => p.id === slide.productId)),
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
  return {
    slides,
    visibleSlides,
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
