export const rotulosCancelamento: Record<string, string> = {
  none: "Sem solicitação de cancelamento",
  requested: "Cancelamento em análise",
  cancelled: "Pedido cancelado",
  rejected: "Cancelamento não aprovado",
};

export function cancelamentoBloqueiaPagamento(status: string | undefined) {
  return status === "requested" || status === "cancelled";
}

export function cancelamentoPodeSerSolicitado(pedido: {
  cancellation_status: string;
  payment_status: string;
  customer_hidden?: boolean;
}) {
  return (
    !pedido.customer_hidden &&
    ["none", "rejected"].includes(pedido.cancellation_status) &&
    !["refunded", "charged_back"].includes(pedido.payment_status)
  );
}

export type FiltroPedidosAdmin = "todos" | "solicitacoes" | "cancelados";
