/** Natal: 2 relógios iguais ou diferentes dão 2 pulseiras de silicone compatíveis com os modelos comprados. */
export const CATEGORIAS_RELOGIO = ["Smartwatches", "Premium", "Wearzone", "Celulares de pulso"];
export const RELOGIOS_PROMO = 2;
export const MATERIAL_BRINDE = "silicone";
export const COMPATIBILIDADE_BRINDE = "modelos dos relógios comprados";

export function contarRelogios(itens: { categoria: string; qtd: number }[]): number {
  return itens.filter((i) => CATEGORIAS_RELOGIO.includes(i.categoria)).reduce((s, i) => s + i.qtd, 0);
}

/** Cada 2 relógios garantem 2 pulseiras de brinde. */
export function pulseirasBrinde(relogios: number): number {
  return Math.floor(relogios / RELOGIOS_PROMO) * 2;
}
