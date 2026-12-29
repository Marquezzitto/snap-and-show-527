import { CATEGORIAS_RELOGIO } from "./promo";

/** Campanha 10% OFF: cupom pessoal, de uso único, válido por 30 dias e com ao menos um smartwatch na compra. */
export const PERCENTUAL_CUPOM = 10;
export const VALIDADE_CUPOM_DIAS = 30;
/** Enquanto um pedido não pago segura o cupom, ele fica reservado por este tempo. */
export const RESERVA_CUPOM_HORAS = 2;

export function normalizarCodigoCupom(valor: string): string {
  return valor.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 24);
}

export function expiraEmCupom(criadoEm: Date, dias = VALIDADE_CUPOM_DIAS): Date {
  return new Date(criadoEm.getTime() + dias * 86_400_000);
}

export function cupomExpirado(expiraEm: string | Date, agora = new Date()): boolean {
  return new Date(expiraEm).getTime() <= agora.getTime();
}

/** A compra precisa ter ao menos um aparelho (smartwatch, kit ou relógio premium). */
export function temAparelho(categorias: string[]): boolean {
  return categorias.some((c) => CATEGORIAS_RELOGIO.includes(c) || c === "Kits");
}

type Linha = { unit: number; qtd: number; total: number };

/** Aplica o percentual no preço unitário de cada linha, em centavos, para o total do pedido bater com o pagamento. */
export function aplicarDescontoCupom<T extends Linha>(linhas: T[], percentual: number) {
  let desconto = 0;
  const novas = linhas.map((l) => {
    if (l.unit <= 0) return l;
    const unit = Math.round(l.unit * (100 - percentual)) / 100;
    const total = Math.round(unit * l.qtd * 100) / 100;
    desconto += Math.round((l.total - total) * 100) / 100;
    return { ...l, unit, total };
  });
  return { linhas: novas, desconto: Math.round(desconto * 100) / 100 };
}

export function statusCupom(c: { expira_em: string; usado: boolean }, agora = new Date()): "usado" | "expirado" | "disponivel" {
  if (c.usado) return "usado";
  return cupomExpirado(c.expira_em, agora) ? "expirado" : "disponivel";
}

/** Código no formato 10OFF-NOME-XYZ: sempre traz "10OFF" e é diferente para cada pessoa. */
export function montarCodigoCupom(pessoa: string, sorteio: string): string {
  const nome = pessoa
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 10);
  return nome ? `10OFF-${nome}-${sorteio.slice(0, 3)}` : `10OFF-${sorteio.slice(0, 6)}`;
}

/** Como o cupom aparece para as pessoas: 10%OFF-NOME. O site aceita com ou sem o "%". */
export function exibirCodigoCupom(codigo: string): string {
  return codigo.replace(/^10OFF/, "10%OFF");
}
