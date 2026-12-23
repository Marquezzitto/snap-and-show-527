import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Copy, Download, ExternalLink, Pencil, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCatalog } from "@/lib/catalog";
import { brl } from "@/lib/pricing";
import {
  dataParaCampo,
  descontoPercentual,
  fimDoDia,
  legendaPromocao,
  promocaoAtiva,
  promptFlyerGemini,
  type Promocao,
} from "@/lib/promocoes";
import { Button } from "@/components/ui/button";
import { PromptDialog } from "./PromptDialog";
import { PromoCarrosselImagem } from "./PromoCarrosselImagem";
import { useHomepageCarousel } from "@/lib/homepage-carousel";

type Linha = { id: string; nome: string; normal: number; valor: string };
type ItemFlyer = { id: string; nome: string; original: number; promocional: number };

const INSTAGRAM_URL = "https://www.instagram.com/spmarks_imports/";
const campo =
  "w-full rounded-xl border border-border bg-secondary px-3 py-2 text-sm text-foreground outline-none focus:border-accent";

function desenharFlyer(canvas: HTMLCanvasElement, itens: ItemFlyer[], fim: string) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const W = 1080;
  const H = 1350;
  canvas.width = W;
  canvas.height = H;
  const fundo = ctx.createLinearGradient(0, 0, W, H);
  fundo.addColorStop(0, "#0b0b12");
  fundo.addColorStop(1, "#1d1230");
  ctx.fillStyle = fundo;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#ef4444";
  ctx.fillRect(0, 0, W, 18);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 120px sans-serif";
  ctx.fillText("PROMOÇÃO", W / 2, 190);
  ctx.fillStyle = "#facc15";
  ctx.font = "700 40px sans-serif";
  ctx.fillText("MARKS IMPORTS", W / 2, 255);

  const lista = itens.slice(0, 5);
  const topo = 330;
  const alturaMax = 160;
  const area = 860;
  const altura = Math.min(alturaMax, area / Math.max(lista.length, 1));
  lista.forEach((item, i) => {
    const y = topo + i * altura;
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.beginPath();
    ctx.roundRect(60, y, W - 120, altura - 16, 24);
    ctx.fill();
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 34px sans-serif";
    const nome = item.nome.length > 34 ? `${item.nome.slice(0, 33)}…` : item.nome;
    ctx.fillText(nome, 90, y + 52);
    ctx.fillStyle = "#9ca3af";
    ctx.font = "500 28px sans-serif";
    const antes = `de ${brl(item.original)}`;
    ctx.fillText(antes, 90, y + 100);
    const largura = ctx.measureText(antes).width;
    ctx.fillRect(90, y + 90, largura, 2);
    ctx.fillStyle = "#4ade80";
    ctx.font = "900 52px sans-serif";
    ctx.fillText(`por ${brl(item.promocional)}`, 90 + largura + 30, y + 104);
    ctx.textAlign = "right";
    ctx.fillStyle = "#ef4444";
    ctx.font = "900 44px sans-serif";
    ctx.fillText(`-${descontoPercentual(item.original, item.promocional)}%`, W - 90, y + 62);
  });
  if (itens.length > lista.length) {
    ctx.textAlign = "center";
    ctx.fillStyle = "#e5e7eb";
    ctx.font = "600 30px sans-serif";
    ctx.fillText(
      `e mais ${itens.length - lista.length} modelo(s) no site`,
      W / 2,
      topo + area + 20,
    );
  }
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "600 34px sans-serif";
  ctx.fillText(
    `Até ${new Date(fim).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })} ou enquanto durar o estoque`,
    W / 2,
    1230,
  );
  ctx.fillStyle = "#facc15";
  ctx.font = "800 38px sans-serif";
  ctx.fillText("marksimports.com.br  ·  WhatsApp (11) 98597-8100", W / 2, 1290);
}

function Flyer({
  itens,
  fim,
  onFechar,
}: {
  itens: ItemFlyer[];
  fim: string;
  onFechar: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const legenda = useMemo(
    () =>
      legendaPromocao(
        itens.map((i) => ({
          id: i.id,
          nome: i.nome,
          original: i.original,
          promocional: i.promocional,
        })),
        fim,
      ),
    [itens, fim],
  );
  const prompt = useMemo(
    () =>
      promptFlyerGemini(
        itens.map((i) => ({ nome: i.nome, original: i.original, promocional: i.promocional })),
        fim,
      ),
    [itens, fim],
  );
  useEffect(() => {
    if (ref.current) desenharFlyer(ref.current, itens, fim);
  }, [itens, fim]);

  async function copiarTexto(texto: string, aviso: string) {
    try {
      await navigator.clipboard.writeText(texto);
      toast.success(aviso);
    } catch {
      toast.error("Não foi possível copiar. Selecione o texto e copie manualmente.");
    }
  }
  function baixar() {
    const a = document.createElement("a");
    a.href = ref.current?.toDataURL("image/png") ?? "";
    a.download = "flyer-promocao-marks-imports.png";
    a.click();
  }

  return (
    <div className="mt-5 rounded-2xl border border-accent/40 bg-card p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-black text-foreground">
            Promoção publicada no site. Agora crie o flyer
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Clique em "Ver prompt", copie, cole no Gemini para criar a arte e depois publique no
            Instagram com a legenda. O prompt também fica salvo no botão "Ver prompt" de cada
            promoção cadastrada.
          </p>
        </div>
        <button
          type="button"
          aria-label="Fechar flyer"
          onClick={onFechar}
          className="rounded-full p-1 text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <PromptDialog prompt={prompt} variant="default" />
        <Button
          variant="outline"
          onClick={() => void copiarTexto(prompt, "Prompt copiado. Cole no Gemini e peça o flyer.")}
        >
          <Copy aria-hidden="true" className="mr-1.5 h-4 w-4" /> Copiar prompt
        </Button>
      </div>
      <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Opção rápida sem Gemini
      </p>
      <div className="mt-2 grid gap-4 sm:grid-cols-[220px_1fr]">
        <canvas
          ref={ref}
          className="w-full rounded-xl border border-border"
          aria-label="Prévia do flyer da promoção"
        />
        <div>
          <textarea readOnly value={legenda} rows={10} className={`${campo} font-mono text-xs`} />
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={baixar}>
              <Download aria-hidden="true" className="mr-1.5 h-4 w-4" /> Baixar flyer
            </Button>
            <Button
              variant="outline"
              onClick={() => void copiarTexto(legenda, "Legenda copiada. Cole no Instagram.")}
            >
              <Copy aria-hidden="true" className="mr-1.5 h-4 w-4" /> Copiar legenda
            </Button>
            <Button asChild variant="outline">
              <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">
                <ExternalLink aria-hidden="true" className="mr-1.5 h-4 w-4" /> Abrir Instagram
              </a>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminPromocoes() {
  const { products, refresh } = useCatalog();
  const carrossel = useHomepageCarousel();
  const [busca, setBusca] = useState("");
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [fim, setFim] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [lista, setLista] = useState<Promocao[]>([]);
  const [erroLista, setErroLista] = useState(false);
  const [edicao, setEdicao] = useState<{ id: string; valor: string; fim: string } | null>(null);
  const [flyer, setFlyer] = useState<{ itens: ItemFlyer[]; fim: string } | null>(null);

  async function carregar() {
    const { data, error } = await supabase
      .from("promocoes")
      .select("product_id,preco_original,preco_promocional,ends_at")
      .order("ends_at", { ascending: false });
    if (error) {
      setErroLista(true);
      return;
    }
    setErroLista(false);
    setLista(data as Promocao[]);
  }
  useEffect(() => {
    void carregar();
  }, []);

  const [categoria, setCategoria] = useState("");
  const categorias = useMemo(
    () => Array.from(new Set(products.map((p) => p.categoria))).sort(),
    [products],
  );
  const opcoes = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return products.filter(
      (p) =>
        (p.precoAntes ?? p.precoVista) > 0 &&
        (categoria === "" || p.categoria === categoria) &&
        (termo === "" || `${p.nome} ${p.categoria}`.toLowerCase().includes(termo)),
    );
  }, [busca, categoria, products]);

  function alternar(p: (typeof products)[number]) {
    setLinhas((atuais) =>
      atuais.some((l) => l.id === p.id)
        ? atuais.filter((l) => l.id !== p.id)
        : [...atuais, { id: p.id, nome: p.nome, normal: p.precoAntes ?? p.precoVista, valor: "" }],
    );
  }

  const hoje = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const nomeDe = (id: string) => products.find((p) => p.id === id)?.nome ?? id;

  const invalida = (l: Linha) => {
    const v = Number(l.valor.replace(",", "."));
    return !Number.isFinite(v) || v <= 0 || v >= l.normal;
  };
  const podeFinalizar =
    linhas.length > 0 && linhas.every((l) => !invalida(l)) && fim >= hoje && fim !== "";

  async function finalizar() {
    if (!podeFinalizar) return;
    setSalvando(true);
    const fimIso = fimDoDia(fim);
    const registros = linhas.map((l) => ({
      product_id: l.id,
      preco_original: l.normal,
      preco_promocional: Number(l.valor.replace(",", ".")),
      ends_at: fimIso,
    }));
    const { error } = await supabase
      .from("promocoes")
      .upsert(registros, { onConflict: "product_id" });
    setSalvando(false);
    if (error) {
      toast.error(
        "Não foi possível salvar a promoção. Se o erro continuar, o banco precisa receber a atualização de promoções no Lovable.",
      );
      return;
    }
    toast.success("Promoção no ar. Ela já aparece no carrossel da página inicial.");
    setFlyer({
      itens: linhas.map((l) => ({
        id: l.id,
        nome: l.nome,
        original: l.normal,
        promocional: Number(l.valor.replace(",", ".")),
      })),
      fim: fimIso,
    });
    setLinhas([]);
    setFim("");
    await Promise.all([carregar(), refresh()]);
  }

  function editar(r: Promocao) {
    setEdicao({
      id: r.product_id,
      valor: String(Number(r.preco_promocional)).replace(".", ","),
      fim: dataParaCampo(r.ends_at),
    });
  }
  async function salvarEdicao(r: Promocao) {
    if (!edicao) return;
    const valor = Number(edicao.valor.replace(",", "."));
    if (!Number.isFinite(valor) || valor <= 0 || valor >= Number(r.preco_original)) {
      toast.error(`Use um valor menor que ${brl(Number(r.preco_original))}.`);
      return;
    }
    if (edicao.fim === "" || edicao.fim < hoje) {
      toast.error("Escolha uma data de fim a partir de hoje.");
      return;
    }
    setSalvando(true);
    const { error } = await supabase
      .from("promocoes")
      .update({ preco_promocional: valor, ends_at: fimDoDia(edicao.fim) })
      .eq("product_id", r.product_id);
    setSalvando(false);
    if (error) {
      toast.error("Não foi possível salvar a alteração da promoção.");
      return;
    }
    toast.success("Promoção atualizada no site.");
    setEdicao(null);
    await Promise.all([carregar(), refresh()]);
  }

  async function encerrar(productId: string) {
    const { error } = await supabase.from("promocoes").delete().eq("product_id", productId);
    if (error) {
      toast.error("Não foi possível encerrar a promoção.");
      return;
    }
    await carrossel.removerArtePromocao(productId).catch(() => undefined);
    toast.success("Promoção encerrada. O preço normal voltou.");
    await Promise.all([carregar(), refresh()]);
  }

  return (
    <section
      aria-labelledby="titulo-promocoes"
      className="rounded-2xl border border-border bg-card p-5 sm:p-6"
    >
      <p className="text-xs font-bold uppercase tracking-widest text-accent">Promoções</p>
      <h2 id="titulo-promocoes" className="mt-2 text-2xl font-black text-foreground">
        Colocar modelos em promoção
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Escolha os modelos, defina o preço promocional e a data de fim. A promoção entra no
        carrossel da página inicial e o preço cai no site e no carrinho. Quando a data passa, o
        preço normal volta sozinho.
      </p>

      <p className="mt-4 text-sm font-semibold text-foreground">1. Marque os modelos em promoção</p>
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
      <ul className="mt-2 max-h-80 divide-y divide-border overflow-y-auto rounded-xl border border-border">
        {opcoes.length === 0 && (
          <li className="px-3 py-3 text-sm text-muted-foreground">Nenhum modelo encontrado.</li>
        )}
        {opcoes.map((p) => (
          <li key={p.id}>
            <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-secondary">
              <input
                type="checkbox"
                checked={linhas.some((l) => l.id === p.id)}
                onChange={() => alternar(p)}
                className="h-4 w-4 shrink-0 accent-[var(--accent)]"
              />
              <span className="min-w-0 flex-1 break-words text-foreground">{p.nome}</span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {p.precoAntes ? "em promoção · " : ""}
                {brl(p.precoAntes ?? p.precoVista)}
              </span>
            </label>
          </li>
        ))}
      </ul>
      {linhas.length > 0 && (
        <p className="mt-4 text-sm font-semibold text-foreground">
          2. Defina o preço promocional e até quando vale
        </p>
      )}

      {linhas.length > 0 && (
        <div className="mt-4 space-y-3">
          {linhas.map((l) => (
            <div
              key={l.id}
              className="grid gap-2 rounded-xl border border-border p-3 sm:grid-cols-[1fr_auto_auto] sm:items-center"
            >
              <div className="min-w-0">
                <p className="break-words text-sm font-semibold text-foreground">{l.nome}</p>
                <p className="text-xs text-muted-foreground">Preço normal: {brl(l.normal)}</p>
              </div>
              <div>
                <input
                  inputMode="decimal"
                  aria-label={`Preço promocional de ${l.nome}`}
                  placeholder="Preço promocional"
                  value={l.valor}
                  onChange={(e) =>
                    setLinhas((a) =>
                      a.map((x) => (x.id === l.id ? { ...x, valor: e.target.value } : x)),
                    )
                  }
                  className={`${campo} sm:w-44`}
                />
                {l.valor !== "" && invalida(l) && (
                  <p className="mt-1 text-xs text-destructive">
                    Use um valor menor que {brl(l.normal)}.
                  </p>
                )}
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Remover ${l.nome}`}
                onClick={() => setLinhas((a) => a.filter((x) => x.id !== l.id))}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          ))}
          <div>
            <label htmlFor="fim-promo" className="block text-sm font-semibold text-foreground">
              Vale até (inclusive)
            </label>
            <input
              id="fim-promo"
              type="date"
              min={hoje}
              value={fim}
              onChange={(e) => setFim(e.target.value)}
              className={`${campo} sm:w-56`}
            />
          </div>
          <Button disabled={!podeFinalizar || salvando} onClick={() => void finalizar()}>
            {salvando ? "Salvando..." : "Finalizar promoção"}
          </Button>
        </div>
      )}

      {flyer && <Flyer itens={flyer.itens} fim={flyer.fim} onFechar={() => setFlyer(null)} />}

      <h3 className="mt-6 text-sm font-bold uppercase tracking-wider text-muted-foreground">
        Promoções cadastradas
      </h3>
      {erroLista ? (
        <p className="mt-2 text-sm text-destructive">Não foi possível carregar as promoções.</p>
      ) : lista.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Nenhuma promoção cadastrada.</p>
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
                  {brl(Number(r.preco_original))} → {brl(Number(r.preco_promocional))} ·{" "}
                  {promocaoAtiva(r) ? "até" : "terminou em"}{" "}
                  {new Date(r.ends_at).toLocaleDateString("pt-BR", {
                    timeZone: "America/Sao_Paulo",
                  })}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <PromptDialog
                  prompt={promptFlyerGemini(
                    [
                      {
                        nome: nomeDe(r.product_id),
                        original: Number(r.preco_original),
                        promocional: Number(r.preco_promocional),
                      },
                    ],
                    r.ends_at,
                  )}
                />
                <Button size="sm" variant="outline" onClick={() => editar(r)}>
                  <Pencil aria-hidden="true" className="mr-1.5 h-4 w-4" /> Editar
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-destructive"
                  onClick={() => void encerrar(r.product_id)}
                >
                  <Trash2 aria-hidden="true" className="mr-1.5 h-4 w-4" />{" "}
                  {promocaoAtiva(r) ? "Encerrar" : "Remover"}
                </Button>
              </div>
              {edicao?.id === r.product_id && (
                <div className="grid w-full gap-2 border-t border-border pt-3 sm:grid-cols-[auto_auto_1fr] sm:items-end">
                  <label className="text-xs font-medium text-foreground">
                    Preço promocional
                    <input
                      inputMode="decimal"
                      value={edicao.valor}
                      onChange={(e) => setEdicao({ ...edicao, valor: e.target.value })}
                      className={`${campo} mt-1 sm:w-40`}
                    />
                  </label>
                  <label className="text-xs font-medium text-foreground">
                    Vale até (inclusive)
                    <input
                      type="date"
                      min={hoje}
                      value={edicao.fim}
                      onChange={(e) => setEdicao({ ...edicao, fim: e.target.value })}
                      className={`${campo} mt-1 sm:w-48`}
                    />
                  </label>
                  <div className="flex gap-2">
                    <Button size="sm" disabled={salvando} onClick={() => void salvarEdicao(r)}>
                      {salvando ? "Salvando..." : "Salvar alterações"}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setEdicao(null)}>
                      Cancelar
                    </Button>
                  </div>
                </div>
              )}
              <PromoCarrosselImagem
                tipo="promo"
                productId={r.product_id}
                nome={nomeDe(r.product_id)}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
