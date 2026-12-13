/* Orijinal window.duzlemTatil — "İzin ve Tatiller" bayram listesi metni (satır: "YYYY-AA-GG [yarım] [# açıklama]"). */
const SATIR = /^\s*(\d{4})-(\d{2})-(\d{2})(?:\s+(yarım))?\s*(?:#\s*(.*?))?\s*$/i;
const OTO = "otomatik:";
const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const GUNLER = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
const gecerli = (y: number, m: number, d: number) => { const t = new Date(y, m - 1, d); return t.getFullYear() === y && t.getMonth() === m - 1 && t.getDate() === d; };
const satirlar = (e: string | null | undefined) => String(e || "").split(/\r?\n/);
const birlestir = (l: string[]) => l.join("\n");

export type TatilSatir = { idx: number; ham: string; gecerli: boolean; tarih: string; yarim: boolean; aciklama: string; otomatik: boolean };
export type Sabit = { gun: string; ad: string; yarim: boolean };

export function satirCoz(e: string) {
  const t = SATIR.exec(String(e));
  if (!t || !gecerli(+t[1], +t[2], +t[3])) return null;
  const n = t[5] || "";
  return { tarih: `${t[1]}-${t[2]}-${t[3]}`, yarim: !!t[4], aciklama: n, otomatik: n.toLowerCase().startsWith(OTO) };
}
export function satirYaz(tarih: string, yarim: boolean, ac: string) {
  const r = String(ac || "").replace(/[\r\n]+/g, " ").trim();
  return tarih + (yarim ? " yarım" : "") + (r === "" ? "" : " # " + r);
}
export function coz(e: string | null | undefined): TatilSatir[] {
  const t: TatilSatir[] = [];
  satirlar(e).forEach((s, idx) => {
    if (s.trim() === "") return;
    const r = satirCoz(s);
    t.push(r ? { idx, ham: s, gecerli: true, ...r } : { idx, ham: s, gecerli: false, tarih: "", yarim: false, aciklama: "", otomatik: false });
  });
  return t;
}
export function sayac(e: string | null | undefined) { const t = coz(e), n = t.filter((x) => x.gecerli).length; return { gecerli: n, gecersiz: t.length - n }; }
export function yinelenenler(e: string | null | undefined) {
  const t: Record<string, number> = {};
  coz(e).filter((x) => x.gecerli).forEach((x) => { t[x.tarih] = (t[x.tarih] || 0) + 1; });
  return Object.keys(t).filter((k) => t[k] > 1);
}
export function grupla(e: string | null | undefined) {
  const t = coz(e), n: Record<string, TatilSatir[]> = {};
  t.filter((x) => x.gecerli).sort((a, b) => (a.tarih < b.tarih ? -1 : a.tarih > b.tarih ? 1 : a.idx - b.idx)).forEach((x) => { (n[x.tarih.slice(0, 4)] ??= []).push(x); });
  return { yillar: Object.keys(n).sort().map((yil) => ({ yil, satirlar: n[yil] })), gecersiz: t.filter((x) => !x.gecerli) };
}
export function dogrula(e: string) {
  const t = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(e || ""));
  return t ? (gecerli(+t[1], +t[2], +t[3]) ? "" : "Bu tarih takvimde yok.") : "Önce bir tarih seçin.";
}
export function ekle(e: string | null | undefined, tarih: string, yarim: boolean, ac: string) {
  const l = satirlar(e); while (l.length && l[l.length - 1].trim() === "") l.pop();
  l.push(satirYaz(tarih, yarim, ac)); return birlestir(l);
}
export function sil(e: string | null | undefined, idx: number) { const l = satirlar(e); l.splice(idx, 1); return birlestir(l); }
export function degistir(e: string | null | undefined, idx: number, n: { tarih?: string; yarim?: boolean; aciklama?: string }) {
  const l = satirlar(e), i = satirCoz(l[idx] || "");
  if (!i) return String(e || "");
  l[idx] = satirYaz(n.tarih !== undefined && dogrula(n.tarih) === "" ? n.tarih : i.tarih, n.yarim === undefined ? i.yarim : !!n.yarim, n.aciklama !== undefined && !i.otomatik ? n.aciklama : i.aciklama);
  return birlestir(l);
}
export function tarihEtiket(e: string) {
  const t = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(e));
  if (!t) return String(e);
  const n = new Date(+t[1], +t[2] - 1, +t[3]);
  return `${+t[3]} ${AYLAR[+t[2] - 1]} ${t[1]} ${GUNLER[n.getDay()]}`;
}
function sabitYil(sabit: Sabit[], y: number) {
  return sabit.map((s) => { const [g, ay] = s.gun.split(" "); const m = AYLAR.indexOf(ay) + 1; return { tarih: `${y}-${String(m).padStart(2, "0")}-${String(+g).padStart(2, "0")}`, ad: s.ad, yarim: s.yarim, kaynak: "sabit" }; });
}
export function yaklasan(e: string | null | undefined, sabit: Sabit[], bugun: Date, adet: number) {
  const y = bugun.getFullYear(), a = `${y}-${String(bugun.getMonth() + 1).padStart(2, "0")}-${String(bugun.getDate()).padStart(2, "0")}`;
  const o: { tarih: string; ad: string; yarim: boolean; kaynak: string }[] = [];
  coz(e).filter((x) => x.gecerli).forEach((x) => o.push({ tarih: x.tarih, ad: x.aciklama.replace(/^otomatik:\s*/i, "") || "Bayram günü", yarim: x.yarim, kaynak: "ayar" }));
  [y, y + 1].forEach((yy) => sabitYil(sabit, yy).forEach((x) => o.push(x)));
  const s: Record<string, boolean> = {};
  return o.filter((x) => x.tarih >= a).sort((p, q) => (p.tarih < q.tarih ? -1 : +(p.tarih > q.tarih))).filter((x) => (s[x.tarih] ? false : (s[x.tarih] = true))).slice(0, adet);
}
export function yilEksik(e: string | null | undefined, y: number) { return !coz(e).some((x) => x.gecerli && x.tarih.startsWith(`${y}-`)); }
