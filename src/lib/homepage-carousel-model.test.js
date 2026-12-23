import { describe, expect, test } from "bun:test";
import { completarSlides, moveSlide, productSlidePath } from "./homepage-carousel-model";

describe("carousel product links", () => {
  test("opens the selected product's dedicated page", () => {    expect(productSlidePath({ id: "banner", productId: "p-0263", imagePath: "" })).toBe("/produto/p-0263");
  });
  test("reordering retains each image's selected product", () => {
    const slides = [{ id: "one", productId: "p-0263", imagePath: "one.jpg" }, { id: "two", productId: "p-0203", imagePath: "two.jpg" }];
    expect(moveSlide(slides, 0, 1)).toEqual([slides[1], slides[0]]);
  });
});

test("five photos preserve saved banners and complete with unique catalog products", () => {
  const saved = [{ id: "custom", productId: "p0", imagePath: "custom.jpg" }];
  const defaults = Array.from({ length: 6 }, (_, i) => ({ id: `default-${i}`, productId: `p${i}`, imagePath: "" }));
  const result = completarSlides(saved, defaults);
  expect(result).toHaveLength(5);
  expect(result[0]).toEqual(saved[0]);
  expect(new Set(result.map(s => s.productId)).size).toBe(5);
});

test("editing preserves a saved banner even when its product is hidden", () => {
  const hidden = { id: "hidden", productId: "hidden-product", imagePath: "keep.jpg" };
  const defaults = Array.from({ length: 5 }, (_, i) => ({ id: `d${i}`, productId: `p${i}`, imagePath: "" }));
  expect(completarSlides([hidden], defaults)[0]).toEqual(hidden);
});
describe("abrirVaga", () => {
  const s = (id, extra = {}) => ({ id, productId: "p", imagePath: "", ...extra });
  test("tira foto automática do catálogo para dar lugar à nova arte", async () => {
    const { abrirVaga } = await import("./homepage-carousel-model");
    const cheio = ["a", "default-1", "default-2", "b", "default-3"].map((id) => s(id));
    const r = abrirVaga(cheio, s("nova"));
    expect(r.length).toBe(5);
    expect(r[0].id).toBe("nova");
    expect(r.some((x) => x.id === "a") && r.some((x) => x.id === "b")).toBe(true);
  });
  test("não limita as imagens do administrador", async () => {
    const { abrirVaga } = await import("./homepage-carousel-model");
    const muitas = ["a", "b", "c", "d", "e", "f", "g"].map((id) => s(id));
    const r = abrirVaga(muitas, s("nova"));
    expect(r.length).toBe(8);
    expect(r[0].id).toBe("nova");
  });
  test("completarSlides mantém todas as imagens salvas, sem cortar em 5", () => {
    const salvas = ["a", "b", "c", "d", "e", "f"].map((id) => s(id, { productId: id }));
    expect(completarSlides(salvas, []).length).toBe(6);
  });
  test("arte de promoção troca a arte anterior do mesmo produto", async () => {
    const { comArtePromocao, semArtePromocao } = await import("./homepage-carousel-model");
    const base = [s("x", { productId: "m9", promo: true, imagePath: "velha.jpg" }), s("y", { productId: "outro" })];
    const r = comArtePromocao(base, s("z", { productId: "m9", promo: true, imagePath: "nova.jpg" }));
    expect(r.filter((x) => x.promo && x.productId === "m9").map((x) => x.id)).toEqual(["z"]);
    expect(r.some((x) => x.id === "y")).toBe(true);
    expect(semArtePromocao(r, "m9").some((x) => x.promo)).toBe(false);
  });
});

describe("mesclarAutomaticos", () => {
  const slide = (id, extra = {}) => ({ id, productId: "", imagePath: "", ...extra });
  test("Natal entra no começo por padrão; promoção só entra depois de publicada", async () => {
    const { mesclarAutomaticos } = await import("./homepage-carousel-model");
    const autos = [slide("promo:a", { auto: "promo" }), slide("natal", { auto: "natal" })];
    const r = mesclarAutomaticos([slide("foto")], autos);
    expect(r.map((x) => x.id)).toEqual(["natal", "foto"]);
  });
  test("respeita a ordem salva pelo admin e remove promoção encerrada", async () => {
    const { mesclarAutomaticos } = await import("./homepage-carousel-model");
    const salvos = [
      slide("foto"),
      slide("natal", { auto: "natal" }),
      slide("promo:velha", { auto: "promo" }),
      slide("promo:a", { auto: "promo" }),
    ];
    const autos = [slide("promo:a", { auto: "promo" }), slide("natal", { auto: "natal" })];
    expect(mesclarAutomaticos(salvos, autos).map((x) => x.id)).toEqual(["foto", "natal", "promo:a"]);
  });
  test("publicar com a foto troca a arte da IA e tirar remove os dois", async () => {
    const { publicarFotoPromocao, tirarPromocaoDoCarrossel } = await import("./homepage-carousel-model");
    const base = [slide("arte", { productId: "m9", promo: true, imagePath: "a.jpg" }), slide("x")];
    const pub = publicarFotoPromocao(base, "promo", "m9");
    expect(pub.map((s) => s.id)).toEqual(["promo:m9", "x"]);
    expect(tirarPromocaoDoCarrossel(pub, "promo", "m9").map((s) => s.id)).toEqual(["x"]);
  });
});
