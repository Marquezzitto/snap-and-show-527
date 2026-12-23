/** Medidas oficiais das artes da Marks Imports. Todo prompt para a IA deve usar estas medidas. */
export interface MedidaArte {
  nome: string;
  largura: number;
  altura: number;
  proporcao: string;
  dica: string;
}

export const MEDIDAS_ARTE = {
  carrossel: {
    nome: "Carrossel do site",
    largura: 1500,
    altura: 500,
    proporcao: "3:1",
    dica: "Imagem horizontal. Todos os slides do site têm a mesma altura (380 px no computador). Em telas menores as laterais são cortadas: deixe textos, preços e o produto na faixa central de 1000 x 500 px e não coloque nada importante nos 250 px de cada lado.",
  },
  post: {
    nome: "Post do Instagram (feed)",
    largura: 1080,
    altura: 1350,
    proporcao: "4:5",
    dica: "Imagem vertical. Deixe uma margem de segurança de 60 px nas bordas.",
  },
  story: {
    nome: "Stories do Instagram",
    largura: 1080,
    altura: 1920,
    proporcao: "9:16",
    dica: "Imagem vertical. Deixe livres os 250 px do topo e os 250 px da base, onde o Instagram mostra botões.",
  },
} as const satisfies Record<string, MedidaArte>;

export type FormatoArte = keyof typeof MEDIDAS_ARTE;

export function textoMedida(formato: FormatoArte): string {
  const m = MEDIDAS_ARTE[formato];
  return `${m.nome}: ${m.largura} x ${m.altura} px (proporção ${m.proporcao}). ${m.dica}`;
}

/** Bloco de texto com as medidas, para colar dentro dos prompts do Gemini. */
export function blocoMedidasPrompt(formatos: FormatoArte[]): string {
  const linhas = formatos.map((f, i) => `${i + 1}. ${textoMedida(f)}`).join("\n");
  return `MEDIDAS OBRIGATÓRIAS (crie uma imagem separada para cada formato, respeitando exatamente largura x altura em pixels, sem bordas brancas e sem cortar textos):\n${linhas}`;
}

/** Prompt para a arte que vai no carrossel do site. */
export function promptArteCarrossel(tema: string): string {
  const assunto = tema.trim() || "uma promoção da loja";
  return `Crie a arte do banner do carrossel da página inicial do site da Marks Imports (loja de smartwatches, fones e acessórios importados) sobre: ${assunto}.

${blocoMedidasPrompt(["carrossel"])}

Informações que devem aparecer: marksimports.com.br e WhatsApp (11) 98597-8100.

Estilo: moderno e tecnológico, fundo escuro com detalhes em roxo e amarelo, texto em português do Brasil, sem erros de acentuação, grande e legível no celular. Se eu enviar fotos dos produtos, use-as na arte. Entregue em JPG ou PNG, com no máximo 5 MB.`;
}

/** Aceita só links https de imagem para o carrossel. */
export function linkImagemValido(valor: string): string | null {
  try {
    const url = new URL(valor.trim());
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function ehLinkExterno(caminho: string): boolean {
  return /^https:\/\//i.test(caminho);
}
