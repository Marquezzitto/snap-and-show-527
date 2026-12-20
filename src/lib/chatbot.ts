import { ENDERECO_RETIRADA } from "./entrega";
import { brl, PARCELAS, TAXA_MAQUININHA } from "./pricing";

export interface ProdutoChat {
  id: string;
  nome: string;
  categoria: string;
  precoVista: number;
  parcela: number;
}

export interface RespostaChat {
  texto: string;
  produtos?: ProdutoChat[];
}

export const WHATSAPP_TEXTO = "(11) 98597-8100";

const normalizar = (valor: string) =>
  valor
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const SEM_RESPOSTA = `Não encontrei essa informação por aqui. Fale com a nossa equipe pelo WhatsApp ${WHATSAPP_TEXTO} que ela te ajuda.`;

const assuntos: { chaves: string[]; texto: string }[] = [
  {
    chaves: ["cancel"],
    texto:
      'Para cancelar, entre no site, abra "Meus pedidos", escolha o pedido e peça o cancelamento. A loja recebe o aviso e analisa. Se o pedido já estava pago, o estorno é feito pela loja no Mercado Pago.',
  },
  {
    chaves: ["troca", "devol", "garantia", "defeito", "quebr", "reembolso"],
    texto: `Sobre troca, devolução e garantia, a equipe precisa avaliar cada caso. Fale com a gente pelo WhatsApp ${WHATSAPP_TEXTO}.`,
  },
  {
    chaves: ["retirada", "retirar", "buscar", "endereco", "onde fica", "localiz", "loja fisica"],
    texto: `Você pode retirar o pedido no local, sem frete: ${ENDERECO_RETIRADA}. O horário é combinado pelo WhatsApp ${WHATSAPP_TEXTO}.`,
  },
  {
    chaves: ["frete", "entrega", "entregam", "prazo", "envio", "enviam", "correio", "cep"],
    texto:
      "O frete é grátis em compras a partir de R$ 420,00. Abaixo disso, ele é calculado no carrinho pelo seu CEP, e o prazo aparece junto com o valor. Se preferir, também dá para retirar no local, sem frete.",
  },
  {
    chaves: [
      "pagamento",
      "pagar",
      "pago",
      "cartao",
      "pix",
      "boleto",
      "parcel",
      "credito",
      "debito",
      "forma",
    ],
    texto: `O pagamento é feito no checkout seguro do Mercado Pago, e as formas disponíveis aparecem lá. Dá para pagar à vista ou parcelar em ${PARCELAS}x, com taxa de ${(TAXA_MAQUININHA * 100).toFixed(0)}% da maquininha.`,
  },
  {
    chaves: ["pedido", "acompanhar", "rastre", "status", "chegou", "comprei"],
    texto:
      'Para acompanhar seu pedido, entre no site e abra "Meus pedidos". Lá aparecem as etapas: recebido, aprovado, em preparo, enviado e entregue.',
  },
  {
    chaves: ["conta", "cadastr", "login", "entrar", "senha"],
    texto:
      'Para comprar, é preciso ter uma conta no site, com nome, e-mail, telefone e endereço de entrega. Você cria e edita seus dados em "Minha conta".',
  },
  {
    chaves: [
      "contato",
      "whatsapp",
      "zap",
      "telefone",
      "email",
      "e-mail",
      "instagram",
      "atendente",
      "humano",
      "falar com",
    ],
    texto: `WhatsApp: ${WHATSAPP_TEXTO}\nE-mail: marksimportssp@gmail.com\nInstagram: @spmarks_imports`,
  },
  {
    chaves: ["horario", "funcionamento", "abre", "fecha"],
    texto: `Não tenho o horário de atendimento aqui. Pergunte pelo WhatsApp ${WHATSAPP_TEXTO}.`,
  },
];

const SAUDACOES = ["oi", "ola", "bom dia", "boa tarde", "boa noite", "eai", "e ai"];
const IGNORAR = new Set([
  "para",
  "pra",
  "com",
  "que",
  "uma",
  "uns",
  "tem",
  "voces",
  "quais",
  "qual",
  "quero",
  "queria",
  "gostaria",
  "saber",
  "mais",
  "sobre",
  "dos",
  "das",
  "por",
  "favor",
  "preco",
  "valor",
  "quanto",
  "custa",
  "comprar",
  "produto",
  "produtos",
  "vende",
  "vendem",
]);

export function buscarProdutos(texto: string, produtos: ProdutoChat[]): ProdutoChat[] {
  const palavras = normalizar(texto)
    .split(/[^a-z0-9]+/)
    .filter((p) => p.length >= 3 && !IGNORAR.has(p));
  if (palavras.length === 0) return [];
  return produtos
    .map((p) => {
      const alvo = normalizar(`${p.nome} ${p.categoria}`);
      return { p, pontos: palavras.filter((w) => alvo.includes(w)).length };
    })
    .filter((x) => x.pontos > 0)
    .sort((a, b) => b.pontos - a.pontos)
    .slice(0, 3)
    .map((x) => x.p);
}

export function responderChat(pergunta: string, produtos: ProdutoChat[]): RespostaChat {
  const texto = normalizar(pergunta).trim();
  if (!texto) return { texto: SEM_RESPOSTA };

  const assunto = assuntos.find((a) => a.chaves.some((c) => texto.includes(c)));
  if (assunto) return { texto: assunto.texto };

  const achados = buscarProdutos(pergunta, produtos);
  if (achados.length > 0) {
    return {
      texto:
        achados.length === 1
          ? "Encontrei este produto:"
          : "Encontrei estas opções. Confirme preço e disponibilidade na página do produto:",
      produtos: achados,
    };
  }

  if (
    /\b(categoria|catalogo|vitrine)\b/.test(texto) ||
    texto.includes("o que voces tem") ||
    texto.includes("o que vendem")
  ) {
    const categorias = Array.from(new Set(produtos.map((p) => p.categoria)));
    return {
      texto: `Temos estas categorias: ${categorias.join(", ")}. Diga o que procura, por exemplo "smartwatch" ou "fone".`,
    };
  }

  if (SAUDACOES.some((s) => texto === s || texto.startsWith(`${s} `))) {
    return {
      texto: "Olá! Como posso ajudar? Escolha um assunto abaixo ou digite o nome de um produto.",
    };
  }

  return { texto: SEM_RESPOSTA };
}

export const precoChat = (p: ProdutoChat) =>
  p.precoVista > 0
    ? `${brl(p.precoVista)} à vista ou ${PARCELAS}x de ${brl(p.parcela)}`
    : "Preço sob consulta pelo WhatsApp";
