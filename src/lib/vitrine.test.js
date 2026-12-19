import { test, expect } from "bun:test";
import { buscarProdutos, ordenarProdutos } from "./vitrine";
const products = [
  { id: "a", nome: "GS10 Mini", desc: "Relógio inteligente", categoria: "Smartwatches", codigo: "001", precoVista: 200 },
  { id: "b", nome: "GS11 Mini", desc: "", categoria: "Smartwatches", codigo: "002", precoVista: 100 },
  { id: "c", nome: "Fone Bluetooth", desc: "", categoria: "Fones", precoVista: 0 },
];
test("menor preço ordena toda a lista e coloca sob consulta no final", () => {
  expect(ordenarProdutos(products, "menor-preco").map(p => p.id)).toEqual(["b", "a", "c"]);
});
test("maior preço coloca sob consulta no final", () => {
  expect(ordenarProdutos(products, "maior-preco").map(p => p.id)).toEqual(["a", "b", "c"]);
});
test("ordena nomes nas duas direções sem alterar origem", () => {
  expect(ordenarProdutos(products, "nome-az").map(p => p.id)).toEqual(["c", "a", "b"]);
  expect(ordenarProdutos(products, "nome-za").map(p => p.id)).toEqual(["b", "a", "c"]);
  expect(products.map(p => p.id)).toEqual(["a", "b", "c"]);
});
test("busca retorna o modelo e semelhantes da categoria sem duplicação", () => {
  const result = buscarProdutos(products, "gs10");
  expect(result.diretos.map(p => p.id)).toEqual(["a"]);
  expect(result.semelhantes.map(p => p.id)).toEqual(["b"]);
});
test("busca ignora acentos, aceita relógios e não inventa resultado inexistente", () => {
  expect(buscarProdutos(products, "relógios").diretos.map(p => p.id)).toEqual(["a", "b"]);
  expect(buscarProdutos(products, "xyz999")).toEqual({ diretos: [], semelhantes: [] });
});
