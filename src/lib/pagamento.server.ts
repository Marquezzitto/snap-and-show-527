import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { enviarEmailLoja, esc } from "./email.server";
import {
  MercadoPagoError,
  mercadoPago,
} from "./mercadopago.server";
import {
  origemRetornoSegura,
  valorPagamentoConfere,
} from "./pagamento";
import { brl } from "./pricing";

const PEDIDO_CAMPOS =
  "id, numero, user_id, cliente, itens, subtotal, frete, frete_servico, total, payment_status, mp_preference_id, mp_payment_id, paid_at, cancellation_status";

const linhaSchema = z.object({
  nome: z.string(),
  cor: z.string().default(""),
  tam: z.string().default(""),
  qtd: z.number().int().positive(),
  unit: z.number().positive(),
});

const preferenciaSchema = z.object({
  id: z.string(),
  init_point: z.string().url(),
});

const pagamentoSchema = z.object({
  id: z.number(),
  status: z.string(),
  external_reference: z.string().nullish(),
  currency_id: z.string(),
  transaction_amount: z.number(),
  transaction_details: z
    .object({ total_paid_amount: z.number().nullish() })
    .nullish(),
});

function hostDeNotificacao(requestHost: string): string {
  const hostname = requestHost.toLowerCase();
  const primeiro = hostname.split(".")[0] ?? "";
  const suffixoConhecido =
    hostname.endsWith(".lovable.app") ||
    hostname.endsWith(".gpt-eng.com") ||
    hostname.endsWith(".gptengineer.run");
  const previewEstatico =
    suffixoConhecido &&
    /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(primeiro);
  const previewLocal =
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "project--f20210aa-bc2c-4ea8-b181-b3423aef3cab-dev.lovable.app";

  return previewLocal || previewEstatico
    ? "https://project--f20210aa-bc2c-4ea8-b181-b3423aef3cab-dev.lovable.app"
    : "https://project--f20210aa-bc2c-4ea8-b181-b3423aef3cab.lovable.app";
}

export async function iniciarPagamentoMercadoPago({
  numero,
  origem,
  requestHost,
  userId,
}: {
  numero: string;
  origem: string;
  requestHost: string;
  userId: string;
}) {
  const { data: pedido, error } = await supabaseAdmin
    .from("orders")
    .select(PEDIDO_CAMPOS)
    .eq("numero", numero)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw new Error("Não foi possível consultar o pedido");
  if (!pedido) throw new Error("Pedido não encontrado");
  if (["requested", "cancelled"].includes(pedido.cancellation_status)) {
    throw new Error(pedido.cancellation_status === "cancelled"
      ? "Este pedido está cancelado"
      : "O pagamento está pausado enquanto o cancelamento é analisado");
  }
  if (pedido.payment_status === "paid") throw new Error("Este pedido já está pago");
  if (!["not_requested", "pending"].includes(pedido.payment_status)) {
    throw new Error("Este pedido não está disponível para pagamento");
  }
  if (pedido.frete === null) {
    throw new Error("O frete precisa ser definido antes do pagamento on-line");
  }

  const linhas = z.array(linhaSchema).min(1).parse(pedido.itens);
  const items = linhas.map((linha) => ({
    title: [linha.nome, linha.cor, linha.tam].filter(Boolean).join(" — ").slice(0, 250),
    quantity: linha.qtd,
    unit_price: Number(linha.unit.toFixed(2)),
    currency_id: "BRL",
  }));

  if (Number(pedido.frete) > 0) {
    items.push({
      title: `Entrega — ${pedido.frete_servico ?? "Frete"}`.slice(0, 250),
      quantity: 1,
      unit_price: Number(Number(pedido.frete).toFixed(2)),
      currency_id: "BRL",
    });
  }

  const retorno = origemRetornoSegura(origem);
  const backUrl = `${retorno}/pedido/${pedido.numero}`;

  let preferencia: z.infer<typeof preferenciaSchema>;
  try {
    const resposta = await mercadoPago<unknown>("checkout/preferences", {
      method: "POST",
      body: {
        items,
        external_reference: pedido.numero,
        notification_url: `${hostDeNotificacao(requestHost)}/api/public/mercadopago-webhook`,
        back_urls: {
          success: backUrl,
          pending: backUrl,
          failure: backUrl,
        },
        auto_return: "approved",
      },
    });
    preferencia = preferenciaSchema.parse(resposta);
  } catch (erro) {
    if (erro instanceof MercadoPagoError) {
      throw new Error("O Mercado Pago não conseguiu abrir o checkout. Tente novamente.");
    }
    throw erro;
  }

  const { error: erroAtualizacao } = await supabaseAdmin
    .from("orders")
    .update({
      payment_status: "pending",
      mp_preference_id: preferencia.id,
    })
    .eq("id", pedido.id)
    .in("payment_status", ["not_requested", "pending"]);

  if (erroAtualizacao) {
    throw new Error("Não foi possível vincular o pagamento ao pedido");
  }

  return { initPoint: preferencia.init_point };
}

export async function confirmarPagamentoMercadoPago(paymentId: string) {
  let pagamento: z.infer<typeof pagamentoSchema>;
  try {
    pagamento = pagamentoSchema.parse(
      await mercadoPago<unknown>(`v1/payments/${paymentId}`),
    );
  } catch (erro) {
    if (erro instanceof MercadoPagoError && erro.status === 404) {
      return { status: "unknown" };
    }
    throw erro;
  }

  const numero = pagamento.external_reference;
  if (!numero) return { status: "ignored" };

  const { data: pedido, error } = await supabaseAdmin
    .from("orders")
    .select(PEDIDO_CAMPOS)
    .eq("numero", numero)
    .maybeSingle();

  if (error) throw new Error("Não foi possível consultar o pedido do pagamento");
  if (!pedido) return { status: "ignored" };

  if (pagamento.status === "approved") {
    const totalPago =
      Number(pedido.frete) > 0
        ? pagamento.transaction_details?.total_paid_amount ??
          pagamento.transaction_amount
        : pagamento.transaction_amount;

    if (
      !valorPagamentoConfere(
        Number(pedido.total),
        Number(totalPago),
        pagamento.currency_id,
      )
    ) {
      console.error(`[Mercado Pago] Valor ou moeda divergente no pedido ${numero}`);
      return { status: "ignored" };
    }

    const { data: confirmado, error: erroConfirmacao } = await supabaseAdmin
      .from("orders")
      .update({
        payment_status: "paid",
        mp_payment_id: String(pagamento.id),
        paid_at: new Date().toISOString(),
      })
      .eq("numero", numero)
      .eq("payment_status", "pending")
      .select("numero, total, cliente")
      .maybeSingle();

    if (erroConfirmacao) throw new Error("Não foi possível confirmar o pagamento");

    if (confirmado) {
      const cliente = z
        .object({ nome: z.string().default("") })
        .passthrough()
        .parse(confirmado.cliente);
      await enviarEmailLoja(
        `Pagamento aprovado ${confirmado.numero} - ${cliente.nome}`,
        `<h2>Pagamento aprovado</h2><p>O pedido <b>${esc(confirmado.numero)}</b> foi pago pelo Mercado Pago.</p><p><b>Total:</b> ${brl(Number(confirmado.total))}</p>`,
      );
    }

    return { status: "paid" };
  }

  if (
    ["refunded", "charged_back"].includes(pagamento.status) &&
    pedido.mp_payment_id === String(pagamento.id)
  ) {
    const { error: erroReversao } = await supabaseAdmin
      .from("orders")
      .update({ payment_status: pagamento.status })
      .eq("numero", numero)
      .eq("mp_payment_id", String(pagamento.id))
      .eq("payment_status", "paid");

    if (erroReversao) throw new Error("Não foi possível atualizar a reversão");
  }

  return { status: pagamento.status };
}

export async function sincronizarPagamentoPedido(
  numero: string,
  userId: string,
) {
  const { data: pedido, error } = await supabaseAdmin
    .from("orders")
    .select("numero, payment_status")
    .eq("numero", numero)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw new Error("Não foi possível consultar o pagamento");
  if (!pedido) throw new Error("Pedido não encontrado");
  if (pedido.payment_status !== "pending") {
    return { status: pedido.payment_status };
  }

  const busca = await mercadoPago<{
    results?: { id: number; status: string }[];
  }>(
    `v1/payments/search?external_reference=${encodeURIComponent(numero)}&sort=date_created&criteria=desc&limit=50`,
  );

  for (const resultado of busca.results ?? []) {
    if (resultado.status !== "approved") continue;
    const confirmacao = await confirmarPagamentoMercadoPago(String(resultado.id));
    if (confirmacao.status === "paid") return confirmacao;
  }

  return { status: "pending" };
}
