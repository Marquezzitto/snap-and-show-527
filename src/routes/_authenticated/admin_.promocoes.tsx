import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site/SiteHeader";
import { AdminPromocoes } from "@/components/site/AdminPromocoes";
import { AdminBrindes } from "@/components/site/AdminBrindes";
import { useIsAdmin } from "@/lib/estoque";

export const Route = createFileRoute("/_authenticated/admin_/promocoes")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Promoções — Marks Imports" },
      { name: "description", content: "Gerencie as promoções da Marks Imports." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PaginaPromocoes,
});

function PaginaPromocoes() {
  const { isAdmin, checking } = useIsAdmin();

  if (checking) {
    return <div className="p-12 text-center text-muted-foreground">Carregando...</div>;
  }
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background">
        <SiteHeader />
        <div className="mx-auto max-w-md p-10 text-center">
          <h1 className="text-xl font-bold text-foreground">Acesso restrito</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Entre com a conta de administrador para gerenciar as promoções.
          </p>
          <Link to="/" className="mt-4 inline-block text-accent">
            Voltar à loja
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-2xl font-black">Promoções</h1>
        <p className="mb-6 mt-1 text-xs text-muted-foreground">
          Promoção de preço e 2 por 1. As promoções ativas entram no carrossel da página inicial.
        </p>
        <div className="mb-6">
          <AdminPromocoes />
        </div>
        <div className="mb-6">
          <AdminBrindes />
        </div>
      </main>
    </div>
  );
}
