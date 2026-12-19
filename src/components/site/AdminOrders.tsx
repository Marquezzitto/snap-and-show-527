import { useState } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { listarPedidosAdmin, resolverCancelamento, atualizarAndamento, cancelarPedidoAdmin } from "@/lib/cancelamento.functions";
import { rotulosCancelamento, type FiltroPedidosAdmin } from "@/lib/cancelamento";
import { rotulosStatusPedido } from "@/lib/meus-pedidos";
import { etapasParaEntrega, podeEditarAndamento, rotuloAndamento, type EtapaPedido } from "@/lib/andamento";
import { brl } from "@/lib/pricing";
import { Button } from "@/components/ui/button";
import { OrderItems } from "./OrderItems";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

type PedidoAdmin = Awaited<ReturnType<typeof listarPedidosAdmin>>[number];
const filtros: { valor: FiltroPedidosAdmin; rotulo: string }[] = [
  { valor: "todos", rotulo: "Todos os pedidos" },
  { valor: "solicitacoes", rotulo: "Cancelamentos pendentes" },
  { valor: "cancelados", rotulo: "Cancelados" },
];

export function AdminOrders() {
  const [filtro, setFiltro] = useState<FiltroPedidosAdmin>("todos");
  const [detalhe, setDetalhe] = useState<PedidoAdmin | null>(null);
  const [etapa, setEtapa] = useState<EtapaPedido>("received");
  const [observacao, setObservacao] = useState("");
  const [motivo, setMotivo] = useState("");
  const [decisao, setDecisao] = useState<{ pedido: PedidoAdmin; acao: "approve" | "reject" | "cancel" } | null>(null);
  const listar = useServerFn(listarPedidosAdmin);
  const resolver = useServerFn(resolverCancelamento);
  const atualizar = useServerFn(atualizarAndamento);
  const cancelar = useServerFn(cancelarPedidoAdmin);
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
    onSuccess: async () => { await invalidar(); setDetalhe(null); toast.success("Andamento atualizado para o cliente."); },
    onError: (error) => toast.error(error.message),
  });
  const mutacao = useMutation({
    mutationFn: async (entrada: NonNullable<typeof decisao>) => entrada.acao === "cancel"
      ? cancelar({ data: { numero: entrada.pedido.numero, motivo } })
      : resolver({ data: { numero: entrada.pedido.numero, decisao: entrada.acao } }),
    onSuccess: async ({ status }) => {
      await invalidar();
      toast.success(status === "cancelled" ? "Pedido cancelado e estoque atualizado." : "Solicitação recusada.");
      setDecisao(null); setDetalhe(null); setMotivo("");
    },
    onError: (error) => toast.error(error.message),
  });
  const pedidos = consulta.data?.pages.flat() ?? [];
  const ocupado = mutacao.isPending || andamento.isPending;
  function abrir(pedido: PedidoAdmin) {
    setDetalhe(pedido); setEtapa(etapasParaEntrega(pedido.frete_servico).find((item) => item === pedido.fulfillment_status) ?? "received"); setObservacao(pedido.fulfillment_note);
  }
  return <section aria-labelledby="titulo-admin-pedidos" className="mt-6">
    <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div><p className="text-xs font-bold uppercase tracking-widest text-accent">Administração da loja</p><h2 id="titulo-admin-pedidos" className="mt-2 text-2xl font-black text-foreground">Pedidos dos clientes</h2><p className="mt-2 text-sm text-muted-foreground">Veja os itens, acompanhe a entrega e decida os cancelamentos. Aprovar pedido não confirma pagamento.</p></div>
        <Button variant="outline" onClick={() => void consulta.refetch()} disabled={consulta.isRefetching}>{consulta.isRefetching ? "Atualizando..." : "Atualizar pedidos"}</Button>
      </div>
      <div className="mt-5 flex flex-wrap gap-2" aria-label="Filtrar pedidos">{filtros.map((item) => <Button key={item.valor} type="button" size="sm" variant={filtro === item.valor ? "default" : "outline"} aria-pressed={filtro === item.valor} onClick={() => setFiltro(item.valor)}>{item.rotulo}</Button>)}</div>
    </div>
    {consulta.isLoading ? <p className="p-6 text-sm text-muted-foreground">Carregando pedidos...</p> : consulta.isError ? <div className="p-6"><p className="text-sm text-destructive">Não foi possível carregar os pedidos.</p><Button className="mt-3" variant="outline" onClick={() => void consulta.refetch()}>Tentar novamente</Button></div> : pedidos.length === 0 ? <p className="mt-5 rounded-xl border border-dashed border-border p-6 text-center text-muted-foreground">Nenhum pedido neste filtro.</p> : <ul className="mt-5 space-y-4">{pedidos.map((pedido) => <li key={pedido.numero} className="rounded-2xl border border-border bg-card p-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3"><div className="min-w-0"><p className="font-black text-foreground">{pedido.numero}</p><p className="mt-1 break-words text-sm text-foreground">{pedido.cliente.nome}</p><p className="break-all text-xs text-muted-foreground">{pedido.cliente.email}</p></div><p className="font-bold text-foreground">{brl(Number(pedido.total))}</p></div>
      <p className="mt-2 text-xs text-muted-foreground">{new Date(pedido.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}{pedido.customer_hidden ? " · removido pelo cliente" : ""} · {pedido.itens.reduce((total, item) => total + item.qtd, 0)} item(ns)</p>
      <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold"><span className="rounded-full bg-secondary px-3 py-1 text-secondary-foreground">{rotulosStatusPedido[pedido.payment_status] ?? pedido.payment_status}</span>{pedido.payment_status === "paid" && pedido.cancellation_status !== "cancelled" && <span className="rounded-full bg-accent/10 px-3 py-1 text-accent">{rotuloAndamento(pedido.fulfillment_status)}</span>}{pedido.cancellation_status !== "none" && <span className="rounded-full bg-destructive/10 px-3 py-1 text-destructive">{rotulosCancelamento[pedido.cancellation_status] ?? pedido.cancellation_status}</span>}</div>
      <div className="mt-4 flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => abrir(pedido)}>Ver itens e detalhes</Button><Button size="sm" variant="outline" disabled={!podeEditarAndamento(pedido) || ocupado} onClick={() => abrir(pedido)}>Editar pedido</Button>{podeEditarAndamento(pedido) && pedido.fulfillment_status === "received" && <Button size="sm" disabled={ocupado} onClick={() => andamento.mutate({ data: { numero: pedido.numero, status: "approved", observacao: pedido.fulfillment_note } })}>Aprovar pedido</Button>}{!pedido.customer_hidden && !["requested", "cancelled"].includes(pedido.cancellation_status) && <Button size="sm" variant="ghost" className="text-destructive" disabled={ocupado} onClick={() => { setMotivo(""); setDecisao({ pedido, acao: "cancel" }); }}>Cancelar pedido</Button>}</div>
      {podeEditarAndamento(pedido) && <div className="mt-3 flex flex-wrap gap-2" aria-label={`Etapas do pedido ${pedido.numero}`}>{etapasParaEntrega(pedido.frete_servico).filter((item) => !["received", "approved"].includes(item)).map((item) => <Button key={item} size="sm" variant={pedido.fulfillment_status === item ? "default" : "outline"} aria-pressed={pedido.fulfillment_status === item} disabled={ocupado || pedido.fulfillment_status === item} onClick={() => andamento.mutate({ data: { numero: pedido.numero, status: item, observacao: pedido.fulfillment_note } })}>{rotuloAndamento(item)}</Button>)}</div>}
      {pedido.cancellation_status === "requested" && <div className="mt-4 border-t border-border pt-4"><p className="text-xs font-semibold text-muted-foreground">Motivo informado pelo cliente</p><p className="mt-1 whitespace-pre-wrap break-words text-sm text-foreground">{pedido.cancellation_reason}</p><div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="destructive" disabled={ocupado} onClick={() => setDecisao({ pedido, acao: "approve" })}>Aprovar cancelamento</Button><Button size="sm" variant="outline" disabled={ocupado} onClick={() => setDecisao({ pedido, acao: "reject" })}>Recusar solicitação</Button></div></div>}
    </li>)}</ul>}
    {consulta.hasNextPage && <Button className="mt-4 w-full" variant="outline" disabled={consulta.isFetchingNextPage} onClick={() => void consulta.fetchNextPage()}>{consulta.isFetchingNextPage ? "Carregando..." : "Carregar mais pedidos"}</Button>}
    <Dialog open={detalhe !== null} onOpenChange={(aberto) => { if (!aberto && !ocupado) setDetalhe(null); }}><DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl sm:max-w-2xl"><DialogHeader><DialogTitle>Pedido {detalhe?.numero}</DialogTitle><DialogDescription>Itens comprados e acompanhamento. Valores e produtos da compra são preservados.</DialogDescription></DialogHeader>{detalhe && <><div className="text-sm text-foreground"><p className="font-semibold">{detalhe.cliente.nome}</p><p className="break-all">{detalhe.cliente.email} · {detalhe.cliente.telefone}</p><p className="mt-2 break-words">{detalhe.cliente.endereco}</p><p className="mt-2">{detalhe.frete_servico ?? "Entrega a combinar"}</p></div><OrderItems itens={detalhe.itens}/><div className="text-sm text-muted-foreground"><p>Subtotal: {brl(Number(detalhe.subtotal))}</p><p>Frete: {detalhe.frete === null ? "A calcular" : brl(Number(detalhe.frete))}</p><p className="mt-1 font-bold text-foreground">Total: {brl(Number(detalhe.total))}</p></div>{podeEditarAndamento(detalhe) ? <form className="grid gap-3 border-t border-border pt-4" onSubmit={(event) => { event.preventDefault(); andamento.mutate({ data: { numero: detalhe.numero, status: etapa, observacao } }); }}><label htmlFor="etapa-pedido" className="text-sm font-semibold">Status do pedido</label><select id="etapa-pedido" className="w-full rounded-xl border border-border bg-background p-3 text-sm text-foreground" value={etapa} onChange={(event) => { const valor = etapasParaEntrega(detalhe.frete_servico).find((item) => item === event.target.value); if (valor) setEtapa(valor); }}>{etapasParaEntrega(detalhe.frete_servico).map((item) => <option key={item} value={item}>{rotuloAndamento(item)}</option>)}</select><label htmlFor="observacao-pedido" className="text-sm font-semibold">Observação para o cliente</label><textarea id="observacao-pedido" rows={3} maxLength={1000} className="w-full rounded-xl border border-border bg-background p-3 text-sm text-foreground" value={observacao} onChange={(event) => setObservacao(event.target.value)}/><Button type="submit" disabled={ocupado}>{andamento.isPending ? "Salvando..." : "Salvar alterações"}</Button></form> : <p className="text-sm text-muted-foreground">As etapas só podem ser alteradas em pedidos pagos e sem cancelamento em análise.</p>}</>}</DialogContent></Dialog>
    <AlertDialog open={decisao !== null} onOpenChange={(aberto) => { if (!aberto && !ocupado) setDecisao(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{decisao?.acao === "reject" ? "Recusar solicitação" : "Cancelar pedido"} {decisao?.pedido.numero}?</AlertDialogTitle><AlertDialogDescription>{decisao?.acao === "reject" ? "O pedido continuará ativo. O cliente verá que a solicitação foi recusada." : "O pedido será cancelado e o estoque retornará uma única vez. O pagamento NÃO é estornado automaticamente; se estiver pago, devolva o valor separadamente no Mercado Pago."}</AlertDialogDescription></AlertDialogHeader>{decisao?.acao === "cancel" && <><label htmlFor="motivo-admin" className="text-sm font-semibold">Motivo do cancelamento</label><textarea id="motivo-admin" rows={3} maxLength={1000} className="w-full rounded-xl border border-border bg-background p-3 text-sm" value={motivo} onChange={(event) => setMotivo(event.target.value)}/></>}<AlertDialogFooter><AlertDialogCancel disabled={ocupado}>Voltar</AlertDialogCancel><AlertDialogAction disabled={ocupado || !decisao || (decisao.acao === "cancel" && motivo.trim().length < 5)} onClick={(event) => { event.preventDefault(); if (decisao) mutacao.mutate(decisao); }}>{mutacao.isPending ? "Salvando..." : decisao?.acao === "reject" ? "Confirmar recusa" : "Confirmar cancelamento"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </section>;
}
