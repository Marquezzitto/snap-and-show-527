import { useState } from "react";
import { toast } from "sonner";
import { Copy, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

/** Botão "Ver prompt": abre uma janela com o prompt pronto para copiar e colar no Gemini. */
export function PromptDialog({
  prompt,
  titulo = "Prompt para o Gemini",
  rotulo = "Ver prompt",
  variant = "outline",
}: {
  prompt: string;
  titulo?: string;
  rotulo?: string;
  variant?: "outline" | "default";
}) {
  const [aberto, setAberto] = useState(false);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(prompt);
      toast.success("Prompt copiado. Cole no Gemini e peça a arte.");
    } catch {
      toast.error("Não foi possível copiar. Selecione o texto e copie manualmente.");
    }
  }
  return (
    <Dialog open={aberto} onOpenChange={setAberto}>
      <DialogTrigger asChild>
        <Button size="sm" variant={variant}>
          <FileText aria-hidden="true" className="mr-1.5 h-4 w-4" /> {rotulo}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>
            Copie o texto, cole no Gemini e peça as artes. Se tiver as fotos dos produtos, envie
            junto.
          </DialogDescription>
        </DialogHeader>
        <textarea
          readOnly
          value={prompt}
          rows={16}
          aria-label={titulo}
          onFocus={(e) => e.currentTarget.select()}
          className="w-full rounded-xl border border-border bg-secondary px-3 py-2 font-mono text-xs text-foreground"
        />
        <Button onClick={() => void copiar()}>
          <Copy aria-hidden="true" className="mr-1.5 h-4 w-4" /> Copiar prompt
        </Button>
      </DialogContent>
    </Dialog>
  );
}
