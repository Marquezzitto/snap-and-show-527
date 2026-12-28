import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site/SiteHeader";
import { AdminCupons } from "@/components/site/AdminCupons";
import { useIsAdmin } from "@/lib/estoque";

export const Route = createFileRoute("/_authenticated/admin_/cupons")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Cupons — Marks Imports" },
      { name: "description", content: "Gerencie os cupons de desconto da Marks Imports." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PaginaCupons,
});

function PaginaCupons() {
  const { isAdmin, checking } = useIsAdmin();
  if (checking) return <div className="p-12 text-center text-muted-foreground">Carregando...</div>;
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background">
        <SiteHeader />
        <div className="mx-auto max-w-md p-10 text-center">
          <h1 className="text-xl font-bold text-foreground">Acesso restrito</h1>
          <p className="mt-2 text-sm text-muted-foreground">Entre com a conta de administrador para gerenciar os cupons.</p>
          <Link to="/" className="mt-4 inline-block text-accent">Voltar à loja</Link>
        </div>
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-2xl font-black">Cupons</h1>
        <p className="mb-6 mt-1 text-xs text-muted-foreground">Campanha 10% OFF: um cupom por participante, válido por 30 dias.</p>
        <AdminCupons />
      </main>
    </div>
  );
}
