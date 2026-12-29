import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PERCENTUAL_CUPOM, RESERVA_CUPOM_HORAS, expiraEmCupom, montarCodigoCupom, normalizarCodigoCupom, statusCupom } from "./cupom";

async function exigirAdmin(userId: string, supabase: SupabaseClient<Database>) {
  const { data: admin, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error || !admin) throw new Error("Acesso restrito à administração.");
}

function sorteio() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

export const criarCupom = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ instagram: z.string().trim().max(60).default("") }).parse(d))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.userId, context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const agora = new Date();
    for (let t = 0; t < 5; t++) {
      const codigo = montarCodigoCupom(data.instagram, sorteio());
      const { data: criado, error } = await supabaseAdmin
        .from("cupons")
        .insert({ codigo, percentual: PERCENTUAL_CUPOM, instagram: data.instagram, expira_em: expiraEmCupom(agora).toISOString(), criado_por: context.userId })
        .select("codigo, percentual, instagram, criado_em, expira_em")
        .single();
      if (!error && criado) return criado;
      if (error && !error.message.includes("duplicate")) throw new Error("Não foi possível criar o cupom.");
    }
    throw new Error("Não foi possível gerar um código único. Tente de novo.");
  });

export const listarCupons = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await exigirAdmin(context.userId, context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: cupons, error } = await supabaseAdmin
      .from("cupons")
      .select("codigo, percentual, instagram, criado_em, expira_em")
      .order("criado_em", { ascending: false })
      .limit(300);
    if (error) throw new Error("Não foi possível carregar os cupons.");
    const codigos = (cupons ?? []).map((c) => c.codigo);
    const { data: pedidos } = codigos.length
      ? await supabaseAdmin.from("orders").select("cupom_codigo, numero, paid_at, payment_status, created_at").in("cupom_codigo", codigos).neq("cancellation_status", "cancelled")
      : { data: [] };
    const reserva = new Date(Date.now() - RESERVA_CUPOM_HORAS * 3_600_000).toISOString();
    return (cupons ?? []).map((c) => {
      const uso = (pedidos ?? []).find((p) => p.cupom_codigo === c.codigo && (p.paid_at !== null || p.payment_status === "paid" || p.created_at > reserva));
      return { ...c, pedido: uso?.numero ?? null, status: statusCupom({ expira_em: c.expira_em, usado: Boolean(uso) }) };
    });
  });

export const editarCupom = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ codigoAtual: z.string().trim().min(1).max(40), instagram: z.string().trim().max(60), codigo: z.string().trim().max(40) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.userId, context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const atual = normalizarCodigoCupom(data.codigoAtual);
    const novo = normalizarCodigoCupom(data.codigo);
    if (!/^[A-Z0-9-]{4,24}$/.test(novo)) throw new Error("O cupom deve ter de 4 a 24 letras, números ou hífen.");
    if (novo !== atual) {
      const { count } = await supabaseAdmin.from("orders").select("numero", { count: "exact", head: true }).eq("cupom_codigo", atual);
      if (count) throw new Error("Este cupom já foi usado em um pedido, então o código não pode mudar. Você pode mudar só o nome.");
    }
    const { data: atualizado, error } = await supabaseAdmin
      .from("cupons")
      .update({ codigo: novo, instagram: data.instagram })
      .eq("codigo", atual)
      .select("codigo")
      .maybeSingle();
    if (error) throw new Error(error.message.includes("duplicate") ? "Já existe outro cupom com esse código." : "Não foi possível salvar.");
    if (!atualizado) throw new Error("Cupom não encontrado.");
    return atualizado;
  });
