import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, XCircle } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { SiteHeader } from "@/components/site/SiteHeader";
import { WHATSAPP } from "@/components/site/WhatsAppBubble";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  confirmarPagamento,
  iniciarPagamento,
  obterPedido,
} from "@/lib/pagamento.functions";
import { solicitarCancelamento } from "@/lib/cancelamento.functions";
import {
  cancelamentoBloqueiaPagamento,
  cancelamentoPodeSerSolicitado,
  rotulosCancelamento,
} from "@/lib/cancelamento";
import { pagamentoPodeSerIniciado } from "@/lib/pagamento";
import { ENDERECO_RETIRADA, SERVICO_RETIRADA, ORIENTACAO_RETIRADA } from "@/lib/entrega";
import { brl } from "@/lib/pricing";
import { formatarDocumentoFiscal } from "@/lib/documento-fiscal";
import { rotuloAndamento, type ItemPedido } from "@/lib/andamento";
import { OrderItems } from "@/components/site/OrderItems";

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

type PedidoDetalhe = {
  total: number;
  frete: number | null;
  frete_servico: string | null;
  payment_status: string;
  cancellation_status: string;
  cancellation_reason: string | null;
  cancellation_requested_at: string | null;
  cancellation_decided_at: string | null;
  customer_hidden: boolean;
  fulfillment_status: string;
  fulfillment_note: string;
  customer_document: string;
  invoice_number: string | null;
  itens: ItemPedido[];
};

function Confirmacao() {
  const { numero } = Route.useParams();
  const obter = useServerFn(obterPedido);
  const iniciar = useServerFn(iniciarPagamento);
  const confirmar = useServerFn(confirmarPagamento);
  const solicitar = useServerFn(solicitarCancelamento);
  const queryClient = useQueryClient();
  const [pedido, setPedido] = useState<PedidoDetalhe | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [pagando, setPagando] = useState(false);
  const [sincronizando, setSincronizando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [dialogoAberto, setDialogoAberto] = useState(false);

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

  const solicitacao = useMutation({
    mutationFn: solicitar,
    onSuccess: async ({ emailEnviado }) => {
      setPedido(await obter({ data: { numero } }));
      await queryClient.invalidateQueries({ queryKey: ["meus-pedidos"] });
      setDialogoAberto(false);
      setMotivo("");
      if (emailEnviado) {
        toast.success("Solicitação enviada. O pedido só será cancelado após a aprovação da loja.");
      } else {
        toast.warning("Solicitação registrada no painel da loja, mas o aviso por e-mail não foi enviado.");
      }
    },
    onError: (error) => toast.error(error.message),
  });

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
  const cancelado = pedido?.cancellation_status === "cancelled";
  const bloqueadoPorCancelamento = cancelamentoBloqueiaPagamento(pedido?.cancellation_status);

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-lg px-5 py-20 text-center">
        {cancelado ? (
          <XCircle aria-hidden="true" className="mx-auto h-14 w-14 text-destructive" />
        ) : (
          <CheckCircle2 aria-hidden="true" className="mx-auto h-14 w-14 text-accent" />
        )}
        <h1 className="mt-4 text-3xl font-black text-foreground">{cancelado ? "Pedido cancelado" : "Pedido recebido!"}</h1>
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
              <div className="mt-4 border-t border-border pt-4">
                <h2 className="text-sm font-semibold text-foreground">Nota fiscal</h2>
                {pedido.invoice_number ? (
                  <dl className="mt-2 space-y-1 text-sm">
                    <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Número</dt><dd className="font-semibold text-foreground">{pedido.invoice_number}</dd></div>
                    <div className="flex justify-between gap-4"><dt className="text-muted-foreground">CPF/CNPJ</dt><dd className="font-semibold text-foreground">{formatarDocumentoFiscal(pedido.customer_document)}</dd></div>
                  </dl>
                ) : <p className="mt-1 text-xs text-muted-foreground">A nota fiscal será exibida aqui quando a loja a registrar.</p>}
              </div>
              {pedido.payment_status === "paid" && !cancelado && <div className="mt-4 border-t border-border pt-4"><p className="text-xs text-muted-foreground">Andamento do pedido</p><p className="mt-1 font-bold text-accent">{rotuloAndamento(pedido.fulfillment_status)}</p></div>}
              {pedido.fulfillment_note && <p className="mt-3 whitespace-pre-wrap break-words text-sm text-muted-foreground">{pedido.fulfillment_note}</p>}
              <div className="mt-4 border-t border-border pt-4"><h2 className="mb-3 text-sm font-semibold text-foreground">Itens do pedido</h2><OrderItems itens={pedido.itens} /></div>
              {pedido.cancellation_status !== "none" && (
                <div className="mt-4 border-t border-border pt-4">
                  <p className="text-sm font-semibold text-foreground">
                    {rotulosCancelamento[pedido.cancellation_status] ?? pedido.cancellation_status}
                  </p>
                  {pedido.cancellation_status === "requested" && (
                    <p className="mt-1 text-xs text-muted-foreground">A loja recebeu sua solicitação. O pedido ainda não está cancelado e um novo pagamento fica pausado durante a análise.</p>
                  )}
                  {pedido.cancellation_status === "rejected" && (
                    <p className="mt-1 text-xs text-muted-foreground">A loja não aprovou este cancelamento. Se precisar, envie uma nova solicitação com mais detalhes ou fale pelo WhatsApp.</p>
                  )}
                  {cancelado && (
                    <p className="mt-1 text-xs text-muted-foreground">O cancelamento foi aprovado pela loja e o estoque foi atualizado.</p>
                  )}
                  {cancelado && pedido.payment_status === "paid" && (
                    <p className="mt-2 text-xs font-medium text-destructive">Seu pagamento consta como aprovado. A devolução do valor é feita pela loja no Mercado Pago; este cancelamento não gera estorno automático.</p>
                  )}
                </div>
              )}
              {pedido.frete_servico === SERVICO_RETIRADA && (
                <div className="mt-4 border-t border-border pt-4 text-sm">
                  <p className="font-semibold text-foreground">Retirada no local — sem frete</p>
                  <p className="mt-1 text-muted-foreground">{ENDERECO_RETIRADA}</p>
                  <p className="mt-1 text-muted-foreground">{ORIENTACAO_RETIRADA}</p>
                </div>
              )}
              {!bloqueadoPorCancelamento && pagamentoPodeSerIniciado(pedido.payment_status, pedido.frete) ? (
                <Button
                  disabled={pagando}
                  onClick={pagar}
                  className="mt-4 w-full"
                >
                  {pagando ? "Abrindo checkout..." : "Pagar com Mercado Pago"}
                </Button>
              ) : !bloqueadoPorCancelamento && pedido.payment_status !== "paid" && pedido.frete === null ? (
                <p className="mt-4 text-xs text-muted-foreground">
                  O pagamento ficará disponível depois que a loja definir o frete.
                </p>
              ) : null}
              {pedido.payment_status === "pending" && !cancelado && (
                <Button
                  variant="outline"
                  disabled={sincronizando}
                  onClick={atualizarStatus}
                  className="mt-3 w-full"
                >
                  {sincronizando ? "Atualizando..." : "Atualizar status do pagamento"}
                </Button>
              )}
              {cancelamentoPodeSerSolicitado(pedido) && (
                <AlertDialog open={dialogoAberto} onOpenChange={setDialogoAberto}>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" className="mt-4 w-full">Solicitar cancelamento</Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Solicitar cancelamento de {numero}?</AlertDialogTitle>
                      <AlertDialogDescription>
                        A loja receberá um e-mail e analisará sua solicitação. O pedido só ficará cancelado depois da aprovação. Se já houver pagamento, a devolução será tratada separadamente no Mercado Pago.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <label htmlFor="motivo-cancelamento" className="text-left text-sm font-medium text-foreground">Motivo do cancelamento</label>
                    <textarea
                      id="motivo-cancelamento"
                      value={motivo}
                      onChange={(event) => setMotivo(event.target.value)}
                      maxLength={1000}
                      rows={4}
                      placeholder="Conte por que você precisa cancelar"
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-hidden focus:ring-3 focus:ring-ring"
                    />
                    <AlertDialogFooter>
                      <AlertDialogCancel disabled={solicitacao.isPending}>Manter pedido</AlertDialogCancel>
                      <AlertDialogAction
                        disabled={solicitacao.isPending || motivo.trim().length < 5}
                        onClick={(event) => {
                          event.preventDefault();
                          solicitacao.mutate({ data: { numero, motivo } });
                        }}
                      >
                        {solicitacao.isPending ? "Enviando..." : "Enviar solicitação"}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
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
