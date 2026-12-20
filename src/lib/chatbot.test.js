import { describe, expect, test } from "bun:test";
import { responderChat, buscarProdutos } from "./chatbot";

const produtos = [
  {
    id: "p-1",
    nome: "Smartwatch S12 Mini",
    categoria: "Smartwatches",
    precoVista: 200,
    parcela: 70,
  },
  { id: "p-2", nome: "Fone Bluetooth X", categoria: "Áudio", precoVista: 0, parcela: 0 },
];

describe("chatbot", () => {
  test("responde sobre frete e retirada", () => {
    expect(responderChat("Qual o prazo de entrega?", produtos).texto).toContain("R$ 420");
    expect(responderChat("posso retirar aí?", produtos).texto).toContain("Amador Bueno");
  });
  test("cancelamento vem antes de pedido", () => {
    expect(responderChat("quero cancelar meu pedido", produtos).texto).toContain("Meus pedidos");
    expect(responderChat("quero cancelar meu pedido", produtos).texto).toContain("estorno");
  });
  test("troca e garantia mandam para o WhatsApp sem inventar", () => {
    expect(responderChat("tem garantia?", produtos).texto).toContain("98597-8100");
  });
  test("busca produto sem acento e ignora palavras comuns", () => {
    expect(responderChat("quero um smartwatch", produtos).produtos?.[0]?.id).toBe("p-1");
    expect(buscarProdutos("audio", produtos)[0]?.id).toBe("p-2");
  });
  test("sem resposta cai no WhatsApp", () => {
    expect(responderChat("xyzabc", produtos).texto).toContain("WhatsApp");
  });
});
