import type { Produto } from "@/data/products";

const CATEGORIAS_RELOGIO = ["Smartwatches", "Premium", "Wearzone", "Celulares de pulso", "Kits"];
const LISTA = String.raw`\d{2}(?:\s*(?:mm)?\s*[/,]\s*\d{2})*`;

export type Familia = "P" | "G";

/** Extrai as medidas em mm citadas num texto: "41mm", "38mm/40mm/41mm", "42/44/45mm", "42 a 49mm". */
export function medidasDoTexto(texto: string): number[] {
  const medidas = new Set<number>();
  const t = texto.toLowerCase();
  for (const m of t.matchAll(/(\d{2})\s*(?:mm)?\s*(?:a|até|ate|-)\s*(\d{2})\s*mm/g)) {
    const [ini, fim] = [Number(m[1]), Number(m[2])];
    for (const v of [38, 40, 41, 42, 44, 45, 46, 47, 49]) if (v >= ini && v <= fim) medidas.add(v);
  }
  for (const m of t.matchAll(new RegExp(`(${LISTA})\\s*mm`, "g"))) {
    for (const n of (m[1] ?? "").match(/\d{2}/g) ?? []) medidas.add(Number(n));
  }
  return [...medidas].filter((n) => (n >= 36 && n <= 50) || n === 18 || n === 20 || n === 22);
}

export interface Especificacao {
  /** Tamanho da caixa do relógio (define capinha e película). */
  caixa: number[];
  /** Largura/medida da pulseira que o relógio usa (define as pulseiras compatíveis). */
  pulseira: number[];
}

/** Lê, na descrição do relógio, a medida da caixa e a medida da pulseira. */
export function especificacaoRelogio(p: Pick<Produto, "nome" | "desc" | "tamanhos" | "categoria">, selecionado?: string): Especificacao {
  const texto = `${p.nome}\n${p.desc}`;
  const pul = new RegExp(String.raw`pulseiras?\s*:?\s*(?:[a-zçãéõ]+\s+)?\(?\s*(${LISTA})\s*mm`, "i");
  const pulseira = medidasDoTexto(`${texto.match(pul)?.[1] ?? ""}mm`);
  const semPulseira = texto.replace(new RegExp(pul, "gi"), " ");

  let caixa: number[] = [];
  const escolhido = selecionado ? medidasDoTexto(selecionado) : [];
  if (escolhido.length) caixa = escolhido;
  else if (p.tamanhos.length) caixa = medidasDoTexto(p.tamanhos.join(" / "));
  if (!caixa.length) {
    const explicito = semPulseira.match(/(?:tamanho(?:\s+da\s+caixa)?|caixa)\s*(?:de\s*)?:?\s*(\d{2})(?:[.,]\d+)?\s*(?:mm|\*|x|×)/i);
    if (explicito?.[1]) caixa = [Number(explicito[1])];
  }
  if (!caixa.length) {
    const qualquer = semPulseira.match(/(\d{2})\s*mm\b/i);
    if (qualquer?.[1]) caixa = medidasDoTexto(`${qualquer[1]}mm`);
  }
  // Pulseiras 38/40/41 e 42 a 49 só são deduzidas da caixa nos relógios no formato Apple; Wearzone usa pino.
  return { caixa, pulseira };
}

/** Medidas de pulseiras, capinhas e películas (nome, descrição e tamanhos do cadastro). */
export function medidasDoProduto(p: Pick<Produto, "nome" | "desc" | "tamanhos">, selecionado?: string): number[] {
  if (selecionado) {
    const m = medidasDoTexto(selecionado);
    if (m.length) return m;
  }
  const doCadastro = medidasDoTexto(p.tamanhos.join(" / "));
  if (doCadastro.length) return doCadastro;
  return medidasDoTexto(`${p.nome} ${p.desc}`);
}

/** Pulseiras de 38/40/41 servem nesses relógios; as de 42 a 49 servem nos maiores. */
export function familiaDe(mm: number): Familia | null {
  if (mm >= 36 && mm <= 41) return "P";
  if (mm >= 42 && mm <= 50) return "G";
  return null;
}

export function ehRelogio(p: Pick<Produto, "categoria">): boolean {
  return CATEGORIAS_RELOGIO.includes(p.categoria);
}
export function ehPulseira(p: Pick<Produto, "nome" | "categoria">): boolean {
  return p.categoria === "Pulseiras" || /^pulseira/i.test(p.nome);
}
export function ehProtecao(p: Pick<Produto, "nome">): boolean {
  return /capinha|pel[ií]cula/i.test(p.nome);
}

function familias(medidas: number[]): Set<Familia> {
  return new Set(medidas.map(familiaDe).filter((f): f is Familia => f !== null));
}
const largura = (n: number) => n === 18 || n === 20 || n === 22;

/** Medida de pulseira que o relógio aceita: a informada na descrição ou, nos relógios no formato Apple, a deduzida da caixa. */
export function pulseiraDoRelogio(p: Pick<Produto, "nome" | "desc" | "tamanhos" | "categoria">, selecionado?: string): number[] {
  const e = especificacaoRelogio(p, selecionado);
  if (e.pulseira.length) return e.pulseira;
  if (p.categoria === "Wearzone") return [];
  return e.caixa;
}

function pulseiraServe(pulseira: Produto, medidasRelogio: number[]): boolean {
  const mp = medidasDoProduto(pulseira);
  if (!mp.length) return false;
  const fr = familias(medidasRelogio);
  const fp = familias(mp);
  for (const f of fr) if (fp.has(f)) return true;
  return medidasRelogio.some((m) => largura(m) && mp.includes(m));
}
function protecaoServe(item: Produto, caixa: number[]): boolean {
  return medidasDoProduto(item).some((n) => caixa.includes(n));
}

export interface Sugestoes {
  semelhantes: Produto[];
  pulseiras: Produto[];
  protecoes: Produto[];
  relogios: Produto[];
  /** Medida da pulseira do relógio conhecida (lista de pulseiras filtrada). */
  pulseiraConhecida: boolean;
  /** Tamanho da caixa conhecido (lista de capinhas/películas filtrada). */
  caixaConhecida: boolean;
  /** Texto para os títulos, por exemplo "41mm". */
  rotulo: string;
}

const MAX = 8;
const porPreco = (alvo: number) => (a: Produto, b: Produto) => Math.abs(a.precoVista - alvo) - Math.abs(b.precoVista - alvo);
const rotuloDe = (m: number[]) => [...new Set(m.filter((n) => n >= 36))].sort((a, b) => a - b).map((n) => `${n}mm`).join("/");

export function sugerir(p: Produto, catalogo: Produto[], selecionado?: string, esgotado: (x: Produto) => boolean = () => false): Sugestoes {
  const disponiveis = catalogo.filter((x) => x.id !== p.id && x.precoVista > 0 && !esgotado(x));
  const ordenar = (lista: Produto[]) => [...lista].sort(porPreco(p.precoVista)).slice(0, MAX);
  const relogiosTodos = disponiveis.filter(ehRelogio);
  const pulseirasTodas = disponiveis.filter(ehPulseira);
  const protecoesTodas = disponiveis.filter(ehProtecao);

  if (ehRelogio(p)) {
    const e = especificacaoRelogio(p, selecionado);
    const banda = pulseiraDoRelogio(p, selecionado);
    const pulseiraConhecida = banda.length > 0;
    const caixaConhecida = e.caixa.length > 0;
    const mesmaMedida = relogiosTodos.filter((x) => {
      const ex = especificacaoRelogio(x);
      if (caixaConhecida && ex.caixa.length) return ex.caixa.some((n) => e.caixa.includes(n));
      const bx = pulseiraDoRelogio(x);
      return pulseiraConhecida && bx.length > 0 && [...familias(bx)].some((f) => familias(banda).has(f));
    });
    const mesmaCategoria = relogiosTodos.filter((x) => x.categoria === p.categoria);
    return {
      semelhantes: ordenar(caixaConhecida || pulseiraConhecida ? mesmaMedida : mesmaCategoria),
      pulseiras: ordenar(pulseiraConhecida ? pulseirasTodas.filter((x) => pulseiraServe(x, banda)) : pulseirasTodas),
      protecoes: ordenar(caixaConhecida ? protecoesTodas.filter((x) => protecaoServe(x, e.caixa)) : protecoesTodas),
      relogios: [],
      pulseiraConhecida,
      caixaConhecida,
      rotulo: rotuloDe(caixaConhecida ? e.caixa : banda),
    };
  }

  if (ehPulseira(p)) {
    const mp = medidasDoProduto(p);
    const conhecida = mp.length > 0;
    const relogios = conhecida ? relogiosTodos.filter((x) => { const b = pulseiraDoRelogio(x); return b.length > 0 && pulseiraServe(p, b); }) : [];
    const mesmas = pulseirasTodas.filter((x) => {
      if (!conhecida) return true;
      const mx = medidasDoProduto(x);
      return [...familias(mx)].some((f) => familias(mp).has(f)) || mx.some((n) => largura(n) && mp.includes(n));
    });
    return { semelhantes: ordenar(mesmas), pulseiras: [], protecoes: [], relogios: ordenar(relogios), pulseiraConhecida: conhecida, caixaConhecida: conhecida, rotulo: rotuloDe(mp) };
  }

  const mp = medidasDoProduto(p, selecionado);
  const conhecida = mp.length > 0 && ehProtecao(p);
  const mesmos = disponiveis.filter((x) => x.categoria === p.categoria && (!conhecida || protecaoServe(x, mp) || medidasDoProduto(x).length === 0));
  const relogios = conhecida ? relogiosTodos.filter((x) => especificacaoRelogio(x).caixa.some((n) => mp.includes(n))) : [];
  return { semelhantes: ordenar(mesmos), pulseiras: [], protecoes: [], relogios: ordenar(relogios), pulseiraConhecida: false, caixaConhecida: conhecida, rotulo: rotuloDe(mp) };
}
