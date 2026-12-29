import { test, expect } from "bun:test";
import { aplicarDescontoCupom, cupomExpirado, expiraEmCupom, normalizarCodigoCupom, statusCupom, temAparelho } from "./cupom";
test("cupom vale 30 dias e depois expira", () => {
  const criado = new Date("2026-12-28T12:00:00Z");
  const expira = expiraEmCupom(criado);
  expect(expira.toISOString()).toBe("2027-01-27T12:00:00.000Z");
  expect(cupomExpirado(expira, new Date("2027-01-27T11:59:59Z"))).toBe(false);
  expect(cupomExpirado(expira, new Date("2027-01-27T12:00:00Z"))).toBe(true);
  expect(cupomExpirado(expira, new Date("2027-03-01T00:00:00Z"))).toBe(true);
});
test("exige ao menos um aparelho", () => {
  expect(temAparelho(["Pulseiras", "Acessórios"])).toBe(false);
  expect(temAparelho(["Pulseiras", "Smartwatches"])).toBe(true);
  expect(temAparelho(["Kits"])).toBe(true);
  expect(temAparelho(["Óculos IA"])).toBe(false);
});
test("desconto de 10% em centavos e brinde de valor zero fica intacto", () => {
  const r = aplicarDescontoCupom([
    { unit: 199.9, qtd: 2, total: 399.8 },
    { unit: 0, qtd: 2, total: 0 },
  ], 10);
  expect(r.linhas[0].unit).toBe(179.91);
  expect(r.linhas[0].total).toBe(359.82);
  expect(r.linhas[1].total).toBe(0);
  expect(r.desconto).toBe(39.98);
});
test("normaliza o código digitado", () => {
  expect(normalizarCodigoCupom(" marks10-ab 12cd ")).toBe("MARKS10-AB12CD");
});
test("status do cupom", () => {
  const futuro = new Date(Date.now() + 86_400_000).toISOString();
  const passado = new Date(Date.now() - 86_400_000).toISOString();
  expect(statusCupom({ expira_em: futuro, usado: false })).toBe("disponivel");
  expect(statusCupom({ expira_em: passado, usado: false })).toBe("expirado");
  expect(statusCupom({ expira_em: futuro, usado: true })).toBe("usado");
});
import { montarCodigoCupom } from "./cupom";
test("código traz 10OFF e o nome da pessoa", () => {
  expect(montarCodigoCupom("@João da Silva", "ABC123")).toBe("10OFF-JOAODASILV-ABC");
  expect(montarCodigoCupom("", "ABC123")).toBe("10OFF-ABC123");
  expect(/^[A-Z0-9-]{4,24}$/.test(montarCodigoCupom("maria.souza_9999", "XYZ789"))).toBe(true);
});
import { exibirCodigoCupom } from "./cupom";
test("mostra 10%OFF e o site aceita com ou sem o %", () => {
  expect(exibirCodigoCupom("10OFF-JOAO-K7Q")).toBe("10%OFF-JOAO-K7Q");
  expect(normalizarCodigoCupom("10%off-joao-k7q")).toBe("10OFF-JOAO-K7Q");
});
