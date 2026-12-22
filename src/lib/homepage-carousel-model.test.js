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
  const s = (id) => ({ id, productId: "p", imagePath: "" });
  test("tira foto automática do catálogo para dar lugar à nova arte", async () => {
    const { abrirVaga } = await import("./homepage-carousel-model");
    const cheio = ["a", "default-1", "default-2", "b", "default-3"].map(s);
    const r = abrirVaga(cheio, s("nova"));
    expect(r.length).toBe(5);
    expect(r[0].id).toBe("nova");
    expect(r.some((x) => x.id === "a") && r.some((x) => x.id === "b")).toBe(true);
  });
  test("recusa quando os 5 lugares já são do administrador", async () => {
    const { abrirVaga } = await import("./homepage-carousel-model");
    expect(abrirVaga(["a", "b", "c", "d", "e"].map(s), s("nova"))).toBeNull();
  });
});
