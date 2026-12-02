import { test, expect } from "vitest";
import { contarRelogios, pulseirasBrinde } from "./promo";
test("2 relógios ganham 2 pulseiras", () => {
  expect(pulseirasBrinde(contarRelogios([{ categoria: "Smartwatches", qtd: 1 }, { categoria: "Wearzone", qtd: 1 }]))).toBe(2);
});
test("1 relógio e pulseiras não ganham brinde", () => {
  expect(pulseirasBrinde(contarRelogios([{ categoria: "Smartwatches", qtd: 1 }, { categoria: "Pulseiras", qtd: 3 }]))).toBe(0);
});
