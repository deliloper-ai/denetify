/* Resmi tatiller — orijinal /api/takvim ve izin ekranı (SSR k8/k9) ile birebir.
   Dini bayramlar 2025-2029 tanımlı; 2027 ve sonrası "kesin değil". Aynı güne iki tatil düşerse milli bayram kalır. */

export type Tatil = { tarih: string; ad: string; yarim: boolean; kesin: boolean };

const SABIT: [string, string, boolean?][] = [
  ["01-01", "Yılbaşı"], ["04-23", "Ulusal Egemenlik ve Çocuk Bayramı"], ["05-01", "Emek ve Dayanışma Günü"],
  ["05-19", "Atatürk'ü Anma, Gençlik ve Spor Bayramı"], ["07-15", "Demokrasi ve Millî Birlik Günü"], ["08-30", "Zafer Bayramı"],
  ["10-28", "Cumhuriyet Bayramı Arifesi (öğleden sonra)", true], ["10-29", "Cumhuriyet Bayramı"],
];
/** [ramazan arifesi, kurban arifesi] */
const DINI: Record<number, [string, string]> = {
  2025: ["2025-03-29", "2025-06-05"], 2026: ["2026-03-19", "2026-05-26"], 2027: ["2027-03-09", "2027-05-15"],
  2028: ["2028-02-26", "2028-05-04"], 2029: ["2029-02-14", "2029-04-23"],
};
const KESIN_YIL = 2026;
export const BAYRAM_YILLARI = Object.keys(DINI).map(Number);

const gunEkle = (t: string, n: number) => new Date(Date.parse(t + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);

/** Yalnız dini bayram günleri (Ramazan / Kurban) — izin ayarı "Bayram Günleri" varsayılanı */
export function dinTatilleri(y: number): Tatil[] {
  const m = new Map<string, Tatil>();
  const d = DINI[y], kesin = y <= KESIN_YIL, ek = kesin ? "" : " (kesin değil)";
  if (d) {
    const [ram, kur] = d;
    m.set(ram, { tarih: ram, ad: "Ramazan Bayramı Arifesi (yarım gün)" + ek, yarim: true, kesin });
    for (let i = 1; i <= 3; i++) m.set(gunEkle(ram, i), { tarih: gunEkle(ram, i), ad: "Ramazan Bayramı" + ek, yarim: false, kesin });
    m.set(kur, { tarih: kur, ad: "Kurban Bayramı Arifesi (yarım gün)" + ek, yarim: true, kesin });
    for (let i = 1; i <= 4; i++) m.set(gunEkle(kur, i), { tarih: gunEkle(kur, i), ad: "Kurban Bayramı" + (i > 1 ? ` ${i}. gün` : "") + ek, yarim: false, kesin });
  }
  return [...m.values()];
}

export function yilTatilleri(y: number): Tatil[] {
  const m = new Map<string, Tatil>(dinTatilleri(y).map((t) => [t.tarih, t]));
  for (const [md, ad, yarim] of SABIT) m.set(`${y}-${md}`, { tarih: `${y}-${md}`, ad, yarim: !!yarim, kesin: true });
  return [...m.values()].sort((a, b) => a.tarih.localeCompare(b.tarih));
}

export function tatilAraligi(bas: string, bit: string): Tatil[] {
  const out: Tatil[] = [];
  for (let y = Number(bas.slice(0, 4)); y <= Number(bit.slice(0, 4)); y++) out.push(...yilTatilleri(y));
  return out.filter((x) => x.tarih >= bas && x.tarih <= bit);
}

/** İzin gün hesabı için: tarih → düşülecek gün (yarım gün 0.5). Orijinal SSR k8: bugünden itibaren. */
export function tatilHaritasi(bas: string, bit: string): Record<string, number> {
  const o: Record<string, number> = {};
  for (const t of tatilAraligi(bas, bit)) o[t.tarih] = t.yarim ? 0.5 : 1;
  return o;
}
