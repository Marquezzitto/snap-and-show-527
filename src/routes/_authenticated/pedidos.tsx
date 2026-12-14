import {
  createFileRoute,
  Link,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ChevronRight, PackageOpen } from "lucide-react";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { Button } from "@/components/ui/button";
import { brl } from "@/lib/pricing";
import { SERVICO_RETIRADA } from "@/lib/entrega";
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
  const aguardando =
    pedido.payment_status === "not_requested" ||
    pedido.payment_status === "pending";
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
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Feito em{" "}
            {new Date(pedido.created_at).toLocaleDateString("pt-BR", {
              day: "2-digit",
              month: "long",
              year: "numeric",
            })}
          </p>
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
            {aguardando ? "Continuar para o pagamento" : "Ver detalhes do pedido"}
          </p>
        </div>
        <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 text-accent" />
      </Link>
    </li>
  );
}

function MeusPedidos() {
  const { user } = Route.useRouteContext();
  const { data: pedidos } = useSuspenseQuery(pedidosQueryOptions(user.id));

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-5 py-10">
        <h1 className="text-3xl font-black text-foreground">Minha conta</h1>
        <NavegacaoConta />
        <section aria-labelledby="titulo-pedidos" className="mt-8">
          <h2 id="titulo-pedidos" className="text-2xl font-bold text-foreground">
            Meus pedidos
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Acompanhe seus pedidos e continue os pagamentos que estiverem pendentes.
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
        </section>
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
