import type { ItemPedido } from "@/lib/andamento";
import { brl } from "@/lib/pricing";

export function OrderItems({ itens }: { itens: ItemPedido[] }) {
  return <ul aria-label="Itens do pedido" className="space-y-3">
    {itens.map((item, index) => <li key={`${item.codigo}-${item.cor}-${item.tam}-${index}`} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 rounded-xl bg-secondary/50 p-3 text-sm">
      <div className="min-w-0">
        <p className="break-words font-semibold text-foreground">{item.nome}</p>
        <p className="mt-1 break-words text-xs text-muted-foreground">{item.codigo && `Código: ${item.codigo} · `}Quantidade: {item.qtd}{item.cor && ` · Cor: ${item.cor}`}{item.tam && ` · Tamanho: ${item.tam}`}</p>
        <p className="mt-1 text-xs text-muted-foreground">{brl(item.unit)} por unidade</p>
      </div>
      <p className="font-bold text-foreground">{brl(item.total)}</p>
    </li>)}
  </ul>;
}
