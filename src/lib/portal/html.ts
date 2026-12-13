import "server-only";

/** HTML kaçışı (Blade {{ }} ile aynı) */
export const e = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[c]!);

/** Blade: JSON.parse('@json(...)') eşdeğeri; tek tırnaklı JS dizgesine gömülür, </script> kapanamaz */
export const jsJson = (v: unknown) => JSON.stringify(v).replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

/** Şablondaki __X__ yer tutucularını doldurur; eksik/fazla yer tutucu geliştirmede hata verir */
export function doldur(sablon: string, d: Record<string, string>) {
  let s = sablon;
  for (const [k, v] of Object.entries(d)) {
    const y = `__${k}__`;
    if (!s.includes(y)) throw new Error(`Yer tutucu yok: ${y}`);
    s = s.split(y).join(v);
  }
  return s;
}

const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const GUNLER = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
/** "12 Aralık 2026, Cumartesi" */
export const uzunTarih = (d = new Date()) => `${d.getDate()} ${AYLAR[d.getMonth()]} ${d.getFullYear()}, ${GUNLER[d.getDay()]}`;
