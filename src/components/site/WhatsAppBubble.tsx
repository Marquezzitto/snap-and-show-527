export const WHATSAPP = "5511985978100";
import { useEffect, useRef, useState } from "react";
import { useCatalog } from "@/lib/catalog";
import { precoChat, responderChat, type RespostaChat } from "@/lib/chatbot";
import { Instagram, MessageSquare, X } from "lucide-react";

export const INSTAGRAM_URL = "https://www.instagram.com/spmarks_imports/";

const sugestoes = [
  "Produtos",
  "Entrega e frete",
  "Formas de pagamento",
  "Retirada no local",
  "Acompanhar pedido",
  "Cancelar pedido",
  "Troca e garantia",
  "Contato",
];

type Mensagem = { role: "user" | "assistant"; content: string; resposta?: RespostaChat };

const abrirWhatsApp = (texto: string) =>
  window.open(
    `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texto)}`,
    "_blank",
    "noopener,noreferrer",
  );

export function WhatsAppBubble() {
  const [chat, setChat] = useState(false);
  const [texto, setTexto] = useState("");
  const [mensagens, setMensagens] = useState<Mensagem[]>([]);
  const fim = useRef<HTMLDivElement>(null);
  const { products } = useCatalog();

  useEffect(() => {
    fim.current?.scrollTo({ top: fim.current.scrollHeight });
  }, [mensagens]);

  function enviar(pergunta: string) {
    const t = pergunta.trim();
    if (!t) return;
    const alvo = t === "Produtos" ? "quais categorias vocês têm" : t;
    const resposta = responderChat(alvo, products);
    setMensagens((atuais) => [
      ...atuais,
      { role: "user", content: t },
      { role: "assistant", content: resposta.texto, resposta },
    ]);
    setTexto("");
  }

  const base =
    "flex h-12 w-12 items-center justify-center rounded-full shadow-lg transition-transform hover:scale-110";
  return (
    <div className="fixed bottom-20 right-4 z-40 flex flex-col items-end gap-3 md:bottom-5 print:hidden">
      {chat && (
        <div
          role="dialog"
          aria-label="Chat da loja"
          className="flex max-h-[70vh] w-[min(22rem,calc(100vw-2rem))] flex-col rounded-2xl border border-border bg-card shadow-xl"
        >
          <div className="flex items-start justify-between gap-2 border-b border-border p-4">
            <div>
              <p className="font-black text-foreground">Chat Marks Imports</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Atendimento com inteligência artificial. Pode errar: confirme valores na página do
                produto.
              </p>
            </div>
            <button
              type="button"
              aria-label="Fechar chat"
              onClick={() => setChat(false)}
              className="rounded-full p-1 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div
            ref={fim}
            className="flex-1 space-y-2 overflow-y-auto p-4 text-sm"
            aria-live="polite"
          >
            <p className="max-w-[85%] rounded-2xl bg-secondary px-3 py-2 text-foreground">
              Olá! Escolha um assunto ou digite o nome de um produto.
            </p>
            {mensagens.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : ""}>
                <p
                  className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 ${m.role === "user" ? "bg-accent text-accent-foreground" : "bg-secondary text-foreground"}`}
                >
                  {m.content}
                </p>
                {m.resposta?.produtos?.map((p) => (
                  <a
                    key={p.id}
                    href={`/produto/${p.id}`}
                    className="mt-2 block max-w-[85%] rounded-xl border border-border p-2 hover:border-accent"
                  >
                    <span className="block text-xs font-bold text-foreground">{p.nome}</span>
                    <span className="block text-xs text-muted-foreground">{precoChat(p)}</span>
                    <span className="block text-xs font-semibold text-accent">Ver produto</span>
                  </a>
                ))}
              </div>
            ))}
          </div>
          <div className="border-t border-border p-3">
            <div className="mb-2 flex gap-2 overflow-x-auto pb-1">
              {sugestoes.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => enviar(q)}
                  className="shrink-0 rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:border-accent hover:text-accent"
                >
                  {q}
                </button>
              ))}
            </div>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                enviar(texto);
              }}
            >
              <input
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                maxLength={500}
                placeholder="Escreva sua dúvida"
                aria-label="Sua dúvida"
                className="min-w-0 flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={!texto.trim()}
                className="rounded-xl bg-accent px-3 py-2 text-sm font-bold text-accent-foreground disabled:opacity-50"
              >
                Enviar
              </button>
            </form>
            <button
              type="button"
              onClick={() =>
                abrirWhatsApp(
                  "Olá! Vim pelo chat do site da Marks Imports e gostaria de falar com a equipe.",
                )
              }
              className="mt-2 w-full text-center text-xs font-semibold text-accent underline"
            >
              Falar com uma pessoa no WhatsApp
            </button>
          </div>
        </div>
      )}
      <button
        type="button"
        aria-label={chat ? "Fechar chat" : "Abrir chat de dúvidas"}
        aria-expanded={chat}
        onClick={() => setChat((v) => !v)}
        className={`${base} bg-accent text-accent-foreground`}
      >
        {chat ? <X className="h-6 w-6" /> : <MessageSquare className="h-6 w-6" />}
      </button>
      <a
        href={INSTAGRAM_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Instagram da Marks Imports"
        className={`${base} bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600 text-white`}
      >
        <Instagram className="h-6 w-6" />
      </a>
      <a
        href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent("Olá! Vim pelo site da Marks Imports.")}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Falar no WhatsApp"
        className="flex h-14 w-14 items-center justify-center rounded-full bg-whatsapp text-whatsapp-foreground shadow-lg transition-transform hover:scale-110"
      >
        <svg viewBox="0 0 24 24" className="h-7 w-7" fill="currentColor" aria-hidden="true">
          <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.49s1.07 2.89 1.22 3.09c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35M12.05 21.5h-.01a9.4 9.4 0 0 1-4.8-1.32l-.34-.2-3.57.94.95-3.48-.22-.36a9.4 9.4 0 0 1-1.44-5.02c0-5.2 4.23-9.43 9.44-9.43a9.4 9.4 0 0 1 9.43 9.44c0 5.2-4.23 9.43-9.44 9.43m8.03-17.46A11.3 11.3 0 0 0 12.05.72C5.8.72.7 5.8.7 12.07c0 2 .52 3.95 1.52 5.67L.6 23.62l6.02-1.58a11.3 11.3 0 0 0 5.42 1.38h.01c6.26 0 11.35-5.09 11.35-11.35 0-3.03-1.18-5.88-3.32-8.03" />
        </svg>
      </a>
    </div>
  );
}
