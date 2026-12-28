import { Link } from "@tanstack/react-router";
import { useMemo } from "react";
import type { Produto } from "@/data/products";
import { getProductPhotos } from "@/data/productPhotos";
import { brl } from "@/lib/pricing";
import { sugerir } from "@/lib/sugestoes";
import { useCatalog } from "@/lib/catalog";
import { CatalogImage } from "@/components/site/CatalogImage";

function Cartao({ p, estoque }: { p: Produto; estoque: Record<string, number> }) {
  const { overrides } = useCatalog();
  const { gallery } = getProductPhotos(p, overrides[p.id]);
  const foto = gallery[0];
  const qtd = p.codigo ? estoque[p.codigo] : undefined;
  return (
    <Link to="/produto/$productId" params={{ productId: p.id }} className="group flex w-40 shrink-0 flex-col overflow-hidden rounded-xl border border-border bg-card transition hover:border-accent sm:w-48">
      <div className="flex aspect-square items-center justify-center bg-card">
        {foto ? <CatalogImage src={foto} alt={p.nome} loading="lazy" className="h-full w-full object-contain p-2" /> : <span className="text-xs text-muted-foreground">Sem foto</span>}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="line-clamp-2 text-sm font-semibold group-hover:text-accent">{p.nome}</p>
        <p className="mt-auto text-base font-black">{brl(p.precoVista)}</p>
        {p.precoAntes && <p className="text-xs text-muted-foreground line-through">{brl(p.precoAntes)}</p>}
        {qtd !== undefined && qtd > 0 && qtd <= 3 && <p className="text-xs font-semibold text-accent">Últimas unidades</p>}
      </div>
    </Link>
  );
}

function Faixa({ titulo, dica, itens, estoque }: { titulo: string; dica?: string | undefined; itens: Produto[]; estoque: Record<string, number> }) {
  if (!itens.length) return null;
  return (
    <section aria-label={titulo} className="mt-10">
      <h2 className="text-xl font-bold">{titulo}</h2>
      {dica && <p className="mt-1 text-sm text-muted-foreground">{dica}</p>}
      <div className="mt-4 flex gap-3 overflow-x-auto pb-3">{itens.map((i) => <Cartao key={i.id} p={i} estoque={estoque} />)}</div>
    </section>
  );
}

export function SugestoesProduto({ p, tamanho, estoque }: { p: Produto; tamanho?: string; estoque: Record<string, number> }) {
  const { products } = useCatalog();
  const s = useMemo(
    () => sugerir(p, products, tamanho, (x) => x.codigo !== undefined && estoque[x.codigo] !== undefined && (estoque[x.codigo] ?? 1) <= 0),
    [p, products, tamanho, estoque],
  );
  const medida = s.rotulo;
  const tem = s.pulseiras.length + s.protecoes.length + s.relogios.length + s.semelhantes.length > 0;
  if (!tem) return null;
  const aviso = (conhecida: boolean, alvo: string) => (conhecida ? undefined : `Confira se o ${alvo} serve no seu relógio antes de comprar. Em dúvida, chame no WhatsApp.`);
  return (
    <div className="mt-4 border-t border-border">
      <Faixa titulo={s.pulseiraConhecida && medida ? `Pulseiras para ${medida}` : "Combine com uma pulseira"} dica={aviso(s.pulseiraConhecida, "tamanho da pulseira") ?? "Compatíveis com a medida deste relógio."} itens={s.pulseiras} estoque={estoque} />
      <Faixa titulo={s.caixaConhecida && medida ? `Capinhas e películas de ${medida}` : "Proteja seu relógio"} dica={aviso(s.caixaConhecida, "tamanho")} itens={s.protecoes} estoque={estoque} />
      <Faixa titulo={medida ? `Relógios compatíveis (${medida})` : "Relógios compatíveis"} itens={s.relogios} estoque={estoque} />
      <Faixa titulo={medida && p.categoria !== "Pulseiras" && s.caixaConhecida ? `Outros relógios de ${medida}` : "Produtos semelhantes"} itens={s.semelhantes} estoque={estoque} />
    </div>
  );
}
