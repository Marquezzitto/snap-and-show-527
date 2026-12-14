import { describe, expect, test } from "bun:test";
import { origemRetornoSegura, valorPagamentoConfere } from "./pagamento";

describe("retorno do Mercado Pago", () => {
  test("aceita o domínio HTTPS da loja", () => {
    expect(origemRetornoSegura("https://marksimports.com.br")).toBe("https://marksimports.com.br");
  });

  test("não devolve o cliente para uma origem externa ou de edição", () => {
    expect(origemRetornoSegura("https://exemplo.com")).toBe("https://marksimports.com.br");
    expect(origemRetornoSegura("https://id-preview--projeto.lovable.app")).toBe("https://marksimports.com.br");
  });
});

describe("conferência do pagamento", () => {
  test("aceita o mesmo valor em reais", () => {
    expect(valorPagamentoConfere(321.04, 321.04, "BRL")).toBe(true);
  });

  test("recusa valor ou moeda diferente do pedido", () => {
    expect(valorPagamentoConfere(321.04, 320.04, "BRL")).toBe(false);
    expect(valorPagamentoConfere(321.04, 321.04, "USD")).toBe(false);
  });
});
