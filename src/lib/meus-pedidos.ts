import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface PedidoResumo {
  numero: string;
  total: number;
  created_at: string;
  frete: number | null;
  frete_servico: string | null;
  payment_status: string;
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
          "numero, total, created_at, frete, frete_servico, payment_status",
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .order("numero", { ascending: false });

      if (error) {
        throw new Error("Não foi possível carregar seus pedidos.");
      }

      return data ?? [];
    },
  });
}
