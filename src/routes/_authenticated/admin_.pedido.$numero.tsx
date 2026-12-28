import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  ArrowLeft,
  Copy,
  ExternalLink,
  MessageCircle,
  Package,
  Printer,
  Trash2,
} from "lucide-react";
import { ExcluirPedidoDialog } from "@/components/site/ExcluirPedidoDialog";
import { SiteHeader } from "@/components/site/SiteHeader";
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
} from "@/components/ui/alert-dialog";
import { produtos } from "@/data/products";
import { useIsAdmin } from "@/lib/estoque";
import { brl } from "@/lib/pricing";
import { ENDERECO_RETIRADA, SERVICO_RETIRADA } from "@/lib/entrega";
import { adminPodeExcluirPedido, pedidoPrecisaDevolverEstoque } from "@/lib/pedido-acoes";
import { rotulosCancelamento } from "@/lib/cancelamento";
import { rotulosStatusPedido } from "@/lib/meus-pedidos";
import {
  etapasParaEntrega,
  podeEditarAndamento,
  rotuloAndamento,
  type EtapaPedido,
} from "@/lib/andamento";
import {
  atualizarAndamento,
  cancelarPedidoAdmin,
  estornarPedidoAdmin,
  excluirPedidoAdmin,
  obterPedidoAdmin,
  reenviarNotaFiscalPedido,
  resolverCancelamento,
  salvarNotaFiscalPedido,
} from "@/lib/cancelamento.functions";
import { documentoFiscalValido, formatarDocumentoFiscal, normalizarDocumentoFiscal } from "@/lib/documento-fiscal";

export const Route = createFileRoute("/_authenticated/admin_/pedido/$numero")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Pedido — Administração — Marks Imports" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PedidoAdmin,
});

type PedidoDetalhe = Awaited<ReturnType<typeof obterPedidoAdmin>>;

const dataHora = (valor: string) =>
  new Date(valor).toLocaleString("pt-BR", { dateStyle: "long", timeStyle: "short" });

function classeStatus(status: string) {
  if (status === "paid") return "bg-whatsapp/10 text-whatsapp";
  if (status === "refunded" || status === "charged_back")
    return "bg-destructive/10 text-destructive";
  return "bg-accent/10 text-accent";
}

function linkWhatsApp(telefone: string, mensagem: string) {
  const digitos = telefone.replace(/\D/g, "");
  if (digitos.length < 10) return null;
  const numero = digitos.startsWith("55") && digitos.length >= 12 ? digitos : `55${digitos}`;
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;
}

async function copiar(texto: string, rotulo: string) {
  try {
    await navigator.clipboard.writeText(texto);
    toast.success(`${rotulo} copiado.`);
  } catch {
    toast.error("Não foi possível copiar. Selecione o texto e copie manualmente.");
  }
}

function motivoBloqueio(pedido: PedidoDetalhe) {
  if (pedido.cancellation_status === "cancelled")
    return "Este pedido foi cancelado. As etapas não podem mais ser alteradas.";
  if (pedido.cancellation_status === "requested")
    return "Há um cancelamento em análise. Aprove ou recuse a solicitação antes de alterar as etapas.";
  if (pedido.customer_hidden)
    return "O cliente removeu este pedido da lista dele. As etapas não podem ser alteradas.";
  if (pedido.payment_status !== "paid")
    return "As etapas ficam disponíveis depois que o pagamento é aprovado.";
  return "As etapas não podem ser alteradas neste pedido.";
}

function Cartao({
  titulo,
  children,
  className = "",
}: {
  titulo: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-2xl border border-border bg-card p-5 ${className}`}>
      <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">{titulo}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Linha({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 py-1.5 text-sm">
      <dt className="shrink-0 text-muted-foreground">{rotulo}</dt>
      <dd className="min-w-0 break-words text-right font-medium text-foreground">{children}</dd>
    </div>
  );
}

function Miniatura({ imagem }: { imagem: string | null }) {
  const [falhou, setFalhou] = useState(false);
  if (!imagem || falhou) {
    return (
      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
        <Package aria-hidden="true" className="h-6 w-6" />
      </div>
    );
  }
  return (
    <img
      src={imagem}
      alt=""
      onError={() => setFalhou(true)}
      className="h-16 w-16 shrink-0 rounded-lg bg-secondary object-contain p-1"
    />
  );
}

function ItensDoPedido({ itens }: { itens: PedidoDetalhe["itens"] }) {
  return (
    <ul aria-label="Itens do pedido" className="divide-y divide-border">
      {itens.map((item, indice) => {
        const produto = item.codigo ? produtos.find((p) => p.codigo === item.codigo) : undefined;
        const miniatura = <Miniatura imagem={produto?.imagem ?? null} />;
        return (
          <li
            key={`${item.codigo}-${item.cor}-${item.tam}-${indice}`}
            className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 py-4"
          >
            {miniatura}
            <div className="min-w-0">
              {produto ? (
                <Link
                  to="/produto/$productId"
                  params={{ productId: produto.id }}
                  className="break-words font-semibold text-foreground hover:text-accent hover:underline"
                >
                  {item.nome}
                </Link>
              ) : (
                <p className="break-words font-semibold text-foreground">{item.nome}</p>
              )}
              <p className="mt-1 break-words text-xs text-muted-foreground">
                {item.codigo && `Código ${item.codigo} · `}
                {item.cor ? `Cor: ${item.cor}` : "Sem cor"}
                {item.tam && ` · Tamanho: ${item.tam}`}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {item.qtd} × {brl(item.unit)}
              </p>
            </div>
            <p className="text-right font-bold text-foreground">{brl(item.total)}</p>
          </li>
        );
      })}
    </ul>
  );
}

function DetalhePedido({ pedido }: { pedido: PedidoDetalhe }) {
  const queryClient = useQueryClient();
  const atualizar = useServerFn(atualizarAndamento);
  const resolver = useServerFn(resolverCancelamento);
  const cancelar = useServerFn(cancelarPedidoAdmin);
  const excluir = useServerFn(excluirPedidoAdmin);
  const estornar = useServerFn(estornarPedidoAdmin);
  const salvarNota = useServerFn(salvarNotaFiscalPedido);
  const reenviarNota = useServerFn(reenviarNotaFiscalPedido);
  const [estornando, setEstornando] = useState(false);
  const navigate = useNavigate();
  const [excluindo, setExcluindo] = useState(false);
  const etapas = etapasParaEntrega(pedido.frete_servico);
  const [etapa, setEtapa] = useState<EtapaPedido>(
    etapas.find((item) => item === pedido.fulfillment_status) ?? "received",
  );
  const [observacao, setObservacao] = useState(pedido.fulfillment_note);
  const [motivo, setMotivo] = useState("");
  const [decisao, setDecisao] = useState<"approve" | "reject" | "cancel" | null>(null);
  const [documentoFiscal, setDocumentoFiscal] = useState(pedido.customer_document);
  const [numeroNotaFiscal, setNumeroNotaFiscal] = useState(pedido.invoice_number ?? "");

  async function invalidar() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-pedido", pedido.numero] }),
      queryClient.invalidateQueries({ queryKey: ["admin-pedidos"] }),
      queryClient.invalidateQueries({ queryKey: ["meus-pedidos"] }),
    ]);
  }

  const andamento = useMutation({
    mutationFn: atualizar,
    onSuccess: async () => {
      await invalidar();
      toast.success("Andamento atualizado para o cliente.");
    },
    onError: (error) => toast.error(error.message),
  });

  const decisaoMutacao = useMutation({
    mutationFn: async (acao: "approve" | "reject" | "cancel") =>
      acao === "cancel"
        ? cancelar({ data: { numero: pedido.numero, motivo } })
        : resolver({ data: { numero: pedido.numero, decisao: acao } }),
    onSuccess: async ({ status }) => {
      await invalidar();
      toast.success(
        status === "cancelled" ? "Pedido cancelado e estoque atualizado." : "Solicitação recusada.",
      );
      setDecisao(null);
      setMotivo("");
    },
    onError: (error) => toast.error(error.message),
  });

  const exclusaoMutacao = useMutation({
    mutationFn: () => excluir({ data: { numero: pedido.numero } }),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: ["admin-pedido", pedido.numero] });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-pedidos"] }),
        queryClient.invalidateQueries({ queryKey: ["meus-pedidos"] }),
      ]);
      toast.success(`Pedido ${pedido.numero} excluído.`);
      await navigate({ to: "/pedidos" });
    },
    onError: (error) => {
      setExcluindo(false);
      toast.error(error.message);
    },
  });

  const estornoMutacao = useMutation({
    mutationFn: () => estornar({ data: { numero: pedido.numero } }),
    onSuccess: async () => {
      await invalidar();
      setEstornando(false);
      toast.success("Estorno feito no Mercado Pago.");
    },
    onError: (error) => {
      setEstornando(false);
      toast.error(error.message);
    },
  });

  const alterouNota = normalizarDocumentoFiscal(documentoFiscal) !== pedido.customer_document
    || numeroNotaFiscal.trim() !== (pedido.invoice_number ?? "");
  const notaFiscalMutacao = useMutation({
    mutationFn: () => salvarNota({
      data: {
        numero: pedido.numero,
        documento: normalizarDocumentoFiscal(documentoFiscal),
        numeroNota: numeroNotaFiscal.trim(),
      },
    }),
    onSuccess: async ({ emailEnviado, registroEmailAtualizado, jaEnviado }) => {
      await invalidar();
      if (jaEnviado) {
        toast.success("Os dados da nota fiscal já foram enviados ao cliente.");
      } else if (emailEnviado && registroEmailAtualizado) {
        toast.success("Nota fiscal salva e enviada ao e-mail do cliente.");
      } else if (emailEnviado) {
        toast.warning("O e-mail foi enviado, mas não foi possível registrar o envio. Confira antes de reenviar.");
      } else {
        toast.warning("Nota salva no pedido, mas o e-mail não foi enviado. Use o botão de reenvio.");
      }
    },
    onError: (error) => toast.error(error.message),
  });
  const reenviarNotaMutacao = useMutation({
    mutationFn: () => reenviarNota({ data: { numero: pedido.numero } }),
    onSuccess: async ({ emailEnviado, registroEmailAtualizado }) => {
      await invalidar();
      if (emailEnviado && registroEmailAtualizado) toast.success("Nota fiscal enviada ao e-mail do cliente.");
      else if (emailEnviado) toast.warning("O e-mail foi enviado, mas o status de envio não pôde ser atualizado.");
      else toast.error("Não foi possível enviar o e-mail. Tente novamente.");
    },
    onError: (error) => toast.error(error.message),
  });

  const ocupado =
    estornoMutacao.isPending ||
    andamento.isPending ||
    decisaoMutacao.isPending ||
    exclusaoMutacao.isPending ||
    notaFiscalMutacao.isPending ||
    reenviarNotaMutacao.isPending;
  const regraExclusao = adminPodeExcluirPedido(pedido);
  const editavel = podeEditarAndamento(pedido);
  const cancelado = pedido.cancellation_status === "cancelled";
  const retirada = pedido.frete_servico === SERVICO_RETIRADA;
  const mudou =
    etapa !== pedido.fulfillment_status || observacao.trim() !== pedido.fulfillment_note.trim();
  const posicaoAtual = etapas.findIndex((item) => item === pedido.fulfillment_status);
  const whatsapp = linkWhatsApp(
    pedido.cliente.telefone,
    `Olá, ${pedido.cliente.nome}! Aqui é da Marks Imports, sobre o seu pedido ${pedido.numero}.`,
  );
  const totalItens = pedido.itens.reduce((soma, item) => soma + item.qtd, 0);
  const dadosEnvio = [
    pedido.cliente.nome,
    pedido.cliente.telefone,
    retirada ? ENDERECO_RETIRADA : pedido.cliente.endereco,
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <Link
            to="/pedidos"
            className="inline-flex items-center gap-1 text-sm font-semibold text-accent print:hidden"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" /> Voltar para Meus pedidos
          </Link>
          <h1 className="mt-3 break-all text-3xl font-black text-foreground">
            Pedido {pedido.numero}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Feito em {dataHora(pedido.created_at)} · {totalItens} item(ns)
            {pedido.customer_hidden && " · removido pelo cliente"}
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
            <span className={`rounded-full px-3 py-1 ${classeStatus(pedido.payment_status)}`}>
              {rotulosStatusPedido[pedido.payment_status] ?? pedido.payment_status}
            </span>
            {pedido.payment_status === "paid" && !cancelado && (
              <span className="rounded-full bg-accent/10 px-3 py-1 text-accent">
                {rotuloAndamento(pedido.fulfillment_status)}
              </span>
            )}
            {pedido.cancellation_status !== "none" && (
              <span className="rounded-full bg-destructive/10 px-3 py-1 text-destructive">
                {rotulosCancelamento[pedido.cancellation_status] ?? pedido.cancellation_status}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3 sm:flex-col sm:items-end">
          <p className="text-3xl font-black text-foreground">{brl(Number(pedido.total))}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="print:hidden"
            onClick={() => window.print()}
          >
            <Printer aria-hidden="true" className="mr-1.5 h-4 w-4" /> Imprimir
          </Button>
        </div>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <Cartao titulo="Itens do pedido">
            <ItensDoPedido itens={pedido.itens} />
            <dl className="mt-2 border-t border-border pt-3">
              <Linha rotulo="Subtotal">{brl(Number(pedido.subtotal))}</Linha>
              {pedido.cupom_codigo && <Linha rotulo={`Cupom ${pedido.cupom_codigo}`}>desconto de {brl(Number(pedido.desconto))} já aplicado nos itens</Linha>}
              <Linha rotulo="Frete">
                {pedido.frete === null ? "A calcular" : brl(Number(pedido.frete))}
              </Linha>
              <div className="flex items-center justify-between gap-3 border-t border-border pt-2 text-base font-black text-foreground">
                <span>Total</span>
                <span>{brl(Number(pedido.total))}</span>
              </div>
            </dl>
          </Cartao>

          <Cartao titulo="Andamento do pedido" className="print:hidden">
            {cancelado ? (
              <p className="text-sm text-muted-foreground">
                Pedido cancelado. O andamento foi encerrado.
              </p>
            ) : (
              <>
                <ol aria-label="Etapas do pedido" className="flex flex-wrap gap-2">
                  {etapas.map((item, indice) => {
                    const selecionada = item === etapa;
                    const concluida = pedido.payment_status === "paid" && indice < posicaoAtual;
                    const atual = pedido.payment_status === "paid" && indice === posicaoAtual;
                    return (
                      <li key={item}>
                        <Button
                          type="button"
                          size="sm"
                          variant={selecionada ? "default" : "outline"}
                          aria-pressed={selecionada}
                          disabled={!editavel || ocupado}
                          onClick={() => setEtapa(item)}
                          className={concluida && !selecionada ? "text-muted-foreground" : ""}
                        >
                          {indice + 1}. {rotuloAndamento(item)}
                          {atual && (
                            <span className="ml-1.5 text-[10px] font-bold uppercase opacity-80">
                              atual
                            </span>
                          )}
                        </Button>
                      </li>
                    );
                  })}
                </ol>

                {editavel ? (
                  <form
                    className="mt-4 grid gap-3"
                    onSubmit={(event) => {
                      event.preventDefault();
                      andamento.mutate({
                        data: { numero: pedido.numero, status: etapa, observacao },
                      });
                    }}
                  >
                    <label
                      htmlFor="observacao-pedido"
                      className="text-sm font-semibold text-foreground"
                    >
                      Observação para o cliente{" "}
                      <span className="font-normal text-muted-foreground">
                        (aparece em Meus pedidos)
                      </span>
                    </label>
                    <textarea
                      id="observacao-pedido"
                      rows={3}
                      maxLength={1000}
                      value={observacao}
                      onChange={(event) => setObservacao(event.target.value)}
                      placeholder="Ex.: código de rastreio, previsão de entrega ou horário de retirada."
                      className="w-full rounded-xl border border-border bg-background p-3 text-sm text-foreground outline-none focus:border-accent"
                    />
                    <div className="flex flex-wrap items-center gap-3">
                      <Button type="submit" disabled={ocupado || !mudou}>
                        {andamento.isPending ? "Salvando..." : "Salvar andamento"}
                      </Button>
                      {!mudou && (
                        <span className="text-xs text-muted-foreground">
                          Nenhuma alteração para salvar.
                        </span>
                      )}
                    </div>
                  </form>
                ) : (
                  <p className="mt-4 text-sm text-muted-foreground">{motivoBloqueio(pedido)}</p>
                )}
              </>
            )}
          </Cartao>

          {pedido.cancellation_status !== "none" && (
            <Cartao titulo="Cancelamento">
              <p className="text-sm font-semibold text-foreground">
                {rotulosCancelamento[pedido.cancellation_status] ?? pedido.cancellation_status}
              </p>
              {pedido.cancellation_requested_at && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Solicitado em {dataHora(pedido.cancellation_requested_at)}
                </p>
              )}
              {pedido.cancellation_reason && (
                <>
                  <p className="mt-3 text-xs font-semibold text-muted-foreground">Motivo</p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm text-foreground">
                    {pedido.cancellation_reason}
                  </p>
                </>
              )}
              {pedido.cancellation_decided_at && (
                <p className="mt-3 text-xs text-muted-foreground">
                  Decidido em {dataHora(pedido.cancellation_decided_at)}
                  {pedido.cancellation_stock_restored_at && " · estoque devolvido"}
                </p>
              )}
              {pedido.cancellation_status === "requested" && (
                <div className="mt-4 flex flex-wrap gap-2 print:hidden">
                  <Button
                    variant="destructive"
                    disabled={ocupado}
                    onClick={() => setDecisao("approve")}
                  >
                    Aprovar cancelamento
                  </Button>
                  <Button variant="outline" disabled={ocupado} onClick={() => setDecisao("reject")}>
                    Recusar solicitação
                  </Button>
                </div>
              )}
              {pedido.cancellation_status === "cancelled" &&
                pedido.payment_status === "paid" &&
                pedido.mp_payment_id && (
                  <div className="mt-4 rounded-md border border-border bg-muted/40 p-3 print:hidden">
                    <p className="text-sm font-semibold text-foreground">
                      Estorno pendente no Mercado Pago
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      O cancelamento não devolve o dinheiro sozinho. Use o botão abaixo para
                      estornar o valor total ao cliente. Se der erro, faça pelo Mercado Pago:
                      procure a venda em Atividade e use &quot;Devolver dinheiro&quot;.
                    </p>
                    <p className="mt-2 break-all text-xs text-foreground">
                      ID do pagamento: <strong>{pedido.mp_payment_id}</strong> ·{" "}
                      {brl(Number(pedido.total))}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        variant="destructive"
                        disabled={ocupado}
                        onClick={() => setEstornando(true)}
                      >
                        Estornar {brl(Number(pedido.total))} agora
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => void copiar(pedido.mp_payment_id ?? "", "ID do pagamento")}
                      >
                        <Copy aria-hidden="true" className="mr-1.5 h-4 w-4" /> Copiar ID
                      </Button>
                      <Button asChild variant="outline">
                        <a
                          href="https://www.mercadopago.com.br/activities"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <ExternalLink aria-hidden="true" className="mr-1.5 h-4 w-4" /> Abrir o
                          Mercado Pago
                        </a>
                      </Button>
                    </div>
                  </div>
                )}
            </Cartao>
          )}
        </div>

        <div className="space-y-5">
          <Cartao titulo="Cliente">
            <p className="break-words text-base font-bold text-foreground">{pedido.cliente.nome}</p>
            {pedido.cliente.email && (
              <p className="mt-1 break-all text-sm">
                <a href={`mailto:${pedido.cliente.email}`} className="text-accent hover:underline">
                  {pedido.cliente.email}
                </a>
              </p>
            )}
            {pedido.cliente.telefone && (
              <p className="mt-1 text-sm text-foreground">{pedido.cliente.telefone}</p>
            )}
            <p className="mt-2 text-sm text-foreground">
              <span className="text-muted-foreground">CPF/CNPJ:</span>{" "}
              {pedido.customer_document ? formatarDocumentoFiscal(pedido.customer_document) : "Não informado"}
            </p>
            <div className="mt-3 flex flex-wrap gap-2 print:hidden">
              {whatsapp && (
                <Button
                  asChild
                  size="sm"
                  className="bg-whatsapp text-whatsapp-foreground hover:bg-whatsapp/90"
                >
                  <a href={whatsapp} target="_blank" rel="noopener noreferrer">
                    <MessageCircle aria-hidden="true" className="mr-1.5 h-4 w-4" /> Chamar no
                    WhatsApp
                  </a>
                </Button>
              )}
              {pedido.cliente.telefone && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copiar(pedido.cliente.telefone, "Telefone")}
                >
                  <Copy aria-hidden="true" className="mr-1.5 h-4 w-4" /> Copiar telefone
                </Button>
              )}
            </div>
          </Cartao>

          <Cartao titulo="Nota fiscal">
            <p className="mb-3 text-xs text-muted-foreground">
              Emita a nota pelo app NFF e informe aqui o CPF/CNPJ e o número. Os dados ficam visíveis no pedido do cliente e são enviados por e-mail.
            </p>
            <form
              className="space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                notaFiscalMutacao.mutate();
              }}
            >
              <div>
                <label htmlFor="documento-fiscal-admin" className="text-sm font-semibold">CPF ou CNPJ</label>
                <input
                  id="documento-fiscal-admin"
                  type="text"
                  maxLength={14}
                  value={documentoFiscal}
                  onChange={(event) => setDocumentoFiscal(normalizarDocumentoFiscal(event.target.value).slice(0, 14))}
                  required
                  aria-invalid={Boolean(documentoFiscal) && !documentoFiscalValido(documentoFiscal)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-accent"
                />
              </div>
              <div>
                <label htmlFor="numero-nota-fiscal" className="text-sm font-semibold">Número da nota fiscal</label>
                <input
                  id="numero-nota-fiscal"
                  type="text"
                  maxLength={80}
                  value={numeroNotaFiscal}
                  onChange={(event) => setNumeroNotaFiscal(event.target.value)}
                  required
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-accent"
                />
              </div>
              {pedido.invoice_email_sent_at && !alterouNota
                ? <p className="text-xs font-medium text-whatsapp">E-mail enviado ao cliente.</p>
                : <p className="text-xs text-muted-foreground">O e-mail será enviado ao salvar os dados.</p>}
              <Button
                type="submit"
                className="w-full"
                disabled={ocupado || !alterouNota || !documentoFiscalValido(documentoFiscal) || !numeroNotaFiscal.trim()}
              >
                {notaFiscalMutacao.isPending ? "Salvando e enviando..." : "Salvar nota e enviar e-mail"}
              </Button>
              {pedido.invoice_number && pedido.customer_document && (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={ocupado || alterouNota}
                  onClick={() => reenviarNotaMutacao.mutate()}
                >
                  {reenviarNotaMutacao.isPending ? "Enviando..." : "Reenviar e-mail com os dados salvos"}
                </Button>
              )}
            </form>
          </Cartao>

          <Cartao titulo={retirada ? "Retirada" : "Entrega"}>
            <p className="text-sm font-semibold text-foreground">
              {pedido.frete_servico ?? "Entrega a combinar"}
            </p>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm text-muted-foreground">
              {retirada ? ENDERECO_RETIRADA : pedido.cliente.endereco || "Endereço não informado"}
            </p>
            <div className="mt-3 flex flex-wrap gap-2 print:hidden">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void copiar(dadosEnvio, "Dados de envio")}
              >
                <Copy aria-hidden="true" className="mr-1.5 h-4 w-4" /> Copiar dados de envio
              </Button>
              {!retirada && pedido.cliente.endereco && (
                <Button asChild size="sm" variant="outline">
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(pedido.cliente.endereco)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink aria-hidden="true" className="mr-1.5 h-4 w-4" /> Ver no mapa
                  </a>
                </Button>
              )}
            </div>
          </Cartao>

          <Cartao titulo="Pagamento">
            <dl>
              <Linha rotulo="Situação">
                {rotulosStatusPedido[pedido.payment_status] ?? pedido.payment_status}
              </Linha>
              <Linha rotulo="Pago em">{pedido.paid_at ? dataHora(pedido.paid_at) : "—"}</Linha>
              <Linha rotulo="ID Mercado Pago">
                {pedido.mp_payment_id ? (
                  <button
                    type="button"
                    className="break-all text-accent hover:underline print:no-underline"
                    onClick={() => void copiar(pedido.mp_payment_id ?? "", "ID do pagamento")}
                  >
                    {pedido.mp_payment_id}
                  </button>
                ) : (
                  "—"
                )}
              </Linha>
              <Linha rotulo="E-mail à loja">
                {pedido.email_enviado ? "Enviado" : "Não enviado"}
              </Linha>
            </dl>
          </Cartao>

          {!pedido.customer_hidden &&
            !["requested", "cancelled"].includes(pedido.cancellation_status) && (
              <div className="print:hidden">
                <Button
                  variant="outline"
                  className="w-full text-destructive"
                  disabled={ocupado}
                  onClick={() => {
                    setMotivo("");
                    setDecisao("cancel");
                  }}
                >
                  Cancelar pedido
                </Button>
              </div>
            )}

          <div className="space-y-2 print:hidden">
            <Button
              variant="outline"
              className="w-full border-destructive/50 text-destructive"
              disabled={ocupado || !regraExclusao.permitido}
              onClick={() => setExcluindo(true)}
            >
              <Trash2 aria-hidden="true" className="mr-1.5 h-4 w-4" /> Excluir pedido
            </Button>
            {!regraExclusao.permitido && (
              <p className="text-xs text-muted-foreground">{regraExclusao.motivo}</p>
            )}
          </div>
        </div>
      </div>

      <AlertDialog
        open={estornando}
        onOpenChange={(a) => {
          if (!a && !ocupado) setEstornando(false);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Estornar {brl(Number(pedido.total))} ao cliente?</AlertDialogTitle>
            <AlertDialogDescription>
              O valor total do pedido {pedido.numero} será devolvido pelo Mercado Pago, saindo do
              saldo da sua conta. Não dá para desfazer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={ocupado}>Voltar</AlertDialogCancel>
            <AlertDialogAction
              disabled={ocupado}
              onClick={(event) => {
                event.preventDefault();
                estornoMutacao.mutate();
              }}
            >
              {estornoMutacao.isPending ? "Estornando..." : "Confirmar estorno"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ExcluirPedidoDialog
        numero={pedido.numero}
        aberto={excluindo}
        ocupado={ocupado}
        detalhe={`${pedidoPrecisaDevolverEstoque(pedido) ? "Os itens voltam ao estoque." : ""}${pedido.payment_status === "pending" ? " O pagamento ainda está pendente: se o cliente pagar um link antigo depois, o valor chegará ao Mercado Pago sem pedido correspondente." : ""}`.trim()}
        onFechar={() => setExcluindo(false)}
        onConfirmar={() => exclusaoMutacao.mutate()}
      />

      <AlertDialog
        open={decisao !== null}
        onOpenChange={(aberto) => {
          if (!aberto && !ocupado) setDecisao(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {decisao === "reject" ? "Recusar solicitação" : "Cancelar pedido"} {pedido.numero}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {decisao === "reject"
                ? "O pedido continuará ativo. O cliente verá que a solicitação foi recusada."
                : "O pedido será cancelado e o estoque retornará uma única vez. O pagamento NÃO é estornado automaticamente; se estiver pago, devolva o valor separadamente no Mercado Pago."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {decisao === "cancel" && (
            <>
              <label htmlFor="motivo-admin" className="text-sm font-semibold">
                Motivo do cancelamento
              </label>
              <textarea
                id="motivo-admin"
                rows={3}
                maxLength={1000}
                className="w-full rounded-xl border border-border bg-background p-3 text-sm"
                value={motivo}
                onChange={(event) => setMotivo(event.target.value)}
              />
            </>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={ocupado}>Voltar</AlertDialogCancel>
            <AlertDialogAction
              disabled={ocupado || !decisao || (decisao === "cancel" && motivo.trim().length < 5)}
              onClick={(event) => {
                event.preventDefault();
                if (decisao) decisaoMutacao.mutate(decisao);
              }}
            >
              {decisaoMutacao.isPending
                ? "Salvando..."
                : decisao === "reject"
                  ? "Confirmar recusa"
                  : "Confirmar cancelamento"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function PedidoAdmin() {
  const { numero } = Route.useParams();
  const { isAdmin, checking } = useIsAdmin();
  const obter = useServerFn(obterPedidoAdmin);
  const consulta = useQuery({
    queryKey: ["admin-pedido", numero],
    queryFn: () => obter({ data: { numero } }),
    enabled: isAdmin,
  });

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-4 py-8">
        {checking ? (
          <p className="py-12 text-center text-muted-foreground">Carregando...</p>
        ) : !isAdmin ? (
          <div className="mx-auto max-w-md py-10 text-center">
            <h1 className="text-xl font-bold">Acesso restrito</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Entre com a conta administradora para ver os pedidos dos clientes.
            </p>
            <Link to="/" className="mt-4 inline-block text-accent">
              Voltar à loja
            </Link>
          </div>
        ) : consulta.isLoading ? (
          <p className="py-12 text-center text-muted-foreground">Carregando pedido...</p>
        ) : consulta.isError || !consulta.data ? (
          <div className="mx-auto max-w-md py-10 text-center">
            <h1 className="text-xl font-bold">Não foi possível abrir o pedido {numero}</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {consulta.error?.message ?? "Pedido não encontrado."}
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <Button variant="outline" onClick={() => void consulta.refetch()}>
                Tentar novamente
              </Button>
              <Button asChild>
                <Link to="/pedidos">Voltar para Meus pedidos</Link>
              </Button>
            </div>
          </div>
        ) : (
          <DetalhePedido key={consulta.data.numero} pedido={consulta.data} />
        )}
      </main>
    </div>
  );
}
