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
 * Junta os slides salvos com os slides automáticos ativos agora.
 * - Natal entra no começo por padrão, até o administrador escolher a posição dele.
 * - Promoção de preço e 2 por 1 só entram quando o administrador publica no carrossel
 *   (o item "promo:<produto>" / "brinde:<produto>" fica salvo na posição escolhida).
 * - Os que deixaram de existir (promoção encerrada) saem.
 */
export function mesclarAutomaticos(
  salvos: HomepageSlide[],
  autos: HomepageSlide[],
): HomepageSlide[] {
  const ativos = new Set(autos.map((a) => a.id));
  const mantidos = salvos.filter((s) => !s.auto || ativos.has(s.id));
  const jaSalvos = new Set(mantidos.map((s) => s.id));
  return [...autos.filter((a) => a.auto === "natal" && !jaSalvos.has(a.id)), ...mantidos];
}

/** Publica a promoção no carrossel usando a foto do produto (tira a arte da IA, se houver). */
export function publicarFotoPromocao(
  slides: HomepageSlide[],
  tipo: "promo" | "brinde",
  productId: string,
): HomepageSlide[] {
  const id = `${tipo}:${productId}`;
  const marcador: HomepageSlide = { id, productId, imagePath: "", auto: tipo };
  return [marcador, ...semArtePromocao(slides, productId).filter((s) => s.id !== id)];
}

/** Tira do carrossel a promoção (foto do produto e arte da IA). */
export function tirarPromocaoDoCarrossel(
  slides: HomepageSlide[],
  tipo: "promo" | "brinde",
  productId: string,
): HomepageSlide[] {
  return semArtePromocao(slides, productId).filter((s) => s.id !== `${tipo}:${productId}`);
}
