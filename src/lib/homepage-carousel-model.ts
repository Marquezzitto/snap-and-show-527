export interface HomepageSlide {
  id: string;
  productId: string;
  imagePath: string;
  /** Arte (feita pela IA) de uma promoção: aparece no lugar do slide automático da promoção. */
  promo?: boolean;
  /**
   * Slide automático (não é uma imagem enviada): promoção de preço, 2 por 1 ou Natal.
   * Existe só para o administrador poder escolher a posição de cada um.
   */
  auto?: "promo" | "brinde" | "natal";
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
  const result = [...slides];
  for (const slide of defaults) {
    if (result.length >= MAX_SLIDES) break;
    if (!result.some((existing) => existing.productId === slide.productId)) result.push(slide);
  }
  return result;
}

/** Quantidade mínima de imagens: se houver menos, o carrossel completa com fotos do catálogo. */
export const MAX_SLIDES = 5;

/**
 * Coloca uma nova imagem no começo do carrossel. Não há limite de imagens do administrador:
 * as fotos preenchidas automaticamente com produtos do catálogo (ids "default-") saem para dar
 * lugar às novas e só continuam enquanto houver menos de 5 imagens.
 */
export function abrirVaga(slides: HomepageSlide[], nova: HomepageSlide): HomepageSlide[] {
  const resto = [...slides];
  while (resto.length >= MAX_SLIDES) {
    let i = -1;
    resto.forEach((s, idx) => {
      if (s.id.startsWith("default-")) i = idx;
    });
    if (i < 0) break;
    resto.splice(i, 1);
  }
  return [nova, ...resto];
}

export function semArtePromocao(slides: HomepageSlide[], productId: string): HomepageSlide[] {
  return slides.filter((s) => !(s.promo && s.productId === productId));
}

/** Põe a arte da promoção no carrossel, trocando a que já existia para o mesmo produto. */
export function comArtePromocao(slides: HomepageSlide[], nova: HomepageSlide): HomepageSlide[] {
  return abrirVaga(semArtePromocao(slides, nova.productId), nova);
}

/**
 * Junta os slides salvos com os slides automáticos ativos agora (promoções, 2 por 1 e Natal).
 * Os automáticos que ainda não têm posição salva entram no começo; os que deixaram de existir
 * (promoção encerrada) saem.
 */
export function mesclarAutomaticos(
  salvos: HomepageSlide[],
  autos: HomepageSlide[],
): HomepageSlide[] {
  const ativos = new Set(autos.map((a) => a.id));
  const mantidos = salvos.filter((s) => !s.auto || ativos.has(s.id));
  const jaSalvos = new Set(mantidos.map((s) => s.id));
  return [...autos.filter((a) => !jaSalvos.has(a.id)), ...mantidos];
}
