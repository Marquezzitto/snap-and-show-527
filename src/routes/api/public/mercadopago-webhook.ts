import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { confirmarPagamentoMercadoPago } from "@/lib/pagamento.server";

const notificacaoSchema = z.object({
  type: z.string().optional(),
  topic: z.string().optional(),
  data: z.object({ id: z.string().optional() }).optional(),
  id: z.string().optional(),
});

export const Route = createFileRoute("/api/public/mercadopago-webhook")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async () => Response.json({ ok: true }),
      POST: async ({ request }) => {
        const url = new URL(request.url);
        const entrada = notificacaoSchema.safeParse({
          type: url.searchParams.get("type") ?? undefined,
          topic: url.searchParams.get("topic") ?? undefined,
          id: url.searchParams.get("id") ?? undefined,
          data: url.searchParams.has("data.id")
            ? { id: url.searchParams.get("data.id") ?? undefined }
            : undefined,
        });

        if (!entrada.success) return Response.json({ received: true });

        const paymentId =
          entrada.data.type === "payment"
            ? entrada.data.data?.id
            : entrada.data.topic === "payment"
              ? entrada.data.id
              : undefined;

        // A notificação não é assinada: apenas números podem entrar na consulta.
        if (!paymentId || !/^\d+$/.test(paymentId)) {
          return Response.json({ received: true });
        }

        try {
          await confirmarPagamentoMercadoPago(paymentId);
          return Response.json({ received: true });
        } catch (error) {
          console.error("[Mercado Pago] Falha ao processar notificação", error);
          return Response.json({ received: false }, { status: 500 });
        }
      },
    },
  },
});
