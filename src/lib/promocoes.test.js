import { describe, expect, test } from "bun:test";
import {
  descontoPercentual,
  fimDoDia,
  legendaPromocao,
  precoComPromocao,
  promocaoAtiva,
  promptFlyerGemini,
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
});
