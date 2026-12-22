const LIMITE = 5 * 1024 * 1024;

/**
 * Fotos de celular costumam passar de 5 MB. Se for o caso, reduz a imagem (JPG) no próprio
 * aparelho antes de enviar. Devolve null se não for possível ficar abaixo do limite.
 */
export async function prepararImagem(file: File): Promise<File | null> {
  if (file.size <= LIMITE) return file;
  try {
    const bitmap = await createImageBitmap(file);
    for (const largura of [2400, 1800, 1200]) {
      const escala = Math.min(1, largura / bitmap.width);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * escala);
      canvas.height = Math.round(bitmap.height * escala);
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.88));
      if (blob && blob.size <= LIMITE) {
        return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
      }
    }
  } catch {
    return null;
  }
  return null;
}
