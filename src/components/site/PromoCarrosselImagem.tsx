import { useRef, useState } from "react";
import { toast } from "sonner";
import { ImagePlus, Images, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { BANNER_BUCKET, useHomepageCarousel } from "@/lib/homepage-carousel";
import {
  comArtePromocao,
  publicarFotoPromocao,
  tirarPromocaoDoCarrossel,
} from "@/lib/homepage-carousel-model";
import { prepararImagem } from "@/lib/imagem";
import { MEDIDAS_ARTE } from "@/lib/medidas-arte";
import { BannerImage } from "./HomepageCarousel";

/**
 * Publicação de uma promoção (de preço ou 2 por 1) no carrossel da página inicial.
 * A promoção só aparece no carrossel depois de publicada aqui, com a foto do produto
 * ou com uma arte feita pela IA (carregada do celular ou do computador).
 */
export function PromoCarrosselImagem({
  productId,
  nome,
  tipo,
}: {
  productId: string;
  nome: string;
  tipo: "promo" | "brinde";
}) {
  const { slides, save, loading, error } = useHomepageCarousel();
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const arte = slides.find((s) => s.promo && s.productId === productId);
  const comFoto = slides.some((s) => s.id === `${tipo}:${productId}`);
  const indisponivel = busy || loading || error;
  const ehArquivo = (p: string) => p !== "" && !/^https:\/\//i.test(p);

  async function apagarArquivoDaArte() {
    if (arte && ehArquivo(arte.imagePath)) {
      await supabase.storage.from(BANNER_BUCKET).remove([arte.imagePath]);
    }
  }

  async function executar(acao: () => Promise<void>, sucesso: string) {
    setBusy(true);
    try {
      await acao();
      toast.success(sucesso);
    } catch {
      toast.error("Não foi possível salvar. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  async function enviar(original: File | undefined) {
    if (!original) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(original.type)) {
      toast.error("Use uma imagem JPG, PNG ou WebP.");
      return;
    }
    await executar(async () => {
      const file = await prepararImagem(original);
      if (!file) throw new Error("grande");
      const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const path = `${crypto.randomUUID()}.${ext}`;
      const { error: erroEnvio } = await supabase.storage
        .from(BANNER_BUCKET)
        .upload(path, file, { contentType: file.type });
      if (erroEnvio) throw erroEnvio;
      const semMarcador = slides.filter((s) => s.id !== `${tipo}:${productId}`);
      const next = comArtePromocao(semMarcador, {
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
      await apagarArquivoDaArte();
    }, "Arte publicada no carrossel da página inicial.");
  }

  return (
    <div className="w-full border-t border-border pt-3">
      <p className="text-xs font-semibold text-foreground">
        Carrossel da página inicial:{" "}
        <span className={arte || comFoto ? "text-accent" : "text-muted-foreground"}>
          {arte
            ? "publicada com arte da IA"
            : comFoto
              ? "publicada com a foto do produto"
              : "ainda não publicada"}
        </span>
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={comFoto && !arte ? "default" : "outline"}
          disabled={indisponivel || (comFoto && !arte)}
          onClick={() =>
            void executar(async () => {
              await save(publicarFotoPromocao(slides, tipo, productId));
              await apagarArquivoDaArte();
            }, "Promoção publicada no carrossel com a foto do produto.")
          }
        >
          <Images aria-hidden="true" className="mr-1.5 h-4 w-4" />
          {comFoto && !arte ? "Publicada com a foto do produto" : "Publicar com a foto do produto"}
        </Button>
        <Button
          size="sm"
          variant={arte ? "default" : "outline"}
          disabled={indisponivel}
          onClick={() => fileRef.current?.click()}
        >
          <ImagePlus aria-hidden="true" className="mr-1.5 h-4 w-4" />
          {arte ? "Trocar arte da IA" : "Publicar com arte da IA (carregar imagem)"}
        </Button>
        {(arte || comFoto) && (
          <Button
            size="sm"
            variant="outline"
            className="text-destructive"
            disabled={indisponivel}
            onClick={() =>
              void executar(async () => {
                await save(tirarPromocaoDoCarrossel(slides, tipo, productId));
                await apagarArquivoDaArte();
              }, "Promoção tirada do carrossel. Ela continua valendo no site.")
            }
          >
            <XCircle aria-hidden="true" className="mr-1.5 h-4 w-4" /> Tirar do carrossel
          </Button>
        )}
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
        A promoção sai do carrossel sozinha quando terminar.
      </p>
    </div>
  );
}
