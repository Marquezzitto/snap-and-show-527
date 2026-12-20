import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { pedidoPodeSerExcluido, itensParaRepetir } from "./pedido-acoes";

const input = (data: unknown) => z.object({ numero: z.string().regex(/^MK-[A-Z0-9]{6}$/) }).parse(data);

export const excluirPedido = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(input)
  .handler(async ({ data, context }) => {
    const { data: pedido, error } = await context.supabase.from("orders")
      .select("payment_status, paid_at, mp_payment_id, cancellation_status")
      .eq("numero", data.numero).eq("user_id", context.userId).maybeSingle();
    if (error || !pedido) throw new Error("Pedido não encontrado.");
    if (!pedidoPodeSerExcluido(pedido)) throw new Error("Pedidos com pagamento confirmado não podem ser excluídos.");
    if (pedido.payment_status === "pending") {
      const { sincronizarPagamentoPedido } = await import("./pagamento.server");
      await sincronizarPagamentoPedido(data.numero, context.userId);
    }
    const resultado = await context.supabase.rpc("hide_unpaid_order", { _numero: data.numero });
    if (resultado.error) throw new Error("Não foi possível excluir o pedido. Tente novamente.");
    if (!resultado.data) throw new Error("O pedido não pode ser excluído. Atualize a lista para conferir o pagamento.");
    return { ok: true };
  });

export const repetirPedido = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(input)
  .handler(async ({ data, context }) => {
    const { data: pedido, error } = await context.supabase.from("orders")
      .select("itens").eq("numero", data.numero).eq("user_id", context.userId).maybeSingle();
    if (error || !pedido) throw new Error("Pedido não encontrado.");
    const { produtos } = await import("@/data/products");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { precoComPromocao } = await import("./promocoes");
    const [ajustes, estoque, promos] = await Promise.all([
      supabaseAdmin.from("product_overrides").select("product_id, preco_vista, visivel"),
      context.supabase.rpc("public_stock"),
      supabaseAdmin.from("promocoes").select("product_id, preco_original, preco_promocional, ends_at"),
    ]);
    if (ajustes.error || estoque.error) throw new Error("Não foi possível conferir preços e estoque. Tente novamente.");
    const atuais = produtos.filter((p) => !ajustes.data.some((a) => a.product_id === p.id && !a.visivel))
      .map((p) => ({ ...p, precoVista: precoComPromocao(Number(ajustes.data.find((a) => a.product_id === p.id)?.preco_vista ?? p.precoVista), promos.data?.find((r) => r.product_id === p.id)) }));
    return { itens: itensParaRepetir(pedido.itens, atuais, Object.fromEntries(estoque.data.map((e) => [e.codigo, e.quantidade]))) };
  });
