import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { SiteHeader } from "@/components/site/SiteHeader";
import { WHATSAPP } from "@/components/site/WhatsAppBubble";
import { Button } from "@/components/ui/button";
import {
  confirmarPagamento,
  iniciarPagamento,
  obterPedido,
} from "@/lib/pagamento.functions";
import { pagamentoPodeSerIniciado } from "@/lib/pagamento";
import { ENDERECO_RETIRADA, SERVICO_RETIRADA, ORIENTACAO_RETIRADA } from "@/lib/entrega";
import { brl } from "@/lib/pricing";

export const Route = createFileRoute("/_authenticated/pedido/$numero")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Pedido recebido — Marks Imports" },
    { name: "description", content: "Consulte o número do seu pedido Marks Imports." },
    { property: "og:title", content: "Pedido recebido — Marks Imports" },
    { property: "og:description", content: "Consulte o número do seu pedido Marks Imports." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: Confirmacao,
});

function Confirmacao() {
  const { numero } = Route.useParams();
  const obter = useServerFn(obterPedido);
  const iniciar = useServerFn(iniciarPagamento);
  const confirmar = useServerFn(confirmarPagamento);
  const [pedido, setPedido] = useState<{
    total: number;
    frete: number | null;
    frete_servico: string | null;
    payment_status: string;
  } | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [pagando, setPagando] = useState(false);
  const [sincronizando, setSincronizando] = useState(false);

  useEffect(() => {
    let ativa = true;

    async function carregarPedido() {
      setCarregando(true);
      try {
        let atual = await obter({ data: { numero } });
        const voltouDoMercadoPago = [
          "payment_id",
          "collection_id",
          "collection_status",
          "status",
        ].some((parametro) =>
          new URLSearchParams(window.location.search).has(parametro),
        );

        if (voltouDoMercadoPago && atual.payment_status === "pending") {
          try {
            await confirmar({ data: { numero } });
            atual = await obter({ data: { numero } });
          } catch {
            if (ativa) {
              toast.warning(
                "Não foi possível atualizar o pagamento agora. Atualize o status mais tarde.",
              );
            }
          }
        }

        if (ativa) setPedido(atual);
      } catch {
        if (ativa) {
          toast.error("Não foi possível carregar o pedido. Atualize a página.");
        }
      } finally {
        if (ativa) setCarregando(false);
      }
    }

    void carregarPedido();
    return () => {
      ativa = false;
    };
  }, [numero, obter, confirmar]);

  async function pagar() {
    setPagando(true);
    try {
      const { initPoint } = await iniciar({
        data: { numero, origem: window.location.origin },
      });
      window.location.assign(initPoint);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível abrir o checkout do Mercado Pago.",
      );
      setPagando(false);
    }
  }

  async function atualizarStatus() {
    setSincronizando(true);
    try {
      await confirmar({ data: { numero } });
      setPedido(await obter({ data: { numero } }));
    } catch {
      toast.error("Não foi possível atualizar o pagamento. Tente novamente.");
    } finally {
      setSincronizando(false);
    }
  }

  const rotulosPagamento: Record<string, string> = {
    not_requested: "Aguardando pagamento",
    pending: "Pagamento pendente",
    paid: "Pagamento aprovado",
    refunded: "Pagamento estornado",
    charged_back: "Pagamento contestado",
  };
  const statusPagamento =
    rotulosPagamento[pedido?.payment_status ?? ""] ??
    "Status de pagamento indisponível";

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-lg px-5 py-20 text-center">
        <CheckCircle2 className="mx-auto h-14 w-14 text-accent" />
        <h1 className="mt-4 text-3xl font-black text-foreground">Pedido recebido!</h1>
        <p className="mt-3 text-sm text-muted-foreground">Número do seu pedido:</p>
        <p className="mt-1 break-all text-2xl font-black text-accent">{numero}</p>
        <p className="mt-4 text-sm text-muted-foreground">Este é o mesmo número enviado à loja por e-mail. Se você não receber uma resposta por e-mail, informe este número ao chamar no WhatsApp para acompanharmos seu pedido.</p>
        <section className="mt-6 rounded-2xl border border-border bg-card p-5 text-left">
          {carregando ? (
            <p className="text-sm text-muted-foreground">Consultando pagamento...</p>
          ) : pedido ? (
            <>
              <div className="flex justify-between gap-4 text-sm">
                <span className="text-muted-foreground">Pagamento</span>
                <span className="font-semibold text-foreground">{statusPagamento}</span>
              </div>
              <div className="mt-2 flex justify-between gap-4 text-sm">
                <span className="text-muted-foreground">Total do pedido</span>
                <span className="font-semibold text-foreground">{brl(pedido.total)}</span>
              </div>
              {pedido.frete_servico === SERVICO_RETIRADA && (
                <div className="mt-4 border-t border-border pt-4 text-sm">
                  <p className="font-semibold text-foreground">Retirada no local — sem frete</p>
                  <p className="mt-1 text-muted-foreground">{ENDERECO_RETIRADA}</p>
                  <p className="mt-1 text-muted-foreground">{ORIENTACAO_RETIRADA}</p>
                </div>
              )}
              {pagamentoPodeSerIniciado(pedido.payment_status, pedido.frete) ? (
                <Button
                  disabled={pagando}
                  onClick={pagar}
                  className="mt-4 w-full"
                >
                  {pagando ? "Abrindo checkout..." : "Pagar com Mercado Pago"}
                </Button>
              ) : pedido.payment_status !== "paid" && pedido.frete === null ? (
                <p className="mt-4 text-xs text-muted-foreground">
                  O pagamento ficará disponível depois que a loja definir o frete.
                </p>
              ) : null}
              {pedido.payment_status === "pending" && (
                <Button
                  variant="outline"
                  disabled={sincronizando}
                  onClick={atualizarStatus}
                  className="mt-3 w-full"
                >
                  {sincronizando ? "Atualizando..." : "Atualizar status do pagamento"}
                </Button>
              )}
            </>
          ) : null}
        </section>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild className="bg-whatsapp text-whatsapp-foreground hover:bg-whatsapp/90">
            <a href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Olá! Fiz o pedido ${numero} pelo site da Marks Imports e gostaria de acompanhá-lo.`)}`} target="_blank" rel="noopener noreferrer">Enviar número pelo WhatsApp</a>
          </Button>
          <Link to="/" className="rounded-xl border border-border px-5 py-2.5 text-sm text-foreground">Continuar comprando</Link>
        </div>
      </main>
    </div>
  );
}
