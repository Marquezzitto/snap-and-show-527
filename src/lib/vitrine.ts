import type { Produto } from "@/data/products";

export function normalizarBusca(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

function termosBusca(value: string) {
  return normalizarBusca(value).split(/\s+/).filter(Boolean).map((word) => {
    if (/^relogios?$/.test(word)) return "smartwatch";
    return word.length > 4 && word.endsWith("s") ? word.slice(0, -1) : word;
  });
}

export function buscarProdutos(products: Produto[], busca: string) {
  const termos = termosBusca(busca);
  if (!termos.length) return { diretos: products, semelhantes: [] as Produto[] };
  const diretos = products.filter((p) => {
    const texto = termosBusca(`${p.nome} ${p.desc} ${p.categoria} ${p.codigo ?? ""}`).join(" ");
    return termos.every((term) => texto.includes(term));
  });
  const ids = new Set(diretos.map((p) => p.id));
  const categorias = new Set(diretos.map((p) => p.categoria));
  const semelhantes = products.filter((p) => {
    if (ids.has(p.id)) return false;
    const texto = termosBusca(`${p.nome} ${p.categoria} ${p.codigo ?? ""}`).join(" ");
    return categorias.has(p.categoria) || termos.some((term) => texto.includes(term));
  });
  return { diretos, semelhantes };
}

export function ordenarProdutos(products: Produto[], ordem: string) {
  const lista = [...products];
  if (ordem === "menor-preco" || ordem === "maior-preco") {
    return lista.sort((a, b) => {
      if (a.precoVista <= 0 || b.precoVista <= 0) return Number(a.precoVista <= 0) - Number(b.precoVista <= 0);
      return ordem === "menor-preco" ? a.precoVista - b.precoVista : b.precoVista - a.precoVista;
    });
  }
  if (ordem === "nome-az" || ordem === "nome-za") return lista.sort((a, b) => (ordem === "nome-az" ? 1 : -1) * a.nome.localeCompare(b.nome, "pt-BR"));
  return lista;
}
