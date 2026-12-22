import { blocoMedidasPrompt } from "./medidas-arte";
export interface Promocao {
  product_id: string;
  preco_original: number;
  preco_promocional: number;
  ends_at: string;
}

/** A promoção vale até o instante de término; depois disso o preço normal volta sozinho. */
export function promocaoAtiva(
  promo: Promocao | undefined,
  agora: Date = new Date(),
): promo is Promocao {
  return (
    Boolean(promo) &&
    new Date(promo!.ends_at).getTime() > agora.getTime() &&
    Number(promo!.preco_promocional) > 0
  );
}

/** Preço a cobrar: o promocional enquanto vale, senão o preço normal do produto. */
export function precoComPromocao(
  precoNormal: number,
  promo: Promocao | undefined,
  agora: Date = new Date(),
): number {
  return promocaoAtiva(promo, agora) && precoNormal > 0
    ? Number(promo.preco_promocional)
    : precoNormal;
}

export function descontoPercentual(original: number, promocional: number): number {
  return original > 0 ? Math.round((1 - promocional / original) * 100) : 0;
}

/** Última data em que a promoção vale (fim do dia em Brasília, UTC-3). */
export function fimDoDia(dataIso: string): string {
  return new Date(`${dataIso}T23:59:59-03:00`).toISOString();
}

/** Data (AAAA-MM-DD, horário de Brasília) de um instante, para campos de data. */
export function dataParaCampo(iso: string): string {
  return new Date(iso).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
}

export function legendaPromocao(
  itens: { nome: string; original: number; promocional: number; id: string }[],
  fim: string,
): string {
  const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const ate = new Date(fim).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const linhas = itens.map(
    (i) =>
      `🔥 ${i.nome}\nDe ${brl(i.original)} por ${brl(i.promocional)} (${descontoPercentual(i.original, i.promocional)}% OFF)`,
  );
  return `PROMOÇÃO MARKS IMPORTS ⚡\n\n${linhas.join("\n\n")}\n\nValem até ${ate} ou enquanto durar o estoque.\nCompre pelo site marksimports.com.br ou chame no WhatsApp (11) 98597-8100.\n\n#marksimports #promocao #smartwatch #importados`;
}

/** Texto pronto para colar no Gemini e pedir a arte do flyer. */
export function promptFlyerGemini(
  itens: { nome: string; original: number; promocional: number }[],
  fim: string,
): string {
  const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const ate = new Date(fim).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const linhas = itens
    .map(
      (i) =>
        `- ${i.nome}: de ${brl(i.original)} por ${brl(i.promocional)} (${descontoPercentual(i.original, i.promocional)}% OFF)`,
    )
    .join("\n");
  return `Crie um flyer de promoção para o Instagram da Marks Imports (loja de smartwatches, fones e acessórios importados).

${blocoMedidasPrompt(["post", "story", "carrossel"])}

Modelos em promoção, com os preços EXATOS (escreva os valores exatamente como estão abaixo, sem alterar números):
${linhas}

Informações que devem aparecer no flyer:
- Título grande: PROMOÇÃO
- Validade: até ${ate} ou enquanto durar o estoque
- Site: marksimports.com.br
- WhatsApp: (11) 98597-8100
- Instagram: @spmarks_imports

Estilo: moderno e tecnológico, fundo escuro com detalhes em roxo e amarelo, preço promocional em destaque (verde ou amarelo), preço antigo riscado, selo de porcentagem de desconto. Texto em português do Brasil, sem erros de acentuação, bem legível no celular. Se eu enviar fotos dos produtos, use-as na arte.`;
}

/** Promoção "2 por 1": comprando o produto, o cliente leva outro de brinde (e, se houver, um extra em texto). */
export interface Brinde {
  product_id: string;
  brinde_product_id: string;
  brinde_cor: string;
  brinde_extra: string;
  ends_at: string;
}

export function brindeAtivo(
  brinde: Brinde | undefined,
  agora: Date = new Date(),
): brinde is Brinde {
  return Boolean(brinde) && new Date(brinde!.ends_at).getTime() > agora.getTime();
}

/** Texto curto do que o cliente ganha. */
export function textoBrinde(
  nomeBrinde: string,
  brinde: Pick<Brinde, "brinde_cor" | "brinde_extra">,
): string {
  const cor = brinde.brinde_cor ? ` (${brinde.brinde_cor})` : "";
  const extra = brinde.brinde_extra.trim() ? ` + ${brinde.brinde_extra.trim()}` : "";
  return `${nomeBrinde}${cor}${extra}`;
}

/** Prompt para colar no Gemini e pedir o flyer da promoção "2 por 1". */
export function promptFlyerBrinde(itens: { nome: string; brinde: string }[], fim: string): string {
  const ate = new Date(fim).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const linhas = itens.map((i) => `- Comprou ${i.nome}, ganha ${i.brinde}`).join("\n");
  return `Crie um flyer de promoção para o Instagram da Marks Imports (loja de smartwatches, fones e acessórios importados).

${blocoMedidasPrompt(["post", "story", "carrossel"])}

Promoção "2 POR 1" (o cliente compra um e ganha o outro de brinde):
${linhas}

Informações que devem aparecer:
- Título grande: 2 POR 1
- Chamada: "Compre um e leve outro de brinde"
- Validade: até ${ate} ou enquanto durar o estoque
- Site: marksimports.com.br
- WhatsApp: (11) 98597-8100
- Instagram: @spmarks_imports

Estilo: moderno e tecnológico, fundo escuro com detalhes em roxo e amarelo, selo "GANHE 1 DE BRINDE" em destaque. Não escreva preços. Texto em português do Brasil, sem erros de acentuação, bem legível no celular. Se eu enviar fotos dos produtos, use-as na arte.

Depois, escreva uma legenda pronta para o post, com gancho na primeira linha, chamada para ação (WhatsApp ou marksimports.com.br) e 8 a 12 hashtags.`;
}
