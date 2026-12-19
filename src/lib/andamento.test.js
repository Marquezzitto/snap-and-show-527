import { describe, expect, test } from "bun:test";
import { podeEditarAndamento, etapasParaEntrega } from "./andamento";
import { SERVICO_RETIRADA } from "./entrega";
describe("gestão de pedidos pagos", () => {
  const pedido = { payment_status: "paid", cancellation_status: "none", customer_hidden: false };
  test("permite acompanhar pedidos pagos", () => expect(podeEditarAndamento(pedido)).toBe(true));
  test("não aprova pedidos sem pagamento", () => {
    for (const payment_status of ["pending", "not_requested", "refunded", "charged_back"])
      expect(podeEditarAndamento({ ...pedido, payment_status })).toBe(false);
  });
  test("não movimenta pedidos cancelados ou em análise", () => {
    for (const cancellation_status of ["requested", "cancelled"])
      expect(podeEditarAndamento({ ...pedido, cancellation_status })).toBe(false);
    expect(podeEditarAndamento({ ...pedido, customer_hidden: true })).toBe(false);
  });
  test("retirada oferece separação e retirada, não envio ou rota", () => {
    expect(etapasParaEntrega(SERVICO_RETIRADA)).toContain("preparing");
    expect(etapasParaEntrega(SERVICO_RETIRADA)).toContain("ready_pickup");
    expect(etapasParaEntrega(SERVICO_RETIRADA)).not.toContain("sent");
    expect(etapasParaEntrega(SERVICO_RETIRADA)).not.toContain("in_transit");
  });
  test("entrega oferece envio e rota, não retirada", () => {
    expect(etapasParaEntrega("Entrega")).toContain("sent");
    expect(etapasParaEntrega("Entrega")).toContain("in_transit");
    expect(etapasParaEntrega("Entrega")).not.toContain("ready_pickup");
  });
});
