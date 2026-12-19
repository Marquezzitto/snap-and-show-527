const ORIGENS_PERMITIDAS = new Set([
  "marksimports.com.br",
  "www.marksimports.com.br",
  "marksimports-com-br.lovable.app",
]);

export const ORIGEM_PUBLICA = "https://marksimports.com.br";

export function pagamentoPodeSerIniciado(
  status: string,
  frete: number | null,
): boolean {
  return (
    (status === "not_requested" || status === "pending") &&
    frete !== null
  );
}

/** Só usa como retorno uma origem HTTPS pertencente à loja. */
export function origemRetornoSegura(origem: string): string {
  try {
    const url = new URL(origem);
    if (
      url.protocol === "https:" &&
      ORIGENS_PERMITIDAS.has(url.hostname.toLowerCase())
    ) {
      return url.origin;
    }
  } catch {
    // Uma origem inválida sempre cai no domínio público da loja.
  }

  return ORIGEM_PUBLICA;
}

/** Compara em centavos para não aprovar um pagamento de valor ou moeda diferente. */
export function valorPagamentoConfere(
  totalPedido: number,
  totalPago: number,
  moeda: string,
): boolean {
  return (
    moeda === "BRL" &&
    Number.isFinite(totalPedido) &&
    Number.isFinite(totalPago) &&
    Math.round(totalPedido * 100) === Math.round(totalPago * 100)
  );
}
