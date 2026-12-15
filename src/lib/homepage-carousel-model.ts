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
