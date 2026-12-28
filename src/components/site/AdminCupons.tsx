import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { criarCupom, listarCupons } from "@/lib/cupom.functions";

type Cupom = Awaited<ReturnType<typeof listarCupons>>[number];

const ROTULO = { disponivel: "Disponível", usado: "Usado", expirado: "Expirado" } as const;
const COR = { disponivel: "text-accent", usado: "text-muted-foreground", expirado: "text-destructive" } as const;

function data(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
}

export function AdminCupons() {
  const criar = useServerFn(criarCupom);
  const listar = useServerFn(listarCupons);
  const [cupons, setCupons] = useState<Cupom[]>([]);
  const [instagram, setInstagram] = useState("");
  const [gerando, setGerando] = useState(false);
  const [carregando, setCarregando] = useState(true);

  const carregar = useCallback(async () => {
    try {
      setCupons(await listar());
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível carregar os cupons.");
    } finally {
      setCarregando(false);
    }
  }, [listar]);

  useEffect(() => { void carregar(); }, [carregar]);

  async function gerar() {
    setGerando(true);
    try {
      const novo = await criar({ data: { instagram } });
      const texto = `Seu cupom Marks Imports: ${novo.codigo}\n${novo.percentual}% de desconto em compras com pelo menos 1 smartwatch, em marksimports.com.br. Válido até ${data(novo.expira_em)} (30 dias). Uso único. Para continuar com o benefício, siga @spmarks_imports.`;
      try { await navigator.clipboard.writeText(texto); toast.success(`Cupom ${novo.codigo} criado. Mensagem copiada para colar no direct.`); }
      catch { toast.success(`Cupom ${novo.codigo} criado.`); }
      setInstagram("");
      await carregar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível criar o cupom.");
    } finally {
      setGerando(false);
    }
  }

  async function copiar(c: Cupom) {
    const texto = `Seu cupom Marks Imports: ${c.codigo}\n${c.percentual}% de desconto em compras com pelo menos 1 smartwatch, em marksimports.com.br. Válido até ${data(c.expira_em)}. Uso único. Para continuar com o benefício, siga @spmarks_imports.`;
    try { await navigator.clipboard.writeText(texto); toast.success("Mensagem copiada."); } catch { toast.error("Não foi possível copiar."); }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-lg font-bold">Cupom de 10% (válido por 30 dias)</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Gere um cupom por pessoa que cumpriu as regras (seguir, curtir e comentar). Cada cupom vale uma única compra, com pelo menos 1 smartwatch, e vence 30 dias depois de criado.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <input
          value={instagram}
          onChange={(e) => setInstagram(e.target.value)}
          maxLength={60}
          placeholder="@instagram da pessoa (opcional)"
          className="min-w-0 flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm"
        />
        <button onClick={gerar} disabled={gerando} className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">
          {gerando ? "Gerando..." : "Gerar cupom"}
        </button>
      </div>

      <div className="mt-5 overflow-x-auto">
        {carregando ? <p className="text-sm text-muted-foreground">Carregando...</p> : cupons.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum cupom criado ainda.</p> : (
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr><th className="py-2 pr-3">Código</th><th className="pr-3">Instagram</th><th className="pr-3">Criado</th><th className="pr-3">Vence</th><th className="pr-3">Status</th><th /></tr>
            </thead>
            <tbody>
              {cupons.map((c) => (
                <tr key={c.codigo} className="border-t border-border">
                  <td className="py-2 pr-3 font-mono font-semibold">{c.codigo}</td>
                  <td className="pr-3">{c.instagram || "—"}</td>
                  <td className="pr-3">{data(c.criado_em)}</td>
                  <td className="pr-3">{data(c.expira_em)}</td>
                  <td className={`pr-3 font-semibold ${COR[c.status]}`}>{ROTULO[c.status]}{c.pedido ? ` (${c.pedido})` : ""}</td>
                  <td className="text-right"><button onClick={() => copiar(c)} className="text-xs font-semibold text-accent">Copiar mensagem</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
