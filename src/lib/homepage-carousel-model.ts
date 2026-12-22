export interface HomepageSlide {
  id: string;
  productId: string;
  imagePath: string;
}

export function productSlidePath(slide: HomepageSlide) {
  return `/produto/${encodeURIComponent(slide.productId)}`;
}

export function moveSlide(slides: HomepageSlide[], from: number, to: number) {
  if (from < 0 || to < 0 || from >= slides.length || to >= slides.length) return slides;
  const result = [...slides];
  const [slide] = result.splice(from, 1);
  if (!slide) return slides;
  result.splice(to, 0, slide);
  return result;
}

export function completarSlides(slides: HomepageSlide[], defaults: HomepageSlide[]) {
  const result = [...slides].slice(0, 5);
  for (const slide of defaults) {
    if (result.length >= 5) break;
    if (!result.some((existing) => existing.productId === slide.productId)) result.push(slide);
  }
  return result;
}

export const MAX_SLIDES = 5;

/**
 * Coloca uma nova imagem no começo do carrossel. Se já houver 5, tira antes os espaços
 * preenchidos automaticamente com fotos do catálogo (ids "default-"). Devolve null se os 5
 * lugares já forem imagens escolhidas pelo administrador.
 */
export function abrirVaga(slides: HomepageSlide[], nova: HomepageSlide): HomepageSlide[] | null {
  const resto = [...slides];
  while (resto.length >= MAX_SLIDES) {
    let i = -1;
    resto.forEach((s, idx) => {
      if (s.id.startsWith("default-")) i = idx;
    });
    if (i < 0) return null;
    resto.splice(i, 1);
  }
  return [nova, ...resto];
}
