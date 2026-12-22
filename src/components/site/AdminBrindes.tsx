import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Copy, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCatalog } from "@/lib/catalog";
import { useEstoque } from "@/lib/estoque";
import {
  brindeAtivo,
  fimDoDia,
  promptFlyerBrinde,
  textoBrinde,
  type Brinde,
} from "@/lib/promocoes";
import { Button } from "@/components/ui/button";

type Linha = { id: string; nome: string; brindeId: string; brindeCor: string };

const campo =
  "w-full rounded-xl border border-border bg-secondary px-3 py-2 text-sm text-foreground outline-none focus:border-accent";

/** Promoção "2 por 1": quem compra o modelo marcado leva outro modelo de brinde. */
export function AdminBrindes() {
  const { products, refresh } = useCatalog();
  const { estoque } = useEstoque();
  const [busca, setBusca] = useState("");
  const [categoria, setCategoria] = useState("");
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [extra, setExtra] = useState("");
  const [fim, setFim] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [lista, setLista] = useState<Brinde[]>([]);
  const [prompt, setPrompt] = useState("");

  async function carregar() {
    const { data, error } = await supabase
      .from("promocoes_brinde")
      .select("product_id,brinde_product_id,brinde_cor,brinde_extra,ends_at")
      .order("ends_at", { ascending: false });
    if (!error) setLista(data as Brinde[]);
  }
  useEffect(() => {
    void carregar();
  }, []);

  const nomeDe = (id: string) => products.find((p) => p.id === id)?.nome ?? id;
  const categorias = useMemo(
    () => Array.from(new Set(products.map((p) => p.categoria))).sort(),
    [products],
  );
  const opcoes = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return products.filter(
      (p) =>
        (categoria === "" || p.categoria === categoria) &&
        (termo === "" || `${p.nome} ${p.categoria}`.toLowerCase().includes(termo)),
    );
  }, [busca, categoria, products]);

  const hoje = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const podeFinalizar =
    linhas.length > 0 &&
    linhas.every((l) => l.brindeId && l.brindeId !== l.id) &&
    fim >= hoje &&
    fim !== "";

  function alternar(p: (typeof products)[number]) {
    setLinhas((atuais) =>
      atuais.some((l) => l.id === p.id)
        ? atuais.filter((l) => l.id !== p.id)
        : [...atuais, { id: p.id, nome: p.nome, brindeId: "", brindeCor: "" }],
    );
  }

  const estoqueDe = (id: string) => {
    const codigo = products.find((p) => p.id === id)?.codigo;
    return codigo && codigo in estoque ? estoque[codigo] : undefined;
  };

  async function finalizar() {
    if (!podeFinalizar) return;
    setSalvando(true);
    const fimIso = fimDoDia(fim);
    const registros = linhas.map((l) => ({
      product_id: l.id,
      brinde_product_id: l.brindeId,
      brinde_cor: l.brindeCor,
      brinde_extra: extra.trim(),
      ends_at: fimIso,
    }));
    const { error } = await supabase
      .from("promocoes_brinde")
      .upsert(registros, { onConflict: "product_id" });
    setSalvando(false);
    if (error) {
      toast.error("Não foi possível salvar a promoção 2 por 1.");
      return;
    }
    toast.success("2 por 1 no ar. Ele já aparece no carrossel e no pedido.");
    setPrompt(
      promptFlyerBrinde(
        linhas.map((l) => ({
          nome: l.nome,
          brinde: textoBrinde(nomeDe(l.brindeId), { brinde_cor: l.brindeCor, brinde_extra: extra }),
        })),
        fimIso,
      ),
    );
    setLinhas([]);
    setFim("");
    await Promise.all([carregar(), refresh()]);
  }

  async function encerrar(productId: string) {
    const { error } = await supabase.from("promocoes_brinde").delete().eq("product_id", productId);
    if (error) {
      toast.error("Não foi possível encerrar a promoção.");
      return;
    }
    toast.success("2 por 1 encerrado.");
    await Promise.all([carregar(), refresh()]);
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(prompt);
      toast.success("Prompt copiado. Cole no Gemini e peça o flyer.");
    } catch {
      toast.error("Não foi possível copiar. Selecione o texto e copie manualmente.");
    }
  }

  return (
    <section
      aria-labelledby="titulo-brindes"
      className="rounded-2xl border border-border bg-card p-5 sm:p-6"
    >
      <p className="text-xs font-bold uppercase tracking-widest text-accent">Promoções</p>
      <h2 id="titulo-brindes" className="mt-2 text-2xl font-black text-foreground">
        2 por 1: compre um e ganhe outro de brinde
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Marque os modelos que dão o brinde e escolha qual modelo o cliente leva de graça. O brinde
        entra no pedido com valor zero e sai do estoque. Se o brinde acabar, a compra continua sem
        ele.
      </p>

      <p className="mt-4 text-sm font-semibold text-foreground">1. Marque os modelos da promoção</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <select
          aria-label="Filtrar por categoria"
          value={categoria}
          onChange={(e) => setCategoria(e.target.value)}
          className={campo}
        >
          <option value="">Todas as categorias</option>
          {categorias.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input
          aria-label="Filtrar a lista pelo nome"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Filtrar a lista (opcional)"
          className={campo}
        />
      </div>
      <ul className="mt-2 max-h-72 divide-y divide-border overflow-y-auto rounded-xl border border-border">
        {opcoes.map((p) => (
          <li key={p.id}>
            <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-secondary">
              <input
                type="checkbox"
                checked={linhas.some((l) => l.id === p.id)}
                onChange={() => alternar(p)}
                className="h-4 w-4 shrink-0"
              />
              <span className="min-w-0 flex-1 break-words text-foreground">{p.nome}</span>
            </label>
          </li>
        ))}
      </ul>

      {linhas.length > 0 && (
        <div className="mt-4 space-y-3">
          <p className="text-sm font-semibold text-foreground">2. Escolha o brinde de cada um</p>
          {linhas.map((l) => {
            const brinde = products.find((p) => p.id === l.brindeId);
            const qtdBrinde = estoqueDe(l.brindeId);
            return (
              <div key={l.id} className="rounded-xl border border-border p-3">
                <p className="break-words text-sm font-semibold text-foreground">
                  Quem comprar: {l.nome}
                </p>
                <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto_auto] sm:items-center">
                  <select
                    aria-label={`Brinde para quem comprar ${l.nome}`}
                    value={l.brindeId}
                    onChange={(e) =>
                      setLinhas((a) =>
                        a.map((x) =>
                          x.id === l.id ? { ...x, brindeId: e.target.value, brindeCor: "" } : x,
                        ),
                      )
                    }
                    className={campo}
                  >
                    <option value="">Escolha o brinde</option>
                    {products
                      .filter((p) => p.id !== l.id)
                      .map((p) => {
                        const q = estoqueDe(p.id);
                        return (
                          <option key={p.id} value={p.id} disabled={q !== undefined && q <= 0}>
                            {p.nome}
                            {q !== undefined ? ` (estoque: ${q})` : ""}
                          </option>
                        );
                      })}
                  </select>
                  {brinde && brinde.cores.length > 0 && (
                    <select
                      aria-label="Cor do brinde"
                      value={l.brindeCor}
                      onChange={(e) =>
                        setLinhas((a) =>
                          a.map((x) => (x.id === l.id ? { ...x, brindeCor: e.target.value } : x)),
                        )
                      }
                      className={campo}
                    >
                      <option value="">Qualquer cor</option>
                      {brinde.cores.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remover ${l.nome}`}
                    onClick={() => setLinhas((a) => a.filter((x) => x.id !== l.id))}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                {qtdBrinde !== undefined && l.brindeId && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Estoque do brinde: {qtdBrinde}
                  </p>
                )}
              </div>
            );
          })}
          <div>
            <label htmlFor="extra-brinde" className="block text-sm font-semibold text-foreground">
              Brinde extra (opcional)
            </label>
            <input
              id="extra-brinde"
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
              maxLength={120}
              placeholder="Ex.: 2 pulseiras de silicone"
              className={campo}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Aparece no pedido, no carrossel e no flyer. Não tem controle de estoque.
            </p>
          </div>
          <div>
            <label htmlFor="fim-brinde" className="block text-sm font-semibold text-foreground">
              Vale até (inclusive)
            </label>
            <input
              id="fim-brinde"
              type="date"
              min={hoje}
              value={fim}
              onChange={(e) => setFim(e.target.value)}
              className={`${campo} sm:w-56`}
            />
          </div>
          <Button disabled={!podeFinalizar || salvando} onClick={() => void finalizar()}>
            {salvando ? "Salvando..." : "Finalizar 2 por 1"}
          </Button>
        </div>
      )}

      {prompt && (
        <div className="mt-5 rounded-2xl border border-accent/40 bg-card p-5">
          <h3 className="font-black text-foreground">2 por 1 no ar. Agora crie o flyer</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Copie o prompt, cole no Gemini e peça a arte do post e do story.
          </p>
          <textarea
            readOnly
            value={prompt}
            rows={10}
            aria-label="Prompt para o Gemini"
            className={`${campo} mt-3 font-mono text-xs`}
          />
          <div className="mt-2 flex gap-2">
            <Button onClick={() => void copiar()}>
              <Copy aria-hidden="true" className="mr-1.5 h-4 w-4" /> Copiar prompt para o Gemini
            </Button>
            <Button variant="outline" onClick={() => setPrompt("")}>
              Fechar
            </Button>
          </div>
        </div>
      )}

      <h3 className="mt-6 text-sm font-bold uppercase tracking-wider text-muted-foreground">
        2 por 1 cadastrados
      </h3>
      {lista.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Nenhum 2 por 1 cadastrado.</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {lista.map((r) => (
            <li
              key={r.product_id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3 text-sm"
            >
              <div className="min-w-0">
                <p className="break-words font-semibold text-foreground">{nomeDe(r.product_id)}</p>
                <p className="text-xs text-muted-foreground">
                  Brinde: {textoBrinde(nomeDe(r.brinde_product_id), r)} ·{" "}
                  {brindeAtivo(r) ? "até" : "terminou em"}{" "}
                  {new Date(r.ends_at).toLocaleDateString("pt-BR", {
                    timeZone: "America/Sao_Paulo",
                  })}
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="text-destructive"
                onClick={() => void encerrar(r.product_id)}
              >
                <Trash2 aria-hidden="true" className="mr-1.5 h-4 w-4" />{" "}
                {brindeAtivo(r) ? "Encerrar" : "Remover"}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
