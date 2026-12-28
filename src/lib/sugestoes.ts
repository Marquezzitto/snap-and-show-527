import type { Produto } from "@/data/products";

const CATEGORIAS_RELOGIO = ["Smartwatches", "Premium", "Wearzone", "Celulares de pulso"];

export type Familia = "P" | "G";

/** Extrai as medidas em mm citadas num texto: "41mm", "38mm/40mm/41mm", "42/44/45mm", "42mm a 49mm". */
export function medidasDoTexto(texto: string): number[] {
  const medidas = new Set<number>();
  const t = texto.toLowerCase();
  for (const m of t.matchAll(/(\d{2})\s*mm?\s*(?:a|até|ate|-)\s*(\d{2})\s*mm/g)) {
    const [ini, fim] = [Number(m[1]), Number(m[2])];
    for (const v of [38, 40, 41, 42, 44, 45, 46, 47, 49]) if (v >= ini && v <= fim) medidas.add(v);
  }
  for (const m of t.matchAll(/(\d{2}(?:\s*(?:mm)?\s*[/,]\s*\d{2})*)\s*mm/g)) {
    for (const n of (m[1] ?? "").match(/\d{2}/g) ?? []) medidas.add(Number(n));
  }
  return [...medidas].filter((n) => (n >= 36 && n <= 50) || n === 18 || n === 20 || n === 22);
}

/** Medidas do relógio ou acessório. `selecionado` é o tamanho escolhido na página (ex.: "38mm/41mm"). */
export function medidasDoProduto(p: Pick<Produto, "nome" | "desc" | "tamanhos">, selecionado?: string): number[] {
  if (selecionado) {
    const m = medidasDoTexto(selecionado);
    if (m.length) return m;
  }
  const doCadastro = medidasDoTexto(p.tamanhos.join(" / "));
  if (doCadastro.length) return doCadastro;
  return medidasDoTexto(`${p.nome} ${p.desc}`);
}

/** Pulseiras de 38/40/41 servem em todos eles; as de 42 a 49 também (família da caixa). */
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
function pulseiraServe(pulseira: Produto, medidasRelogio: number[]): boolean {
  const mp = medidasDoProduto(pulseira);
  if (!mp.length) return false;
  const fr = familias(medidasRelogio);
  const fp = familias(mp);
  for (const f of fr) if (fp.has(f)) return true;
  // larguras de pino (18/20/22 mm) só quando o relógio informa a mesma largura
  return medidasRelogio.some((m) => (m === 18 || m === 20 || m === 22) && mp.includes(m));
}
function protecaoServe(item: Produto, medidasRelogio: number[]): boolean {
  const m = medidasDoProduto(item);
  return m.some((n) => medidasRelogio.includes(n));
}

export interface Sugestoes {
  /** Mesma medida ou mesma família, categoria parecida. */
  semelhantes: Produto[];
  pulseiras: Produto[];
  protecoes: Produto[];
  relogios: Produto[];
  /** true quando a medida do produto é conhecida e a lista foi filtrada por ela. */
  medidaConhecida: boolean;
  medidas: number[];
}

const MAX = 8;
const porPreco = (alvo: number) => (a: Produto, b: Produto) => Math.abs(a.precoVista - alvo) - Math.abs(b.precoVista - alvo);

export function sugerir(p: Produto, catalogo: Produto[], selecionado?: string, esgotado: (x: Produto) => boolean = () => false): Sugestoes {
  const disponiveis = catalogo.filter((x) => x.id !== p.id && x.precoVista > 0 && !esgotado(x));
  const medidas = medidasDoProduto(p, selecionado);
  const medidaConhecida = medidas.length > 0;
  const ordenar = (lista: Produto[]) => [...lista].sort(porPreco(p.precoVista)).slice(0, MAX);

  const relogiosTodos = disponiveis.filter((x) => ehRelogio(x));
  const pulseirasTodas = disponiveis.filter(ehPulseira);
  const protecoesTodas = disponiveis.filter(ehProtecao);

  if (ehRelogio(p)) {
    const fam = familias(medidas);
    const semelhantes = relogiosTodos.filter((x) => {
      if (!medidaConhecida) return x.categoria === p.categoria;
      const mx = medidasDoProduto(x);
      return mx.some((n) => medidas.includes(n)) || (mx.length > 0 && [...familias(mx)].some((f) => fam.has(f)));
    });
    return {
      semelhantes: ordenar(semelhantes.length ? semelhantes : relogiosTodos.filter((x) => x.categoria === p.categoria)),
      pulseiras: ordenar(medidaConhecida ? pulseirasTodas.filter((x) => pulseiraServe(x, medidas)) : pulseirasTodas),
      protecoes: ordenar(medidaConhecida ? protecoesTodas.filter((x) => protecaoServe(x, medidas)) : protecoesTodas),
      relogios: [],
      medidaConhecida,
      medidas,
    };
  }

  if (ehPulseira(p)) {
    const relogiosCompat = medidaConhecida ? relogiosTodos.filter((x) => pulseiraServe(p, medidasDoProduto(x))) : [];
    return {
      semelhantes: ordenar(pulseirasTodas.filter((x) => !medidaConhecida || [...familias(medidasDoProduto(x))].some((f) => familias(medidas).has(f)))),
      pulseiras: [],
      protecoes: [],
      relogios: ordenar(relogiosCompat),
      medidaConhecida,
      medidas,
    };
  }

  const mesmos = disponiveis.filter((x) => x.categoria === p.categoria && (!ehProtecao(p) || !medidaConhecida || protecaoServe(x, medidas) || medidasDoProduto(x).length === 0));
  return {
    semelhantes: ordenar(mesmos),
    pulseiras: [],
    protecoes: [],
    relogios: ehProtecao(p) && medidaConhecida ? ordenar(relogiosTodos.filter((x) => medidasDoProduto(x).some((n) => medidas.includes(n)))) : [],
    medidaConhecida,
    medidas,
  };
}
