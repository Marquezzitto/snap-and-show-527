import { PERCENTUAL_CUPOM, RESERVA_CUPOM_HORAS, cupomExpirado, normalizarCodigoCupom, temAparelho } from "./cupom";

type Admin = Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"];

export type CupomValido = { codigo: string; percentual: number; expiraEm: string };

/** Confere o cupom no servidor: existe, está no prazo, não foi usado e a compra tem um aparelho. */
export async function resolverCupom(admin: Admin, codigoDigitado: string, categorias: string[]): Promise<CupomValido> {
  const codigo = normalizarCodigoCupom(codigoDigitado);
  if (codigo.length < 4) throw new Error("Digite o código do cupom.");
  const { data: cupom, error } = await admin.from("cupons").select("codigo, percentual, expira_em").eq("codigo", codigo).maybeSingle();
  if (error) throw new Error("Não foi possível conferir o cupom. Tente novamente.");
  if (!cupom) throw new Error("Cupom não encontrado. Confira o código.");
  if (cupomExpirado(cupom.expira_em)) throw new Error("Este cupom expirou. Ele valia por 30 dias.");

  const reserva = new Date(Date.now() - RESERVA_CUPOM_HORAS * 3_600_000).toISOString();
  const { data: usos, error: erroUso } = await admin
    .from("orders")
    .select("numero, paid_at, created_at, payment_status, cancellation_status")
    .eq("cupom_codigo", codigo)
    .neq("cancellation_status", "cancelled");
  if (erroUso) throw new Error("Não foi possível conferir o cupom. Tente novamente.");
  const emUso = (usos ?? []).some((o) => o.paid_at !== null || o.payment_status === "paid" || o.created_at > reserva);
  if (emUso) throw new Error("Este cupom já foi utilizado.");

  if (!temAparelho(categorias)) throw new Error("O cupom vale para compras com pelo menos 1 smartwatch.");
  return { codigo: cupom.codigo, percentual: Number(cupom.percentual) || PERCENTUAL_CUPOM, expiraEm: cupom.expira_em };
}
