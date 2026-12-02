/** Promoção de Natal: na compra de 2 relógios, o cliente ganha 2 pulseiras (escolhidas pelo WhatsApp). */
export const CATEGORIAS_RELOGIO = ["Smartwatches", "Premium", "Wearzone", "Celulares de pulso"];
export const RELOGIOS_PROMO = 2;

export function contarRelogios(itens: { categoria: string; qtd: number }[]): number {
  return itens.filter((i) => CATEGORIAS_RELOGIO.includes(i.categoria)).reduce((s, i) => s + i.qtd, 0);
}

/** Cada 2 relógios garantem 2 pulseiras de brinde. */
export function pulseirasBrinde(relogios: number): number {
  return Math.floor(relogios / RELOGIOS_PROMO) * 2;
}
