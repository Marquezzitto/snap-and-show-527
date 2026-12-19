import { z } from "zod";
import { SERVICO_RETIRADA } from "./entrega";

export const etapasPedido = ["received", "approved", "preparing", "sent", "in_transit", "ready_pickup", "delivered"] as const;
export type EtapaPedido = typeof etapasPedido[number];
export const rotulosAndamento: Record<EtapaPedido, string> = {
  received: "Pedido recebido", approved: "Pedido aprovado", preparing: "Em separação",
  sent: "Enviado", in_transit: "Em rota", ready_pickup: "Pronto para retirada", delivered: "Concluído",
};
export function podeEditarAndamento(pedido: { payment_status: string; cancellation_status: string; customer_hidden: boolean }) {
  return pedido.payment_status === "paid" && !pedido.customer_hidden && !["requested", "cancelled"].includes(pedido.cancellation_status);
}
export function etapasParaEntrega(servico: string | null) {
  return etapasPedido.filter((etapa) => servico === SERVICO_RETIRADA
    ? etapa !== "sent" && etapa !== "in_transit"
    : etapa !== "ready_pickup");
}
export function rotuloAndamento(status: string) {
  return rotulosAndamento[etapasPedido.find((etapa) => etapa === status) ?? "received"];
}
export const itensPedidoSchema = z.array(z.object({
  nome: z.string(), codigo: z.string().default(""), cor: z.string().default(""),
  tam: z.string().default(""), qtd: z.number(), unit: z.number(), total: z.number(),
}));
export type ItemPedido = z.infer<typeof itensPedidoSchema>[number];
