import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cancelamentoPodeSerSolicitado } from "./cancelamento";
import { enviarEmailLoja, esc } from "./email.server";
import { brl } from "./pricing";
import { etapasPedido, itensPedidoSchema } from "./andamento";

const numeroPedido = z.string().regex(/^MK-[A-Z0-9]{6}$/);
const clienteSchema = z.object({
  nome: z.string().default("Cliente"),
  email: z.string().default(""),
  telefone: z.string().default(""),
  endereco: z.string().default(""),
});

async function exigirAdmin(userId: string, supabase: SupabaseClient<Database>) {
  const { data: admin, error } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (error || !admin) throw new Error("Acesso restrito à administração.");
}

export const solicitarCancelamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({
      numero: numeroPedido,
      motivo: z.string().trim().min(5, "Explique o motivo em pelo menos 5 caracteres.").max(1000),
    }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { data: pedido, error } = await context.supabase
      .from("orders")
      .select("numero, total, cliente, payment_status, cancellation_status, customer_hidden")
      .eq("numero", data.numero)
      .eq("user_id", context.userId)
      .maybeSingle();

    if (error || !pedido) throw new Error("Pedido não encontrado.");
    if (!cancelamentoPodeSerSolicitado(pedido)) {
      throw new Error("Este pedido não pode receber uma nova solicitação de cancelamento.");
    }

    const { data: solicitado, error: erroSolicitacao } = await context.supabase.rpc(
      "request_order_cancellation",
      { _numero: data.numero, _motivo: data.motivo },
    );
    if (erroSolicitacao || !solicitado) {
      throw new Error("Não foi possível registrar a solicitação. Atualize o pedido e tente novamente.");
    }

    const cliente = clienteSchema.parse(pedido.cliente);
    const emailEnviado = await enviarEmailLoja(
      `Solicitação de cancelamento ${pedido.numero} - ${cliente.nome}`,
      `<h2>Solicitação de cancelamento</h2>
       <p>O cliente solicitou o cancelamento do pedido <b>${esc(pedido.numero)}</b>. O pedido ainda não está cancelado.</p>
       <p><b>Cliente:</b> ${esc(cliente.nome)}<br>
          <b>E-mail:</b> ${esc(cliente.email)}<br>
          <b>Telefone:</b> ${esc(cliente.telefone)}<br>
          <b>Total:</b> ${brl(Number(pedido.total))}<br>
          <b>Pagamento:</b> ${esc(pedido.payment_status)}</p>
       <p><b>Motivo:</b><br>${esc(data.motivo).replace(/\n/g, "<br>")}</p>
       <p><a href="https://marksimports.com.br/pedidos">Abrir Meus pedidos para aprovar ou recusar</a></p>
       ${pedido.payment_status === "paid" ? "<p><b>Atenção:</b> aprovar o cancelamento não faz o estorno. Depois de aprovar, devolva o pagamento pelo Mercado Pago.</p>" : ""}`,
      cliente.email || undefined,
    );

    return { ok: true, emailEnviado };
  });

export const listarPedidosAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({
      offset: z.number().int().min(0).max(100000).default(0),
      filtro: z.enum(["todos", "solicitacoes", "cancelados"]).default("todos"),
    }).parse(data),
  )
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.userId, context.supabase);
    let consulta = context.supabase
      .from("orders")
      .select("numero, created_at, subtotal, frete, frete_servico, total, payment_status, cliente, itens, fulfillment_status, fulfillment_note, customer_hidden, cancellation_status, cancellation_reason, cancellation_requested_at, cancellation_decided_at")
      .order("created_at", { ascending: false })
      .order("numero", { ascending: false })
      .range(data.offset, data.offset + 29);

    if (data.filtro === "solicitacoes") consulta = consulta.eq("cancellation_status", "requested");
    if (data.filtro === "cancelados") consulta = consulta.eq("cancellation_status", "cancelled");

    const { data: pedidos, error } = await consulta;
    if (error) throw new Error("Não foi possível carregar os pedidos dos clientes.");
    return (pedidos ?? []).map((pedido) => ({
      ...pedido,
      cliente: clienteSchema.parse(pedido.cliente),
      itens: itensPedidoSchema.parse(pedido.itens),
    }));
  });

export const resolverCancelamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({
      numero: numeroPedido,
      decisao: z.enum(["approve", "reject"]),
    }).parse(data),
  )
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.userId, context.supabase);
    const { data: resultado, error } = await context.supabase.rpc(
      "resolve_order_cancellation",
      { _numero: data.numero, _decisao: data.decisao },
    );
    if (error) throw new Error("Não foi possível salvar a decisão. Tente novamente.");
    if (resultado === "not_requested") {
      throw new Error("Esta solicitação já foi atendida. Atualize a lista.");
    }
    return { status: resultado };
  });

export const atualizarAndamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ numero: numeroPedido, status: z.enum(etapasPedido), observacao: z.string().trim().max(1000) }).parse(data))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.userId, context.supabase);
    const { data: salvo, error } = await context.supabase.rpc("update_order_fulfillment", { _numero: data.numero, _status: data.status, _note: data.observacao });
    if (error || !salvo) throw new Error("Não foi possível atualizar. Confira se o pedido está pago, ativo e se a etapa corresponde à entrega.");
    return { ok: true };
  });

export const cancelarPedidoAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ numero: numeroPedido, motivo: z.string().trim().min(5).max(1000) }).parse(data))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.userId, context.supabase);
    const { data: status, error } = await context.supabase.rpc("admin_cancel_order", { _numero: data.numero, _reason: data.motivo });
    if (error) throw new Error("Não foi possível cancelar este pedido. Atualize a lista e tente novamente.");
    return { status };
  });

export const obterPedidoAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ numero: numeroPedido }).parse(data))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.userId, context.supabase);
    const { data: pedido, error } = await context.supabase
      .from("orders")
      .select("numero, created_at, subtotal, frete, frete_servico, total, payment_status, paid_at, mp_payment_id, email_enviado, cliente, itens, fulfillment_status, fulfillment_note, customer_hidden, cancellation_status, cancellation_reason, cancellation_requested_at, cancellation_decided_at, cancellation_stock_restored_at")
      .eq("numero", data.numero)
      .maybeSingle();
    if (error) throw new Error("Não foi possível carregar o pedido.");
    if (!pedido) throw new Error("Pedido não encontrado.");
    return {
      ...pedido,
      cliente: clienteSchema.parse(pedido.cliente),
      itens: itensPedidoSchema.parse(pedido.itens),
    };
  });
