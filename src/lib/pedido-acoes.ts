import { z } from "zod";

export function pedidoPodeSerExcluido(pedido: {
  payment_status: string;
  paid_at: string | null;
  mp_payment_id: string | null;
  cancellation_status?: string;
}) {
  return ["not_requested", "pending"].includes(pedido.payment_status) &&
    pedido.paid_at === null && pedido.mp_payment_id === null &&
    !["requested", "cancelled"].includes(pedido.cancellation_status ?? "none");
}

/**
 * Regra do administrador. Pedido cancelado pode sempre ser excluído (o estoque já voltou no cancelamento).
 * Pedido ativo só pode ser excluído se não tiver pagamento confirmado, estornado ou contestado.
 */
export function adminPodeExcluirPedido(pedido: {
  payment_status: string;
  paid_at: string | null;
  mp_payment_id: string | null;
  cancellation_status?: string;
}): { permitido: true } | { permitido: false; motivo: string } {
  if (pedido.cancellation_status === "cancelled") return { permitido: true };
  if (pedidoTemRegistroDePagamento(pedido)) {
    return {
      permitido: false,
      motivo:
        "Pedido com pagamento confirmado, estornado ou contestado só pode ser excluído depois de cancelado. Use Cancelar pedido primeiro.",
    };
  }
  if (pedido.cancellation_status === "requested") {
    return {
      permitido: false,
      motivo: "Há um cancelamento em análise. Aprove ou recuse a solicitação antes de excluir.",
    };
  }
  return { permitido: true };
}

/** Indica se há dinheiro envolvido: excluir apaga o ID do Mercado Pago usado para conferir ou estornar. */
export function pedidoTemRegistroDePagamento(pedido: {
  payment_status: string;
  paid_at: string | null;
  mp_payment_id: string | null;
}) {
  return (
    !["not_requested", "pending"].includes(pedido.payment_status) ||
    pedido.paid_at !== null ||
    pedido.mp_payment_id !== null
  );
}

/** O estoque já voltou quando o pedido foi cancelado ou removido pelo cliente; nos demais ainda está reservado. */
export function pedidoPrecisaDevolverEstoque(pedido: {
  customer_hidden: boolean;
  cancellation_status: string;
}) {
  return !pedido.customer_hidden && pedido.cancellation_status !== "cancelled";
}

const linhaSchema = z.object({
  codigo: z.string().min(1),
  cor: z.string().default(""),
  tam: z.string().default(""),
  qtd: z.number().int().min(1).max(50),
});

export function itensParaRepetir(
  linhas: unknown,
  produtos: { id: string; codigo?: string; nome: string; cores: string[]; tamanhos: string[]; precoVista: number }[],
  estoque: Record<string, number>,
) {
  const itens = z.array(linhaSchema).min(1).max(60).parse(linhas).map((linha) => {
    const produto = produtos.find((p) => p.codigo === linha.codigo);
    if (!produto || produto.precoVista <= 0 ||
      (linha.cor && !produto.cores.includes(linha.cor)) ||
      (linha.tam && !produto.tamanhos.includes(linha.tam))) {
      throw new Error(`O produto ${linha.codigo} ou sua opção não está disponível. Confira o catálogo.`);
    }
    return { id: produto.id, cor: linha.cor, tam: linha.tam, qtd: linha.qtd, codigo: linha.codigo };
  });
  const quantidades = new Map<string, number>();
  for (const item of itens) {
    const chaveCor = `${item.codigo}:${item.cor}`;
    const chave = estoque[chaveCor] !== undefined ? chaveCor : item.codigo;
    quantidades.set(chave, (quantidades.get(chave) ?? 0) + item.qtd);
  }
  for (const [chave, quantidade] of quantidades) {
    const disponivel = estoque[chave];
    if (disponivel !== undefined && quantidade > disponivel) {
      throw new Error(`Estoque insuficiente para ${chave}. Confira o catálogo.`);
    }
  }
  return itens.map(({ codigo: _codigo, ...item }) => item);
}