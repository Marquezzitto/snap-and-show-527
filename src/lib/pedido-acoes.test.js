import { describe, test, expect } from "bun:test";
import { pedidoPodeSerExcluido, itensParaRepetir, adminPodeExcluirPedido, pedidoPrecisaDevolverEstoque, pedidoTemRegistroDePagamento } from "./pedido-acoes";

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

describe("exclusão de pedidos pelo administrador", () => {
  const base = { payment_status: "not_requested", paid_at: null, mp_payment_id: null, cancellation_status: "none" };
  test("permite pedido sem pagamento, pendente ou já cancelado", () => {
    expect(adminPodeExcluirPedido(base).permitido).toBe(true);
    expect(adminPodeExcluirPedido({ ...base, payment_status: "pending" }).permitido).toBe(true);
    expect(adminPodeExcluirPedido({ ...base, payment_status: "pending", cancellation_status: "cancelled" }).permitido).toBe(true);
    expect(adminPodeExcluirPedido({ ...base, cancellation_status: "rejected" }).permitido).toBe(true);
  });
  test("pedido cancelado sem pagamento pode ser excluído", () => {
    for (const payment_status of ["not_requested", "pending"]) {
      expect(adminPodeExcluirPedido({ ...base, payment_status, cancellation_status: "cancelled" }).permitido).toBe(true);
    }
  });
  test("pedido que teve pagamento nunca é excluído, nem cancelado", () => {
    for (const cancellation_status of ["none", "cancelled", "rejected"]) {
      for (const payment_status of ["paid", "refunded", "charged_back"]) {
        expect(adminPodeExcluirPedido({ ...base, payment_status, cancellation_status }).permitido).toBe(false);
      }
      expect(adminPodeExcluirPedido({ ...base, mp_payment_id: "123", cancellation_status }).permitido).toBe(false);
      expect(adminPodeExcluirPedido({ ...base, paid_at: "2026-12-14", cancellation_status }).permitido).toBe(false);
    }
  });
  test("identifica pedido com registro de pagamento", () => {
    expect(pedidoTemRegistroDePagamento(base)).toBe(false);
    expect(pedidoTemRegistroDePagamento({ ...base, payment_status: "pending" })).toBe(false);
    expect(pedidoTemRegistroDePagamento({ ...base, payment_status: "refunded" })).toBe(true);
    expect(pedidoTemRegistroDePagamento({ ...base, mp_payment_id: "123" })).toBe(true);
  });
  test("pedido ativo com pagamento pago, estornado, contestado ou com id do Mercado Pago fica guardado também", () => {
    for (const payment_status of ["paid", "refunded", "charged_back", "desconhecido"]) {
      expect(adminPodeExcluirPedido({ ...base, payment_status }).permitido).toBe(false);
    }
    expect(adminPodeExcluirPedido({ ...base, paid_at: "2026-12-14" }).permitido).toBe(false);
    expect(adminPodeExcluirPedido({ ...base, mp_payment_id: "123" }).permitido).toBe(false);
  });
  test("exige resolver o cancelamento em análise e explica o motivo", () => {
    const resultado = adminPodeExcluirPedido({ ...base, cancellation_status: "requested" });
    expect(resultado.permitido).toBe(false);
    expect(resultado.motivo).toContain("cancelamento em análise");
  });
  test("devolve estoque só quando ainda está reservado", () => {
    expect(pedidoPrecisaDevolverEstoque({ customer_hidden: false, cancellation_status: "none" })).toBe(true);
    expect(pedidoPrecisaDevolverEstoque({ customer_hidden: false, cancellation_status: "rejected" })).toBe(true);
    expect(pedidoPrecisaDevolverEstoque({ customer_hidden: false, cancellation_status: "cancelled" })).toBe(false);
    expect(pedidoPrecisaDevolverEstoque({ customer_hidden: true, cancellation_status: "none" })).toBe(false);
  });
});
