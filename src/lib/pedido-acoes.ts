import { z } from "zod";

export function pedidoPodeSerExcluido(pedido: {
  payment_status: string;
  paid_at: string | null;
  mp_payment_id: string | null;
  cancellation_status?: string;
}) {
  return ["not_requested", "pending"].includes(pedido.payment_status) &&
    pedido.paid_at === null && pedido.mp_payment_id === null &&
    !["requested", "cancelled"].includes(pedido.cancellation_status ?? "none");
}

const linhaSchema = z.object({
  codigo: z.string().min(1),
  cor: z.string().default(""),
  tam: z.string().default(""),
  qtd: z.number().int().min(1).max(50),
});

export function itensParaRepetir(
  linhas: unknown,
  produtos: { id: string; codigo?: string; nome: string; cores: string[]; tamanhos: string[]; precoVista: number }[],
  estoque: Record<string, number>,
) {
  const itens = z.array(linhaSchema).min(1).max(60).parse(linhas).map((linha) => {
    const produto = produtos.find((p) => p.codigo === linha.codigo);
    if (!produto || produto.precoVista <= 0 ||
      (linha.cor && !produto.cores.includes(linha.cor)) ||
      (linha.tam && !produto.tamanhos.includes(linha.tam))) {
      throw new Error(`O produto ${linha.codigo} ou sua opção não está disponível. Confira o catálogo.`);
    }
    return { id: produto.id, cor: linha.cor, tam: linha.tam, qtd: linha.qtd, codigo: linha.codigo };
  });
  const quantidades = new Map<string, number>();
  for (const item of itens) {
    const chaveCor = `${item.codigo}:${item.cor}`;
    const chave = estoque[chaveCor] !== undefined ? chaveCor : item.codigo;
    quantidades.set(chave, (quantidades.get(chave) ?? 0) + item.qtd);
  }
  for (const [chave, quantidade] of quantidades) {
    const disponivel = estoque[chave];
    if (disponivel !== undefined && quantidade > disponivel) {
      throw new Error(`Estoque insuficiente para ${chave}. Confira o catálogo.`);
    }
  }
  return itens.map(({ codigo: _codigo, ...item }) => item);
}
