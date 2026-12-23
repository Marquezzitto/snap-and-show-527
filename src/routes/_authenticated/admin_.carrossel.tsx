import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site/SiteHeader";
import { HomepageCarouselEditor } from "@/components/site/HomepageCarouselEditor";
import { useIsAdmin } from "@/lib/estoque";

export const Route = createFileRoute("/_authenticated/admin_/carrossel")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Carrossel — Marks Imports" },
      { name: "description", content: "Gerencie as imagens do carrossel da página inicial." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PaginaCarrossel,
});

function PaginaCarrossel() {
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
            Entre com a conta de administrador para gerenciar o carrossel.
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
        <h1 className="sr-only">Carrossel da página inicial</h1>
        <HomepageCarouselEditor />
      </main>
    </div>
  );
}
