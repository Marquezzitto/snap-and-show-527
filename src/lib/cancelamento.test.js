import { describe, expect, test } from "bun:test";
import {
  cancelamentoBloqueiaPagamento,
  cancelamentoPodeSerSolicitado,
} from "./cancelamento";

describe("solicitação de cancelamento pelo cliente", () => {
  const pedido = {
    cancellation_status: "none",
    payment_status: "paid",
    customer_hidden: false,
  };

  test("cliente solicita, mas o pedido ainda não fica cancelado", () => {
    expect(cancelamentoPodeSerSolicitado(pedido)).toBe(true);
    expect(pedido.cancellation_status).toBe("none");
  });

  test("uma solicitação em análise não pode ser duplicada", () => {
    expect(
      cancelamentoPodeSerSolicitado({ ...pedido, cancellation_status: "requested" }),
    ).toBe(false);
  });

  test("pedido cancelado não aceita nova solicitação", () => {
    expect(
      cancelamentoPodeSerSolicitado({ ...pedido, cancellation_status: "cancelled" }),
    ).toBe(false);
  });

  test("uma solicitação recusada pode ser revista em novo pedido do cliente", () => {
    expect(
      cancelamentoPodeSerSolicitado({ ...pedido, cancellation_status: "rejected" }),
    ).toBe(true);
  });
});

describe("pagamento durante o cancelamento", () => {
  test("análise e cancelamento bloqueiam um novo pagamento", () => {
    expect(cancelamentoBloqueiaPagamento("requested")).toBe(true);
    expect(cancelamentoBloqueiaPagamento("cancelled")).toBe(true);
  });

  test("recusa da administração não bloqueia o pagamento", () => {
    expect(cancelamentoBloqueiaPagamento("rejected")).toBe(false);
    expect(cancelamentoBloqueiaPagamento("none")).toBe(false);
  });
});
