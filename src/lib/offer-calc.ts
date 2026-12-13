/** Teklif hesap kuralları — form (istemci) ve kayıt (sunucu) aynı fonksiyonu kullanır */
export type CalcItem = { quantity: number; extraPoints: number; unitPrice: number; extraPointPrice: number; taxRate: number };
export type CalcInput = { items: CalcItem[]; discountType: "percent" | "amount"; discountValue: number; transportCost: number; transportTaxRate?: number };

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const lineTotal = (i: CalcItem) => r2(i.quantity * i.unitPrice + i.extraPoints * i.extraPointPrice);

export function calcOffer({ items, discountType, discountValue, transportCost, transportTaxRate = 20 }: CalcInput) {
  const gross = r2(items.reduce((a, i) => a + lineTotal(i), 0));
  const discount = r2(Math.min(gross, discountType === "percent" ? (gross * Math.min(100, Math.max(0, discountValue))) / 100 : Math.max(0, discountValue)));
  const ratio = gross > 0 ? (gross - discount) / gross : 0;
  // iskonto kalemlere orantılı dağıtılır; KDV her kalemin kendi oranıyla
  const vatByRate = new Map<number, number>();
  for (const i of items) {
    const net = lineTotal(i) * ratio;
    vatByRate.set(i.taxRate, (vatByRate.get(i.taxRate) ?? 0) + (net * i.taxRate) / 100);
  }
  const transport = r2(Math.max(0, transportCost));
  if (transport) vatByRate.set(transportTaxRate, (vatByRate.get(transportTaxRate) ?? 0) + (transport * transportTaxRate) / 100);
  const subtotal = r2(gross - discount + transport);
  const vat = r2([...vatByRate.values()].reduce((a, b) => a + b, 0));
  return {
    gross, discount, transport, subtotal, vat, total: r2(subtotal + vat),
    vatBreakdown: [...vatByRate.entries()].filter(([, v]) => v > 0).sort((a, b) => a[0] - b[0]).map(([rate, v]) => ({ rate, amount: r2(v) })),
  };
}
