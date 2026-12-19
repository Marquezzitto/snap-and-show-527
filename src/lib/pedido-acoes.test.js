import { describe, test, expect } from "bun:test";
import { pedidoPodeSerExcluido, itensParaRepetir } from "./pedido-acoes";

describe("exclusão de pedidos", () => {
  const pedido = { payment_status: "not_requested", paid_at: null, mp_payment_id: null };
  test("permite apenas pedidos sem pagamento confirmado", () => {
    expect(pedidoPodeSerExcluido(pedido)).toBe(true);
    expect(pedidoPodeSerExcluido({ ...pedido, payment_status: "pending" })).toBe(true);
  });
  test("não permite excluir pagamentos confirmados ou estornados", () => {
    for (const payment_status of ["paid", "refunded", "charged_back", "unknown"]) {
      expect(pedidoPodeSerExcluido({ ...pedido, payment_status })).toBe(false);
    }
    expect(pedidoPodeSerExcluido({ ...pedido, paid_at: "2026-12-14" })).toBe(false);
    expect(pedidoPodeSerExcluido({ ...pedido, mp_payment_id: "123" })).toBe(false);
  });
  test("não esconde cancelamento em análise nem pedido cancelado", () => {
    expect(pedidoPodeSerExcluido({ ...pedido, cancellation_status: "requested" })).toBe(false);
    expect(pedidoPodeSerExcluido({ ...pedido, cancellation_status: "cancelled" })).toBe(false);
    expect(pedidoPodeSerExcluido({ ...pedido, cancellation_status: "rejected" })).toBe(true);
  });
});

describe("repetição de pedidos", () => {
  const produtos = [{ id: "p1", codigo: "001", nome: "Relógio", cores: ["Preto"], tamanhos: [], precoVista: 200 }];
  const linhas = [{ codigo: "001", cor: "Preto", tam: "", qtd: 2, unit: 10 }];
  test("preserva opções e quantidade sem copiar preço antigo ou cobrar", () => {
    expect(itensParaRepetir(linhas, produtos, {})).toEqual([{ id: "p1", cor: "Preto", tam: "", qtd: 2 }]);
  });
  test("bloqueia produtos removidos, sem preço e opções indisponíveis", () => {
    expect(() => itensParaRepetir(linhas, [], {})).toThrow();
    expect(() => itensParaRepetir(linhas, [{ ...produtos[0], precoVista: 0 }], {})).toThrow();
    expect(() => itensParaRepetir([{ ...linhas[0], cor: "Azul" }], produtos, {})).toThrow();
  });
  test("confere estoque por cor e soma linhas da mesma opção", () => {
    expect(() => itensParaRepetir(linhas, produtos, { "001:Preto": 0 })).toThrow();
    expect(() => itensParaRepetir([...linhas, ...linhas], produtos, { "001:Preto": 3 })).toThrow();
    expect(itensParaRepetir(linhas, produtos, { "001:Preto": 2 })).toHaveLength(1);
  });
});
