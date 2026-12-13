/* Orijinal window.duzlemRenkPaleti — takvim renk etiketleri */
export type RenkSatir = { anahtar: string; ad: string; renk: string };
export const RENK_EN_COK = 12;
export const RENK_VARSAYILAN: RenkSatir[] = [
  { anahtar: "acil", ad: "Acil", renk: "#dc2626" }, { anahtar: "beklemede", ad: "Beklemede", renk: "#ca8a04" },
  { anahtar: "tamamlandi", ad: "Tamamlandı", renk: "#16a34a" }, { anahtar: "musteri_onayi", ad: "Müşteri onayı bekliyor", renk: "#9333ea" },
  { anahtar: "kontrol", ad: "Kontrol edilecek", renk: "#db2777" }, { anahtar: "planlandi", ad: "Planlandı", renk: "#2563eb" },
];
const TR: Record<string, string> = { ç: "c", ğ: "g", ı: "i", İ: "i", ö: "o", ş: "s", ü: "u", Ç: "c", Ğ: "g", Ö: "o", Ş: "s", Ü: "u" };
export function anahtarUret(ad: string, mevcut: string[]) {
  let n = String(ad).replace(/[çğıİöşüÇĞÖŞÜ]/g, (c) => TR[c]).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 20).replace(/_+$/g, "");
  if (!n) n = "etiket";
  if (!mevcut.includes(n)) return n;
  for (let i = 2; ; i++) { const r = `_${i}`, k = n.slice(0, 20 - r.length).replace(/_+$/g, "") + r; if (!mevcut.includes(k)) return k; }
}
export function yaziRengi(hex: string) {
  const t = /^#([0-9a-f]{6})$/i.exec(hex || ""); if (!t) return "#000000";
  const c = [0, 2, 4].map((i) => { const v = parseInt(t[1].substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const L = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return 1.05 / (L + 0.05) >= (L + 0.05) / 0.05 ? "#ffffff" : "#000000";
}
export function satirEkle(l: RenkSatir[], yeni: string[]) {
  const n = l.map((x) => ({ ...x })); if (n.length >= RENK_EN_COK) return { liste: n, yeniAnahtarlar: [...yeni] };
  const k = anahtarUret("", n.map((x) => x.anahtar)); n.push({ anahtar: k, ad: "", renk: "#2563eb" });
  return { liste: n, yeniAnahtarlar: [...yeni, k] };
}
export function satirDegistir(l: RenkSatir[], i: number, alan: "ad" | "renk", deger: string, yeni: string[]) {
  const a = l.map((x) => ({ ...x })); let o = [...yeni];
  if (!a[i]) return { liste: a, yeniAnahtarlar: o };
  a[i][alan] = alan === "renk" ? String(deger).toLowerCase() : deger;
  if (alan === "ad" && o.includes(a[i].anahtar)) {
    const eski = a[i].anahtar; a[i].anahtar = anahtarUret(deger, a.filter((_, j) => j !== i).map((x) => x.anahtar));
    o = o.map((k) => (k === eski ? a[i].anahtar : k));
  }
  return { liste: a, yeniAnahtarlar: o };
}
