import { useEffect, useState } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

/** Exclusão em duas confirmações: primeiro o aviso, depois a confirmação final. */
export function ExcluirPedidoDialog({
  numero,
  aberto,
  ocupado,
  detalhe,
  onFechar,
  onConfirmar,
}: {
  numero: string;
  aberto: boolean;
  ocupado: boolean;
  detalhe?: string;
  onFechar: () => void;
  onConfirmar: () => void;
}) {
  const [etapa, setEtapa] = useState<1 | 2>(1);
  useEffect(() => {
    if (aberto) setEtapa(1);
  }, [aberto]);

  return (
    <AlertDialog
      open={aberto}
      onOpenChange={(novo) => {
        if (!novo && !ocupado) onFechar();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {etapa === 1 ? `Excluir o pedido ${numero}?` : `Tem certeza? Última confirmação`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {etapa === 1
              ? `O pedido será apagado da sua lista e da lista do cliente.${detalhe ? ` ${detalhe}` : ""}`
              : `Excluir o pedido ${numero} é definitivo e não pode ser desfeito.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={ocupado}>Voltar</AlertDialogCancel>
          {etapa === 1 ? (
            <Button variant="destructive" onClick={() => setEtapa(2)}>
              Continuar
            </Button>
          ) : (
            <Button variant="destructive" disabled={ocupado} onClick={onConfirmar}>
              {ocupado ? "Excluindo..." : "Sim, excluir definitivamente"}
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
