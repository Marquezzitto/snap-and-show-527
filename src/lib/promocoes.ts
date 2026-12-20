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
  return `Crie um flyer de promoção para o Instagram da Marks Imports (loja de smartwatches, fones e acessórios importados), em formato vertical 4:5 (1080x1350 px).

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
