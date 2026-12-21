import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { listarPedidosAdmin, resolverCancelamento, atualizarAndamento, cancelarPedidoAdmin, excluirPedidoAdmin } from "@/lib/cancelamento.functions";
import { rotulosCancelamento, type FiltroPedidosAdmin } from "@/lib/cancelamento";
import { rotulosStatusPedido } from "@/lib/meus-pedidos";
import { etapasParaEntrega, podeEditarAndamento, rotuloAndamento } from "@/lib/andamento";
import { ExcluirPedidoDialog } from "@/components/site/ExcluirPedidoDialog";
import { adminPodeExcluirPedido, pedidoPrecisaDevolverEstoque } from "@/lib/pedido-acoes";
import { brl } from "@/lib/pricing";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

type PedidoAdmin = Awaited<ReturnType<typeof listarPedidosAdmin>>[number];
const colunasKanban = [
  { id: "aguardando", titulo: "Aguardando pagamento" },
  { id: "received", titulo: "Pedido recebido" },
  { id: "approved", titulo: "Pedido aprovado" },
  { id: "preparing", titulo: "Em separação" },
  { id: "sent", titulo: "Enviado" },
  { id: "in_transit", titulo: "Em rota" },
  { id: "ready_pickup", titulo: "Pronto para retirada" },
  { id: "delivered", titulo: "Concluído" },
  { id: "solicitacao", titulo: "Cancelamento pendente" },
  { id: "encerrado", titulo: "Encerrados" },
] as const;

function pedidoNaColuna(pedido: PedidoAdmin, coluna: string) {
  if (coluna === "solicitacao") return pedido.cancellation_status === "requested";
  if (coluna === "encerrado") {
    return pedido.cancellation_status === "cancelled" || ["refunded", "charged_back"].includes(pedido.payment_status);
  }
  if (coluna === "aguardando") {
    return pedido.payment_status !== "paid" && !["requested", "cancelled"].includes(pedido.cancellation_status)
      && !["refunded", "charged_back"].includes(pedido.payment_status);
  }
  return pedido.payment_status === "paid"
    && !["requested", "cancelled"].includes(pedido.cancellation_status)
    && pedido.fulfillment_status === coluna;
}

const filtros: { valor: FiltroPedidosAdmin; rotulo: string }[] = [
  { valor: "todos", rotulo: "Todos os pedidos" },
  { valor: "solicitacoes", rotulo: "Cancelamentos pendentes" },
  { valor: "cancelados", rotulo: "Cancelados" },
];

export function AdminOrders() {
  const [filtro, setFiltro] = useState<FiltroPedidosAdmin>("todos");
  const [visualizacao, setVisualizacao] = useState<"kanban" | "lista">("kanban");
  const [motivo, setMotivo] = useState("");
  const [decisao, setDecisao] = useState<{ pedido: PedidoAdmin; acao: "approve" | "reject" | "cancel" } | null>(null);
  const listar = useServerFn(listarPedidosAdmin);
  const resolver = useServerFn(resolverCancelamento);
  const atualizar = useServerFn(atualizarAndamento);
  const cancelar = useServerFn(cancelarPedidoAdmin);
  const excluir = useServerFn(excluirPedidoAdmin);
  const [excluindo, setExcluindo] = useState<PedidoAdmin | null>(null);
  const queryClient = useQueryClient();
  const consulta = useInfiniteQuery({
    queryKey: ["admin-pedidos", filtro],
    queryFn: ({ pageParam }) => listar({ data: { offset: pageParam, filtro } }),
    initialPageParam: 0,
    getNextPageParam: (ultima, paginas) => ultima.length === 30 ? paginas.reduce((total, pagina) => total + pagina.length, 0) : undefined,
  });
  async function invalidar() {
    await Promise.all([queryClient.invalidateQueries({ queryKey: ["admin-pedidos"] }), queryClient.invalidateQueries({ queryKey: ["meus-pedidos"] })]);
  }
  const andamento = useMutation({
    mutationFn: atualizar,
    onSuccess: async () => { await invalidar(); toast.success("Andamento atualizado para o cliente."); },
    onError: (error) => toast.error(error.message),
  });
  const mutacao = useMutation({
    mutationFn: async (entrada: NonNullable<typeof decisao>) => entrada.acao === "cancel"
      ? cancelar({ data: { numero: entrada.pedido.numero, motivo } })
      : resolver({ data: { numero: entrada.pedido.numero, decisao: entrada.acao } }),
    onSuccess: async ({ status }) => {
      await invalidar();
      toast.success(status === "cancelled" ? "Pedido cancelado e estoque atualizado." : "Solicitação recusada.");
      setDecisao(null); setMotivo("");
    },
    onError: (error) => toast.error(error.message),
  });
  const exclusao = useMutation({
    mutationFn: (numero: string) => excluir({ data: { numero } }),
    onSuccess: async (_, numero) => { await invalidar(); toast.success(`Pedido ${numero} excluído.`); setExcluindo(null); },
    onError: (error) => { setExcluindo(null); toast.error(error.message); },
  });
  const pedidos = consulta.data?.pages.flat() ?? [];
  const ocupado = mutacao.isPending || andamento.isPending || exclusao.isPending;
  return <section aria-labelledby="titulo-admin-pedidos" className="mt-6">
    <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div><p className="text-xs font-bold uppercase tracking-widest text-accent">Administração da loja</p><h2 id="titulo-admin-pedidos" className="mt-2 text-2xl font-black text-foreground">CRM de pedidos</h2><p className="mt-2 text-sm text-muted-foreground">Acompanhe pedidos por etapa, atualize a entrega e registre a nota fiscal. Aprovar pedido não confirma pagamento.</p></div>
        <Button variant="outline" onClick={() => void consulta.refetch()} disabled={consulta.isRefetching}>{consulta.isRefetching ? "Atualizando..." : "Atualizar pedidos"}</Button>
      </div>
      <div className="mt-5 flex flex-wrap gap-2" aria-label="Filtrar pedidos">{filtros.map((item) => <Button key={item.valor} type="button" size="sm" variant={filtro === item.valor ? "default" : "outline"} aria-pressed={filtro === item.valor} onClick={() => setFiltro(item.valor)}>{item.rotulo}</Button>)}</div>
      <div className="mt-3 flex flex-wrap gap-2" aria-label="Visualização dos pedidos">
        <Button size="sm" variant={visualizacao === "kanban" ? "default" : "outline"} aria-pressed={visualizacao === "kanban"} onClick={() => setVisualizacao("kanban")}>Kanban</Button>
        <Button size="sm" variant={visualizacao === "lista" ? "default" : "outline"} aria-pressed={visualizacao === "lista"} onClick={() => setVisualizacao("lista")}>Lista</Button>
      </div>
    </div>
    {consulta.isLoading ? <p className="p-6 text-sm text-muted-foreground">Carregando pedidos...</p> : consulta.isError ? <div className="p-6"><p className="text-sm text-destructive">Não foi possível carregar os pedidos.</p><Button className="mt-3" variant="outline" onClick={() => void consulta.refetch()}>Tentar novamente</Button></div> : visualizacao === "kanban" ? <div className="mt-5 flex gap-3 overflow-x-auto pb-3">{colunasKanban.map((coluna) => <section key={coluna.id} aria-label={coluna.titulo} className="w-72 shrink-0 rounded-xl bg-secondary/50 p-3"><h3 className="mb-3 flex items-center justify-between gap-2 text-sm font-bold text-foreground"><span>{coluna.titulo}</span><span className="rounded-full bg-background px-2 py-0.5 text-xs">{pedidos.filter((pedido) => pedidoNaColuna(pedido, coluna.id)).length}</span></h3><ul className="space-y-3">{pedidos.filter((pedido) => pedidoNaColuna(pedido, coluna.id)).map((pedido) => {
      const etapas = etapasParaEntrega(pedido.frete_servico);
      const indiceAtual = etapas.findIndex((etapa) => etapa === pedido.fulfillment_status);
      const proximaEtapa = indiceAtual >= 0 ? etapas[indiceAtual + 1] : undefined;
      return <li key={pedido.numero} className="rounded-xl border border-border bg-card p-3">
        <Link to="/admin/pedido/$numero" params={{ numero: pedido.numero }} className="font-bold text-accent hover:underline">{pedido.numero}</Link>
        <p className="mt-1 break-words text-sm font-medium">{pedido.cliente.nome}</p>
        <p className="mt-1 text-xs text-muted-foreground">{new Date(pedido.created_at).toLocaleDateString("pt-BR")} · {brl(Number(pedido.total))}</p>
        {pedido.payment_status === "paid" && <p className="mt-2 text-xs text-muted-foreground">NF: {pedido.invoice_number ? pedido.invoice_number : "a registrar"}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline"><Link to="/admin/pedido/$numero" params={{ numero: pedido.numero }}>Abrir</Link></Button>
          {proximaEtapa && podeEditarAndamento(pedido) && <Button size="sm" disabled={ocupado} onClick={() => andamento.mutate({ data: { numero: pedido.numero, status: proximaEtapa, observacao: pedido.fulfillment_note } })}>Avançar etapa</Button>}
        </div>
      </li>;
    })}</ul>{!pedidos.some((pedido) => pedidoNaColuna(pedido, coluna.id)) && <p className="py-4 text-center text-xs text-muted-foreground">Nenhum pedido</p>}</section>)}</div> : pedidos.length === 0 ? <p className="mt-5 rounded-xl border border-dashed border-border p-6 text-center text-muted-foreground">Nenhum pedido neste filtro.</p> : <ul className="mt-5 space-y-4">{pedidos.map((pedido) => <li key={pedido.numero} className="rounded-2xl border border-border bg-card p-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3"><div className="min-w-0"><Link to="/admin/pedido/$numero" params={{ numero: pedido.numero }} className="font-black text-foreground hover:text-accent hover:underline">{pedido.numero}</Link><p className="mt-1 break-words text-sm text-foreground">{pedido.cliente.nome}</p><p className="break-all text-xs text-muted-foreground">{pedido.cliente.email}</p></div><p className="font-bold text-foreground">{brl(Number(pedido.total))}</p></div>
      <p className="mt-2 text-xs text-muted-foreground">{new Date(pedido.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}{pedido.customer_hidden ? " · removido pelo cliente" : ""} · {pedido.itens.reduce((total, item) => total + item.qtd, 0)} item(ns)</p>
      <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold"><span className="rounded-full bg-secondary px-3 py-1 text-secondary-foreground">{rotulosStatusPedido[pedido.payment_status] ?? pedido.payment_status}</span>{pedido.payment_status === "paid" && pedido.cancellation_status !== "cancelled" && <span className="rounded-full bg-accent/10 px-3 py-1 text-accent">{rotuloAndamento(pedido.fulfillment_status)}</span>}{pedido.cancellation_status !== "none" && <span className="rounded-full bg-destructive/10 px-3 py-1 text-destructive">{rotulosCancelamento[pedido.cancellation_status] ?? pedido.cancellation_status}</span>}</div>
      <div className="mt-4 flex flex-wrap gap-2"><Button asChild size="sm" variant="outline"><Link to="/admin/pedido/$numero" params={{ numero: pedido.numero }}>Ver pedido completo</Link></Button>{podeEditarAndamento(pedido) && pedido.fulfillment_status === "received" && <Button size="sm" disabled={ocupado} onClick={() => andamento.mutate({ data: { numero: pedido.numero, status: "approved", observacao: pedido.fulfillment_note } })}>Aprovar pedido</Button>}{!pedido.customer_hidden && !["requested", "cancelled"].includes(pedido.cancellation_status) && <Button size="sm" variant="ghost" className="text-destructive" disabled={ocupado} onClick={() => { setMotivo(""); setDecisao({ pedido, acao: "cancel" }); }}>Cancelar pedido</Button>}{adminPodeExcluirPedido(pedido).permitido && <Button size="sm" variant="ghost" className="text-destructive" disabled={ocupado} onClick={() => setExcluindo(pedido)}>Excluir pedido</Button>}</div>
      {podeEditarAndamento(pedido) && <div className="mt-3 flex flex-wrap gap-2" aria-label={`Etapas do pedido ${pedido.numero}`}>{etapasParaEntrega(pedido.frete_servico).filter((item) => !["received", "approved"].includes(item)).map((item) => <Button key={item} size="sm" variant={pedido.fulfillment_status === item ? "default" : "outline"} aria-pressed={pedido.fulfillment_status === item} disabled={ocupado || pedido.fulfillment_status === item} onClick={() => andamento.mutate({ data: { numero: pedido.numero, status: item, observacao: pedido.fulfillment_note } })}>{rotuloAndamento(item)}</Button>)}</div>}
      {pedido.cancellation_status === "requested" && <div className="mt-4 border-t border-border pt-4"><p className="text-xs font-semibold text-muted-foreground">Motivo informado pelo cliente</p><p className="mt-1 whitespace-pre-wrap break-words text-sm text-foreground">{pedido.cancellation_reason}</p><div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="destructive" disabled={ocupado} onClick={() => setDecisao({ pedido, acao: "approve" })}>Aprovar cancelamento</Button><Button size="sm" variant="outline" disabled={ocupado} onClick={() => setDecisao({ pedido, acao: "reject" })}>Recusar solicitação</Button></div></div>}
    </li>)}</ul>}
    {consulta.hasNextPage && <Button className="mt-4 w-full" variant="outline" disabled={consulta.isFetchingNextPage} onClick={() => void consulta.fetchNextPage()}>{consulta.isFetchingNextPage ? "Carregando..." : "Carregar mais pedidos"}</Button>}
    <ExcluirPedidoDialog numero={excluindo?.numero ?? ""} aberto={excluindo !== null} ocupado={exclusao.isPending} detalhe={excluindo && pedidoPrecisaDevolverEstoque(excluindo) ? "Os itens voltam ao estoque." : ""} onFechar={() => setExcluindo(null)} onConfirmar={() => { if (excluindo) exclusao.mutate(excluindo.numero); }} />
    <AlertDialog open={decisao !== null} onOpenChange={(aberto) => { if (!aberto && !ocupado) setDecisao(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{decisao?.acao === "reject" ? "Recusar solicitação" : "Cancelar pedido"} {decisao?.pedido.numero}?</AlertDialogTitle><AlertDialogDescription>{decisao?.acao === "reject" ? "O pedido continuará ativo. O cliente verá que a solicitação foi recusada." : "O pedido será cancelado e o estoque retornará uma única vez. O pagamento NÃO é estornado automaticamente; se estiver pago, devolva o valor separadamente no Mercado Pago."}</AlertDialogDescription></AlertDialogHeader>{decisao?.acao === "cancel" && <><label htmlFor="motivo-admin" className="text-sm font-semibold">Motivo do cancelamento</label><textarea id="motivo-admin" rows={3} maxLength={1000} className="w-full rounded-xl border border-border bg-background p-3 text-sm" value={motivo} onChange={(event) => setMotivo(event.target.value)}/></>}<AlertDialogFooter><AlertDialogCancel disabled={ocupado}>Voltar</AlertDialogCancel><AlertDialogAction disabled={ocupado || !decisao || (decisao.acao === "cancel" && motivo.trim().length < 5)} onClick={(event) => { event.preventDefault(); if (decisao) mutacao.mutate(decisao); }}>{mutacao.isPending ? "Salvando..." : decisao?.acao === "reject" ? "Confirmar recusa" : "Confirmar cancelamento"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </section>;
}
