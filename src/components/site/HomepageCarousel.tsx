import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import useEmblaCarousel from "embla-carousel-react";
import { ArrowRight, ChevronLeft, ChevronRight, Gift, Pause, Play } from "lucide-react";
import { brl } from "@/lib/pricing";
import { Button } from "@/components/ui/button";
import { CatalogImage } from "./CatalogImage";
import { getProductPhotos } from "@/data/productPhotos";
import { useCatalog } from "@/lib/catalog";
import { descontoPercentual, textoBrinde } from "@/lib/promocoes";
import { useHomepageCarousel, resolveBanner } from "@/lib/homepage-carousel";
import { type Produto } from "@/data/products";
import christmasImage from "@/assets/seasonal/natal.png.asset.json";
import { MATERIAL_BRINDE, COMPATIBILIDADE_BRINDE } from "@/lib/promo";

export function BannerImage({
  path,
  fallback,
  alt,
  className,
  priority = false,
}: {
  priority?: boolean;
  path: string;
  fallback?: string | undefined;
  alt: string;
  className: string;
}) {
  const [resolved, setResolved] = useState<{ path: string; url: string }>();
  useEffect(() => {
    if (!path) {
      setResolved(undefined);
      return;
    }
    let active = true;
    const load = () =>
      void resolveBanner(path)
        .then((url) => {
          if (active) setResolved({ path, url });
        })
        .catch(() => {});
    load();
    const timer = window.setInterval(load, 50 * 60 * 1000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [path]);
  const src = path && resolved?.path === path ? resolved.url : fallback;
  return (
    <CatalogImage
      src={src}
      alt={alt}
      width={1500}
      height={500}
      fetchPriority={priority ? "high" : "low"}
      className={className}
    />
  );
}

type Slide =
  | { kind: "natal"; id: "natal" }
  | {
      kind: "brinde";
      id: string;
      product: Produto;
      presente: string;
      fim: string;
      fallback?: string | undefined;
    }
  | { kind: "promo"; id: string; product: Produto; fim: string; fallback?: string | undefined }
  | { kind: "arte"; id: string; imagePath: string }
  | {
      kind: "produto";
      id: string;
      product: Produto;
      imagePath: string;
      fallback?: string | undefined;
    };

export function HomepageCarousel() {
  const { visibleSlides: visible, products, overrides } = useHomepageCarousel();
  const { promocoes, brindes } = useCatalog();
  const [ref, api] = useEmblaCarousel({ loop: true });
  const [selected, setSelected] = useState(0);
  // O carrossel acompanha a altura do slide visível (arte, promoção ou Natal têm alturas
  // diferentes); sem isso, todos ficavam com a altura do maior e sobrava espaço vazio.
  const [altura, setAltura] = useState<number | undefined>(undefined);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);
  const [interacting, setInteracting] = useState(false);

  // Produtos cuja promoção tem arte própria (feita pela IA): ela substitui o slide automático.
  const comArte = useMemo(
    () => new Set(visible.filter((s) => s.promo).map((s) => s.productId)),
    [visible],
  );
  const slides = useMemo<Slide[]>(
    () =>
      visible.flatMap((s): Slide[] => {
        if (s.auto === "natal") return [{ kind: "natal", id: "natal" }];
        if (s.auto === "promo") {
          const product = products.find((p) => p.id === s.productId);
          const promo = promocoes[s.productId];
          if (!product || !promo || !product.precoAntes || comArte.has(product.id)) return [];
          return [
            {
              kind: "promo" as const,
              id: `promo-${product.id}`,
              product,
              fim: promo.ends_at,
              fallback: getProductPhotos(product, overrides[product.id]).gallery[0],
            },
          ];
        }
        if (s.auto === "brinde") {
          const product = products.find((p) => p.id === s.productId);
          const b = brindes[s.productId];
          if (!product || !b || comArte.has(product.id)) return [];
          const presente = textoBrinde(
            products.find((x) => x.id === b.brinde_product_id)?.nome ?? "um brinde",
            b,
          );
          return [
            {
              kind: "brinde" as const,
              id: `brinde-${product.id}`,
              product,
              presente,
              fim: b.ends_at,
              fallback: getProductPhotos(product, overrides[product.id]).gallery[0],
            },
          ];
        }
        // Arte sem produto vinculado: abre a lista de produtos da página.
        if (s.productId === "") {
          return s.imagePath ? [{ kind: "arte" as const, id: s.id, imagePath: s.imagePath }] : [];
        }
        const product = products.find((p) => p.id === s.productId);
        if (!product) return [];
        return [
          {
            kind: "produto" as const,
            id: s.id,
            product,
            imagePath: s.imagePath,
            fallback: getProductPhotos(product, overrides[product.id]).gallery[0],
          },
        ];
      }),
    [visible, products, overrides, promocoes, brindes, comArte],
  );

  useEffect(() => {
    if (!api) return;
    const medir = () => {
      const slide = api.slideNodes()[api.selectedScrollSnap()];
      if (slide) setAltura(slide.offsetHeight);
    };
    medir();
    api.on("select", medir).on("reInit", medir);
    const observador = new ResizeObserver(medir);
    api.slideNodes().forEach((slide) => observador.observe(slide));
    return () => {
      api.off("select", medir).off("reInit", medir);
      observador.disconnect();
    };
  }, [api, slides.length]);

  useEffect(() => {
    if (!api) return;
    const sync = () => setSelected(api.selectedScrollSnap());
    sync();
    api.on("select", sync);
    api.on("reInit", sync);
    return () => {
      api.off("select", sync);
      api.off("reInit", sync);
    };
  }, [api]);
  useEffect(() => {
    if (
      !api ||
      !playing ||
      interacting ||
      slides.length < 2 ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const timer = window.setInterval(() => {
      if (!document.hidden) api.scrollNext();
    }, 6000);
    return () => window.clearInterval(timer);
  }, [api, playing, interacting, slides.length]);

  return (
    <section
      aria-label="Destaques Marks Imports"
      aria-roledescription="carrossel"
      className="relative overflow-hidden border-b border-border bg-background"
      onMouseEnter={() => setInteracting(true)}
      onMouseLeave={() => setInteracting(false)}
      onFocusCapture={() => setInteracting(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setInteracting(false);
      }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_75%_40%,color-mix(in_oklab,var(--accent)_18%,transparent),transparent_60%)]"
      />
      <div className="relative mx-auto max-w-6xl px-4 py-6 sm:py-10">
        <div
          ref={ref}
          style={altura ? { height: altura } : undefined}
          className="overflow-hidden rounded-2xl border border-border/60 bg-card/60 shadow-2xl backdrop-blur transition-[height] duration-300 motion-reduce:transition-none"
        >
          <div className="flex touch-pan-y items-start">
            {slides.map((slide, index) => {
              if (slide.kind === "brinde") {
                const { product: pr, presente, fim, fallback: foto } = slide;
                return (
                  <div
                    key={slide.id}
                    className="min-w-0 flex-[0_0_100%]"
                    role="group"
                    aria-roledescription="slide"
                    aria-label={`2 por 1: ${pr.nome}`}
                  >
                    <Link
                      to="/produto/$productId"
                      params={{ productId: pr.id }}
                      tabIndex={slides[selected]?.id === slide.id ? 0 : -1}
                      aria-label={`Ver a promoção 2 por 1 de ${pr.nome}`}
                      className="group block"
                    >
                      <div className="grid min-h-[280px] grid-cols-1 items-center gap-4 overflow-hidden p-6 sm:h-[380px] sm:grid-cols-[1.1fr_1fr] sm:px-12 sm:py-8">
                        <div className="order-2 sm:order-1">
                          <p className="inline-block rounded-full bg-destructive px-3 py-1 text-xs font-black uppercase tracking-widest text-destructive-foreground">
                            Promoção · 2 por 1
                          </p>
                          <h2 className="mt-3 text-3xl font-black leading-tight text-foreground sm:text-5xl">
                            Leve {pr.nome} e ganhe de brinde
                          </h2>
                          <p className="mt-3 text-xl font-bold text-accent sm:text-2xl">
                            {presente}
                          </p>
                          <p className="mt-2 text-xs text-muted-foreground">
                            Até{" "}
                            {new Date(fim).toLocaleDateString("pt-BR", {
                              timeZone: "America/Sao_Paulo",
                            })}{" "}
                            ou enquanto durar o estoque
                          </p>
                          <span className="mt-5 inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-bold text-accent-foreground transition-transform group-hover:translate-x-1">
                            Aproveitar <ArrowRight className="h-4 w-4" />
                          </span>
                        </div>
                        <div className="order-1 flex h-48 items-center justify-center sm:order-2 sm:h-72">
                          <BannerImage
                            priority={index === 0}
                            path=""
                            fallback={foto}
                            alt={pr.nome}
                            className="max-h-full max-w-full object-contain drop-shadow-[0_25px_35px_rgba(0,0,0,0.5)] transition-transform duration-700 group-hover:scale-105"
                          />
                        </div>
                      </div>
                    </Link>
                  </div>
                );
              }
              if (slide.kind === "promo") {
                const { product: pr, fim, fallback: foto } = slide;
                return (
                  <div
                    key={slide.id}
                    className="min-w-0 flex-[0_0_100%]"
                    role="group"
                    aria-roledescription="slide"
                    aria-label={`Promoção: ${pr.nome}`}
                  >
                    <Link
                      to="/produto/$productId"
                      params={{ productId: pr.id }}
                      tabIndex={slides[selected]?.id === slide.id ? 0 : -1}
                      aria-label={`Ver promoção de ${pr.nome}`}
                      className="group block"
                    >
                      <div className="grid min-h-[280px] grid-cols-1 items-center gap-4 overflow-hidden p-6 sm:h-[380px] sm:grid-cols-[1.1fr_1fr] sm:px-12 sm:py-8">
                        <div className="order-2 sm:order-1">
                          <p className="inline-block rounded-full bg-destructive px-3 py-1 text-xs font-black uppercase tracking-widest text-destructive-foreground">
                            Promoção · {descontoPercentual(pr.precoAntes ?? 0, pr.precoVista)}% OFF
                          </p>
                          <h2 className="mt-3 text-3xl font-black leading-tight text-foreground sm:text-5xl">
                            {pr.nome}
                          </h2>
                          <p className="mt-4 text-lg text-muted-foreground line-through">
                            {brl(pr.precoAntes ?? 0)}
                          </p>
                          <p className="text-4xl font-black text-foreground sm:text-5xl">
                            {brl(pr.precoVista)}
                          </p>
                          <p className="mt-2 text-xs text-muted-foreground">
                            Até{" "}
                            {new Date(fim).toLocaleDateString("pt-BR", {
                              timeZone: "America/Sao_Paulo",
                            })}
                          </p>
                          <span className="mt-5 inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-bold text-accent-foreground transition-transform group-hover:translate-x-1">
                            Aproveitar <ArrowRight className="h-4 w-4" />
                          </span>
                        </div>
                        <div className="order-1 flex h-48 items-center justify-center sm:order-2 sm:h-72">
                          <BannerImage
                            priority={index === 0}
                            path=""
                            fallback={foto}
                            alt={pr.nome}
                            className="max-h-full max-w-full object-contain drop-shadow-[0_25px_35px_rgba(0,0,0,0.5)] transition-transform duration-700 group-hover:scale-105"
                          />
                        </div>
                      </div>
                    </Link>
                  </div>
                );
              }
              if (slide.kind === "arte") {
                return (
                  <div
                    key={slide.id}
                    className="min-w-0 flex-[0_0_100%]"
                    role="group"
                    aria-roledescription="slide"
                    aria-label="Destaque Marks Imports"
                  >
                    <a
                      href="#produtos"
                      tabIndex={slides[selected]?.id === slide.id ? 0 : -1}
                      aria-label="Ver os produtos"
                      className="group block"
                    >
                      <div className="relative aspect-[2/1] w-full bg-secondary sm:aspect-auto sm:h-[380px]">
                        <BannerImage
                          priority={index === 1}
                          path={slide.imagePath}
                          alt="Destaque Marks Imports"
                          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.02]"
                        />
                      </div>
                    </a>
                  </div>
                );
              }
              if (slide.kind === "natal") {
                return (
                  <div
                    key={slide.id}
                    className="min-w-0 flex-[0_0_100%]"
                    role="group"
                    aria-roledescription="slide"
                    aria-label="Promoção de Natal Marks Imports"
                  >
                    <div className="relative isolate flex min-h-[340px] items-center overflow-hidden bg-seasonal text-seasonal-foreground sm:h-[380px] sm:min-h-0">
                      <img
                        src={christmasImage.url}
                        alt="Presentes de Natal com laços e ramos de pinheiro"
                        fetchPriority="high"
                        className="christmas-hero-image absolute inset-0 -z-10 h-full w-full object-cover"
                      />
                      <div className="w-full px-6 py-10 sm:px-12 sm:py-14">
                        <div className="max-w-xl">
                          <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase text-seasonal-gold">
                            <Gift className="h-4 w-4" /> Natal 2026
                          </p>
                          <h2 className="text-3xl font-black sm:text-5xl">Marks Imports</h2>
                          <p className="mt-3 text-xl font-semibold sm:text-2xl">
                            Um presente. Muitas possibilidades.
                          </p>
                          <p className="mt-3 max-w-sm text-sm leading-relaxed text-seasonal-foreground">
                            Smartwatches, fones e acessórios para surpreender neste Natal.
                          </p>
                          <p className="mt-4 inline-flex items-center gap-2 rounded-lg border border-seasonal-gold/60 bg-background/70 px-4 py-2 text-sm font-semibold text-seasonal-gold">
                            <Gift className="h-4 w-4 shrink-0" />
                            Compre 2 relógios e ganhe 2 pulseiras de {MATERIAL_BRINDE}
                          </p>
                          <p className="mt-2 max-w-sm text-xs leading-relaxed text-seasonal-foreground">
                            Relógios iguais ou diferentes. Brindes compatíveis com os{" "}
                            {COMPATIBILIDADE_BRINDE}.
                          </p>
                          <Button asChild className="mt-6 gap-2">
                            <a href="#produtos">
                              <Gift className="h-4 w-4" />
                              Escolher meu presente
                            </a>
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              }
              const { product, imagePath, fallback } = slide;
              const active = slides[selected]?.id === slide.id;
              return (
                <div
                  key={slide.id}
                  className="min-w-0 flex-[0_0_100%]"
                  role="group"
                  aria-roledescription="slide"
                  aria-label={product.nome}
                >
                  <Link
                    to="/produto/$productId"
                    params={{ productId: product.id }}
                    tabIndex={active ? 0 : -1}
                    aria-label={`Ver ${product.nome}`}
                    className="group block"
                  >
                    {imagePath ? (
                      <div className="relative aspect-[2/1] w-full bg-secondary sm:aspect-auto sm:h-[380px]">
                        <BannerImage
                          priority={index === 1}
                          path={imagePath}
                          fallback={fallback}
                          alt={product.nome}
                          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.02]"
                        />
                        <span className="absolute bottom-4 right-4 hidden rounded-full bg-background/85 px-4 py-2 text-xs font-semibold uppercase tracking-widest text-foreground backdrop-blur sm:inline-block">
                          Ver produto →
                        </span>
                      </div>
                    ) : (
                      <div className="grid min-h-[280px] grid-cols-1 items-center gap-4 overflow-hidden p-6 sm:h-[380px] sm:grid-cols-[1.1fr_1fr] sm:px-12 sm:py-8">
                        <div className="order-2 sm:order-1">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-accent">
                            {product.categoria}
                          </p>
                          <h2 className="mt-3 text-3xl font-black leading-tight text-foreground sm:text-5xl">
                            {product.nome}
                          </h2>
                          {product.precoVista > 0 && (
                            <p className="mt-4 text-lg text-muted-foreground">
                              a partir de{" "}
                              <span className="font-bold text-foreground">
                                {brl(product.precoVista)}
                              </span>
                            </p>
                          )}
                          <span className="mt-6 inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-bold text-accent-foreground transition-transform group-hover:translate-x-1">
                            Ver produto <ArrowRight className="h-4 w-4" />
                          </span>
                        </div>
                        <div className="order-1 flex h-48 items-center justify-center sm:order-2 sm:h-72">
                          <BannerImage
                            priority={index === 1}
                            path=""
                            fallback={fallback}
                            alt={product.nome}
                            className="max-h-full max-w-full object-contain drop-shadow-[0_25px_35px_rgba(0,0,0,0.5)] transition-transform duration-700 group-hover:scale-105"
                          />
                        </div>
                      </div>
                    )}
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
        {slides.length > 1 && (
          <>
            <Button
              variant="outline"
              size="icon"
              title="Imagem anterior"
              aria-label="Imagem anterior"
              onClick={() => api?.scrollPrev()}
              className="absolute left-1 top-1/2 hidden h-11 w-11 -translate-y-1/2 rounded-full border-border/60 bg-background/80 backdrop-blur sm:inline-flex"
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="outline"
              size="icon"
              title="Próxima imagem"
              aria-label="Próxima imagem"
              onClick={() => api?.scrollNext()}
              className="absolute right-1 top-1/2 hidden h-11 w-11 -translate-y-1/2 rounded-full border-border/60 bg-background/80 backdrop-blur sm:inline-flex"
            >
              <ChevronRight />
            </Button>
            <div className="mt-4 flex items-center justify-center gap-1">
              {slides.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Ir para imagem ${i + 1}`}
                  aria-pressed={selected === i}
                  onClick={() => api?.scrollTo(i)}
                  className="flex h-8 items-center px-1"
                >
                  <span
                    className={`block h-1 rounded-full transition-all duration-500 ${selected === i ? "w-10 bg-accent" : "w-5 bg-muted-foreground/30 hover:bg-muted-foreground/60"}`}
                  />
                </button>
              ))}
              <Button
                variant="ghost"
                size="icon"
                title={playing ? "Pausar carrossel" : "Reproduzir carrossel"}
                aria-label={playing ? "Pausar carrossel" : "Reproduzir carrossel"}
                onClick={() => setPlaying(!playing)}
                className="ml-2 h-8 w-8 text-muted-foreground"
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              </Button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
