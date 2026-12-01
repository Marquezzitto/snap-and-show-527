export interface SupplierGallery {
  supplierId: number;
  photos: string[];
  colors: Record<string, string>;
  variants: { sku: string; options: Record<string, string>; photos: string[] }[];
}

function colorKey(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function supplierColorPhotos(colors: Record<string, string>, productColors: string[]) {
  const result = { ...colors };
  for (const color of productColors) {
    const match = Object.keys(colors).find((name) => colorKey(name) === colorKey(color));
    if (match && colors[match]) result[color] = colors[match];
  }
  return result;
}

export function mergePhotoColors(existing: string[], colors: Record<string, string>) {
  const result = [...existing];
  for (const color of Object.keys(colors)) {
    if (!result.some((name) => colorKey(name) === colorKey(color))) result.push(color);
  }
  return result;
}