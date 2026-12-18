import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { pedidoPodeSerExcluido } from "./pedido-acoes";

export interface PedidoResumo {
  numero: string;
  total: number;
  created_at: string;
  frete: number | null;
  frete_servico: string | null;
  payment_status: string;
  paid_at: string | null;
  mp_payment_id: string | null;
  customer_hidden: boolean;
  cancellation_status: string;
  cancellation_requested_at: string | null;
  fulfillment_status: string;
  fulfillment_note: string;
}

export const rotulosStatusPedido: Record<string, string> = {
  not_requested: "Aguardando pagamento",
  pending: "Pagamento pendente",
  paid: "Pagamento aprovado",
  refunded: "Pagamento estornado",
  charged_back: "Pagamento contestado",
};

export function pedidosQueryOptions(userId: string) {
  return queryOptions({
    queryKey: ["meus-pedidos", userId],
    queryFn: async (): Promise<PedidoResumo[]> => {
      const { data, error } = await supabase
        .from("orders")
        .select(
          "numero, total, created_at, frete, frete_servico, payment_status, paid_at, mp_payment_id, customer_hidden, cancellation_status, cancellation_requested_at, fulfillment_status, fulfillment_note",
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .order("numero", { ascending: false });

      if (error) {
        throw new Error("Não foi possível carregar seus pedidos.");
      }

      return (data ?? []).filter((pedido) => !pedido.customer_hidden || !pedidoPodeSerExcluido(pedido));
    },
  });
}
