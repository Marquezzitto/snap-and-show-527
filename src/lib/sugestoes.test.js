import { test, expect } from "bun:test";
import { medidasDoTexto, medidasDoProduto, especificacaoRelogio, sugerir } from "./sugestoes";
const mk = (id, nome, categoria, preco, extra = {}) => ({ id, nome, desc: "", categoria, precoVista: preco, tamanhos: [], cores: [], ...extra });
test("lê medidas em vários formatos", () => {
  expect(medidasDoTexto("Pulseira Alpina 38mm/40mm/41mm").sort()).toEqual([38, 40, 41]);
  expect(medidasDoTexto("Pulseira milanesa 42 a 49mm")).toEqual([42, 44, 45, 46, 47, 49]);
  expect(medidasDoTexto("Pulseira 22mm")).toEqual([22]);
  expect(medidasDoTexto("Pulseira: 42/ 49mm").sort()).toEqual([42, 49]);
  expect(medidasDoTexto("GPS 5 ATM bateria 400mAh")).toEqual([]);
});
test("lê caixa e pulseira nas descrições reais", () => {
  const w = (desc, categoria = "Smartwatches") => ({ nome: "X", desc, tamanhos: [], categoria });
  expect(especificacaoRelogio(w("Bateria: 230mAh\n\nTamanho: 42mm\n\nTela: 1.85"))).toEqual({ caixa: [42], pulseira: [] });
  expect(especificacaoRelogio(w("Tamanho da caixa: 42mm\n\nPulseira 38/41mm\n\nPeso: 45g"))).toEqual({ caixa: [42], pulseira: [38, 41] });
  expect(especificacaoRelogio(w("Tamanho: 41*41*10.7MM\n\nPulseira: 18mm pino"))).toEqual({ caixa: [41], pulseira: [18] });
  expect(especificacaoRelogio(w("Tamanho: 49*44*14.4mm\n\n49mm\n\nIP68")).caixa).toEqual([49]);
  expect(especificacaoRelogio(w("Tamanho: 47 x 41 x 12 mm")).caixa).toEqual([47]);
  expect(especificacaoRelogio(w("de tamanho de 41mm. A tela")).caixa).toEqual([41]);
  expect(especificacaoRelogio(w("Estrutura: metálica | Pulseira: 20 mm | Cores")).pulseira).toEqual([20]);
  expect(especificacaoRelogio(w("Tamanho: 45mm \n\nPulseira: 22mm pino", "Wearzone"))).toEqual({ caixa: [45], pulseira: [22] });
});
test("relógio de 41mm recebe pulseiras 38/40/41, películas de 41mm e relógios de 41mm", () => {
  const w = mk("w", "GS10 Mini", "Smartwatches", 300, { desc: "41mm | Watch faces" });
  const outro = mk("w2", "W59 Mini", "Smartwatches", 320, { desc: "2ª geração | 41mm" });
  const grande = mk("w3", "XH9", "Smartwatches", 310, { desc: "Tradicional 48mm" });
  const pP = mk("b1", "Pulseira Oceana 38mm/40mm/41mm", "Pulseiras", 30);
  const pG = mk("b2", "Pulseira Oceana 42mm/44mm/45mm/47mm/49mm", "Pulseiras", 30);
  const pino = mk("b3", "Pulseira Milanesa de Pino 22mm", "Pulseiras", 30);
  const pel = mk("c1", "Película para smartwatches", "Acessórios", 10, { tamanhos: ["41mm", "45mm"] });
  const pel2 = mk("c2", "Película reforçada", "Acessórios", 10, { tamanhos: ["49mm"] });
  const s = sugerir(w, [w, outro, grande, pP, pG, pino, pel, pel2]);
  expect(s.rotulo).toBe("41mm");
  expect(s.pulseiras.map((x) => x.id)).toEqual(["b1"]);
  expect(s.protecoes.map((x) => x.id)).toEqual(["c1"]);
  expect(s.semelhantes.map((x) => x.id)).toEqual(["w2"]);
});
test("relógio com pulseira de pino 22mm recebe só pulseiras de 22mm", () => {
  const w = mk("w", "M9", "Premium", 300, { desc: "•Compatibilidade: Pulseiras 22mm\n\nTamanho: 46mm" });
  const pP = mk("b1", "Pulseira Oceana 38mm/40mm/41mm", "Pulseiras", 30);
  const pG = mk("b2", "Pulseira Oceana 42mm/44mm/45mm/49mm", "Pulseiras", 30);
  const pino = mk("b3", "Pulseira Milanesa de Pino 22mm", "Pulseiras", 30);
  expect(sugerir(w, [w, pP, pG, pino]).pulseiras.map((x) => x.id)).toEqual(["b3"]);
});
test("Wearzone sem pulseira informada não deduz pela caixa", () => {
  const w = mk("w", "Wearzone Action", "Wearzone", 300, { desc: "Com tamanho de 45 mm e borda em alumínio" });
  const pG = mk("b2", "Pulseira Oceana 42mm/44mm/45mm/49mm", "Pulseiras", 30);
  const s = sugerir(w, [w, pG]);
  expect(s.pulseiraConhecida).toBe(false);
  expect(s.caixaConhecida).toBe(true);
});
test("usa o tamanho escolhido na página", () => {
  const cap = mk("c", "Capinha", "Acessórios", 5, { tamanhos: ["41mm", "49mm"] });
  expect(medidasDoProduto(cap, "49mm")).toEqual([49]);
});
test("pulseira sugere relógios compatíveis; esgotados ficam de fora", () => {
  const b = mk("b", "Pulseira Alpina 38mm/40mm/41mm", "Pulseiras", 10);
  const w = mk("w", "A", "Smartwatches", 100, { desc: "41mm" });
  const w2 = mk("w2", "B", "Smartwatches", 110, { desc: "41mm" });
  const w3 = mk("w3", "C", "Smartwatches", 110, { desc: "49mm" });
  const s = sugerir(b, [b, w, w2, w3], undefined, (x) => x.id === "w2");
  expect(s.relogios.map((x) => x.id)).toEqual(["w"]);
});
test("relógio sem medida cadastrada mostra pulseiras gerais e avisa", () => {
  const w = mk("w", "S11", "Smartwatches", 100);
  const b = mk("b", "Pulseira X 38mm/41mm", "Pulseiras", 10);
  const s = sugerir(w, [w, b]);
  expect(s.pulseiraConhecida).toBe(false);
  expect(s.pulseiras.length).toBe(1);
});
