import { useState } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { listarPedidosAdmin, resolverCancelamento } from "@/lib/cancelamento.functions";
import { rotulosCancelamento, type FiltroPedidosAdmin } from "@/lib/cancelamento";
import { rotulosStatusPedido } from "@/lib/meus-pedidos";
import { brl } from "@/lib/pricing";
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

const filtros: { valor: FiltroPedidosAdmin; rotulo: string }[] = [
  { valor: "todos", rotulo: "Todos" },
  { valor: "solicitacoes", rotulo: "Cancelamentos pendentes" },
  { valor: "cancelados", rotulo: "Cancelados" },
];

export function AdminOrders() {
  const [filtro, setFiltro] = useState<FiltroPedidosAdmin>("todos");
  const [decisao, setDecisao] = useState<{ numero: string; acao: "approve" | "reject"; pago: boolean } | null>(null);
  const listar = useServerFn(listarPedidosAdmin);
  const resolver = useServerFn(resolverCancelamento);
  const queryClient = useQueryClient();
  const consulta = useInfiniteQuery({
    queryKey: ["admin-pedidos", filtro],
    queryFn: ({ pageParam }) => listar({ data: { offset: pageParam, filtro } }),
    initialPageParam: 0,
    getNextPageParam: (ultima, paginas) => ultima.length === 30 ? paginas.length * 30 : undefined,
  });
  const mutacao = useMutation({
    mutationFn: resolver,
    onSuccess: async ({ status }) => {
      await queryClient.invalidateQueries({ queryKey: ["admin-pedidos"] });
      toast.success(status === "cancelled" ? "Cancelamento aprovado e estoque atualizado." : "Solicitação recusada.");
      setDecisao(null);
    },
    onError: (error) => toast.error(error.message),
  });

  const pedidos = consulta.data?.pages.flat() ?? [];

  return (
    <section aria-labelledby="titulo-admin-pedidos" className="mb-8 rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="titulo-admin-pedidos" className="text-xl font-black text-foreground">Pedidos dos clientes</h2>
          <p className="mt-1 text-sm text-muted-foreground">Aprove ou recuse os cancelamentos. O cliente só vê o pedido cancelado depois da sua aprovação.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void consulta.refetch()} disabled={consulta.isRefetching}>
          {consulta.isRefetching ? "Atualizando..." : "Atualizar pedidos"}
        </Button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" aria-label="Filtrar pedidos">
        {filtros.map((item) => (
          <Button
            key={item.valor}
            type="button"
            size="sm"
            variant={filtro === item.valor ? "default" : "outline"}
            aria-pressed={filtro === item.valor}
            onClick={() => setFiltro(item.valor)}
          >
            {item.rotulo}
          </Button>
        ))}
      </div>

      {consulta.isLoading ? (
        <p className="mt-6 text-sm text-muted-foreground">Carregando pedidos...</p>
      ) : consulta.isError ? (
        <div className="mt-6">
          <p className="text-sm text-destructive">Não foi possível carregar os pedidos.</p>
          <Button className="mt-3" variant="outline" onClick={() => void consulta.refetch()}>Tentar novamente</Button>
        </div>
      ) : pedidos.length === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Nenhum pedido neste filtro.</p>
      ) : (
        <ul className="mt-5 space-y-3">
          {pedidos.map((pedido) => (
            <li key={pedido.numero} className="rounded-xl border border-border bg-background p-4">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                <div className="min-w-0">
                  <p className="font-bold text-foreground">{pedido.numero}</p>
                  <p className="mt-1 break-words text-sm text-foreground">{pedido.cliente.nome}</p>
                  <p className="break-all text-xs text-muted-foreground">{pedido.cliente.email}</p>
                  {pedido.cliente.telefone && <p className="text-xs text-muted-foreground">{pedido.cliente.telefone}</p>}
                </div>
                <p className="shrink-0 font-bold text-foreground">{brl(Number(pedido.total))}</p>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {new Date(pedido.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                {pedido.customer_hidden ? " · removido da lista do cliente" : ""}
              </p>
              <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
                <span className="rounded-full bg-secondary px-2.5 py-1 text-secondary-foreground">
                  {rotulosStatusPedido[pedido.payment_status] ?? pedido.payment_status}
                </span>
                {pedido.cancellation_status !== "none" && (
                  <span className={`rounded-full px-2.5 py-1 ${pedido.cancellation_status === "cancelled" ? "bg-destructive/10 text-destructive" : "bg-accent/10 text-accent"}`}>
                    {rotulosCancelamento[pedido.cancellation_status] ?? pedido.cancellation_status}
                  </span>
                )}
              </div>
              {pedido.cancellation_status === "requested" && (
                <div className="mt-4 border-t border-border pt-4">
                  <p className="text-xs font-semibold text-muted-foreground">Motivo informado pelo cliente</p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm text-foreground">{pedido.cancellation_reason}</p>
                  {pedido.payment_status === "paid" && (
                    <p className="mt-3 text-xs font-medium text-destructive">Este pedido está pago. A aprovação não estorna o valor: faça a devolução separadamente no Mercado Pago.</p>
                  )}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button size="sm" variant="destructive" disabled={mutacao.isPending} onClick={() => setDecisao({ numero: pedido.numero, acao: "approve", pago: pedido.payment_status === "paid" })}>
                      Aprovar cancelamento
                    </Button>
                    <Button size="sm" variant="outline" disabled={mutacao.isPending} onClick={() => setDecisao({ numero: pedido.numero, acao: "reject", pago: false })}>
                      Recusar solicitação
                    </Button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {consulta.hasNextPage && (
        <Button className="mt-4 w-full" variant="outline" disabled={consulta.isFetchingNextPage} onClick={() => void consulta.fetchNextPage()}>
          {consulta.isFetchingNextPage ? "Carregando..." : "Carregar mais pedidos"}
        </Button>
      )}

      <AlertDialog open={decisao !== null} onOpenChange={(aberto) => { if (!aberto && !mutacao.isPending) setDecisao(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{decisao?.acao === "approve" ? `Cancelar o pedido ${decisao.numero}?` : `Recusar o cancelamento de ${decisao?.numero}?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {decisao?.acao === "approve"
                ? "O pedido ficará cancelado para o cliente e o estoque será devolvido uma única vez."
                : "O pedido continuará ativo e o cliente verá que o cancelamento não foi aprovado."}
              {decisao?.acao === "approve" && decisao.pago ? " O pagamento não será estornado automaticamente; faça a devolução no Mercado Pago." : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={mutacao.isPending}>Voltar</AlertDialogCancel>
            <AlertDialogAction
              disabled={mutacao.isPending || !decisao}
              onClick={(event) => {
                event.preventDefault();
                if (decisao) mutacao.mutate({ data: { numero: decisao.numero, decisao: decisao.acao } });
              }}
            >
              {mutacao.isPending ? "Salvando..." : decisao?.acao === "approve" ? "Confirmar cancelamento" : "Confirmar recusa"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
