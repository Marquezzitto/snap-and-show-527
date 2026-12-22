import { useRef, useState } from "react";
import { toast } from "sonner";
import { ImagePlus, Images } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { BANNER_BUCKET, useHomepageCarousel } from "@/lib/homepage-carousel";
import { comArtePromocao, semArtePromocao } from "@/lib/homepage-carousel-model";
import { prepararImagem } from "@/lib/imagem";
import { MEDIDAS_ARTE } from "@/lib/medidas-arte";
import { BannerImage } from "./HomepageCarousel";

/**
 * Escolha da imagem que a promoção usa no carrossel da página inicial:
 * a foto do próprio produto (automático) ou uma arte feita pela IA, carregada do aparelho.
 */
export function PromoCarrosselImagem({ productId, nome }: { productId: string; nome: string }) {
  const { slides, save, loading, error } = useHomepageCarousel();
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const arte = slides.find((s) => s.promo && s.productId === productId);
  const indisponivel = busy || loading || error;
  const ehArquivo = (p: string) => p !== "" && !/^https:\/\//i.test(p);

  async function enviar(original: File | undefined) {
    if (!original) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(original.type)) {
      toast.error("Use uma imagem JPG, PNG ou WebP.");
      return;
    }
    setBusy(true);
    try {
      const file = await prepararImagem(original);
      if (!file) {
        toast.error("Não consegui reduzir a imagem para 5 MB. Escolha uma imagem menor.");
        return;
      }
      const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const path = `${crypto.randomUUID()}.${ext}`;
      const { error: erroEnvio } = await supabase.storage
        .from(BANNER_BUCKET)
        .upload(path, file, { contentType: file.type });
      if (erroEnvio) throw erroEnvio;
      const next = comArtePromocao(slides, {
        id: crypto.randomUUID(),
        productId,
        imagePath: path,
        promo: true,
      });
      try {
        await save(next);
      } catch (err) {
        await supabase.storage.from(BANNER_BUCKET).remove([path]);
        throw err;
      }
      if (arte && ehArquivo(arte.imagePath)) {
        await supabase.storage.from(BANNER_BUCKET).remove([arte.imagePath]);
      }
      toast.success("Arte da promoção no carrossel da página inicial.");
    } catch {
      toast.error("Não foi possível enviar a imagem. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  async function usarFotoDoProduto() {
    if (!arte) return;
    setBusy(true);
    try {
      await save(semArtePromocao(slides, productId));
      if (ehArquivo(arte.imagePath)) {
        await supabase.storage.from(BANNER_BUCKET).remove([arte.imagePath]);
      }
      toast.success("O carrossel voltou a usar a foto do produto.");
    } catch {
      toast.error("Não foi possível salvar. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="w-full border-t border-border pt-3">
      <p className="text-xs font-semibold text-foreground">Imagem no carrossel da página inicial</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={arte ? "outline" : "default"}
          disabled={indisponivel}
          aria-pressed={!arte}
          onClick={() => void usarFotoDoProduto()}
        >
          <Images aria-hidden="true" className="mr-1.5 h-4 w-4" /> Foto do produto
        </Button>
        <Button
          size="sm"
          variant={arte ? "default" : "outline"}
          disabled={indisponivel}
          aria-pressed={Boolean(arte)}
          onClick={() => fileRef.current?.click()}
        >
          <ImagePlus aria-hidden="true" className="mr-1.5 h-4 w-4" />
          {arte ? "Trocar arte feita pela IA" : "Arte feita pela IA (carregar imagem)"}
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          aria-label={`Carregar arte da promoção de ${nome}`}
          onChange={(e) => {
            void enviar(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
      {arte && (
        <BannerImage
          path={arte.imagePath}
          alt={`Arte da promoção de ${nome}`}
          className="mt-2 aspect-[3/1] w-full max-w-sm rounded-md border border-border bg-secondary object-contain"
        />
      )}
      <p className="mt-1 text-xs text-muted-foreground">
        A arte da IA deve ter {MEDIDAS_ARTE.carrossel.largura} × {MEDIDAS_ARTE.carrossel.altura} px.
        Quando a promoção terminar, ela sai do carrossel sozinha.
      </p>
    </div>
  );
}
