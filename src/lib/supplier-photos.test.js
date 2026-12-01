import { expect, test } from "bun:test";
import galleries from "../data/supplierPhotos.json";
import { mergePhotoColors, supplierColorPhotos } from "../data/supplier-photo-model";

test("retains every imported supplier image, including variant-only images", () => {
  expect(Object.keys(galleries)).toHaveLength(135);
  const all = new Set(Object.values(galleries).flatMap((g) => g.photos));
  expect(all.size).toBe(2154);
  for (const gallery of Object.values(galleries)) {
    for (const variant of gallery.variants) {
      for (const photo of variant.photos) expect(gallery.photos).toContain(photo);
    }
  }
});

test("product 0093 has its four supplier color photos and general photo", () => {
  const gallery = galleries["0093"];
  expect(gallery.photos).toHaveLength(5);
  expect(Object.keys(gallery.colors).sort()).toEqual(["Azul Marinho", "Cinza", "Preto", "Verde Militar"]);
  expect(gallery.colors["Preto"]).not.toBe(gallery.colors["Cinza"]);
});

test("color matching preserves the store labels and accepts accent differences", () => {
  expect(supplierColorPhotos({ Rose: "rose.webp", "AZUL MARINHO": "azul.webp" }, ["Rosé", "Azul Marinho"])).toMatchObject({ "Rosé": "rose.webp", "Azul Marinho": "azul.webp" });
});

test("supplier photo colors become selectable without removing existing colors", () => {
  expect(mergePhotoColors(["Rosé", "Preto"], { Rose: "rose.webp", Cinza: "cinza.webp" })).toEqual(["Rosé", "Preto", "Cinza"]);
  expect(mergePhotoColors([], galleries["0093"].colors)).toEqual(["Azul Marinho", "Cinza", "Preto", "Verde Militar"]);
});