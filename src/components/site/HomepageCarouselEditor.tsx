import { useRef, useState } from "react";
import {
  ArrowUp,
  ArrowDown,
  Copy,
  GripHorizontal,
  ImagePlus,
  Link2,
  Replace,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { BANNER_BUCKET, useHomepageCarousel } from "@/lib/homepage-carousel";
import { abrirVaga, moveSlide, type HomepageSlide } from "@/lib/homepage-carousel-model";
import { prepararImagem } from "@/lib/imagem";
import { getProductPhotos } from "@/data/productPhotos";
import { BannerImage } from "./HomepageCarousel";
import { PromoCarrosselImagem } from "./PromoCarrosselImagem";
import { useCatalog } from "@/lib/catalog";
import { brl } from "@/lib/pricing";
import {
  MEDIDAS_ARTE,
  ehLinkExterno,
  linkImagemValido,
  promptArteCarrossel,
  textoMedida,
} from "@/lib/medidas-arte";

export function HomepageCarouselEditor() {
  const { slides, products, overrides, save, loading, error, retry } = useHomepageCarousel();
  const { promocoes, brindes } = useCatalog();
  // Arrastar e soltar: o cartão inteiro arrasta com o mouse; no toque (celular), pela faixa do topo.
  const [arrastando, setArrastandoEstado] = useState<{ de: number; sobre: number } | null>(null);
  const arrastoRef = useRef<{ de: number; sobre: number } | null>(null);
  function setArrastando(v: { de: number; sobre: number } | null) {
    arrastoRef.current = v;
    setArrastandoEstado(v);
  }
  function soltarArrasto() {
    const atual = arrastoRef.current;
    setArrastando(null);
    if (atual && atual.de !== atual.sobre) void persist(moveSlide(slides, atual.de, atual.sobre));
  }
  function sobreCartao(i: number) {
    const atual = arrastoRef.current;
    if (atual && atual.sobre !== i) setArrastando({ ...atual, sobre: i });
  }
  function eventosDoCartao(i: number) {
    return {
      draggable: !busy,
      onDragStart: (e: React.DragEvent) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", String(i));
        setArrastando({ de: i, sobre: i });
      },
      onDragOver: (e: React.DragEvent) => {
        if (!arrastoRef.current) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        sobreCartao(i);
      },
      onDrop: (e: React.DragEvent) => {
        e.preventDefault();
        soltarArrasto();
      },
      onDragEnd: () => setArrastando(null),
    };
  }
  function moverToque(e: React.PointerEvent) {
    if (!arrastoRef.current) return;
    const alvo = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-slide-index]");
    const sobre = alvo ? Number((alvo as HTMLElement).dataset["slideIndex"]) : NaN;
    if (Number.isInteger(sobre)) sobreCartao(sobre);
    if (e.clientY < 90) window.scrollBy(0, -14);
    else if (e.clientY > window.innerHeight - 90) window.scrollBy(0, 14);
  }
  function pegador(i: number) {
    return (
      <div
        role="presentation"
        title="Arraste o cartão para mudar a posição"
        onPointerDown={(e) => {
          if (busy || e.pointerType === "mouse") return; // mouse usa o arraste do cartão inteiro
          e.currentTarget.setPointerCapture(e.pointerId);
          setArrastando({ de: i, sobre: i });
        }}
        onPointerMove={moverToque}
        onPointerUp={(e) => {
          if (e.pointerType !== "mouse") soltarArrasto();
        }}
        onPointerCancel={() => setArrastando(null)}
        className="flex cursor-grab touch-none select-none items-center justify-center gap-1 border-b border-border bg-secondary/60 py-1.5 text-xs text-muted-foreground active:cursor-grabbing"
      >
        <GripHorizontal aria-hidden="true" className="h-4 w-4" /> Arraste o cartão para mudar a
        posição
      </div>
    );
  }
  function classeCartao(i: number, base: string) {
    const b = `${base} cursor-grab`;
    if (!arrastando) return b;
    if (arrastando.de === i) return `${b} opacity-50`;
    return arrastando.sobre === i ? `${b} ring-2 ring-accent` : b;
  }
  const comPromocao = products.filter((p) => promocoes[p.id] && p.precoAntes);
  const comBrinde = products.filter((p) => brindes[p.id]);
  const [busy, setBusy] = useState(false);
  const [productId, setProductId] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);
  const target = useRef<string | undefined>(undefined);
  const [link, setLink] = useState("");
  const [temaArte, setTemaArte] = useState("");
  const [prompt, setPrompt] = useState("");

  async function persist(next: HomepageSlide[]) {
    setBusy(true);
    try {
      await save(next);
      toast.success("Carrossel atualizado na página inicial.");
      return true;
    } catch {
      toast.error("Não foi possível salvar o carrossel. Tente novamente.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  function carrosselPronto() {
    if (loading || error) {
      toast.error("O carrossel ainda está carregando. Aguarde um instante e tente de novo.");
      return false;
    }
    return true;
  }
  async function adicionarLink() {
    if (!carrosselPronto()) return;
    const url = linkImagemValido(link);
    if (!url) {
      toast.error("Cole um link de imagem que comece com https://");
      return;
    }
    if (await persist(abrirVaga(slides, { id: crypto.randomUUID(), productId, imagePath: url })))
      setLink("");
  }
  async function usarFotoDoProduto() {
    await persist(abrirVaga(slides, { id: crypto.randomUUID(), productId, imagePath: "" }));
  }
  async function copiarPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      toast.success("Prompt copiado. Cole no Gemini.");
    } catch {
      toast.error("Não foi possível copiar. Selecione o texto e copie manualmente.");
    }
  }
  async function upload(original: File | undefined, replacing?: string) {
    if (!original || !carrosselPronto()) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(original.type)) {
      toast.error("Use uma imagem JPG, PNG ou WebP.");
      return;
    }
    setBusy(true);
    const file = await prepararImagem(original);
    if (!file) {
      setBusy(false);
      toast.error("Não consegui reduzir a imagem para 5 MB. Escolha uma imagem menor.");
      return;
    }
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${crypto.randomUUID()}.${ext}`;
    try {
      const { error: uploadError } = await supabase.storage
        .from(BANNER_BUCKET)
        .upload(path, file, { contentType: file.type });
      if (uploadError) throw uploadError;
      const old = slides.find((s) => s.id === replacing);
      const next = replacing
        ? slides.map((s) => (s.id === replacing ? { ...s, imagePath: path } : s))
        : abrirVaga(slides, { id: crypto.randomUUID(), productId, imagePath: path });
      try {
        await save(next);
      } catch (err) {
        await supabase.storage.from(BANNER_BUCKET).remove([path]);
        throw err;
      }
      if (old?.imagePath && !ehLinkExterno(old.imagePath))
        await supabase.storage.from(BANNER_BUCKET).remove([old.imagePath]);
      toast.success("Imagem salva no carrossel.");
    } catch {
      toast.error("Não foi possível enviar a imagem. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }
  async function remove(slide: HomepageSlide) {
    if (!window.confirm("Excluir esta imagem do carrossel? O produto continuará na loja.")) return;
    if (
      (await persist(slides.filter((s) => s.id !== slide.id))) &&
      slide.imagePath &&
      !ehLinkExterno(slide.imagePath)
    )
      await supabase.storage.from(BANNER_BUCKET).remove([slide.imagePath]);
  }
  return (
    <section className="mb-8 border-b border-border pb-8" aria-labelledby="carousel-editor-title">
      <h2 id="carousel-editor-title" className="text-xl font-bold">
        Carrossel da página inicial
      </h2>
      <div className="mt-4 rounded-md border border-accent/40 bg-card p-4">
        <h3 className="text-sm font-bold">Promoções ativas: publique no carrossel</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Toda promoção criada na aba Promoções aparece aqui. Ela só entra no carrossel do site
          depois que você publicar, com a foto do produto ou com uma arte feita pela IA.
        </p>
        {comPromocao.length + comBrinde.length === 0 && (
          <p className="mt-3 text-sm text-muted-foreground">Nenhuma promoção ativa no momento.</p>
        )}
        <ul className="mt-3 space-y-3">
          {comPromocao.map((p) => (
            <li key={`promo-${p.id}`} className="rounded-md border border-border p-3">
              <p className="text-sm font-semibold text-foreground">
                {p.nome}
                <span className="ml-2 text-xs font-normal text-muted-foreground">
                  promoção de preço · {brl(p.precoVista)}
                  {p.precoAntes ? ` (antes ${brl(p.precoAntes)})` : ""}
                </span>
              </p>
              <PromoCarrosselImagem tipo="promo" productId={p.id} nome={p.nome} />
            </li>
          ))}
          {comBrinde.map((p) => (
            <li key={`brinde-${p.id}`} className="rounded-md border border-border p-3">
              <p className="text-sm font-semibold text-foreground">
                {p.nome}
                <span className="ml-2 text-xs font-normal text-muted-foreground">
                  2 por 1 (leva outro de brinde)
                </span>
              </p>
              <PromoCarrosselImagem tipo="brinde" productId={p.id} nome={p.nome} />
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-4 space-y-4 rounded-md border border-border bg-card p-4">
        <label className="block text-sm font-medium">
          1. Produto que a imagem vai abrir (opcional)
          <select
            aria-label="Produto para adicionar ao carrossel"
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            disabled={busy || loading || error}
            className="mt-1 block w-full rounded-md border border-border bg-secondary p-2 text-sm"
          >
            <option value="">Nenhum produto (abre a lista de produtos)</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome} — {p.codigo}
              </option>
            ))}
          </select>
        </label>
        <div>
          <p className="text-sm font-medium">2. Escolha a imagem</p>
          <div className="mt-2 flex flex-wrap gap-3">
            <Button disabled={busy} onClick={() => fileRef.current?.click()}>
              <ImagePlus className="h-4 w-4" />
              Carregar do meu celular ou computador
            </Button>
            <Button
              disabled={!productId || busy || loading || error}
              variant="outline"
              onClick={() => void usarFotoDoProduto()}
            >
              Usar a foto do produto
            </Button>
          </div>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <label className="min-w-0 flex-1 text-sm font-medium">
              Ou cole o link da imagem
              <input
                type="url"
                inputMode="url"
                aria-label="Link da imagem do carrossel"
                placeholder="https://..."
                value={link}
                onChange={(e) => setLink(e.target.value)}
                disabled={busy || loading || error}
                className="mt-1 block w-full rounded-md border border-border bg-secondary p-2 text-sm"
              />
            </label>
            <Button
              variant="outline"
              disabled={!link.trim() || busy}
              onClick={() => void adicionarLink()}
            >
              <Link2 className="h-4 w-4" />
              Usar link
            </Button>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          No celular, o botão abre a galeria de fotos; no computador, abre as suas pastas. JPG, PNG
          ou WebP. Fotos acima de 5 MB são reduzidas automaticamente. Medida da arte:{" "}
          {MEDIDAS_ARTE.carrossel.largura} × {MEDIDAS_ARTE.carrossel.altura} px. A nova imagem entra
          no começo do carrossel (não há limite de imagens); use as setas para mudar a ordem e
          “Trocar imagem” para trocar a foto de um item.
        </p>
      </div>
      <div className="mt-4 rounded-md border border-border bg-card p-4">
        <h3 className="text-sm font-bold">Medidas para pedir a arte à IA</h3>
        <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
          {(["carrossel", "post", "story"] as const).map((f) => (
            <li key={f}>{textoMedida(f)}</li>
          ))}
        </ul>
        <label className="mt-3 block text-xs font-medium">
          Sobre o que é a arte do carrossel?
          <input
            value={temaArte}
            onChange={(e) => {
              setTemaArte(e.target.value);
              setPrompt("");
            }}
            placeholder="Ex.: Promoção de Ano Novo com 20% OFF em smartwatches"
            className="mt-1 block w-full rounded-md border border-border bg-secondary p-2 text-sm"
          />
        </label>
        <Button
          className="mt-3"
          variant="outline"
          size="sm"
          onClick={() => setPrompt(promptArteCarrossel(temaArte))}
        >
          Gerar prompt para o Gemini
        </Button>
        {prompt && (
          <div className="mt-3">
            <textarea
              readOnly
              value={prompt}
              aria-label="Prompt para o Gemini"
              rows={9}
              className="w-full rounded-md border border-border bg-secondary p-2 text-xs"
              onFocus={(e) => e.currentTarget.select()}
            />
            <Button className="mt-2" size="sm" onClick={() => void copiarPrompt()}>
              <Copy className="h-4 w-4" />
              Copiar prompt
            </Button>
          </div>
        )}
      </div>
      <input
        ref={fileRef}
        aria-label="Enviar imagem do carrossel"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(e) => {
          void upload(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={replaceRef}
        aria-label="Substituir imagem do carrossel"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(e) => {
          void upload(e.target.files?.[0], target.current);
          e.target.value = "";
        }}
      />
      {loading ? (
        <p className="mt-4 text-sm text-muted-foreground">Carregando carrossel...</p>
      ) : error ? (
        <div role="alert" className="mt-4 text-sm text-destructive">
          Não foi possível carregar o carrossel.
          <Button variant="outline" onClick={() => void retry()}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {slides.map((slide, i) => {
            const product = products.find((p) => p.id === slide.productId);
            if (slide.auto) {
              const titulo =
                slide.auto === "natal"
                  ? "Promoção de Natal (slide fixo do site)"
                  : slide.auto === "promo"
                    ? `Promoção de preço: ${product?.nome ?? "produto"}`
                    : `2 por 1: ${product?.nome ?? "produto"}`;
              return (
                <article
                  key={slide.id}
                  data-slide-index={i}
                  {...eventosDoCartao(i)}
                  aria-label={`${titulo}, posição ${i + 1} do carrossel`}
                  className={classeCartao(
                    i,
                    "flex flex-col justify-between overflow-hidden rounded-md border border-accent/40 bg-card",
                  )}
                >
                  {pegador(i)}
                  <div className="p-3">
                    <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                      Automático · posição {i + 1}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-foreground">{titulo}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {slide.auto === "natal"
                        ? "Mude a posição com as setas."
                        : "Publicada no carrossel. Mude a posição com as setas. Para tirar do carrossel, use o bloco “Promoções ativas”, acima."}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 p-3 pt-0">
                    <Button
                      variant="outline"
                      size="icon"
                      title="Mover antes"
                      aria-label={`Mover ${titulo} antes`}
                      disabled={busy || i === 0}
                      onClick={() => void persist(moveSlide(slides, i, i - 1))}
                    >
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      title="Mover depois"
                      aria-label={`Mover ${titulo} depois`}
                      disabled={busy || i === slides.length - 1}
                      onClick={() => void persist(moveSlide(slides, i, i + 1))}
                    >
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                  </div>
                </article>
              );
            }
            return (
              <article
                key={slide.id}
                data-slide-index={i}
                {...eventosDoCartao(i)}
                aria-label={`Imagem ${i + 1} do carrossel`}
                className={classeCartao(
                  i,
                  "overflow-hidden rounded-md border border-border bg-card",
                )}
              >
                {pegador(i)}
                <BannerImage
                  path={slide.imagePath}
                  fallback={
                    product
                      ? getProductPhotos(product, overrides[product.id]).gallery[0]
                      : undefined
                  }
                  alt={product?.nome ?? "Produto indisponível"}
                  className="aspect-[3/1] w-full bg-secondary object-contain"
                />
                <div className="space-y-3 p-3">
                  {slide.promo && (
                    <p className="text-xs font-semibold text-accent">
                      Arte de promoção · sai sozinha quando a promoção termina
                    </p>
                  )}
                  <label className="block text-xs font-medium">
                    Abrir produto
                    <select
                      aria-label={`Produto da imagem ${i + 1}`}
                      disabled={busy}
                      value={slide.productId}
                      onChange={(e) =>
                        void persist(
                          slides.map((s) =>
                            s.id === slide.id ? { ...s, productId: e.target.value } : s,
                          ),
                        )
                      }
                      className="mt-1 block w-full rounded-md border border-border bg-secondary p-2 text-sm"
                    >
                      <option value="">Nenhum produto (abre a lista de produtos)</option>
                      {!product && slide.productId !== "" && (
                        <option value={slide.productId}>Produto oculto ou indisponível</option>
                      )}
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nome} — {p.codigo}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="icon"
                      title="Mover antes"
                      aria-label={`Mover imagem ${i + 1} antes`}
                      disabled={busy || i === 0}
                      onClick={() => void persist(moveSlide(slides, i, i - 1))}
                    >
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      title="Mover depois"
                      aria-label={`Mover imagem ${i + 1} depois`}
                      disabled={busy || i === slides.length - 1}
                      onClick={() => void persist(moveSlide(slides, i, i + 1))}
                    >
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      title="Trocar imagem"
                      aria-label={`Trocar imagem ${i + 1}`}
                      disabled={busy}
                      onClick={() => {
                        target.current = slide.id;
                        replaceRef.current?.click();
                      }}
                    >
                      <Replace className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      title="Excluir imagem"
                      aria-label={`Excluir imagem ${i + 1}`}
                      disabled={busy}
                      onClick={() => void remove(slide)}
                      className="ml-auto text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {!loading && !error && !slides.length && (
        <p className="mt-4 text-sm text-muted-foreground">Nenhuma imagem cadastrada.</p>
      )}
    </section>
  );
}
