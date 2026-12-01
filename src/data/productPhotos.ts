import drivePhotos from "./drivePhotos.json";
import { watchPhotos } from "./watchPhotos";
import type { Produto } from "./products";
import type { ProductOverride } from "@/lib/catalog";
import supplierPhotos from "./supplierPhotos.json";
import { supplierColorPhotos, type SupplierGallery } from "./supplier-photo-model";

const photos = drivePhotos as Record<string, { photos: string[]; colors: Record<string, string> }>;
const supplier = supplierPhotos as Record<string, SupplierGallery>;

export function getProductPhotos(product: Produto, override?: ProductOverride) {
  const code = product.codigo ?? "";
  const source = photos[code];
  const supplierGallery = supplier[code];
  const gallery = [...new Set([...(override?.fotos_adicionais ?? []), ...(supplierGallery?.photos ?? []), ...(source?.photos ?? []), ...(watchPhotos[code] ?? []), ...(product.imagem ? [product.imagem] : [])])].filter((photo) => !override?.fotos_ocultas.includes(photo));
  const colors = Object.fromEntries(Object.entries({ ...(source?.colors ?? {}), ...supplierColorPhotos(supplierGallery?.colors ?? {}, product.cores), ...(override?.fotos_cores ?? {}) }).filter(([, src]) => !!src && gallery.includes(src)));
  return { gallery, colors };
}