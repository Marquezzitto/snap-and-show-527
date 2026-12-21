import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { itensPedidoSchema } from "./andamento";
import {
  iniciarPagamentoMercadoPago,
  sincronizarPagamentoPedido,
} from "./pagamento.server";

const numeroPedido = z.string().regex(/^MK-[A-Z0-9]{6}$/);

export const iniciarPagamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        numero: numeroPedido,
        origem: z.string().url().max(300),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const requestHost = new URL(getRequest().url).hostname;
    return iniciarPagamentoMercadoPago({
      ...data,
      requestHost,
      userId: context.userId,
    });
  });

export const confirmarPagamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ numero: numeroPedido }).parse(d))
  .handler(async ({ data, context }) =>
    sincronizarPagamentoPedido(data.numero, context.userId),
  );

export const obterPedido = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ numero: numeroPedido }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: pedido, error } = await context.supabase
      .from("orders")
      .select(
        "numero, total, frete, frete_servico, payment_status, paid_at, created_at, cancellation_status, cancellation_reason, cancellation_requested_at, cancellation_decided_at, customer_hidden, fulfillment_status, fulfillment_note, customer_document, invoice_number, itens",
      )
      .eq("numero", data.numero)
      .eq("user_id", context.userId)
      .maybeSingle();

    if (error) throw new Error("Não foi possível consultar o pedido");
    if (!pedido) throw new Error("Pedido não encontrado");
    return { ...pedido, itens: itensPedidoSchema.parse(pedido.itens) };
  });
