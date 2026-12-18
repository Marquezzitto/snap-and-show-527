import {
  createFileRoute,
  Link,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useSuspenseQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { useCart } from "@/lib/cart";
import { useCatalog } from "@/lib/catalog";
import { excluirPedido, repetirPedido } from "@/lib/pedido-acoes.functions";
import { pedidoPodeSerExcluido } from "@/lib/pedido-acoes";
import { AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { ChevronRight, PackageOpen } from "lucide-react";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { AdminOrders } from "@/components/site/AdminOrders";
import { useIsAdmin } from "@/lib/estoque";
import { rotuloAndamento } from "@/lib/andamento";
import { Button } from "@/components/ui/button";
import { brl } from "@/lib/pricing";
import { SERVICO_RETIRADA } from "@/lib/entrega";
import { cancelamentoBloqueiaPagamento, rotulosCancelamento } from "@/lib/cancelamento";
import {
  pedidosQueryOptions,
  rotulosStatusPedido,
  type PedidoResumo,
} from "@/lib/meus-pedidos";

export const Route = createFileRoute("/_authenticated/pedidos")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Meus pedidos — Marks Imports" },
      {
        name: "description",
        content: "Acompanhe seus pedidos e pagamentos na Marks Imports.",
      },
      { property: "og:title", content: "Meus pedidos — Marks Imports" },
      {
        property: "og:description",
        content: "Acompanhe seus pedidos e pagamentos na Marks Imports.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(pedidosQueryOptions(context.user.id)),
  errorComponent: ErroPedidos,
  notFoundComponent: PedidosNaoEncontrados,
  component: MeusPedidos,
});

function NavegacaoConta() {
  return (
    <nav
      aria-label="Áreas da conta"
      className="mt-6 flex gap-2 border-b border-border"
    >
      <Link
        to="/conta"
        className="border-b-2 border-transparent px-4 py-3 text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        Meu cadastro
      </Link>
      <span
        aria-current="page"
        className="border-b-2 border-accent px-4 py-3 text-sm font-semibold text-foreground"
      >
        Meus pedidos
      </span>
    </nav>
  );
}

function classeStatus(status: string) {
  if (status === "paid") return "bg-whatsapp/10 text-whatsapp";
  if (status === "refunded" || status === "charged_back") {
    return "bg-destructive/10 text-destructive";
  }
  return "bg-accent/10 text-accent";
}

function CartaoPedido({ pedido }: { pedido: PedidoResumo }) {
  const queryClient = useQueryClient();
  const { user } = Route.useRouteContext();
  const { add, setOpen } = useCart();
  const { refresh } = useCatalog();
  const excluir = useServerFn(excluirPedido);
  const repetir = useServerFn(repetirPedido);
  const atualizar = () => queryClient.invalidateQueries({ queryKey: ["meus-pedidos", user.id] });
  const exclusao = useMutation({
    mutationFn: excluir,
    onSuccess: async () => { await atualizar(); toast.success("Pedido excluído da sua lista."); },
    onError: async (error) => { await atualizar(); toast.error(error.message); },
  });
  const repeticao = useMutation({
    mutationFn: repetir,
    onSuccess: async ({ itens }) => {
      if (!await refresh()) {
        toast.error("Não foi possível atualizar os preços. Tente novamente antes de repetir o pedido.");
        return;
      }
      for (const item of itens) add(item, item.qtd);
      setOpen(true);
      toast.success("Itens adicionados ao carrinho com os preços atuais. Confira antes de finalizar.");
    },
    onError: (error) => toast.error(error.message),
  });
  const aguardando = !cancelamentoBloqueiaPagamento(pedido.cancellation_status) && (
    pedido.payment_status === "not_requested" ||
    pedido.payment_status === "pending"
  );
  const status =
    rotulosStatusPedido[pedido.payment_status] ?? "Pedido recebido";

  return (
    <li>
      <Link
        to="/pedido/$numero"
        params={{ numero: pedido.numero }}
        aria-label={`Abrir pedido ${pedido.numero}`}
        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-2xl border border-border bg-card p-5 transition-colors hover:border-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring"
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className="font-bold text-foreground">{pedido.numero}</p>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${classeStatus(pedido.payment_status)}`}
            >
              {status}
            </span>
            {pedido.payment_status === "paid" && pedido.cancellation_status !== "cancelled" && (
              <span className="rounded-full bg-accent/10 px-2.5 py-1 text-xs font-semibold text-accent">{rotuloAndamento(pedido.fulfillment_status)}</span>
            )}
            {pedido.cancellation_status !== "none" && (
              <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
                {rotulosCancelamento[pedido.cancellation_status] ?? pedido.cancellation_status}
              </span>
            )}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Feito em{" "}
            {new Date(pedido.created_at).toLocaleDateString("pt-BR", {
              day: "2-digit",
              month: "long",
              year: "numeric",
            })}
          </p>
          {pedido.fulfillment_note && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-muted-foreground">{pedido.fulfillment_note}</p>}
          {pedido.frete_servico === SERVICO_RETIRADA && (
            <p className="mt-1 text-xs text-muted-foreground">
              Retirada no local
            </p>
          )}
          <p className="mt-3 text-lg font-bold text-foreground">
            {brl(Number(pedido.total))}
            {pedido.frete === null && (
              <span className="ml-1 text-xs font-normal text-muted-foreground">
                + frete a calcular
              </span>
            )}
          </p>
          <p className="mt-2 text-sm font-semibold text-accent">
            {pedido.cancellation_status === "requested"
              ? "Acompanhar solicitação de cancelamento"
              : aguardando ? "Continuar para o pagamento" : "Ver detalhes do pedido"}
          </p>
        </div>
        <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 text-accent" />
      </Link>
      <div className="mt-2 flex flex-wrap gap-2 px-1">
        <Button variant="outline" disabled={repeticao.isPending || exclusao.isPending} onClick={() => repeticao.mutate({ data: { numero: pedido.numero } })}>
          {repeticao.isPending ? "Conferindo itens..." : "Repetir pedido"}
        </Button>
        {pedidoPodeSerExcluido(pedido) && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" className="text-destructive" disabled={exclusao.isPending || repeticao.isPending}>
                {exclusao.isPending ? "Excluindo..." : "Excluir pedido"}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Excluir pedido {pedido.numero}?</AlertDialogTitle>
                <AlertDialogDescription>O pedido será removido da sua lista. Isso não cancela pagamentos no Mercado Pago. Se um pagamento for confirmado depois, o pedido voltará a aparecer. Pedidos pagos não podem ser excluídos.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Manter pedido</AlertDialogCancel>
                <AlertDialogAction onClick={() => exclusao.mutate({ data: { numero: pedido.numero } })}>Confirmar exclusão</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
    </li>
  );
}

function MeusPedidos() {
  const { user } = Route.useRouteContext();
  const { isAdmin, checking } = useIsAdmin();
  const { data: pedidos } = useSuspenseQuery(pedidosQueryOptions(user.id));

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className={`mx-auto px-5 py-10 ${isAdmin ? "max-w-5xl" : "max-w-3xl"}`}>
        <h1 className="text-3xl font-black text-foreground">Minha conta</h1>
        <NavegacaoConta />
        {checking ? <p className="mt-8 text-muted-foreground">Carregando pedidos...</p> : isAdmin ? <AdminOrders /> : <section aria-labelledby="titulo-pedidos" className="mt-8">
          <h2 id="titulo-pedidos" className="text-2xl font-bold text-foreground">
            Meus pedidos
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Acompanhe seus pedidos, continue pagamentos pendentes ou repita uma compra com os preços atuais.
          </p>

          {pedidos.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-border bg-card px-5 py-10 text-center">
              <PackageOpen aria-hidden="true" className="mx-auto h-10 w-10 text-accent" />
              <p className="mt-4 font-semibold text-foreground">
                Você ainda não fez nenhum pedido.
              </p>
              <Button asChild className="mt-5">
                <Link to="/">Ver produtos</Link>
              </Button>
            </div>
          ) : (
            <ul className="mt-6 space-y-3">
              {pedidos.map((pedido) => (
                <CartaoPedido key={pedido.numero} pedido={pedido} />
              ))}
            </ul>
          )}
        </section>}
      </main>
      <SiteFooter />
    </div>
  );
}

function ErroPedidos({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-lg px-5 py-20 text-center">
        <h1 className="text-2xl font-bold text-foreground">
          Não foi possível carregar seus pedidos
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Verifique sua conexão e tente novamente.
        </p>
        <Button
          className="mt-6"
          onClick={() => {
            void router.invalidate();
            reset();
          }}
        >
          Tentar novamente
        </Button>
      </main>
    </div>
  );
}

function PedidosNaoEncontrados() {
  return (
    <main className="mx-auto max-w-lg px-5 py-20 text-center">
      <h1 className="text-2xl font-bold text-foreground">Página não encontrada</h1>
      <Button asChild className="mt-6">
        <Link to="/pedidos">Voltar para meus pedidos</Link>
      </Button>
    </main>
  );
}
