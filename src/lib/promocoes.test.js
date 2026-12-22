import { describe, expect, test } from "bun:test";
import {
  descontoPercentual,
  fimDoDia,
  legendaPromocao,
  precoComPromocao,
  promocaoAtiva,
  promptFlyerGemini,
  brindeAtivo,
  textoBrinde,
  promptFlyerBrinde,
} from "./promocoes";

const promo = {
  product_id: "p-1",
  preco_original: 200,
  preco_promocional: 150,
  ends_at: "2026-12-25T02:59:59.000Z",
};

describe("promocoes", () => {
  test("promoção vale até o fim e depois volta ao preço normal", () => {
    expect(precoComPromocao(200, promo, new Date("2026-12-24T12:00:00Z"))).toBe(150);
    expect(precoComPromocao(200, promo, new Date("2026-12-25T03:00:00Z"))).toBe(200);
    expect(promocaoAtiva(undefined)).toBe(false);
  });
  test("produto sob consulta continua sob consulta", () => {
    expect(precoComPromocao(0, promo, new Date("2026-12-24T12:00:00Z"))).toBe(0);
  });
  test("desconto e fim do dia em Brasília", () => {
    expect(descontoPercentual(200, 150)).toBe(25);
    expect(fimDoDia("2026-12-24")).toBe("2026-12-25T02:59:59.000Z");
  });
  test("legenda traz preço de e por", () => {
    const l = legendaPromocao(
      [{ id: "p-1", nome: "Relógio X", original: 200, promocional: 150 }],
      promo.ends_at,
    );
    expect(l).toContain("Relógio X");
    expect(l).toContain("25% OFF");
    expect(l).toContain("24/12/2026");
  });
  test("prompt do Gemini traz os preços exatos e a validade", () => {
    const t = promptFlyerGemini(
      [{ nome: "Relógio X", original: 200, promocional: 150 }],
      promo.ends_at,
    );
    expect(t).toContain("Relógio X: de R$");
    expect(t).toContain("25% OFF");
    expect(t).toContain("até 24/12/2026");
    expect(t).toContain("marksimports.com.br");
  });
  test("brinde vale até o fim e o texto junta brinde, cor e extra", () => {
    const b = {
      product_id: "p-1",
      brinde_product_id: "p-2",
      brinde_cor: "Preto",
      brinde_extra: "2 pulseiras de silicone",
      ends_at: "2026-12-25T02:59:59.000Z",
    };
    expect(brindeAtivo(b, new Date("2026-12-24T12:00:00Z"))).toBe(true);
    expect(brindeAtivo(b, new Date("2026-12-25T03:00:00Z"))).toBe(false);
    expect(textoBrinde("Relógio Y", b)).toBe("Relógio Y (Preto) + 2 pulseiras de silicone");
    expect(textoBrinde("Relógio Y", { brinde_cor: "", brinde_extra: "" })).toBe("Relógio Y");
  });
  test("prompt do 2 por 1 traz os pares e a validade", () => {
    const t = promptFlyerBrinde(
      [{ nome: "Relógio X", brinde: "Relógio Y + 2 pulseiras" }],
      "2026-12-25T02:59:59.000Z",
    );
    expect(t).toContain("Comprou Relógio X, ganha Relógio Y + 2 pulseiras");
    expect(t).toContain("até 24/12/2026");
    expect(t).toContain("2 POR 1");
  });
});

describe("medidas das artes nos prompts", () => {
  test("prompts de flyer trazem as medidas do post, story e carrossel", async () => {
    const { promptFlyerBrinde: brinde, promptFlyerGemini: preco } = await import("./promocoes");
    for (const t of [
      brinde([{ nome: "A", brinde: "B" }], "2027-01-10T23:59:59-03:00"),
      preco([{ nome: "A", original: 100, promocional: 80 }], "2027-01-10T23:59:59-03:00"),
    ]) {
      expect(t).toContain("1080 x 1350");
      expect(t).toContain("1080 x 1920");
      expect(t).toContain("1500 x 500");
    }
  });
  test("prompt do carrossel e validação de link", async () => {
    const m = await import("./medidas-arte");
    expect(m.promptArteCarrossel("Ano Novo")).toContain("1500 x 500");
    expect(m.linkImagemValido("http://x.com/a.jpg")).toBeNull();
    expect(m.linkImagemValido("javascript:alert(1)")).toBeNull();
    expect(m.linkImagemValido("https://x.com/a.jpg")).toBe("https://x.com/a.jpg");
  });
});
