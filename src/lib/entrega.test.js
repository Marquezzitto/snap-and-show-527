import { describe, test, expect } from "bun:test";
import { cadastroParaPedidoCompleto, resolverFretePedido, SERVICO_RETIRADA } from "./entrega.ts";

describe("retirada sem frete", () => {
  test("retirada cobra zero, não consulta transportadora e preserva subtotal", async () => {
    let consultas = 0;
    const resultado = await resolverFretePedido("retirada", 176.57, "pac", async () => { consultas++; return [{ id: "pac", nome: "PAC", preco: 25, prazo: 3 }]; });
    expect(resultado).toEqual({ frete: 0, servico: SERVICO_RETIRADA });
    expect(consultas).toBe(0);
    expect(176.57 + resultado.frete).toBe(176.57);
  });
  test("entrega mantém o frete escolhido", async () => {
    expect(await resolverFretePedido("entrega", 150, "pac", async () => [{ id: "pac", nome: "PAC", preco: 25, prazo: 3 }])).toEqual({ frete: 25, servico: "PAC (3 dias úteis)" });
  });
  test("entrega sem cotação permanece a calcular", async () => {
    expect((await resolverFretePedido("entrega", 150, null, async () => null)).frete).toBeNull();
  });
  test("entrega acima do mínimo mantém frete grátis", async () => {
    expect((await resolverFretePedido("entrega", 420, null, async () => { throw new Error("Não deve cotar"); })).frete).toBe(0);
  });
  test("retirada exige contato mas não endereço de entrega", () => {
    const perfil = { nome: "Cliente", email: "cliente@example.com", telefone: "11999999999", cep: "", rua: "", numero: "", bairro: "", cidade: "", estado: "" };
    expect(cadastroParaPedidoCompleto(perfil, "retirada")).toBe(true);
    expect(cadastroParaPedidoCompleto(perfil, "entrega")).toBe(false);
    expect(cadastroParaPedidoCompleto({ ...perfil, telefone: "" }, "retirada")).toBe(false);
  });
});
