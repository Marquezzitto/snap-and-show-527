import { test, expect } from "vitest";
import { contarRelogios, pulseirasBrinde, MATERIAL_BRINDE, COMPATIBILIDADE_BRINDE } from "./promo";
test("2 relógios ganham 2 pulseiras", () => {
  expect(pulseirasBrinde(contarRelogios([{ categoria: "Smartwatches", qtd: 1 }, { categoria: "Wearzone", qtd: 1 }]))).toBe(2);
});
test("1 relógio e pulseiras não ganham brinde", () => {
  expect(pulseirasBrinde(contarRelogios([{ categoria: "Smartwatches", qtd: 1 }, { categoria: "Pulseiras", qtd: 3 }]))).toBe(0);
});
test("2 relógios iguais também ganham 2 pulseiras", () => {
  expect(pulseirasBrinde(contarRelogios([{ categoria: "Smartwatches", qtd: 2 }]))).toBe(2);
});
test("o brinde é de silicone", () => {
  expect(MATERIAL_BRINDE).toBe("silicone");
});
test("o brinde corresponde aos modelos comprados", () => {
  expect(COMPATIBILIDADE_BRINDE).toBe("modelos dos relógios comprados");
});
