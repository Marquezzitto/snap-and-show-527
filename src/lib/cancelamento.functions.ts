import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cancelamentoPodeSerSolicitado } from "./cancelamento";
import { enviarEmailCliente, enviarEmailLoja, esc } from "./email.server";
import { brl } from "./pricing";
import { etapasPedido, itensPedidoSchema } from "./andamento";
import { adminPodeExcluirPedido, pedidoPrecisaDevolverEstoque } from "./pedido-acoes";
import { documentoFiscalValido, formatarDocumentoFiscal, normalizarDocumentoFiscal } from "./documento-fiscal";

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
      .select("numero, created_at, subtotal, frete, frete_servico, total, payment_status, cliente, invoice_number, itens, fulfillment_status, fulfillment_note, customer_hidden, cancellation_status, cancellation_reason, cancellation_requested_at, cancellation_decided_at, paid_at, mp_payment_id")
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

async function enviarNotaFiscalPorEmail(
  supabase: SupabaseClient<Database>,
  numero: string,
  numeroNota: string,
  documento: string,
  clienteJson: unknown,
) {
  const cliente = clienteSchema.parse(clienteJson);
  if (!cliente.email) throw new Error("O cliente não tem um e-mail cadastrado.");
  const enviado = await enviarEmailCliente(
    cliente.email,
    `Nota fiscal do pedido ${numero} - Marks Imports`,
    `<h2>Nota fiscal disponível</h2>
     <p>Olá, ${esc(cliente.nome)}! A nota fiscal do pedido <b>${esc(numero)}</b> já foi emitida.</p>
     <p><b>Número da nota fiscal:</b> ${esc(numeroNota)}<br>
        <b>CPF/CNPJ:</b> ${esc(formatarDocumentoFiscal(documento))}</p>
     <p>Você também pode consultar esses dados na página do seu pedido:<br>
        <a href="https://marksimports.com.br/pedido/${encodeURIComponent(numero)}">Ver pedido ${esc(numero)}</a></p>`,
  );
  if (!enviado) return { emailEnviado: false, registroEmailAtualizado: false };
  const { data: registrado, error } = await supabase.rpc("admin_mark_order_invoice_emailed", {
    _numero: numero,
    _invoice_number: numeroNota,
  });
  return { emailEnviado: true, registroEmailAtualizado: !error && registrado };
}

export const salvarNotaFiscalPedido = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({
      numero: numeroPedido,
      documento: z.string().trim().min(11).max(14).refine(documentoFiscalValido, "Informe um CPF ou CNPJ válido."),
      numeroNota: z.string().trim().min(1).max(80),
    }).parse(data),
  )
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.userId, context.supabase);
    const documento = normalizarDocumentoFiscal(data.documento);
    const numeroNota = data.numeroNota.trim();
    const { data: pedido, error: erroPedido } = await context.supabase
      .from("orders")
      .select("numero, cliente, customer_document, invoice_number, invoice_email_sent_at")
      .eq("numero", data.numero)
      .maybeSingle();
    if (erroPedido) throw new Error("Não foi possível consultar os dados do pedido.");
    if (!pedido) throw new Error("Pedido não encontrado.");
    const cliente = clienteSchema.parse(pedido.cliente);
    if (!cliente.email) throw new Error("O cliente não tem um e-mail cadastrado.");
    const { data: salvo, error } = await context.supabase.rpc("admin_set_order_invoice", {
      _numero: data.numero,
      _customer_document: documento,
      _invoice_number: numeroNota,
    });
    if (error || !salvo) throw new Error("Não foi possível salvar os dados da nota fiscal.");
    const { data: atualizado, error: erroAtualizado } = await context.supabase
      .from("orders")
      .select("cliente, customer_document, invoice_number, invoice_email_sent_at")
      .eq("numero", data.numero)
      .maybeSingle();
    if (erroAtualizado) throw new Error("A nota foi salva, mas não foi possível confirmar os dados do pedido.");
    if (!atualizado || atualizado.customer_document !== documento || atualizado.invoice_number !== numeroNota) {
      throw new Error("Os dados da nota foram alterados por outra atualização. Confira o pedido antes de continuar.");
    }
    if (atualizado.invoice_email_sent_at !== null) {
      return { emailEnviado: true, registroEmailAtualizado: true, jaEnviado: true };
    }

    const resultado = await enviarNotaFiscalPorEmail(
      context.supabase,
      data.numero,
      numeroNota,
      documento,
      atualizado.cliente,
    );
    return { ...resultado, jaEnviado: false };
  });

export const reenviarNotaFiscalPedido = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ numero: numeroPedido }).parse(data))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.userId, context.supabase);
    const { data: pedido, error } = await context.supabase
      .from("orders")
      .select("numero, cliente, customer_document, invoice_number")
      .eq("numero", data.numero)
      .maybeSingle();
    if (error) throw new Error("Não foi possível consultar os dados do pedido.");
    if (!pedido?.invoice_number || !documentoFiscalValido(pedido.customer_document)) {
      throw new Error("Salve primeiro um CPF/CNPJ válido e o número da nota fiscal.");
    }
    return enviarNotaFiscalPorEmail(
      context.supabase,
      data.numero,
      pedido.invoice_number,
      pedido.customer_document,
      pedido.cliente,
    );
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
      .select("numero, created_at, subtotal, cupom_codigo, desconto, frete, frete_servico, total, payment_status, paid_at, mp_payment_id, email_enviado, cliente, customer_document, invoice_number, invoice_email_sent_at, itens, fulfillment_status, fulfillment_note, customer_hidden, cancellation_status, cancellation_reason, cancellation_requested_at, cancellation_decided_at, cancellation_stock_restored_at")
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

export const excluirPedidoAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ numero: numeroPedido }).parse(data))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.userId, context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    async function lerPedido() {
      const { data: pedido, error } = await supabaseAdmin
        .from("orders")
        .select("user_id, payment_status, paid_at, mp_payment_id, cancellation_status, customer_hidden")
        .eq("numero", data.numero)
        .maybeSingle();
      if (error) throw new Error("Não foi possível consultar o pedido.");
      if (!pedido) throw new Error("Pedido não encontrado.");
      return pedido;
    }

    let pedido = await lerPedido();

    // Pagamento pendente: confere antes no Mercado Pago, para não apagar um pedido que já foi pago.
    if (pedido.payment_status === "pending") {
      try {
        const { sincronizarPagamentoPedido } = await import("./pagamento.server");
        await sincronizarPagamentoPedido(data.numero, pedido.user_id);
      } catch {
        throw new Error("Não foi possível conferir o pagamento no Mercado Pago. O pedido não foi excluído; tente novamente.");
      }
      pedido = await lerPedido();
      if (!["pending", "not_requested"].includes(pedido.payment_status)) {
        throw new Error("O pagamento deste pedido foi confirmado agora. Confira no Mercado Pago antes de excluir.");
      }
    }

    const regra = adminPodeExcluirPedido(pedido);
    if (!regra.permitido) throw new Error(regra.motivo);

    // Estoque ainda reservado: devolve uma única vez pela mesma função do cancelamento.
    if (pedidoPrecisaDevolverEstoque(pedido)) {
      const { error } = await context.supabase.rpc("admin_cancel_order", {
        _numero: data.numero,
        _reason: "Pedido excluído pelo administrador",
      });
      if (error) throw new Error("Não foi possível devolver o estoque. O pedido não foi excluído.");
    }

    // As condições repetidas protegem contra um pagamento confirmado entre a conferência e a exclusão.
    const exclusao = supabaseAdmin
      .from("orders")
      .delete()
      .eq("numero", data.numero)
      .is("paid_at", null)
      .is("mp_payment_id", null)
      .in("payment_status", ["not_requested", "pending"]);
    const { data: apagados, error: erroExclusao } = await exclusao.select("numero");
    if (erroExclusao) throw new Error("Não foi possível excluir o pedido. Atualize a lista e tente novamente.");
    if (!apagados?.length) throw new Error("O pedido mudou durante a exclusão (possível pagamento). Atualize e confira.");
    return { ok: true };
  });

export const estornarPedidoAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ numero: numeroPedido }).parse(data))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.userId, context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { mercadoPago, MercadoPagoError } = await import("./mercadopago.server");

    const { data: pedido, error } = await supabaseAdmin
      .from("orders")
      .select("numero, payment_status, mp_payment_id, cancellation_status")
      .eq("numero", data.numero)
      .maybeSingle();
    if (error) throw new Error("Não foi possível consultar o pedido.");
    if (!pedido) throw new Error("Pedido não encontrado.");
    if (pedido.cancellation_status !== "cancelled") {
      throw new Error("Aprove o cancelamento do pedido antes de estornar.");
    }
    if (pedido.payment_status === "refunded") throw new Error("Este pagamento já foi estornado.");
    if (pedido.payment_status !== "paid" || !pedido.mp_payment_id) {
      throw new Error("Este pedido não tem pagamento confirmado para estornar.");
    }

    try {
      // Sem valor no corpo = estorno total. A chave evita estornar duas vezes se o botão for clicado de novo.
      await mercadoPago(`v1/payments/${encodeURIComponent(pedido.mp_payment_id)}/refunds`, {
        method: "POST",
        body: {},
        idempotencyKey: `estorno-${pedido.numero}`,
      });
    } catch (erro) {
      if (erro instanceof MercadoPagoError) {
        throw new Error(
          `O Mercado Pago não fez o estorno (erro ${erro.status}). Confira se há saldo na conta ou faça pelo app. O pedido não foi alterado.`,
        );
      }
      throw new Error("Não foi possível falar com o Mercado Pago. Nada foi estornado; tente novamente.");
    }

    await supabaseAdmin
      .from("orders")
      .update({ payment_status: "refunded" })
      .eq("numero", pedido.numero)
      .eq("mp_payment_id", pedido.mp_payment_id)
      .eq("payment_status", "paid");

    return { ok: true };
  });
