import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { criarCupom, editarCupom, listarCupons } from "@/lib/cupom.functions";
import { exibirCodigoCupom } from "@/lib/cupom";

type Cupom = Awaited<ReturnType<typeof listarCupons>>[number];

const ROTULO = { disponivel: "Disponível", usado: "Usado", expirado: "Expirado" } as const;
const COR = { disponivel: "text-accent", usado: "text-muted-foreground", expirado: "text-destructive" } as const;

function mensagem(pessoa: string, c: { codigo: string; percentual: number; expira_em: string }) {
  const nome = pessoa.replace(/^@/, "").trim();
  return `🎁 ${nome ? `Oi, ${nome}! ` : "Oi! "}Seu cupom ${c.percentual}%OFF da Marks Imports chegou!

🔑 Código: ${exibirCodigoCupom(c.codigo)}
📅 Válido até ${data(c.expira_em)} (30 dias)

Como usar: escolha pelo menos 1 smartwatch em marksimports.com.br e digite o código no campo "Cupom de desconto" na hora de pagar. O desconto vale para todo o carrinho. Frete grátis acima de R$ 420,00.

Uso único e pessoal. Continue seguindo @spmarks_imports para manter o benefício. 💙`;
}

function data(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
}

export function AdminCupons() {
  const criar = useServerFn(criarCupom);
  const listar = useServerFn(listarCupons);
  const editar = useServerFn(editarCupom);
  const [editando, setEditando] = useState<string | null>(null);
  const [novoNome, setNovoNome] = useState("");
  const [novoCodigo, setNovoCodigo] = useState("");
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
      const texto = mensagem(novo.instagram, novo);
      try { await navigator.clipboard.writeText(texto); toast.success(`Cupom ${exibirCodigoCupom(novo.codigo)} criado. Mensagem copiada para colar no direct.`); }
      catch { toast.success(`Cupom ${exibirCodigoCupom(novo.codigo)} criado.`); }
      setInstagram("");
      await carregar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível criar o cupom.");
    } finally {
      setGerando(false);
    }
  }

  function abrirEdicao(c: Cupom) { setEditando(c.codigo); setNovoNome(c.instagram); setNovoCodigo(c.codigo); }
  async function salvar(c: Cupom) {
    try {
      await editar({ data: { codigoAtual: c.codigo, instagram: novoNome, codigo: novoCodigo } });
      toast.success("Cupom atualizado.");
      setEditando(null);
      await carregar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    }
  }

  async function copiar(c: Cupom) {
    const texto = mensagem(c.instagram, c);
    try { await navigator.clipboard.writeText(texto); toast.success("Mensagem copiada."); } catch { toast.error("Não foi possível copiar."); }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-lg font-bold">Cupom 10%OFF (válido por 30 dias)</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Gere um cupom por pessoa que cumpriu as regras (seguir, curtir e comentar). Cada cupom vale uma única compra, com pelo menos 1 smartwatch, e vence 30 dias depois de criado.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <input
          value={instagram}
          onChange={(e) => setInstagram(e.target.value)}
          maxLength={60}
          placeholder="Nome ou @ da pessoa (vai no código do cupom)"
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
              <tr><th className="py-2 pr-3">Código</th><th className="pr-3">Pessoa</th><th className="pr-3">Criado</th><th className="pr-3">Vence</th><th className="pr-3">Status</th><th /></tr>
            </thead>
            <tbody>
              {cupons.map((c) => (
                <tr key={c.codigo} className="border-t border-border align-top">
                  {editando === c.codigo ? (
                    <>
                      <td className="py-2 pr-3"><input value={novoCodigo} onChange={(e) => setNovoCodigo(e.target.value.toUpperCase())} maxLength={24} className="w-44 rounded-lg border border-border bg-background px-2 py-1 font-mono text-sm" /></td>
                      <td className="pr-3"><input value={novoNome} onChange={(e) => setNovoNome(e.target.value)} maxLength={60} className="w-40 rounded-lg border border-border bg-background px-2 py-1 text-sm" /></td>
                      <td colSpan={3} className="pr-3 text-xs text-muted-foreground">Se o cupom já foi usado, só o nome pode mudar.</td>
                      <td className="whitespace-nowrap text-right">
                        <button onClick={() => salvar(c)} className="mr-3 text-xs font-semibold text-accent">Salvar</button>
                        <button onClick={() => setEditando(null)} className="text-xs font-semibold text-muted-foreground">Cancelar</button>
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="py-2 pr-3 font-mono font-semibold">{exibirCodigoCupom(c.codigo)}</td>
                      <td className="pr-3">{c.instagram || "—"}</td>
                      <td className="pr-3">{data(c.criado_em)}</td>
                      <td className="pr-3">{data(c.expira_em)}</td>
                      <td className={`pr-3 font-semibold ${COR[c.status]}`}>{ROTULO[c.status]}{c.pedido ? ` (${c.pedido})` : ""}</td>
                      <td className="whitespace-nowrap text-right">
                        <button onClick={() => abrirEdicao(c)} className="mr-3 text-xs font-semibold text-accent">Editar</button>
                        <button onClick={() => copiar(c)} className="text-xs font-semibold text-accent">Copiar mensagem</button>
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
