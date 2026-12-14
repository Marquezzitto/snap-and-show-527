export type ModalidadeEntrega = "entrega" | "retirada";
export const ENDERECO_RETIRADA = "Avenida Amador Bueno da Veiga, 1127";
export const SERVICO_RETIRADA = "Retirada no local";
export const ORIENTACAO_RETIRADA = "Combine o horário de retirada pelo WhatsApp da loja.";

export function cadastroParaPedidoCompleto(
  perfil: { nome: string; email: string; telefone: string; cep: string; rua: string; numero: string; bairro: string; cidade: string; estado: string },
  modalidade: ModalidadeEntrega,
) {
  const campos = [perfil.nome, perfil.email, perfil.telefone];
  if (modalidade === "entrega") campos.push(perfil.cep, perfil.rua, perfil.numero, perfil.bairro, perfil.cidade, perfil.estado);
  return campos.every((valor) => Boolean(valor?.trim()));
}

export async function resolverFretePedido(
  modalidade: ModalidadeEntrega,
  subtotal: number,
  freteId: string | null,
  cotar: () => Promise<{ id: string; nome: string; preco: number; prazo: number }[] | null>,
) {
  if (modalidade === "retirada") return { frete: 0, servico: SERVICO_RETIRADA };
  if (subtotal >= 420) return { frete: 0, servico: "Grátis (acima de R$ 420)" };
  const escolhida = (await cotar())?.find((opcao) => opcao.id === freteId);
  return { frete: escolhida?.preco ?? null, servico: escolhida ? `${escolhida.nome} (${escolhida.prazo} dias úteis)` : "A calcular" };
}
