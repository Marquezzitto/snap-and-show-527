import { describe, expect, test } from "bun:test";
import {
  origemRetornoSegura,
  pagamentoPodeSerIniciado,
  valorPagamentoConfere,
} from "./pagamento";

describe("disponibilidade do checkout", () => {
  test("permite iniciar ou continuar o pagamento depois de definir o frete", () => {
    expect(pagamentoPodeSerIniciado("not_requested", 0)).toBe(true);
    expect(pagamentoPodeSerIniciado("pending", 18.5)).toBe(true);
  });

  test("exige frete definido e bloqueia pedidos já pagos ou encerrados", () => {
    expect(pagamentoPodeSerIniciado("not_requested", null)).toBe(false);
    expect(pagamentoPodeSerIniciado("paid", 0)).toBe(false);
    expect(pagamentoPodeSerIniciado("refunded", 18.5)).toBe(false);
  });
});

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
