"use client";

/* Orijinal /js/pages/takvim.js (Alpine takvimSayfa) birebir React karşılığı. */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { AlertDialog } from "@/components/ui/alert-dialog";

/* ───────── Sabitler (orijinal ile aynı) ───────── */
const KATMAN_ANAHTARI = "takvim_katmanlar", GORUNUM_ANAHTARI = "takvim_gorunum", SUZGEC_ANAHTARI = "takvim_renk_suzgeci";
const KATMANLAR: [string, string][] = [["tatiller", "Resmi tatiller"], ["izinler", "İzinler"], ["is_emirleri", "İş emirlerim"], ["etkinlikler", "Etkinlikler"], ["offer_renewal", "Teklif yenileme"], ["offer_decision", "Karar bekleyen teklif"], ["work_order_due", "İş emri teslimi"], ["next_inspection", "Sonraki muayene"], ["report_pending", "Yazılacak rapor"], ["cihaz", "Cihaz tarihleri"], ["arac", "Araç tarihleri"]];
const KATMAN_KEYLERI = KATMANLAR.map((k) => k[0]);
const HAT_IKON: Record<string, string> = { offer_renewal: "autorenew", offer_decision: "hourglass_top", work_order_due: "assignment_turned_in", next_inspection: "event_repeat", report_pending: "edit_note", cihaz: "devices", arac: "directions_car" };
const GORUNUMLER: [string, string][] = [["ay", "Ay"], ["hafta", "Hafta"], ["gun", "Gün"], ["liste", "Liste"]];
const SAAT_PX = 48, EN_AZ_BLOK_DK = 30, ADIM_DK = 15, UZUN_BASIS_MS = 500, ONBELLEK_OMRU_MS = 6e4, EN_FAZLA_GUN = 31, ZAMAN_ASIMI_MS = 2e4;
const TEKRARLAR: [string, string][] = [["yok", "Tekrarlanmıyor"], ["gun", "Günlük"], ["hafta", "Haftalık"], ["ay", "Aylık"], ["yil", "Yıllık"]];
const TEKRAR_BIRIM: Record<string, string> = { gun: "gün", hafta: "hafta", ay: "ay", yil: "yıl" };
const KANALLAR: [string, string][] = [["uygulama", "Uygulama"], ["eposta", "E-posta"], ["telegram", "Telegram"]];
const DURUMLAR: [string, string][] = [["pending", "Bekliyor"], ["offered", "Teklif verildi"], ["cancelled", "İptal edildi"]];
const RENK: Record<string, string> = { blue: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200", green: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200", purple: "bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-200", orange: "bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-200", gray: "bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-gray-200" };
const RENKLER: [string, string][] = [["blue", "Mavi"], ["green", "Yeşil"], ["purple", "Mor"], ["orange", "Turuncu"], ["gray", "Gri"]];
const HATIRLATMA: [string | number, string][] = [["", "Hatırlatma yok"], [5, "5 dk önce"], [15, "15 dk önce"], [30, "30 dk önce"], [60, "1 saat önce"], [120, "2 saat önce"], [1440, "1 gün önce"]];
const ETIKETSIZ = "__etiketsiz";
const VARLIK_TUR: Record<string, string> = { offer_decision: "offer", offer_renewal: "offer_renewal", work_order_due: "work_order", next_inspection: "report", report_pending: "report" };
const TUR_SIRASI: Record<string, number> = { tatil: 0, izin: 1, etkinlik: 2, is: 3, hatirlatma: 4 };
const VARSAYILAN_PALET = [["acil", "Acil", "#dc2626"], ["beklemede", "Beklemede", "#ca8a04"], ["tamamlandi", "Tamamlandı", "#16a34a"], ["musteri_onayi", "Müşteri onayı bekliyor", "#9333ea"], ["kontrol", "Kontrol edilecek", "#db2777"], ["planlandi", "Planlandı", "#2563eb"]];
const RENK_EN_COK = 12;

/* ───────── Tipler ───────── */
type Et = { anahtar: string; ad: string; renk: string; degistiren?: string | null; tarih?: string | null } | null;
type Kisi = { id: number; ad: string };
type Etkinlik = { id: number; baslik: string; not: string | null; bas: string; bit: string | null; tum_gun: boolean; gorunurluk: string; renk: string; hatirlatma: number | null; hatirlatma_kanallari: string[]; tekrar: string; tekrar_aralik: number; tekrar_bitis: string | null; seri: boolean; ornek_tarih: string | null; katilimcilar: Kisi[]; benim: boolean; sahip: string; renk_etiketi: Et };
type IsEmri = { id: number; no: string; firma: string; bas: string; bit: string; url: string; atananlar: Kisi[]; eylemler: string[]; renk_etiketi: Et };
type Hatirlatma = { tur: string; id: number; baslik: string; detay: string; tarih: string; kalan_gun: number; gecikmis: boolean; url: string; eylemler: string[]; renk_etiketi: Et; katman?: string };
type Veri = { tatiller: { tarih: string; ad: string; yarim: boolean; kesin: boolean }[]; izinler: { kullanici: string; bas: string; bit: string; yarim: boolean; benim: boolean }[]; isEmirleri: IsEmri[]; etkinlikler: Etkinlik[]; hatirlatmalar: Hatirlatma[]; cihazArac: Hatirlatma[]; cakismalar: { tarih: string; kullanici: string; is_emri_no: string }[]; hatirlatmaKesilen?: string[]; cihazAracKesilen?: string[]; renkEtiketleri?: { anahtar: string; ad: string; renk: string }[]; yetkiler?: Yetki };
type Yetki = { yonetim?: boolean; isEmriTasima?: boolean; abonelik?: boolean; telegram?: boolean };
/** Ayrıntı penceresinde açılan hedef */
type Hedef = { tur: string; id: number; baslik: string; detay?: string; tarih: string; url?: string; eylemler?: string[]; ozel?: boolean; renk_etiketi: Et; varlik?: string; kalan_gun?: number; gecikmis?: boolean; etkinlik?: Etkinlik; is?: IsEmri; tasi?: boolean };
type Oge = { tur: string; metin: string; sinif: string; ikon: string; kesin?: boolean; tip?: string; grup?: number; dk?: number; gun?: string; renk?: string; etiketAd?: string; url?: string; benim?: boolean; etkinlik?: Etkinlik; is?: IsEmri; ayrinti?: Hedef; hat?: Hedef; zaman?: { bas: number; bit: number } | null; varlik?: string; id?: number; renk_etiketi?: Et };
type Hucre = { t: string; gun: number; buAy: boolean; bugun: boolean; pazar: boolean; tatil: boolean; gorunen: Oge[]; fazla: number; izinSayisi: number; cakisma: number; ogeler: Oge[] };
type Form = { id: number | null; title: string; note: string; bas_tarih: string; bas_saat: string; bit_tarih: string; bit_saat: string; all_day: boolean; visibility: string; color: string; remind_minutes: string | number; tekrar: string; tekrar_aralik: number; tekrar_bitis: string; katilimcilar: number[]; kanallar: string[]; seri: boolean };
type PaletPencere = { liste: { anahtar: string; ad: string; renk: string }[]; yeniAnahtarlar: string[]; hata: string; mesgul: boolean; silinen: boolean };
type Abonelik = { var: boolean | null; olusturma: string; url: string; mesgul: boolean; yukleniyor: boolean; hata: string; kopyalandi: boolean };
type Onay = { title: string; message: string; type: "warning" | "danger"; confirmText?: string; cancelText?: string; coz: (v: boolean) => void };

/* ───────── Yardımcılar ───────── */
const iki = (n: number) => String(n).padStart(2, "0");
const anahtar = (d: Date) => d.getFullYear() + "-" + iki(d.getMonth() + 1) + "-" + iki(d.getDate());
const gunNo = (t: string) => { const [y, a, g] = String(t).slice(0, 10).split("-").map(Number); return Math.round(Date.UTC(y, a - 1, g) / 864e5); };
const gunNoAnahtar = (n: number) => { const d = new Date(n * 864e5); return d.getUTCFullYear() + "-" + iki(d.getUTCMonth() + 1) + "-" + iki(d.getUTCDate()); };
const gunYil = (t: string) => Number(String(t).slice(0, 4));
const gunAy = (t: string) => Number(String(t).slice(5, 7)) - 1;
const dkYaz = (n: number) => iki(Math.floor(n / 60)) + ":" + iki(n % 60);
const toplamYaz = (m: number) => { const g = Math.floor(m / 1440); return gunNoAnahtar(g) + " " + dkYaz(m - g * 1440) + ":00"; };
const toplamDk = (d: Date) => gunNo(anahtar(d)) * 1440 + d.getHours() * 60 + d.getMinutes();
const gecerliRenk = (r: unknown): r is string => typeof r === "string" && /^#[0-9a-f]{6}$/i.test(r);
const etiketRengi = (et: Et) => (et && gecerliRenk(et.renk) ? et.renk : null);
const parlaklik = (hex: string) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const kontrastOrani = (a: string, b: string) => { const x = parlaklik(a), y = parlaklik(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const yaziRengiSec = (hex: string) => (kontrastOrani(hex, "#ffffff") >= kontrastOrani(hex, "#000000") ? "#ffffff" : "#000000");
const yerel = (iso: string | null | undefined) => { if (!iso) return null; let s = String(iso).slice(0, 19); if (s.length === 10) s += "T00:00:00"; const d = new Date(s.replace(" ", "T")); return isNaN(d.getTime()) ? null : d; };
const simdi = () => { const n = new Date(); return new Date(n.getTime() + n.getTimezoneOffset() * 6e4 + 3 * 36e5); };
const bugunAnahtar = () => anahtar(simdi());
const simdiDkAl = () => { const d = simdi(); return d.getHours() * 60 + d.getMinutes(); };
const BOS_VERI = (): Veri => ({ tatiller: [], izinler: [], isEmirleri: [], etkinlikler: [], hatirlatmalar: [], cihazArac: [], cakismalar: [] });
const birSaatSonra = (saat: string) => { const [s, d] = String(saat).split(":").map(Number); return iki(Math.min(23, s + 1)) + ":" + iki(s >= 23 ? 59 : d); };
const sirala = (l: Oge[]) => l.map((o, i) => ({ o, i })).sort((a, b) => (a.o.grup! - b.o.grup!) || (a.o.dk! - b.o.dk!) || ((TUR_SIRASI[a.o.tur] ?? 9) - (TUR_SIRASI[b.o.tur] ?? 9)) || a.i - b.i).map((x) => x.o);
const tarihAraligi = (bas: Date, bit: Date) => { const out: Date[] = [], d = new Date(bas.getFullYear(), bas.getMonth(), bas.getDate()), son = new Date(bit.getFullYear(), bit.getMonth(), bit.getDate()); for (let i = 0; d <= son && i < 62; i++) { out.push(new Date(d)); d.setDate(d.getDate() + 1); } return out; };
type Yer = { o: Oge; bas: number; bit: number; kol: number; kolSayisi: number };
const yerlesimHesapla = (liste: { o: Oge; bas: number; bit: number }[]) => {
  const s = liste.map((x) => ({ o: x.o, bas: x.bas, bit: Math.min(1440, Math.max(x.bit, x.bas + EN_AZ_BLOK_DK)), kol: 0 })).sort((a, b) => a.bas - b.bas || b.bit - a.bit);
  const out: Yer[] = []; let kume: typeof s = [], kumeBit = -1; const kolBit: number[] = [];
  const kapat = () => { const n = Math.max(...kume.map((k) => k.kol + 1)); for (const k of kume) out.push({ ...k, kolSayisi: n }); kume = []; kolBit.length = 0; kumeBit = -1; };
  for (const x of s) { if (kume.length && x.bas >= kumeBit) kapat(); let k = kolBit.findIndex((b) => b <= x.bas); if (k < 0) k = kolBit.length; kolBit[k] = x.bit; x.kol = k; kume.push(x); kumeBit = Math.max(kumeBit, x.bit); }
  if (kume.length) kapat(); return out;
};
const tasimaHesapla = (bas: Date, bit: Date | null, kaynakGun: string, hedefGun: string, hedefDk: number | null) => { const b = toplamDk(bas); let yeniB = b + (gunNo(hedefGun) - gunNo(kaynakGun)) * 1440; if (hedefDk != null && kaynakGun === anahtar(bas)) yeniB = gunNo(hedefGun) * 1440 + hedefDk; const kayma = yeniB - b; return { starts_at: toplamYaz(yeniB), ends_at: bit ? toplamYaz(toplamDk(bit) + kayma) : null }; };
const isTasimaHesapla = (bas: Date, bit: Date | null, kaynakGun: string, hedefGun: string) => { const delta = gunNo(hedefGun) - gunNo(kaynakGun); return { start_date: gunNoAnahtar(gunNo(anahtar(bas)) + delta), end_date: bit ? gunNoAnahtar(gunNo(anahtar(bit)) + delta) : null }; };
const izgaraBasi = (ay: Date) => { const d = new Date(ay); d.setDate(1 - ((d.getDay() + 6) % 7)); return d; };
const izgaraBiti = (ay: Date) => { const d = izgaraBasi(ay); d.setDate(d.getDate() + 41); return d; };
const ayDate = (t: string) => new Date(gunYil(t), gunAy(t), 1);
const gunEtiketi = (t: string | null | undefined) => { if (!t) return ""; const [y, a, g] = t.split("-").map(Number); return new Date(y, a - 1, g).toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }); };
const gunKisa = (t: string) => { if (!t) return ""; const [y, a, g] = String(t).split("-").map(Number); return new Date(y, a - 1, g).toLocaleDateString("tr-TR", { day: "numeric", month: "long" }); };
const haftaBasi = (t: string) => { const n = gunNo(t); return gunNoAnahtar(n - ((n + 3) % 7)); };
const kalanMetni = (o: { kalan_gun?: number }) => { const n = Number(o.kalan_gun); return n === 0 ? "Bugün" : n > 0 ? n + " gün kaldı" : Math.abs(n) + " gün gecikti"; };
const gecikmisMi = (o: { gecikmis?: boolean; kalan_gun?: number }) => !!o.gecikmis || Number(o.kalan_gun) < 0;
const atananMetni = (w: IsEmri) => (Array.isArray(w.atananlar) ? w.atananlar.map((a) => a && a.ad).filter(Boolean).join(", ") : "");
const tekrarMetni = (e: Etkinlik) => { if (!e || !e.tekrar || e.tekrar === "yok" || !TEKRAR_BIRIM[e.tekrar]) return ""; const n = Number(e.tekrar_aralik) || 1, bit = e.tekrar_bitis ? ", " + gunKisa(String(e.tekrar_bitis).slice(0, 10)) + " tarihine kadar" : ""; return (n > 1 ? "Her " + n + " " + TEKRAR_BIRIM[e.tekrar] + " bir" : ({ gun: "Her gün", hafta: "Her hafta", ay: "Her ay", yil: "Her yıl" } as Record<string, string>)[e.tekrar]) + bit; };
const isDetay = (w: IsEmri, metin: string, b: Date): Hedef => { const ata = atananMetni(w); return { tur: "is_emirleri", varlik: "work_order", id: w.id, baslik: metin, detay: ata ? "Atananlar: " + ata : "", tarih: anahtar(b), url: w.url, eylemler: [], ozel: true, renk_etiketi: w.renk_etiketi || null, is: w, tasi: Array.isArray(w.eylemler) && w.eylemler.includes("tasi") }; };
const etkinlikDetay = (e: Etkinlik): Hedef => {
  const b = yerel(e.bas), saat = (d: Date) => iki(d.getHours()) + ":" + iki(d.getMinutes()), bit = yerel(e.bit), gunlu = (d: Date) => d.toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
  let zaman = "";
  if (b) { const baskaGun = !!bit && anahtar(bit) !== anahtar(b); zaman = e.tum_gun ? (baskaGun ? gunlu(b) + " – " + gunlu(bit!) : "") : saat(b) + (bit ? " – " + (baskaGun ? gunlu(bit) + " " : "") + saat(bit) : ""); }
  const kat = Array.isArray(e.katilimcilar) && e.katilimcilar.length ? "Katılımcılar: " + e.katilimcilar.map((k) => k && k.ad).filter(Boolean).join(", ") : "", tekrar = tekrarMetni(e) ? "Tekrarlanan etkinlik: " + tekrarMetni(e) : "";
  return { tur: "etkinlikler", varlik: "event", id: e.id, baslik: e.baslik, detay: [zaman, e.not, tekrar, kat].filter(Boolean).join(" · "), tarih: b ? anahtar(b) : "", url: "", eylemler: [], ozel: true, etkinlik: e, renk_etiketi: e.renk_etiketi || null };
};
const hedefDetay = (o: Oge | Hedef | null | undefined): Hedef | null => { if (!o) return null; const x = o as Oge; if (x.ayrinti) return x.ayrinti; if (x.hat) return x.hat; return VARLIK_TUR[o.tur] || o.varlik ? (o as Hedef) : null; };
const hedefVarlik = (h: Hedef | null | undefined) => (h && (h.varlik || VARLIK_TUR[h.tur])) || null;
const tasinabilirKayit = (h: Hedef | null | undefined) => !!h && ((!!h.etkinlik && h.etkinlik.benim === true) || h.tasi === true);
const ogeStil = (o: { renk?: string } | null | undefined): React.CSSProperties => (o && o.renk ? { backgroundColor: o.renk, color: yaziRengiSec(o.renk) } : {});
const etiketNoktaStil = (r: unknown): React.CSSProperties => (gecerliRenk(r) ? { backgroundColor: r } : {});
const etiketTarihi = (et: Et) => { if (!et || !et.tarih) return ""; const d = new Date(String(et.tarih).replace(" ", "T")); return isNaN(d.getTime()) ? String(et.tarih) : d.toLocaleString("tr-TR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }); };
const lsAl = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsYaz = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* yok */ } };
const yeniAnahtar = () => "r_" + Math.random().toString(36).slice(2, 10);

/* ───────── Sınıflar ───────── */
const FV = "focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500";
const BTN = "inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 rounded-lg text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 transition-colors";
const SEC = `${BTN} border border-surface-200 text-text-primary hover:bg-surface-100`;
const PRI = "bg-brand-600 hover:bg-brand-700 text-white";
const DNG = "text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/30";
const INP = "w-full min-h-[40px] px-3 py-2 text-sm border border-surface-200 rounded-lg bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600";
const LBL = "block text-xs font-medium text-text-secondary mb-1";
const CB = `rounded border-surface-200 ${FV}`;
const MODAL = "tk-modal fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4";
const PENCERE = "bg-surface-0 rounded-xl shadow-xl w-full max-w-lg p-5 max-h-[90vh] overflow-y-auto focus:outline-none";
const ZORUNLU = <><span className="text-red-700 dark:text-red-300" aria-hidden="true">*</span><span className="sr-only">(zorunlu)</span></>;

async function istek(url: string, secenek: RequestInit & { iptal?: AbortSignal } = {}) {
  const { iptal, ...fs } = secenek;
  const ac = new AbortController(), zaman = setTimeout(() => ac.abort(), ZAMAN_ASIMI_MS);
  if (iptal) { if (iptal.aborted) ac.abort(); else iptal.addEventListener("abort", () => ac.abort(), { once: true }); }
  try {
    const res = await fetch(url, { ...fs, signal: ac.signal, headers: { Accept: "application/json", "Content-Type": "application/json", ...(fs.headers || {}) } });
    if (res.status === 401) window.location.href = "/auth/login";
    let json: { success?: boolean; message?: string; errors?: Record<string, string[]>; data?: unknown } | null = null;
    try { json = await res.json(); } catch { json = null; }
    return { res, json };
  } finally { clearTimeout(zaman); }
}
const hataMetni = (json: { errors?: Record<string, string[]>; message?: string } | null) => (json && json.errors && Object.values(json.errors).flat().join(" ")) || (json && json.message) || "";

export function TakvimSayfa({ varsayilanKatmanlar, paletYonetebilir }: { varsayilanKatmanlar: string[]; paletYonetebilir: boolean }) {
  const [ayT, setAyT] = useState(() => anahtar(new Date(simdi().getFullYear(), simdi().getMonth(), 1)));
  const ay = useMemo(() => ayDate(ayT), [ayT]);
  const [veri, setVeri] = useState<Veri>(BOS_VERI);
  const [surum, setSurum] = useState(0);
  const [yukTik, setYukTik] = useState(0);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState("");
  const [aracAcik, setAracAcik] = useState(false);
  const [aktifGun, setAktifGun] = useState("");
  const [katmanlar, setKatmanlar] = useState<string[]>(varsayilanKatmanlar);
  const [yaklasanlar, setYaklasanlar] = useState<Hatirlatma[]>([]);
  const [yaklasanTurler, setYaklasanTurler] = useState<Record<string, string>>({});
  const [yaklasanYukleniyor, setYaklasanYukleniyor] = useState(false);
  const [yaklasanHata, setYaklasanHata] = useState("");
  const [turSuzgeci, setTurSuzgeci] = useState("");
  const [yakAcik, setYakAcik] = useState(false);
  const [detay, setDetay] = useState<Hedef | null>(null);
  const [detayDurum, setDetayDurum] = useState("");
  const [detayHata, setDetayHata] = useState("");
  const [detayMesgul, setDetayMesgul] = useState(false);
  const [seciliGun, setSeciliGun] = useState<string | null>(null);
  const [renkSuzgeci, setRenkSuzgeci] = useState<string[]>([]);
  const [renkMesgul, setRenkMesgul] = useState(false);
  const [paletPencere, setPaletPencere] = useState<PaletPencere | null>(null);
  const [fircaAcik, setFircaAcik] = useState(false);
  const [fircaAnahtar, setFircaAnahtar] = useState("");
  const [fircaGeri, setFircaGeri] = useState<{ varlik: string; id: number; onceki: string | null } | null>(null);
  const [fircaBildirim, setFircaBildirim] = useState("");
  const [fircaSayac, setFircaSayac] = useState(0);
  const [menu, setMenu] = useState<{ hedef: Hedef; x: number; y: number; hazir: boolean } | null>(null);
  const [cipOdak, setCipOdak] = useState<{ t: string; i: number } | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [formHata, setFormHata] = useState("");
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [gorunum, setGorunum] = useState("ay");
  const [odakGun, setOdakGun] = useState(bugunAnahtar);
  const [ekipSecim, setEkipSecim] = useState("");
  const [personel, setPersonel] = useState<Kisi[]>([]);
  const [yetkiler, setYetkiler] = useState<Yetki>({});
  const [simdiDk, setSimdiDk] = useState(simdiDkAl);
  const [bugun, setBugun] = useState(bugunAnahtar);
  const [tasiForm, setTasiForm] = useState<{ tarih: string; saat: string; hata: string } | null>(null);
  const [tasiMesgul, setTasiMesgul] = useState(false);
  const [abonelik, setAbonelik] = useState<Abonelik | null>(null);
  const [onay, setOnay] = useState<Onay | null>(null);

  const ayOnbellegi = useRef(new Map<string, { veri: Veri; ts: number }>());
  const gosterilenAy = useRef("");
  const yukNo = useRef(0);
  const personelYuklendi = useRef(false);
  const oncekiOdak = useRef<Element | null>(null);
  const menuOdak = useRef<Element | null>(null);
  const surukle = useRef<{ kayit: { etkinlik?: Etkinlik; is?: IsEmri }; gun: string; ofset: number } | null>(null);
  const uzunBas = useRef<{ zaman: ReturnType<typeof setTimeout> | null; nokta: { x: number; y: number } | null; tetik: boolean }>({ zaman: null, nokta: null, tetik: false });
  const renkKilit = useRef(new Set<string>());
  const tasiHata = useRef("");
  
  const zgGorunum = gorunum === "hafta" || gorunum === "gun";
  const izgaraBas = useMemo(() => izgaraBasi(ay), [ay]);
  const izgaraBit = useMemo(() => izgaraBiti(ay), [ay]);
  const palet = useMemo(() => (Array.isArray(veri.renkEtiketleri) ? veri.renkEtiketleri.filter((p) => gecerliRenk(p.renk)) : []), [veri.renkEtiketleri]);
  const cakismalar = useMemo(() => (Array.isArray(veri.cakismalar) ? veri.cakismalar : []), [veri.cakismalar]);
  const cakismaSayisi = useCallback((t: string) => cakismalar.filter((c) => c.tarih === t).length, [cakismalar]);
  const katmanAcik = useCallback((k: string) => katmanlar.includes(k), [katmanlar]);
  const etiketGecer = useCallback((et: Et) => (renkSuzgeci.length ? (et && et.anahtar ? renkSuzgeci.includes(et.anahtar) : renkSuzgeci.includes(ETIKETSIZ)) : true), [renkSuzgeci]);
  const turAdi = (tur: string) => yaklasanTurler[tur] || (KATMANLAR.find((k) => k[0] === tur) || [0, tur])[1];
  const boyanirMi = (o: Oge) => { const h = hedefDetay(o); return !!h && !!hedefVarlik(h) && palet.length > 0; };
  const tasinabilir = (o: Oge) => !!o && tasinabilirKayit(o.ayrinti);
  const onayIste = (s: Omit<Onay, "coz">) => new Promise<boolean>((coz) => setOnay({ ...s, coz }));

  /* ───── Açılış ───── */
  useEffect(() => {
    queueMicrotask(() => {
      try { const k = JSON.parse(lsAl(KATMAN_ANAHTARI) || "null"); if (Array.isArray(k)) setKatmanlar(k.filter((x: string) => KATMAN_KEYLERI.includes(x))); } catch { /* yok */ }
      try { const k = JSON.parse(lsAl(SUZGEC_ANAHTARI) || "null"); if (Array.isArray(k)) setRenkSuzgeci(k.filter((x) => typeof x === "string")); } catch { /* yok */ }
      let g = lsAl(GORUNUM_ANAHTARI) || "";
      if (!GORUNUMLER.some((x) => x[0] === g)) g = window.matchMedia?.("(max-width: 767px)").matches ? "gun" : "ay";
      setGorunum(g);
      const k = new URLSearchParams(window.location.search).get("katman") || "";
      if (KATMAN_KEYLERI.includes(k)) { setKatmanlar((l) => (l.includes(k) ? l : [...l, k])); setTurSuzgeci(k); setYakAcik(true); }
      if (g === "hafta" || g === "gun") zgSaateKaydir();
    });
    const iv = setInterval(() => { setSimdiDk(simdiDkAl()); setBugun(bugunAnahtar()); }, 6e4);
    return () => clearInterval(iv);
  }, []);

  /* ───── Ay verisi ───── */
  const ayAnahtari = useCallback((a: Date) => anahtar(izgaraBasi(a)) + "|" + anahtar(izgaraBiti(a)) + (ekipSecim ? "|" + ekipSecim : ""), [ekipSecim]);
  const ayUrl = useCallback((a: Date) => { const kisi = ekipSecim === "tum" ? "&ekip=1" : /^\d+$/.test(ekipSecim) ? "&kisi=" + ekipSecim : ""; return `/api/takvim?baslangic=${anahtar(izgaraBasi(a))}&bitis=${anahtar(izgaraBiti(a))}${kisi}`; }, [ekipSecim]);
  const yetkiAl = useCallback((v: Veri) => {
    if (v && v.yetkiler && typeof v.yetkiler === "object") {
      setYetkiler(v.yetkiler);
      if (v.yetkiler.yonetim === true && !personelYuklendi.current) personelYukle();
    }
  }, []);

  useEffect(() => {
    const no = ++yukNo.current;
    const ac = new AbortController();
    const k = ayAnahtari(ay), onb = ayOnbellegi.current.get(k);
    queueMicrotask(async () => {
      if (no !== yukNo.current) return;
      setHata("");
      if (k !== gosterilenAy.current) { setVeri((v) => (onb ? onb.veri : { ...BOS_VERI(), renkEtiketleri: v.renkEtiketleri })); gosterilenAy.current = k; }
      if (onb && Date.now() - onb.ts < ONBELLEK_OMRU_MS) { setYukleniyor(false); yetkiAl(onb.veri); return; }
      setYukleniyor(!onb);
      try {
        const { res, json } = await istek(ayUrl(ay), { iptal: ac.signal });
        if (no !== yukNo.current) return;
        if (res.ok && json && json.success) {
          const v = { ...(json.data as Veri), hatirlatmalar: (json.data as Veri).hatirlatmalar || [] };
          setVeri(v); ayOnbellegi.current.set(k, { veri: v, ts: Date.now() }); yetkiAl(v);
          for (const n of [1, -1]) { // komşu ayları önceden yükle
            const a2 = new Date(ay.getFullYear(), ay.getMonth() + n, 1), k2 = ayAnahtari(a2), var_ = ayOnbellegi.current.get(k2);
            if (!(var_ && Date.now() - var_.ts < ONBELLEK_OMRU_MS)) istek(ayUrl(a2)).then(({ res: r2, json: j2 }) => { if (r2.ok && j2 && j2.success) ayOnbellegi.current.set(k2, { veri: { ...(j2.data as Veri), hatirlatmalar: (j2.data as Veri).hatirlatmalar || [] }, ts: Date.now() }); }).catch(() => {});
          }
        } else if (res.status !== 401) setHata((json && json.message) || "Takvim yüklenemedi.");
      } catch { if (no === yukNo.current) setHata("Takvim yüklenemedi."); } finally { if (no === yukNo.current) setYukleniyor(false); }
    });
    return () => ac.abort();
  }, [ay, ayAnahtari, ayUrl, yukTik, yetkiAl]);

  const yenile = () => { ayOnbellegi.current.clear(); setYukTik((x) => x + 1); };

  // Paletten silinen anahtarları süzgeçten düş (suzgecDogrula)
  useEffect(() => {
    if (!palet.length) return;
    const var_ = palet.map((p) => p.anahtar);
    queueMicrotask(() => setRenkSuzgeci((l) => { const y = l.filter((k) => k === ETIKETSIZ || var_.includes(k)); if (y.length === l.length) return l; lsYaz(SUZGEC_ANAHTARI, JSON.stringify(y)); return y; }));
  }, [palet]);

  const yaklasanYukle = useCallback(async () => {
    setYaklasanYukleniyor(true); setYaklasanHata("");
    try {
      const { res, json } = await istek("/api/takvim/yaklasanlar");
      if (res.ok && json && json.success && json.data) { const d = json.data as { ogeler: Hatirlatma[]; turler: Record<string, string> }; setYaklasanlar(d.ogeler || []); setYaklasanTurler(d.turler || {}); }
      else setYaklasanHata((json && json.message) || "Yaklaşanlar yüklenemedi.");
    } catch { setYaklasanHata("Yaklaşanlar yüklenemedi."); } finally { setYaklasanYukleniyor(false); }
  }, []);
  useEffect(() => { queueMicrotask(() => { yaklasanYukle(); }); }, [yaklasanYukle]);

  async function personelYukle() {
    if (personelYuklendi.current) return; personelYuklendi.current = true;
    try { const { res, json } = await istek("/api/takvim/personel"); if (res.ok && json && json.success && Array.isArray(json.data)) setPersonel((json.data as Kisi[]).filter((p) => p && p.id != null && p.ad)); } catch { /* yok */ }
  }

  /* ───── Gün haritası ───── */
  const gunHaritasi = useMemo(() => {
    const h: Record<string, Oge[]> = {};
    const ekle = (t: string, o: Oge) => { o.grup ??= 1; o.dk ??= 1440; o.gun = t; (h[t] ||= []).push(o); };
    const kirp = (b: Date, s: Date) => tarihAraligi(b < izgaraBas ? izgaraBas : b, s > izgaraBit ? izgaraBit : s);
    const ac = (k: string) => katmanlar.includes(k);
    const etik = (o: Oge, et: Et, ek = "") => { const r = etiketRengi(et); if (r) { o.renk = r; o.etiketAd = et!.ad; o.sinif = "tk-etiketli" + ek; } return o; };
    for (const t of ac("tatiller") ? veri.tatiller : []) ekle(t.tarih, { tur: "tatil", metin: t.ad, sinif: t.yarim ? "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200" : "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-200", kesin: t.kesin, ikon: "celebration", tip: "Resmi tatil", grup: 0, dk: 0 });
    for (const l of ac("izinler") ? veri.izinler : []) for (const d of kirp(new Date(l.bas + "T00:00"), new Date(l.bit + "T00:00"))) ekle(anahtar(d), { tur: "izin", metin: l.kullanici + (l.yarim ? " (yarım gün)" : "") + " – izinli", sinif: l.benim ? "bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-200" : "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200", ikon: "beach_access", benim: l.benim, tip: "İzin", grup: 0, dk: 0 });
    for (const w of ac("is_emirleri") ? veri.isEmirleri : []) {
      const b = yerel(w.bas), s = yerel(w.bit) || b;
      if (!b || !etiketGecer(w.renk_etiketi)) continue;
      const ata = atananMetni(w), metin = w.no + (w.firma ? " · " + w.firma : "") + (ata ? " · " + ata : "");
      const is: Oge = { tur: "is", metin: "", sinif: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-200", ikon: "assignment", url: w.url, is: w, ayrinti: isDetay(w, metin, b) };
      if ((s!.getTime() - b.getTime()) / 864e5 >= 3) { ekle(anahtar(b), etik({ ...is, metin: metin + " (başlar)" }, w.renk_etiketi)); ekle(anahtar(s!), etik({ ...is, metin: metin + " (biter)" }, w.renk_etiketi)); }
      else for (const d of kirp(b, s!)) ekle(anahtar(d), etik({ ...is, metin }, w.renk_etiketi));
    }
    for (const e of ac("etkinlikler") ? veri.etkinlikler : []) {
      const b = yerel(e.bas); let s = yerel(e.bit) || b;
      if (!b || !s) continue;
      if (!e.tum_gun && s > b && s.getHours() === 0 && s.getMinutes() === 0 && s.getSeconds() === 0) s = new Date(s.getTime() - 1);
      if (!etiketGecer(e.renk_etiketi)) continue;
      const saat = e.tum_gun ? "" : b.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) + " ", ayrinti = etkinlikDetay(e);
      for (const d of kirp(b, s)) {
        const bg = anahtar(d) === anahtar(b), sira = e.tum_gun ? { grup: 0, dk: 0 } : { grup: 1, dk: bg ? b.getHours() * 60 + b.getMinutes() : -1 };
        const zaman = e.tum_gun ? null : { bas: bg ? b.getHours() * 60 + b.getMinutes() : 0, bit: anahtar(d) === anahtar(s) ? s.getHours() * 60 + s.getMinutes() + (s.getSeconds() === 59 ? 1 : 0) : 1440 };
        if (zaman && zaman.bit <= zaman.bas) zaman.bit = Math.min(1440, zaman.bas + EN_AZ_BLOK_DK);
        ekle(anahtar(d), etik({ tur: "etkinlik", metin: saat + e.baslik, sinif: RENK[e.renk] || RENK.blue, ikon: e.gorunurluk === "staff" ? "groups" : "event", etkinlik: e, ayrinti, zaman, ...sira }, e.renk_etiketi));
      }
    }
    for (const c of veri.cihazArac || []) {
      const kat = c.katman || c.tur;
      if (!ac(kat) || !c.tarih || !etiketGecer(c.renk_etiketi)) continue;
      const gec = gecikmisMi(c);
      ekle(String(c.tarih).slice(0, 10), { tur: "hatirlatma", metin: c.baslik, sinif: "tk-cip tk-t-" + kat + (gec ? " tk-cip--gecikmis" : ""), ikon: HAT_IKON[kat] || "devices", hat: { ...c, tur: kat, eylemler: Array.isArray(c.eylemler) ? c.eylemler : [] } });
    }
    for (const hat of veri.hatirlatmalar || []) {
      if (!ac(hat.tur) || !hat.tarih || !etiketGecer(hat.renk_etiketi)) continue;
      const gec = gecikmisMi(hat);
      ekle(hat.tarih, etik({ tur: "hatirlatma", metin: hat.baslik, sinif: "tk-cip tk-t-" + hat.tur + (gec ? " tk-cip--gecikmis" : ""), ikon: HAT_IKON[hat.tur] || "notifications", hat }, hat.renk_etiketi, gec ? " tk-cip--gecikmis" : ""));
    }
    for (const t of Object.keys(h)) h[t] = sirala(h[t]);
    return h;
  }, [veri, katmanlar, etiketGecer, izgaraBas, izgaraBit, surum]); // eslint-disable-line react-hooks/exhaustive-deps

  const hucreler: Hucre[] = useMemo(() => {
    const ayNo = ay.getMonth();
    return tarihAraligi(izgaraBas, izgaraBit).map((d) => {
      const t = anahtar(d), ogeler = gunHaritasi[t] || [], izinler = ogeler.filter((o) => o.tur === "izin"), digerleri = ogeler.filter((o) => o.tur !== "izin");
      return { t, gun: d.getDate(), buAy: d.getMonth() === ayNo, bugun: t === bugun, pazar: d.getDay() === 0, tatil: ogeler.some((o) => o.tur === "tatil"), gorunen: digerleri.slice(0, 3), fazla: Math.max(0, digerleri.length - 3), izinSayisi: izinler.length, cakisma: cakismaSayisi(t), ogeler };
    });
  }, [ay, izgaraBas, izgaraBit, gunHaritasi, bugun, cakismaSayisi]);
  const liste = useMemo(() => hucreler.filter((c) => c.buAy && c.ogeler.length), [hucreler]);
  const bugunOzet = { t: bugun, ogeler: gunHaritasi[bugun] || [] };
  const bugunIzgarada = bugun >= anahtar(izgaraBas) && bugun <= anahtar(izgaraBit);
  const seciliOgeler = seciliGun ? gunHaritasi[seciliGun] || [] : [];

  const zgGunler = useMemo(() => {
    const bas = gorunum === "hafta" ? haftaBasi(odakGun) : odakGun, n = gorunum === "hafta" ? 7 : 1, out = [];
    for (let i = 0; i < n; i++) {
      const t = gunNoAnahtar(gunNo(bas) + i), ogeler = gunHaritasi[t] || [];
      const zamanli = yerlesimHesapla(ogeler.filter((o) => o.zaman).map((o) => ({ o, bas: o.zaman!.bas, bit: o.zaman!.bit })));
      out.push({ t, bugun: t === bugun, tatil: ogeler.some((o) => o.tur === "tatil"), cakisma: cakismaSayisi(t), serit: ogeler.filter((o) => !o.zaman), zamanli });
    }
    return out;
  }, [gunHaritasi, gorunum, odakGun, bugun, cakismaSayisi]);

  const yaklasanGorunen = yaklasanlar.filter((o) => katmanAcik(o.tur) && (!turSuzgeci || o.tur === turSuzgeci) && etiketGecer(o.renk_etiketi));
  const turSecenekleri = KATMANLAR.filter((k) => HAT_IKON[k[0]] && katmanAcik(k[0])).map((k) => [k[0], yaklasanTurler[k[0]] || k[1]]);

  const etiketSayilari = useMemo(() => {
    const gorulen = new Map<string, Et>(), ekle = (v: string | undefined, id: number, et: Et) => { if (v && id != null) gorulen.set(v + ":" + id, et); };
    const ac = (k: string) => katmanlar.includes(k);
    if (ac("is_emirleri")) for (const w of veri.isEmirleri || []) ekle("work_order", w.id, w.renk_etiketi);
    if (ac("etkinlikler")) for (const e of veri.etkinlikler || []) ekle("event", e.id, e.renk_etiketi);
    for (const h of veri.hatirlatmalar || []) if (ac(h.tur)) ekle(VARLIK_TUR[h.tur], h.id, h.renk_etiketi);
    for (const o of yaklasanlar) if (ac(o.tur) && (!turSuzgeci || o.tur === turSuzgeci)) ekle(VARLIK_TUR[o.tur], o.id, o.renk_etiketi);
    const say: Record<string, number> = { [ETIKETSIZ]: 0 };
    for (const p of palet) say[p.anahtar] = 0;
    for (const et of gorulen.values()) { const k = et && et.anahtar in say ? et.anahtar : et && et.anahtar ? null : ETIKETSIZ; if (k) say[k]++; }
    return say;
  }, [veri, katmanlar, yaklasanlar, turSuzgeci, palet]);

  /* ───── Başlık / gezinti ───── */
  const gezintiEtiketi = ({ ay: "ay", liste: "ay", hafta: "hafta", gun: "gün" } as Record<string, string>)[gorunum];
  const zgBaslik = (() => {
    if (gorunum === "gun") return gunEtiketi(odakGun);
    const b = haftaBasi(odakGun), s = gunNoAnahtar(gunNo(b) + 6), [y1, a1, g1] = b.split("-").map(Number), [y2, a2, g2] = s.split("-").map(Number), ayAd = (y: number, a: number, g: number) => new Date(y, a - 1, g).toLocaleDateString("tr-TR", { month: "long" });
    return a1 === a2 ? g1 + " – " + g2 + " " + ayAd(y2, a2, g2) + " " + y2 : g1 + " " + ayAd(y1, a1, g1) + (y1 !== y2 ? " " + y1 : "") + " – " + g2 + " " + ayAd(y2, a2, g2) + " " + y2;
  })();
  const baslik = zgGorunum ? zgBaslik : ay.toLocaleDateString("tr-TR", { month: "long", year: "numeric" });

  function zgSaateKaydir() { setTimeout(() => { const el = document.getElementById("tk-zg-kaydir"); if (el && !el.scrollTop) el.scrollTop = 7 * SAAT_PX; }, 50); }
  const odakAyiUydur = (t: string) => { const a = anahtar(new Date(gunYil(t), gunAy(t), 1)); if (a !== ayT) setAyT(a); };
  function gorunumSec(g: string) {
    if (!GORUNUMLER.some((x) => x[0] === g) || g === gorunum) return;
    const zg = g === "hafta" || g === "gun";
    let od = odakGun;
    if (zg && !zgGorunum) { od = seciliGun || (bugun.slice(0, 7) === ayT.slice(0, 7) ? bugun : ayT); setOdakGun(od); }
    setGorunum(g); lsYaz(GORUNUM_ANAHTARI, g);
    odakAyiUydur(od);
    if (zg) zgSaateKaydir();
  }
  function kaydir(n: number) {
    if (zgGorunum) { const t = gunNoAnahtar(gunNo(odakGun) + n * (gorunum === "hafta" ? 7 : 1)); setOdakGun(t); setSeciliGun(null); odakAyiUydur(t); return; }
    const a = anahtar(new Date(ay.getFullYear(), ay.getMonth() + n, 1));
    setAyT(a); setSeciliGun(null); setOdakGun(a);
  }
  function bugunGit() { const d = simdi(); setAyT(anahtar(new Date(d.getFullYear(), d.getMonth(), 1))); setSeciliGun(anahtar(d)); setOdakGun(anahtar(d)); setYukTik((x) => x + 1); }
  function ekipDegistir(v: string) { setEkipSecim(String(v || "")); setSeciliGun(null); }
  function gunGit(t: string) {
    const p = String(t || "").split("-").map(Number);
    if (p.length !== 3 || !p[0] || !p[1] || !p[2]) return;
    setAyT(anahtar(new Date(p[0], p[1] - 1, 1))); setSeciliGun(t); setAktifGun(t); setOdakGun(t); panelKaydir(t);
  }
  function panelKaydir(t: string | null) {
    if (!t || !window.matchMedia || !window.matchMedia("(max-width: 767px)").matches) return;
    const azalt = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTimeout(() => { const b = document.getElementById("tk-gun-baslik"); if (b) { b.scrollIntoView({ block: "start", behavior: azalt ? "auto" : "smooth" }); b.focus({ preventScroll: true }); } }, 0);
  }
  function gunSec(t: string) { const y = seciliGun === t ? null : t; setSeciliGun(y); panelKaydir(y); }
  function zgGunAc(t: string) { setOdakGun(t); setGorunum("gun"); lsYaz(GORUNUM_ANAHTARI, "gun"); }
  const zgGunBasligi = (t: string) => { const [y, a, g] = t.split("-").map(Number); return new Date(y, a - 1, g).toLocaleDateString("tr-TR", { weekday: "short", day: "numeric", month: "short" }); };
  const dkHesapla = (y: number, ust: number, ofset: number) => { const ham = ((y - ust) * 60) / SAAT_PX - (ofset || 0); return Math.max(0, Math.min(1440 - ADIM_DK, Math.round(ham / ADIM_DK) * ADIM_DK)); };
  function zgTikla(t: string, e: React.MouseEvent<HTMLDivElement>) { if (fircaAcik || e.target !== e.currentTarget) return; const r = e.currentTarget.getBoundingClientRect(); yeniEtkinlik(t, dkYaz(dkHesapla(e.clientY, r.top, 0))); }

  /* ───── Katman / süzgeç ───── */
  function katmanDegistir(k: string) {
    const y = katmanAcik(k) ? katmanlar.filter((x) => x !== k) : [...katmanlar, k];
    setKatmanlar(y); if (turSuzgeci && !y.includes(turSuzgeci)) setTurSuzgeci("");
    lsYaz(KATMAN_ANAHTARI, JSON.stringify(y));
  }
  const suzgecAcik = (k: string) => renkSuzgeci.includes(k);
  function suzgecDegistir(k: string) { const y = suzgecAcik(k) ? renkSuzgeci.filter((x) => x !== k) : [...renkSuzgeci, k]; setRenkSuzgeci(y); lsYaz(SUZGEC_ANAHTARI, JSON.stringify(y)); }
  function suzgecTemizle() { setRenkSuzgeci([]); lsYaz(SUZGEC_ANAHTARI, "[]"); }

  /* ───── Durum rengi ───── */
  function renkUygula(varlik: string, id: number, et: Et) {
    const ayni = (v: string | undefined, i: number) => v === varlik && String(i) === String(id);
    setVeri((v) => ({
      ...v,
      hatirlatmalar: (v.hatirlatmalar || []).map((h) => (ayni(VARLIK_TUR[h.tur], h.id) ? { ...h, renk_etiketi: et } : h)),
      isEmirleri: (v.isEmirleri || []).map((w) => (ayni("work_order", w.id) ? { ...w, renk_etiketi: et } : w)),
      etkinlikler: (v.etkinlikler || []).map((e) => (ayni("event", e.id) ? { ...e, renk_etiketi: et } : e)),
    }));
    setYaklasanlar((l) => l.map((o) => (ayni(VARLIK_TUR[o.tur], o.id) ? { ...o, renk_etiketi: et } : o)));
    setDetay((d) => (d && ayni(hedefVarlik(d) ?? undefined, d.id) ? { ...d, renk_etiketi: et } : d));
    setSurum((s) => s + 1); ayOnbellegi.current.clear();
  }
  function renkHatasi(m: string) { if (detay) setDetayHata(m); else toast.error(m); }
  async function renkVer(anahtarDeger: string | null, hedef?: Hedef | { varlik: string; id: number }, sessiz = false) {
    const h = (hedef || detay) as Hedef, varlik = hedefVarlik(h);
    if (!varlik) return false;
    const kilit = varlik + ":" + h.id;
    if (renkKilit.current.has(kilit)) return false;
    renkKilit.current.add(kilit); setRenkMesgul(true); setDetayHata("");
    let tamam = false;
    try {
      const { res, json } = await istek("/api/takvim/renk", { method: "PUT", body: JSON.stringify({ varlik, id: h.id, anahtar: anahtarDeger }) });
      if (res.ok && json && json.success) {
        const et = ((json.data as { renk_etiketi?: Et }) || {}).renk_etiketi || null;
        renkUygula(varlik, h.id, et); tamam = true;
        if (!sessiz) toast.success(et ? et.ad + " olarak işaretlendi." : "Renk kaldırıldı.");
      } else if (res.status === 404) renkHatasi("Bu kayda renk veremezsiniz.");
      else if (res.status === 422) renkHatasi((json && json.message) || "Bu renk kullanılamıyor.");
      else renkHatasi((json && json.message) || "Durum rengi güncellenemedi.");
    } catch { renkHatasi("Sunucu hatası."); }
    renkKilit.current.delete(kilit); setRenkMesgul(renkKilit.current.size > 0);
    return tamam;
  }

  /* ───── Fırça ───── */
  const fircaRenk = palet.find((p) => p.anahtar === fircaAnahtar) || null;
  const fircaMetni = fircaAcik && fircaRenk ? "Fırça açık: " + fircaRenk.ad + ". Boyamak için kayda tıklayın; aynı renkteki kayda tıklamak rengi kaldırır. Kapatmak için Esc." : "";
  function fircaKapat() { setFircaAcik(false); setFircaBildirim(""); setFircaGeri(null); setFircaSayac(0); }
  function fircaDegistir() { if (fircaAcik) return fircaKapat(); if (!palet.length) return; menuKapat(false); setFircaAcik(true); if (!fircaRenk) setFircaAnahtar(palet[0].anahtar); }
  async function boya(hedef: Hedef) {
    if (!fircaAcik || !fircaRenk || !hedef) return;
    const varlik = hedefVarlik(hedef)!, onceki = hedef.renk_etiketi && hedef.renk_etiketi.anahtar ? hedef.renk_etiketi.anahtar : null, kaldir = onceki === fircaAnahtar;
    if (await renkVer(kaldir ? null : fircaAnahtar, hedef, true)) {
      setFircaGeri({ varlik, id: hedef.id, onceki });
      const n = fircaSayac + 1; setFircaSayac(n);
      setFircaBildirim(n + " kayıt " + (kaldir ? "değiştirildi" : "boyandı") + '. Son işlemi geri almak için "Geri al".');
    }
  }
  async function fircaGeriAl() {
    const g = fircaGeri; if (!g) return;
    setFircaGeri(null);
    if (await renkVer(g.onceki, { varlik: g.varlik, id: g.id }, true)) { setFircaSayac((n) => Math.max(0, n - 1)); setFircaBildirim("Son boyama geri alındı."); } else setFircaGeri(g);
  }

  /* ───── Tıklama / ayrıntı ───── */
  function tikla(hedef: Hedef | null) { if (uzunBas.current.tetik || !hedef) return; if (fircaAcik) return boya(hedef); detayAc(hedef); }
  function cipTikla(o: Oge, e: React.MouseEvent) { e.stopPropagation(); return tikla(hedefDetay(o)); }
  function detayAc(h: Hedef) { oncekiOdak.current = document.activeElement; setDetay(h); setDetayDurum(""); setDetayHata(""); setDetayMesgul(false); setTasiForm(null); setTimeout(() => document.getElementById("tk-detay-pencere")?.focus(), 50); }
  const odakGeri = () => { const o = oncekiOdak.current as HTMLElement | null; oncekiOdak.current = null; setTimeout(() => { if (o && document.contains(o)) o.focus(); }, 0); };
  function detayKapat() { if (!detay) return; setDetay(null); setTasiForm(null); odakGeri(); }
  const detayVarlik = () => (detay && (detay.varlik || VARLIK_TUR[detay.tur])) || null;
  const detayEylem = (ad: string) => !!(detay && Array.isArray(detay.eylemler) && detay.eylemler.includes(ad));
  function detayDuzenle() { const e = detay && detay.etkinlik; if (!e || !e.benim) return; const o = oncekiOdak.current; setDetay(null); duzenle(e); oncekiOdak.current = o; }
  async function yeniTeklif() {
    if (detayMesgul || !detay) return;
    setDetayMesgul(true); setDetayHata("");
    try {
      const { res, json } = await istek(`/api/takvim/teklif-yenileme/${detay.id}/yeni-teklif`, { method: "POST" });
      const d = json?.data as { url?: string } | undefined;
      if (res.ok && json && json.success && d && d.url) { window.location.href = d.url; return; }
      setDetayHata((json && json.message) || "Yeni dönem teklifi oluşturulamadı.");
    } catch { setDetayHata("Sunucu hatası."); }
    setDetayMesgul(false);
  }
  async function durumKaydet() {
    if (detayMesgul || !detay || !detayDurum) return;
    if (detayDurum === "cancelled" && !(await onayIste({ title: "Yenilemeyi iptal et", message: "Bu teklifin yenilemesi iptal edilsin mi?", type: "danger" }))) return;
    setDetayMesgul(true); setDetayHata("");
    try {
      const { res, json } = await istek(`/api/takvim/teklif-yenileme/${detay.id}/durum`, { method: "PATCH", body: JSON.stringify({ durum: detayDurum }) });
      if (res.ok && json && json.success) { detayKapat(); toast.success("Durum güncellendi."); yenile(); yaklasanYukle(); }
      else setDetayHata(hataMetni(json) || "Durum güncellenemedi.");
    } catch { setDetayHata("Sunucu hatası."); }
    setDetayMesgul(false);
  }

  /* ───── Hücre / klavye ───── */
  const aktifT = () => { const k = aktifGun, bas = anahtar(izgaraBas), bit = anahtar(izgaraBit); if (k && k >= bas && k <= bit) return k; return bugun >= bas && bugun <= bit && bugun.slice(0, 7) === ayT.slice(0, 7) ? bugun : ayT; };
  const hucreSekme = (c: Hucre) => (c.t === aktifT() ? 0 : -1);
  const cipSekme = (c: Hucre, i: number) => {
    const l = c.gorunen || [];
    if (!hedefDetay(l[i])) return undefined;
    if (c.t !== aktifT()) return -1;
    let durak = l.findIndex((x) => hedefDetay(x));
    if (cipOdak && cipOdak.t === c.t && hedefDetay(l[cipOdak.i])) durak = cipOdak.i;
    return i === durak ? 0 : -1;
  };
  function hucreTus(ci: number, e: React.KeyboardEvent) {
    const adim = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 } as Record<string, number>)[e.key];
    let hedef: number;
    if (adim) hedef = ci + adim; else if (e.key === "Home") hedef = ci - (ci % 7); else if (e.key === "End") hedef = ci - (ci % 7) + 6; else return;
    e.preventDefault();
    const h = hucreler[hedef]; if (!h) return;
    setAktifGun(h.t);
    (document.querySelector('[data-tk-gun="' + hedef + '"]') as HTMLElement | null)?.focus();
  }
  function cipTus(o: Oge, e: React.KeyboardEvent<HTMLButtonElement>) {
    const k = e.key;
    if (k === "Enter" || k === " " || k === "Spacebar") { const h = hedefDetay(o); if (h) { e.preventDefault(); e.stopPropagation(); tikla(h); } return; }
    const yon = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[k];
    if (!yon && k !== "Home" && k !== "End") return;
    const el = e.currentTarget, kap = el.closest(".tk-hucre") || el.parentElement, l = kap ? [...kap.querySelectorAll<HTMLElement>("[data-tk-cip]")] : [], i = l.indexOf(el);
    if (!l.length || i < 0) return;
    e.preventDefault(); e.stopPropagation();
    l[k === "Home" ? 0 : k === "End" ? l.length - 1 : (i + yon + l.length) % l.length].focus();
  }
  function hucreTikla(c: Hucre, e: React.MouseEvent) {
    if (fircaAcik || uzunBas.current.tetik) return;
    const t = e.target as HTMLElement;
    if (t && t.closest && t.closest("button, a, [data-tk-cip]")) return;
    setAktifGun(c.t);
    if (c.ogeler.length) gunSec(c.t); else { setSeciliGun(c.t); yeniEtkinlik(c.t); }
  }
  function hucreEkle(c: { t: string }) { setAktifGun(c.t); setSeciliGun(c.t); yeniEtkinlik(c.t); }
  const hucreSinifi = (c: Hucre) => [c.buAy ? "bg-surface-0" : "bg-surface-50", seciliGun === c.t ? "ring-2 ring-inset ring-brand-500" : ""].filter(Boolean).join(" ");
  const gunNoSinifi = (c: Hucre) => (c.bugun ? "bg-brand-600 text-white" : c.tatil ? "text-red-700 dark:text-red-300" : c.pazar || !c.buAy ? "text-text-muted" : "text-text-primary");

  /* ───── Bağlam menüsü ───── */
  function menuAc(o: Oge | Hedef, e: React.MouseEvent | React.KeyboardEvent) {
    const hedef = hedefDetay(o);
    if (!hedef || !palet.length || !hedefVarlik(hedef)) return false;
    e.preventDefault();
    const el = e.currentTarget as HTMLElement;
    let x = Number((e as React.MouseEvent).clientX) || 0, y = Number((e as React.MouseEvent).clientY) || 0;
    if (!x && !y && el && el.getBoundingClientRect) { const r = el.getBoundingClientRect(); x = r.left; y = r.bottom; }
    menuAcKonum(hedef, x, y); return true;
  }
  function menuAcKonum(hedef: Hedef, x: number, y: number) {
    if (!menu) menuOdak.current = document.activeElement;
    setMenu({ hedef, x, y, hazir: false });
    setTimeout(() => {
      const el = document.getElementById("tk-menu");
      setMenu((m) => {
        if (!m || !el) return m;
        const g = el.offsetWidth || 0, u = el.offsetHeight || 0, W = window.innerWidth || 0, H = window.innerHeight || 0, k = 8;
        let yy = m.y; if (yy + u > H - k && yy - u >= k) yy -= u;
        return { ...m, x: Math.max(k, Math.min(m.x, W - g - k)), y: Math.max(k, Math.min(yy, H - u - k)), hazir: true };
      });
      setTimeout(() => menuOdakla(0), 0);
    }, 0);
  }
  const menuOgeleri = () => { const kap = document.getElementById("tk-menu"); return kap ? [...kap.querySelectorAll<HTMLElement>('[role^="menuitem"]')].filter((x) => !(x as HTMLButtonElement).disabled && x.offsetParent !== null) : []; };
  const menuOdakla = (i: number) => { const l = menuOgeleri(); if (l.length) l[(i + l.length) % l.length].focus(); };
  function menuTus(e: React.KeyboardEvent) {
    const i = menuOgeleri().indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown") { e.preventDefault(); menuOdakla(i + 1); } else if (e.key === "ArrowUp") { e.preventDefault(); menuOdakla(i < 0 ? -1 : i - 1); }
    else if (e.key === "Home") { e.preventDefault(); menuOdakla(0); } else if (e.key === "End") { e.preventDefault(); menuOdakla(-1); } else if (e.key === "Tab") menuKapat();
  }
  function menuKapat(odak = true) { setMenu(null); const o = menuOdak.current as HTMLElement | null; menuOdak.current = null; if (odak && o && o.focus) o.focus(); }
  function menuSec(k: string | null) { const h = menu && menu.hedef; menuKapat(); if (h) renkVer(k, h); }
  function menuAyrinti() { const h = menu && menu.hedef; menuKapat(); if (h) detayAc(h); }
  function menuTasi() { const h = menu && menu.hedef; menuKapat(false); if (h && tasinabilirKayit(h)) { detayAc(h); tasiAcFor(h); } }
  const menuRef = useRef(menu); menuRef.current = menu;
  useEffect(() => {
    const dis = (e: Event) => { if (!menuRef.current) return; const t = e.target as HTMLElement; if (t && t.closest && t.closest("#tk-menu")) return; setMenu(null); menuOdak.current = null; };
    const boy = () => { if (menuRef.current) { setMenu(null); menuOdak.current = null; } };
    window.addEventListener("pointerdown", dis); window.addEventListener("scroll", dis, { capture: true, passive: true }); window.addEventListener("resize", boy);
    return () => { window.removeEventListener("pointerdown", dis); window.removeEventListener("scroll", dis, { capture: true }); window.removeEventListener("resize", boy); };
  }, []);

  /* ───── Uzun basış (dokunmatik menü) ───── */
  function uzunBasIptal() { const u = uzunBas.current; if (u.zaman) clearTimeout(u.zaman); u.zaman = null; u.nokta = null; }
  function uzunBasBasla(o: Oge | Hedef, e: React.TouchEvent) {
    uzunBasIptal();
    const hedef = hedefDetay(o), t = e.touches && e.touches[0];
    if (!hedef || !t || !palet.length || !hedefVarlik(hedef)) return;
    const x = t.clientX, y = t.clientY, u = uzunBas.current;
    u.nokta = { x, y };
    u.zaman = setTimeout(() => { u.zaman = null; u.tetik = true; setTimeout(() => { u.tetik = false; }, 600); menuAcKonum(hedef, x, y); }, UZUN_BASIS_MS);
  }
  function uzunBasHareket(e: React.TouchEvent) { const t = e.touches && e.touches[0], n = uzunBas.current.nokta; if (t && n && (Math.abs(t.clientX - n.x) > 10 || Math.abs(t.clientY - n.y) > 10)) uzunBasIptal(); }
  const dokunma = (o: Oge | Hedef) => ({ onContextMenu: (e: React.MouseEvent) => menuAc(o, e), onTouchStart: (e: React.TouchEvent) => uzunBasBasla(o, e), onTouchMove: uzunBasHareket, onTouchEnd: uzunBasIptal, onTouchCancel: uzunBasIptal });

  /* ───── Escape / odak tuzağı ───── */
  const escRef = useRef(() => {});
  escRef.current = () => { if (menu) menuKapat(); else if (fircaAcik && !detay && !form) fircaKapat(); };
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === "Escape") escRef.current(); }; window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f); }, []);
  function odakTuzagi(e: React.KeyboardEvent, id: string) {
    if (e.key !== "Tab") return;
    const kap = document.getElementById(id); if (!kap) return;
    const l = [...kap.querySelectorAll<HTMLElement>('a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter((x) => !(x as HTMLButtonElement).disabled && x.offsetParent !== null);
    if (!l.length) return;
    const ilk = l[0], son = l[l.length - 1];
    if (kap.contains(document.activeElement)) { if (e.shiftKey && document.activeElement === ilk) { e.preventDefault(); son.focus(); } else if (!e.shiftKey && document.activeElement === son) { e.preventDefault(); ilk.focus(); } }
  }

  /* ───── Etkinlik formu ───── */
  const odakAc = () => { oncekiOdak.current = document.activeElement; setTimeout(() => document.getElementById("tk-baslik")?.focus(), 50); };
  function yeniEtkinlik(t?: string, saat?: string) {
    const gun = t || seciliGun || bugun, bas = /^\d\d:\d\d$/.test(saat || "") ? saat! : "09:00";
    setForm({ id: null, title: "", note: "", bas_tarih: gun, bas_saat: bas, bit_tarih: gun, bit_saat: bas === "09:00" ? "10:00" : birSaatSonra(bas), all_day: false, visibility: "private", color: "blue", remind_minutes: "", tekrar: "yok", tekrar_aralik: 1, tekrar_bitis: "", katilimcilar: [], kanallar: ["uygulama"], seri: false });
    setFormHata(""); personelYukle(); odakAc();
  }
  function duzenle(e: Etkinlik) {
    if (!e.benim) return;
    const b = yerel(e.bas)!, s = yerel(e.bit), saat = (d: Date) => iki(d.getHours()) + ":" + iki(d.getMinutes());
    setForm({ id: e.id, title: e.baslik, note: e.not || "", bas_tarih: anahtar(b), bas_saat: saat(b), bit_tarih: s ? anahtar(s) : "", bit_saat: s ? saat(s) : "", all_day: !!e.tum_gun, visibility: e.gorunurluk, color: e.renk, remind_minutes: e.hatirlatma ?? "", tekrar: TEKRAR_BIRIM[e.tekrar] ? e.tekrar : "yok", tekrar_aralik: Number(e.tekrar_aralik) || 1, tekrar_bitis: e.tekrar_bitis ? String(e.tekrar_bitis).slice(0, 10) : "", katilimcilar: Array.isArray(e.katilimcilar) ? e.katilimcilar.map((k) => Number(k && k.id)).filter((n) => n > 0) : [], kanallar: Array.isArray(e.hatirlatma_kanallari) && e.hatirlatma_kanallari.length ? [...e.hatirlatma_kanallari] : ["uygulama"], seri: e.seri === true });
    setFormHata(""); personelYukle(); odakAc();
  }
  function kapat() { if (!form) return; setForm(null); odakGeri(); }
  const fset = (p: Partial<Form>) => setForm((f) => (f ? { ...f, ...p } : f));
  const varsayilanBitisSaati = (f: Form) => (f.bit_tarih === f.bas_tarih ? birSaatSonra(f.bas_saat || "09:00") : f.bas_saat || "00:00");
  function basDegisti(f: Form) {
    const y = { ...f };
    if (!y.bit_tarih || y.bit_tarih < y.bas_tarih) y.bit_tarih = y.bas_tarih;
    if (!y.all_day && y.bas_saat && y.bit_tarih === y.bas_tarih && (!y.bit_saat || y.bit_saat <= y.bas_saat)) y.bit_saat = birSaatSonra(y.bas_saat);
    setForm(y);
  }
  function bitDegisti(f: Form) { const y = { ...f }; if (!y.bit_tarih) y.bit_saat = ""; else if (!y.all_day && !y.bit_saat) y.bit_saat = varsayilanBitisSaati(y); setForm(y); }
  const bitisBirlestir = (f: Form) => (f.bit_tarih ? (f.all_day ? f.bit_tarih + " 00:00:00" : f.bit_tarih + " " + (f.bit_saat || varsayilanBitisSaati(f)) + ":00") : null);
  const baslangicBirlestir = (f: Form) => f.bas_tarih + (f.all_day ? " 00:00:00" : " " + f.bas_saat + ":00");
  function formHatalari(f: Form) {
    const e: Record<string, string[]> = {};
    if (!String(f.title || "").trim()) e.title = ["Başlık girin."];
    if (!f.bas_tarih) e.starts_at = ["Başlangıç tarihini girin."]; else if (!f.all_day && !f.bas_saat) e.starts_at = ["Başlangıç saatini girin."];
    const bit = bitisBirlestir(f);
    if (bit && !e.starts_at) { const b = yerel(baslangicBirlestir(f)), s = yerel(bit); if (b && s) { if (s < b) e.ends_at = ["Bitiş, başlangıçtan önce olamaz."]; else if ((s.getTime() - b.getTime()) / 864e5 > EN_FAZLA_GUN) e.ends_at = ["Bir etkinlik en fazla " + EN_FAZLA_GUN + " gün sürebilir."]; } }
    if (f.tekrar && f.tekrar !== "yok" && f.tekrar_bitis && f.bas_tarih && f.tekrar_bitis < f.bas_tarih) e.tekrar_bitis = ["Tekrar bitişi, başlangıç tarihinden önce olamaz."];
    return e;
  }
  const kanalGoster = (k: string) => k !== "telegram" || yetkiler.telegram === true;
  function formEkAlanlari(f: { tekrar: string; tekrar_aralik: number; tekrar_bitis: string; katilimcilar: (number | undefined)[]; kanallar: string[] }) {
    const tekrar = TEKRAR_BIRIM[f.tekrar] ? f.tekrar : "yok", kanallar = (Array.isArray(f.kanallar) ? f.kanallar : ["uygulama"]).filter((k) => KANALLAR.some((x) => x[0] === k) && kanalGoster(k));
    return { tekrar, tekrar_aralik: tekrar === "yok" ? 1 : Math.max(1, Math.min(12, Number(f.tekrar_aralik) || 1)), tekrar_bitis: tekrar !== "yok" && f.tekrar_bitis ? f.tekrar_bitis : null, katilimcilar: (Array.isArray(f.katilimcilar) ? f.katilimcilar : []).map(Number).filter((n) => n > 0), hatirlatma_kanallari: kanallar.length ? kanallar : ["uygulama"] };
  }
  function formHatalariGoster(errors: Record<string, string[]>) {
    const kap = document.getElementById("tk-pencere");
    kap?.querySelectorAll("[data-field]").forEach((el) => { el.removeAttribute("aria-invalid"); el.classList.remove("border-red-500"); });
    let ilk: HTMLElement | null = null;
    for (const k of Object.keys(errors)) { const el = kap?.querySelector<HTMLElement>(`[data-field="${k}"]`); if (el) { el.setAttribute("aria-invalid", "true"); el.classList.add("border-red-500"); ilk ||= el; } }
    if (ilk) { ilk.focus(); setFormHata("Lütfen işaretli alanları düzeltin."); } else setFormHata(Object.values(errors).flat().join(" "));
  }
  async function kaydet(e: React.FormEvent) {
    e.preventDefault();
    if (kaydediliyor || !form) return;
    const f = form, h = formHatalari(f);
    if (Object.keys(h).length) { formHatalariGoster(h); return; }
    const govde = { title: f.title.trim(), note: f.note.trim() || null, all_day: f.all_day, visibility: f.visibility, color: f.color, remind_minutes: f.remind_minutes === "" ? null : Number(f.remind_minutes), starts_at: baslangicBirlestir(f), ends_at: bitisBirlestir(f), ...formEkAlanlari(f) };
    setKaydediliyor(true); setFormHata("");
    try {
      const { res, json } = await istek(f.id ? `/api/takvim/etkinlik/${f.id}` : "/api/takvim/etkinlik", { method: f.id ? "PUT" : "POST", body: JSON.stringify(govde), headers: { "X-No-Form-Errors": "1" } });
      if (res.ok && json && json.success) { kapat(); toast.success(f.id ? "Etkinlik güncellendi." : "Etkinlik eklendi."); yenile(); }
      else if (res.status === 422 && json && json.errors) formHatalariGoster(json.errors);
      else if (res.status !== 401) setFormHata((json && json.message) || "Kaydedilemedi.");
    } catch { setFormHata("Sunucu hatası."); } finally { setKaydediliyor(false); }
  }
  async function sil() {
    if (!form || !form.id) return;
    const seri = form.seri === true;
    if (!(await onayIste({ title: seri ? "Tekrarlanan etkinliği sil" : "Etkinliği sil", message: seri ? "Bu etkinlik tekrarlanıyor: silerseniz TÜM tekrarları silinir. Devam edilsin mi?" : "Bu etkinlik silinsin mi?", type: "danger" }))) return;
    try {
      const { res, json } = await istek(`/api/takvim/etkinlik/${form.id}`, { method: "DELETE" });
      if (res.ok && json && json.success) { kapat(); toast.success("Etkinlik silindi."); yenile(); }
      else if (res.status !== 401) setFormHata((json && json.message) || "Silinemedi.");
    } catch { setFormHata("Sunucu hatası."); }
  }

  /* ───── Taşıma ───── */
  function surukleBasla(o: Oge, gun: string, e: React.DragEvent<HTMLElement>) {
    const k = o && o.ayrinti;
    if (!tasinabilirKayit(k) || fircaAcik) { e.preventDefault(); return; }
    const r = e.currentTarget.getBoundingClientRect(), ofset = e.clientY != null ? Math.max(0, ((e.clientY - r.top) * 60) / SAAT_PX) : 0;
    surukle.current = { kayit: { etkinlik: k!.etkinlik, is: k!.is }, gun: o.gun || gun, ofset };
    try { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(k!.baslik || "")); } catch { /* yok */ }
  }
  const surukleBitir = () => { surukle.current = null; };
  const suruklemeUstunde = (e: React.DragEvent) => { if (!surukle.current) return; e.preventDefault(); e.dataTransfer.dropEffect = "move"; };
  async function birak(hedefGun: string, saatli: boolean, e: React.DragEvent<HTMLElement>) {
    const s = surukle.current; surukle.current = null;
    if (!s) return false;
    e.preventDefault();
    const dk = saatli ? dkHesapla(e.clientY, e.currentTarget.getBoundingClientRect().top, s.ofset) : null;
    return tasiYap(s.kayit, s.gun, hedefGun, dk);
  }
  const tasiBasarisiz = (m: string) => { tasiHata.current = m; toast.error(m); return false; };
  async function tasiYap(kayit: { etkinlik?: Etkinlik; is?: IsEmri }, kaynakGun: string, hedefGun: string, hedefDk: number | null) {
    if (tasiMesgul || !kayit || !kaynakGun || !hedefGun) return false;
    const e = kayit.etkinlik, w = kayit.is;
    tasiHata.current = "";
    if (e) {
      if (e.benim !== true) return tasiBasarisiz("Bu etkinliği yalnız sahibi taşıyabilir.");
      const b = yerel(e.bas); if (!b) return false;
      const h = tasimaHesapla(b, yerel(e.bit), kaynakGun, hedefGun, e.tum_gun ? null : hedefDk);
      if (h.starts_at === toplamYaz(toplamDk(b))) return true;
      if (e.seri === true && !(await onayIste({ title: "Tekrarlanan etkinlik", message: "Bu etkinlik tekrarlanıyor: taşırsanız TÜM seri aynı kadar kayar. Devam edilsin mi?", type: "warning", confirmText: "Evet, seriyi taşı", cancelText: "Vazgeç" }))) return false;
      setTasiMesgul(true);
      try {
        const govde: Record<string, unknown> = { title: e.baslik, note: e.not || null, all_day: !!e.tum_gun, visibility: e.gorunurluk, color: e.renk, remind_minutes: e.hatirlatma ?? null, starts_at: h.starts_at, ends_at: h.ends_at, ...formEkAlanlari({ tekrar: e.tekrar, tekrar_aralik: e.tekrar_aralik, tekrar_bitis: e.tekrar_bitis ? String(e.tekrar_bitis).slice(0, 10) : "", katilimcilar: Array.isArray(e.katilimcilar) ? e.katilimcilar.map((k) => k && k.id) : [], kanallar: e.hatirlatma_kanallari }) };
        if (e.seri === true && e.ornek_tarih) govde.ornek_tarih = String(e.ornek_tarih).slice(0, 10);
        const { res, json } = await istek(`/api/takvim/etkinlik/${e.id}`, { method: "PUT", body: JSON.stringify(govde), headers: { "X-No-Form-Errors": "1" } });
        setTasiMesgul(false);
        if (res.ok && json && json.success) { toast.success(e.seri === true ? "Seri taşındı." : "Etkinlik taşındı."); yenile(); return true; }
        return res.status === 401 ? false : tasiBasarisiz(hataMetni(json) || "Etkinlik taşınamadı.");
      } catch { setTasiMesgul(false); return tasiBasarisiz("Sunucu hatası; etkinlik eski yerine döndü."); }
    }
    if (w) {
      if (!(Array.isArray(w.eylemler) && w.eylemler.includes("tasi"))) return tasiBasarisiz("Bu iş emrinin tarihini değiştirme izniniz yok.");
      const b = yerel(w.bas); if (!b) return false;
      const h = isTasimaHesapla(b, yerel(w.bit), kaynakGun, hedefGun);
      if (h.start_date === anahtar(b)) return true;
      setTasiMesgul(true);
      try {
        const { res, json } = await istek(`/api/takvim/is-emri/${w.id}/tarih`, { method: "PATCH", body: JSON.stringify(h) });
        setTasiMesgul(false);
        if (res.ok && json && json.success) { toast.success("İş emri tarihi güncellendi."); yenile(); return true; }
        return res.status === 401 ? false : tasiBasarisiz(res.status === 403 ? "Bu iş emrinin tarihini değiştirme izniniz yok." : hataMetni(json) || "İş emri tarihi değiştirilemedi.");
      } catch { setTasiMesgul(false); return tasiBasarisiz("Sunucu hatası; iş emri eski tarihine döndü."); }
    }
    return false;
  }
  function tasiAcFor(d: Hedef) {
    if (!tasinabilirKayit(d)) return;
    const e = d.etkinlik, b = e ? yerel(e.bas) : null;
    setTasiForm({ tarih: d.tarih, saat: e && !e.tum_gun && b ? iki(b.getHours()) + ":" + iki(b.getMinutes()) : "", hata: "" });
    setTimeout(() => document.getElementById("tk-tasi-tarih")?.focus(), 30);
  }
  async function tasiUygula(ev: React.FormEvent) {
    ev.preventDefault();
    const f = tasiForm, d = detay;
    if (!f || !d || tasiMesgul) return;
    if (!f.tarih) { setTasiForm({ ...f, hata: "Yeni tarihi seçin." }); return; }
    const e = d.etkinlik, saatli = !!e && !e.tum_gun;
    if (saatli && !/^\d\d:\d\d$/.test(f.saat || "")) { setTasiForm({ ...f, hata: "Yeni saati girin." }); return; }
    const dk = saatli ? Number(f.saat.slice(0, 2)) * 60 + Number(f.saat.slice(3, 5)) : null;
    if (await tasiYap({ etkinlik: d.etkinlik, is: d.is }, d.tarih, f.tarih, dk)) { setTasiForm(null); detayKapat(); }
    else setTasiForm((t) => (t ? { ...t, hata: tasiHata.current || "Taşınamadı." } : t));
  }

  /* ───── Palet penceresi ───── */
  function paletAc() {
    if (!paletYonetebilir) return;
    menuKapat(false); oncekiOdak.current = document.activeElement;
    setPaletPencere({ liste: palet.map((p) => ({ anahtar: p.anahtar, ad: p.ad, renk: p.renk })), yeniAnahtarlar: [], hata: "", mesgul: false, silinen: false });
    setTimeout(() => document.getElementById("tk-palet-pencere")?.focus(), 50);
  }
  function paletKapat() { if (!paletPencere || paletPencere.mesgul) return; setPaletPencere(null); odakGeri(); }
  const pset = (p: Partial<PaletPencere>) => setPaletPencere((x) => (x ? { ...x, ...p } : x));
  function paletDegistir(i: number, alan: "ad" | "renk", deger: string) { if (!paletPencere) return; pset({ liste: paletPencere.liste.map((r, j) => (j === i ? { ...r, [alan]: alan === "ad" ? deger.slice(0, 30) : deger } : r)), hata: "" }); }
  function paletEkle() {
    const p = paletPencere; if (!p || p.liste.length >= RENK_EN_COK) return;
    const k = yeniAnahtar(), kullanilan = p.liste.map((r) => r.renk), renk = VARSAYILAN_PALET.map((x) => x[2]).find((r) => !kullanilan.includes(r)) || "#64748b";
    pset({ liste: [...p.liste, { anahtar: k, ad: "", renk }], yeniAnahtarlar: [...p.yeniAnahtarlar, k], hata: "" });
    setTimeout(() => { const g = document.querySelectorAll<HTMLElement>(".tk-palet-ad"); if (g.length) g[g.length - 1].focus(); }, 30);
  }
  function paletSil(i: number) { const p = paletPencere; if (!p || !p.liste[i]) return; pset({ silinen: p.silinen || !p.yeniAnahtarlar.includes(p.liste[i].anahtar), liste: p.liste.filter((_, j) => j !== i), hata: "" }); }
  async function paletVarsayilan() {
    if (!paletPencere) return;
    if (!(await onayIste({ title: "Varsayılan renkler yüklensin mi?", message: "Şu anki liste silinip varsayılan renkler gelir. Silinen renklerle işaretlenmiş kayıtlar etiketsiz görünür. Değişiklik Kaydet ile geçerli olur.", type: "warning", confirmText: "Evet, yükle", cancelText: "Vazgeç" }))) return;
    pset({ liste: VARSAYILAN_PALET.map(([anahtar, ad, renk]) => ({ anahtar, ad, renk })), yeniAnahtarlar: [], silinen: true, hata: "" });
  }
  const paletAdBos = (r: { ad: string }) => String(r.ad).trim() === "";
  async function paletKaydet(e: React.FormEvent) {
    e.preventDefault();
    const p = paletPencere; if (!p || p.mesgul) return;
    if (!p.liste.length) return pset({ hata: "En az bir durum rengi olmalı." });
    if (p.liste.some(paletAdBos)) return pset({ hata: "Her durumun bir adı olmalı." });
    pset({ mesgul: true, hata: "" });
    let h = "";
    try {
      const { res, json } = await istek("/api/takvim/renk-paleti", { method: "PUT", body: JSON.stringify({ etiketler: p.liste.map((r) => ({ anahtar: r.anahtar, ad: String(r.ad).trim(), renk: r.renk })) }) });
      const d = json?.data as { renkEtiketleri?: { anahtar: string; ad: string; renk: string }[] } | undefined;
      if (res.ok && json && json.success && d && Array.isArray(d.renkEtiketleri)) {
        const yeni = d.renkEtiketleri, har = new Map(yeni.map((x) => [x.anahtar, x]));
        const g = <T extends { renk_etiketi: Et }>(o: T): T => { if (!o.renk_etiketi) return o; const y = har.get(o.renk_etiketi.anahtar); return { ...o, renk_etiketi: y ? { ...o.renk_etiketi, ad: y.ad, renk: y.renk } : null }; };
        setVeri((v) => ({ ...v, renkEtiketleri: yeni, hatirlatmalar: v.hatirlatmalar.map(g), isEmirleri: v.isEmirleri.map(g), etkinlikler: v.etkinlikler.map(g) }));
        setYaklasanlar((l) => l.map(g)); setDetay((x) => (x ? g(x) : x)); setSurum((s) => s + 1); ayOnbellegi.current.clear();
        if (!yeni.some((x) => x.anahtar === fircaAnahtar)) { setFircaAnahtar(yeni.length ? yeni[0].anahtar : ""); if (!yeni.length) setFircaAcik(false); }
        setPaletPencere(null); odakGeri(); toast.success("Durum renkleri kaydedildi.");
        return;
      }
      h = res.status === 403 ? "Durum renklerini değiştirme izniniz yok." : res.status === 422 ? hataMetni(json) || "Girilen bilgiler geçerli değil." : (json && json.message) || "Durum renkleri kaydedilemedi.";
    } catch { h = "Sunucu hatası."; }
    pset({ mesgul: false, hata: h });
  }

  /* ───── Telefon takvimi ───── */
  const abonelikVar = yetkiler.abonelik === true;
  const aset = (p: Partial<Abonelik>) => setAbonelik((a) => (a ? { ...a, ...p } : a));
  async function abonelikAc() {
    if (!abonelikVar) return;
    oncekiOdak.current = document.activeElement;
    setAbonelik({ var: null, olusturma: "", url: "", mesgul: false, yukleniyor: true, hata: "", kopyalandi: false });
    setTimeout(() => document.getElementById("tk-abonelik-pencere")?.focus(), 50);
    try {
      const { res, json } = await istek("/api/takvim/abonelik");
      const d = json?.data as { var?: boolean; olusturma?: string | null } | undefined;
      if (res.ok && json && json.success && d) aset({ var: d.var === true, olusturma: d.olusturma ? String(d.olusturma) : "", yukleniyor: false });
      else aset({ hata: (json && json.message) || "Abonelik durumu alınamadı.", yukleniyor: false });
    } catch { aset({ hata: "Abonelik durumu alınamadı.", yukleniyor: false }); }
  }
  function abonelikKapat() { if (!abonelik || abonelik.mesgul) return; setAbonelik(null); odakGeri(); }
  async function abonelikOlustur() {
    const a = abonelik; if (!a || a.mesgul) return;
    if (a.var && !(await onayIste({ title: "Bağlantı yenilensin mi?", message: "Yeni bir bağlantı oluşturulur; eski bağlantı çalışmaz olur ve telefonunuzdaki aboneliği yeni bağlantıyla yeniden eklemeniz gerekir.", type: "warning", confirmText: "Evet, yenile", cancelText: "Vazgeç" }))) return;
    aset({ mesgul: true, hata: "", kopyalandi: false });
    try {
      const { res, json } = await istek("/api/takvim/abonelik", { method: "POST" });
      const d = json?.data as { url?: string } | undefined;
      if (res.ok && json && json.success && d && d.url) aset({ url: String(d.url), var: true, olusturma: "", mesgul: false });
      else aset({ mesgul: false, hata: res.status !== 401 ? (json && json.message) || "Bağlantı oluşturulamadı." : "" });
    } catch { aset({ hata: "Sunucu hatası.", mesgul: false }); }
  }
  async function abonelikIptal() {
    const a = abonelik; if (!a || a.mesgul || !a.var) return;
    if (!(await onayIste({ title: "Abonelik iptal edilsin mi?", message: "Bağlantı çalışmaz olur; telefonunuzdaki takvim güncellenmeyi bırakır.", type: "danger", confirmText: "Evet, iptal et", cancelText: "Vazgeç" }))) return;
    aset({ mesgul: true, hata: "" });
    try {
      const { res, json } = await istek("/api/takvim/abonelik", { method: "DELETE" });
      if (res.ok && json && json.success) { aset({ var: false, url: "", olusturma: "", kopyalandi: false, mesgul: false }); toast.success("Abonelik iptal edildi."); }
      else aset({ mesgul: false, hata: res.status !== 401 ? (json && json.message) || "Abonelik iptal edilemedi." : "" });
    } catch { aset({ hata: "Sunucu hatası.", mesgul: false }); }
  }
  async function abonelikKopyala() {
    if (!abonelik || !abonelik.url) return;
    try { await navigator.clipboard.writeText(abonelik.url); aset({ kopyalandi: true, hata: "" }); }
    catch { aset({ kopyalandi: false, hata: "Kopyalanamadı; bağlantıyı seçip elle kopyalayın." }); (document.getElementById("tk-abonelik-url") as HTMLInputElement | null)?.select?.(); }
  }

  /* ───── Görünüm parçaları ───── */
  const cip = (o: Oge, extra: Partial<React.ButtonHTMLAttributes<HTMLButtonElement>> & { "data-tk-cip"?: boolean; "data-tk-zcip"?: boolean }, gun: string, dashed: boolean, title?: string) => hedefDetay(o) ? (
    <button type="button" className={`tk-izgara-cip block truncate rounded px-1.5 py-0.5 text-[11px] leading-tight text-left ${FV} ${[o.sinif, dashed && o.kesin === false ? "border border-dashed border-red-400" : "", boyanirMi(o) ? "tk-boyanir" : ""].join(" ")}`}
      style={ogeStil(o)} aria-haspopup="menu" draggable={tasinabilir(o) ? "true" : "false"} onDragStart={(e) => surukleBasla(o, gun, e)} onDragEnd={surukleBitir}
      onClick={(e) => cipTikla(o, e)} {...dokunma(o)} title={title ?? o.metin} {...extra}>
      <span>{o.metin}</span>{o.etiketAd && <span className="sr-only">{", durum: " + (o.etiketAd || "")}</span>}
    </button>
  ) : (
    <span className={`tk-izgara-cip block truncate rounded px-1.5 py-0.5 text-[11px] leading-tight ${[o.sinif, dashed && o.kesin === false ? "border border-dashed border-red-400" : ""].join(" ")}`} title={o.metin}><span className="sr-only">{(o.tip || "") + ": "}</span><span>{o.metin}</span></span>
  );
  const cakismaRozet = (n: number) => n > 0 && <span className="tk-cakisma-rozet" title={n + " çakışma: izinli kişiye iş emri atanmış"}><i className="material-icons text-[14px]" aria-hidden="true">warning</i><span className="sr-only">{n + " çakışma: izinli kişiye iş emri atanmış"}</span></span>;
  const nokta = (r: string) => <span className="tk-nokta" style={etiketNoktaStil(r)} aria-hidden="true" />;
  const gunOgeleri = seciliGun ? seciliOgeler : bugunOzet.ogeler;

  return (
    <div className={`tk-sayfa space-y-4${fircaAcik ? " tk-firca" : ""}`}>
      <div className="bg-surface-0 border border-surface-200 rounded-xl shadow-sm tk-ust">
        <h1 className="tk-ust-baslik text-xl font-semibold text-text-primary"> <i className="material-icons text-brand-600 dark:text-brand-400" aria-hidden="true">calendar_month</i> Takvim </h1>
        <div className="tk-ust-gezinti" role="group" aria-label={gezintiEtiketi + " seçimi"}>
          <button type="button" onClick={() => kaydir(-1)} className={`${SEC} tk-dokunma`} aria-label={"Önceki " + gezintiEtiketi}><i className="material-icons text-[20px]" aria-hidden="true">chevron_left</i></button>
          <span className="tk-ust-ay text-text-primary" aria-live="polite">{baslik}</span>
          <button type="button" onClick={() => kaydir(1)} className={`${SEC} tk-dokunma`} aria-label={"Sonraki " + gezintiEtiketi}><i className="material-icons text-[20px]" aria-hidden="true">chevron_right</i></button>
          <button type="button" onClick={bugunGit} className={`${SEC} tk-dokunma`}>Bugün</button>
        </div>
        <div className="tk-gorunum" role="group" aria-label="Takvim görünümü">
          {GORUNUMLER.map((g) => <button key={g[0]} type="button" onClick={() => gorunumSec(g[0])} aria-pressed={gorunum === g[0] ? "true" : "false"} className={`tk-gorunum-dugme ${FV}`}>{g[1]}</button>)}
        </div>
        {yetkiler.yonetim === true && personel.length > 0 && (
          <div className="tk-kisi">
            <label htmlFor="tk-kisi-sec" className="text-xs font-medium text-text-secondary">Kimin takvimi</label>
            <select id="tk-kisi-sec" value={ekipSecim} onChange={(e) => ekipDegistir(e.target.value)} className={`${INP} tk-dokunma`}>
              <option value="">Benim takvimim</option>
              <option value="tum">Tüm ekip</option>
              {personel.map((p) => <option key={p.id} value={String(p.id)}>{p.ad}</option>)}
            </select>
          </div>
        )}
        {abonelikVar && <button type="button" onClick={abonelikAc} aria-haspopup="dialog" className={`${SEC} tk-dokunma`}> <i className="material-icons text-[18px]" aria-hidden="true">phone_iphone</i> Telefon takvimi </button>}
        <button type="button" onClick={() => yeniEtkinlik()} className={`tk-ust-ekle ${BTN} tk-dokunma ${PRI}`}> <i className="material-icons text-[18px]" aria-hidden="true">add</i> Etkinlik ekle </button>
        <div className="tk-gun-git md:hidden">
          <label htmlFor="tk-gun-git" className="text-xs font-medium text-text-secondary">Güne git</label>
          <input id="tk-gun-git" type="date" onChange={(e) => gunGit(e.target.value)} value={seciliGun || ""} className={INP} />
        </div>
      </div>

      <div className={`bg-surface-0 border border-surface-200 rounded-xl shadow-sm tk-arac${aracAcik ? "" : " tk-arac--kapali"}`}>
        <button type="button" className={`tk-arac-ac text-sm font-semibold text-text-primary ${FV}`} onClick={() => setAracAcik(!aracAcik)} aria-expanded={aracAcik ? "true" : "false"} aria-controls="tk-arac-govde">
          <span>Katmanlar ve araçlar</span> <i className="material-icons text-[20px]" aria-hidden="true">{aracAcik ? "expand_less" : "expand_more"}</i>
        </button>
        <div id="tk-arac-govde" className="tk-arac-govde">
          <fieldset className="tk-arac-satir tk-katmanlar">
            <legend className="sr-only">Takvimde gösterilecek katmanlar</legend>
            <span className="tk-arac-etiket" aria-hidden="true">Katmanlar</span>
            <div className="tk-sirit">
              {KATMANLAR.map((k) => (
                <label key={k[0]} className="tk-katman text-text-primary">
                  <input type="checkbox" checked={katmanAcik(k[0])} onChange={() => katmanDegistir(k[0])} className={CB} />
                  <span className={`tk-nokta tk-n-${k[0]}`} aria-hidden="true" /> <span>{k[1]}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {(palet.length > 0 || paletYonetebilir) && (
            <fieldset className="tk-arac-satir tk-renk-suzgec">
              <legend className="sr-only">Duruma göre süz</legend>
              <span className="tk-arac-etiket" aria-hidden="true">Durum rengi</span>
              <div className="tk-sirit">
                <button type="button" onClick={suzgecTemizle} aria-pressed={renkSuzgeci.length === 0 ? "true" : "false"} className={`tk-renk-cip ${FV}`}>Hepsi</button>
                {palet.map((p) => (
                  <button key={p.anahtar} type="button" onClick={() => suzgecDegistir(p.anahtar)} aria-pressed={suzgecAcik(p.anahtar) ? "true" : "false"} className={`tk-renk-cip ${FV}`}>
                    {nokta(p.renk)} <span className="tk-renk-ad">{p.ad}</span> <span className="tk-renk-sayi">{etiketSayilari[p.anahtar] || 0}</span>
                  </button>
                ))}
                <button type="button" onClick={() => suzgecDegistir(ETIKETSIZ)} aria-pressed={suzgecAcik(ETIKETSIZ) ? "true" : "false"} className={`tk-renk-cip ${FV}`}>
                  <span className="tk-nokta tk-nokta--bos" aria-hidden="true" /> <span className="tk-renk-ad">Etiketsiz</span> <span className="tk-renk-sayi">{etiketSayilari[ETIKETSIZ] || 0}</span>
                </button>
              </div>
            </fieldset>
          )}
          {(palet.length > 0 || paletYonetebilir) && (
            <div className="tk-arac-satir tk-firca-bar">
              <span className="tk-arac-etiket" aria-hidden="true">Boyama</span>
              <div className="tk-sirit tk-sirit--sar">
                {palet.length > 0 && <button type="button" onClick={fircaDegistir} aria-pressed={fircaAcik ? "true" : "false"} className={`tk-renk-cip tk-firca-dugme ${FV}`}><i className="material-icons tk-firca-simge" aria-hidden="true">brush</i>Fırça</button>}
                {paletYonetebilir && <button type="button" onClick={paletAc} title="Durum renklerini ve adlarını yönet" aria-haspopup="dialog" className={`tk-renk-cip tk-palet-ayar ${FV}`}><i className="material-icons tk-firca-simge" aria-hidden="true">settings</i>Renkleri ayarla</button>}
                {fircaAcik && (
                  <div role="group" aria-label="Fırça rengi" className="tk-renk-secenekler">
                    {palet.map((p) => <button key={p.anahtar} type="button" onClick={() => setFircaAnahtar(p.anahtar)} aria-pressed={fircaAnahtar === p.anahtar ? "true" : "false"} className={`tk-renk-cip tk-firca-renk ${FV}`}>{nokta(p.renk)} <span className="tk-renk-ad">{p.ad}</span></button>)}
                  </div>
                )}
                {fircaAcik && fircaGeri && <button type="button" onClick={fircaGeriAl} className={`tk-renk-cip ${FV}`}><i className="material-icons tk-firca-simge" aria-hidden="true">undo</i>Son boyamayı geri al</button>}
                <p className="tk-firca-durum" role="status" aria-live="polite">{fircaBildirim || fircaMetni}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {hata && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-red-300 bg-red-50 dark:bg-red-900/30 dark:border-red-700 px-3 py-2" role="alert">
          <p className="text-sm text-red-700 dark:text-red-200">{hata}</p>
          <button type="button" onClick={yenile} className={SEC}>Yeniden dene</button>
        </div>
      )}
      {yukleniyor && <p className="text-sm text-text-muted" role="status">Takvim yükleniyor…</p>}
      {(veri.hatirlatmaKesilen || []).length > 0 && <p className="tk-kesildi" role="status">{"Bu ayda çok sayıda kayıt var; şu türlerin yalnız ilk kısmı gösteriliyor: " + (veri.hatirlatmaKesilen || []).join(", ") + ". Tamamını ilgili listede (raporlar, iş emirleri, teklifler) görebilirsiniz."}</p>}
      {(veri.cihazAracKesilen || []).length > 0 && <p className="tk-kesildi" role="status">{"Cihaz/araç tarihlerinde çok sayıda kayıt var; şu türlerin yalnız ilk kısmı gösteriliyor: " + (veri.cihazAracKesilen || []).join(", ") + ". Tamamını cihaz ve araç listelerinde görebilirsiniz."}</p>}
      {cakismalar.length > 0 && (
        <div className="tk-kesildi tk-cakisma-kutu" role="status">
          <p className="m-0 font-semibold"><i className="material-icons tk-firca-simge" aria-hidden="true">warning</i> <span>{cakismalar.length + " çakışma: izinli kişiye iş emri atanmış"}</span></p>
          <ul className="tk-cakisma-liste">
            {cakismalar.slice(0, 5).map((c, i) => <li key={i}><button type="button" className={`tk-cakisma-git ${FV}`} onClick={() => gunGit(c.tarih)}>{(c.kullanici || "Bir kişi") + ", " + gunKisa(c.tarih) + " izinli; " + (c.is_emri_no || "iş emri") + " atanmış."}</button></li>)}
          </ul>
          {cakismalar.length > 5 && <p className="m-0 text-xs">{"… ve " + (cakismalar.length - 5) + " çakışma daha."}</p>}
        </div>
      )}

      <div className="tk-duzen">
        <section className="bg-surface-0 border border-surface-200 rounded-xl shadow-sm p-4 min-w-0" aria-labelledby="tk-yak-baslik">
          <h2 id="tk-yak-baslik" className="m-0">
            <button type="button" className={`tk-yak-baslik text-sm font-semibold text-text-primary rounded-md ${FV}`} onClick={() => setYakAcik(!yakAcik)} aria-expanded={yakAcik ? "true" : "false"} aria-controls="tk-yak-govde">
              <span>Yaklaşanlar <span className="text-text-muted font-normal">{"(" + yaklasanGorunen.length + ")"}</span></span>
              <i className="material-icons text-[20px] tk-yak-ok" aria-hidden="true">{yakAcik ? "expand_less" : "expand_more"}</i>
            </button>
          </h2>
          <div id="tk-yak-govde" className={`${yakAcik ? "" : "tk-yak-govde--kapali "}mt-2 space-y-2`}>
            <div>
              <label htmlFor="tk-tur-suzgec" className={LBL}>Tür</label>
              <select id="tk-tur-suzgec" value={turSuzgeci} onChange={(e) => setTurSuzgeci(e.target.value)} className={INP}>
                <option value="">Tüm türler</option>
                {turSecenekleri.map((t) => <option key={t[0]} value={t[0]}>{t[1]}</option>)}
              </select>
            </div>
            {yaklasanHata && (
              <div className="rounded-lg border border-red-300 bg-red-50 dark:bg-red-900/30 dark:border-red-700 px-3 py-2" role="alert">
                <p className="text-sm text-red-700 dark:text-red-200">{yaklasanHata}</p>
                <button type="button" onClick={yaklasanYukle} className={`${SEC} mt-2`}>Yeniden dene</button>
              </div>
            )}
            {yaklasanYukleniyor && <div className="space-y-2 animate-pulse" role="status" aria-label="Yaklaşanlar yükleniyor"><div className="h-12 rounded-lg bg-surface-100" /><div className="h-12 rounded-lg bg-surface-100" /><div className="h-12 rounded-lg bg-surface-100" /></div>}
            {!yaklasanYukleniyor && !yaklasanHata && (
              <ul className="tk-yak-liste" aria-label="Yaklaşan kayıtlar">
                {yaklasanGorunen.map((o) => {
                  const r = etiketRengi(o.renk_etiketi);
                  return (
                    <li key={o.tur + "-" + o.id}>
                      <button type="button" onClick={() => tikla(o)} {...dokunma(o)} aria-haspopup="menu" className={`tk-yak-oge tk-boyanir ${FV} ${gecikmisMi(o) ? "tk-yak-oge--gecikmis" : ""} ${o.renk_etiketi ? "tk-yak-oge--etiketli" : ""}`} style={r ? { borderLeftColor: r } : {}}>
                        <span className={`tk-rozet tk-t-${o.tur}`}>{turAdi(o.tur)}</span>
                        {o.renk_etiketi && <span className="tk-etiket-ad">{nokta(o.renk_etiketi.renk)}<span>{o.renk_etiketi.ad}</span></span>}
                        <span className="tk-yak-ad text-sm font-medium text-text-primary">{o.baslik}</span>
                        <span className={`tk-kalan${gecikmisMi(o) ? " tk-kalan--gecikmis" : ""}`}>{kalanMetni(o)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {!yaklasanYukleniyor && !yaklasanHata && !yaklasanGorunen.length && <p className="tk-bos text-text-muted"><i className="material-icons" aria-hidden="true">event_available</i>Yaklaşan kayıt yok.</p>}
          </div>
        </section>

        {gorunum === "ay" && (
          <section className="bg-surface-0 border border-surface-200 rounded-xl shadow-sm tk-ay-kart p-3 hidden md:block min-w-0" aria-label="Aylık takvim">
            <div className="tk-hafta-bas" aria-hidden="true"><span>Pzt</span><span>Sal</span><span>Çar</span><span>Per</span><span>Cum</span><span className="tk-hafta-bas--hs">Cmt</span><span className="tk-hafta-bas--hs">Paz</span></div>
            <div className={`tk-izgara${yukleniyor ? " animate-pulse" : ""}`} aria-busy={yukleniyor}>
              {hucreler.map((c, ci) => (
                <div key={c.t} onClick={(e) => hucreTikla(c, e)} onDragOver={suruklemeUstunde} onDrop={(e) => birak(c.t, false, e)}
                  className={`tk-hucre border border-surface-200 text-left hover:border-brand-400 ${[hucreSinifi(c), ci % 7 >= 5 ? "tk-hucre--hs" : "", c.tatil ? "tk-hucre--tatil" : "", c.buAy ? "" : "tk-hucre--disari", c.bugun ? "tk-hucre--bugun" : ""].filter(Boolean).join(" ")}`}>
                  <div className="tk-hucre-ust">
                    <button type="button" onClick={(e) => { e.stopPropagation(); gunSec(c.t); }} onFocus={() => setAktifGun(c.t)} onKeyDown={(e) => hucreTus(ci, e)} data-tk-gun={ci} tabIndex={hucreSekme(c)} className={`tk-gun-dugme ${FV}`}
                      aria-pressed={seciliGun === c.t ? "true" : "false"} aria-current={c.bugun ? "date" : undefined} aria-label={gunEtiketi(c.t) + (c.ogeler.length ? ", " + c.ogeler.length + " kayıt" : ", kayıt yok")}>
                      <span className={`tk-gun-no ${gunNoSinifi(c)}`}>{c.gun}</span>
                    </button>
                    <button type="button" onClick={(e) => { e.stopPropagation(); hucreEkle(c); }} tabIndex={hucreSekme(c)} className={`tk-hucre-ekle ${FV}`} aria-label={gunEtiketi(c.t) + " için etkinlik ekle"}><i className="material-icons" aria-hidden="true">add</i></button>
                  </div>
                  {c.gorunen.map((o, i) => (
                    <div key={i} className="tk-izgara-oge">
                      {cip(o, { tabIndex: cipSekme(c, i), "data-tk-cip": true, onFocus: () => setCipOdak({ t: c.t, i }), onKeyDown: (e) => cipTus(o, e) }, c.t, true, o.etiketAd ? o.metin + " (" + o.etiketAd + ")" : o.metin)}
                    </div>
                  ))}
                  {c.fazla > 0 && <button type="button" onClick={(e) => { e.stopPropagation(); gunSec(c.t); }} tabIndex={hucreSekme(c)} className={`tk-hucre-fazla ${FV}`} aria-label={gunEtiketi(c.t) + " için " + c.fazla + " kayıt daha, günü aç"}>{"+" + c.fazla + " daha"}</button>}
                  {cakismaRozet(c.cakisma)}
                  {c.izinSayisi > 0 && <span className="tk-izin-sayi"> <i className="material-icons text-[14px]" aria-hidden="true">beach_access</i><span>{c.izinSayisi + " izinli"}</span> </span>}
                </div>
              ))}
            </div>
            <div className="tk-lejant">
              <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-red-100 dark:bg-red-900/40" aria-hidden="true" />Resmi tatil</span>
              <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-amber-100 dark:bg-amber-900/40" aria-hidden="true" />Yarım gün</span>
              <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-sm border border-dashed border-red-400" aria-hidden="true" />Kesin değil</span>
              <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-indigo-100 dark:bg-indigo-900/40" aria-hidden="true" />İş emrim</span>
              <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-gray-100 dark:bg-gray-700" aria-hidden="true" />İzinli</span>
              <span className="inline-flex items-center gap-1"><span className="tk-lejant-hs" aria-hidden="true" />Hafta sonu</span>
            </div>
          </section>
        )}

        {zgGorunum && (
          <section className="bg-surface-0 border border-surface-200 rounded-xl shadow-sm tk-zg-kart p-3 min-w-0" aria-label="Hafta ve gün takvimi" aria-busy={yukleniyor}>
            <div className="tk-zg-kaydir" id="tk-zg-kaydir">
              <div className={`tk-zg ${zgGunler.length > 1 ? "tk-zg--hafta" : "tk-zg--gun"}`}>
                <div className="tk-zg-satir tk-zg-bas">
                  <span className="tk-zg-kose" />
                  {zgGunler.map((g) => (
                    <div key={g.t} className={`tk-zg-baslik ${g.bugun ? "tk-zg-baslik--bugun" : g.tatil ? "tk-zg-baslik--tatil" : ""}`}>
                      <button type="button" onClick={() => zgGunAc(g.t)} aria-current={g.bugun ? "date" : undefined} aria-label={gunEtiketi(g.t) + ", günü aç"} className={`tk-zg-baslik-dugme ${FV}`}>{zgGunBasligi(g.t)}</button>
                      {cakismaRozet(g.cakisma)}
                    </div>
                  ))}
                </div>
                <div className="tk-zg-satir tk-zg-serit-satir">
                  <span className="tk-zg-kose tk-zg-etiket">Tüm gün</span>
                  {zgGunler.map((g) => (
                    <div key={g.t} className="tk-zg-serit" onDragOver={suruklemeUstunde} onDrop={(e) => birak(g.t, false, e)} role="group" aria-label={gunEtiketi(g.t) + " tüm gün kayıtları"}>
                      {g.serit.map((o, i) => <div key={i} className="tk-zg-serit-oge">{cip(o, { "data-tk-zcip": true }, g.t, false)}</div>)}
                    </div>
                  ))}
                </div>
                <div className="tk-zg-satir tk-zg-govde">
                  <div className="tk-zg-saatler" aria-hidden="true">{Array.from({ length: 24 }, (_, i) => <span key={i} className="tk-zg-saat">{iki(i) + ":00"}</span>)}</div>
                  {zgGunler.map((g) => (
                    <div key={g.t} className={`tk-zg-sutun${g.bugun ? " tk-zg-sutun--bugun" : ""}`} onClick={(e) => zgTikla(g.t, e)} onDragOver={suruklemeUstunde} onDrop={(e) => birak(g.t, true, e)} role="group" aria-label={gunEtiketi(g.t) + " saatli kayıtlar"}>
                      {g.zamanli.map((p, i) => (
                        <button key={i} type="button" className={`tk-zg-olay rounded px-1.5 py-0.5 text-[11px] leading-tight text-left ${FV} ${p.o.sinif} ${boyanirMi(p.o) ? "tk-boyanir" : ""}`}
                          style={{ top: (p.bas * SAAT_PX) / 60 + "px", height: ((p.bit - p.bas) * SAAT_PX) / 60 + "px", left: (p.kol * 100) / p.kolSayisi + "%", width: 100 / p.kolSayisi + "%", ...ogeStil(p.o) }}
                          data-tk-zcip aria-haspopup="menu" draggable={tasinabilir(p.o) ? "true" : "false"} onDragStart={(e) => surukleBasla(p.o, g.t, e)} onDragEnd={surukleBitir} onClick={(e) => cipTikla(p.o, e)} {...dokunma(p.o)} title={p.o.metin}>
                          <span>{p.o.metin}</span>
                        </button>
                      ))}
                      {g.bugun && <div className="tk-zg-simdi" style={{ top: (simdiDk * SAAT_PX) / 60 + "px" }} aria-hidden="true" />}
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <p className="tk-zg-ipucu text-xs text-text-muted">Etkinliği ya da iş emrini başka güne/saate sürükleyebilirsiniz. Klavye ve telefonda: kaydı açıp &quot;Taşı&quot; düğmesini kullanın.</p>
          </section>
        )}

        {(gorunum === "ay" || gorunum === "liste") && (
          <section className={`tk-ajanda${gorunum === "liste" ? "" : " md:hidden"}`} aria-label="Bu ayın kayıtları" aria-busy={yukleniyor}>
            {yukleniyor && <div className="bg-surface-0 border border-surface-200 rounded-xl shadow-sm p-3 space-y-2 animate-pulse" aria-hidden="true"><div className="h-4 w-1/2 rounded bg-surface-100" /><div className="h-10 rounded bg-surface-100" /><div className="h-10 rounded bg-surface-100" /></div>}
            {liste.map((c) => (
              <div key={c.t} className={`bg-surface-0 border border-surface-200 rounded-xl shadow-sm tk-ajanda-gun ${c.bugun ? "tk-ajanda-gun--bugun" : ""} ${seciliGun === c.t ? "tk-ajanda-gun--secili" : ""}`}>
                <div className="tk-ajanda-ust">
                  <button type="button" onClick={() => gunSec(c.t)} className={`tk-ajanda-baslik ${FV} ${c.bugun ? "text-brand-700 dark:text-brand-300" : c.tatil ? "text-red-700 dark:text-red-300" : "text-text-primary"}`} aria-pressed={seciliGun === c.t ? "true" : "false"} aria-current={c.bugun ? "date" : undefined}>
                    <span>{gunEtiketi(c.t)}</span> {c.bugun && <span className="tk-bugun-rozet">Bugün</span>} <span className="tk-ajanda-sayi">{c.ogeler.length + " kayıt"}</span>
                  </button>
                  <button type="button" onClick={() => hucreEkle(c)} className={`tk-ajanda-ekle ${FV}`} aria-label={gunEtiketi(c.t) + " için etkinlik ekle"}><i className="material-icons" aria-hidden="true">add</i></button>
                </div>
                <ul className="tk-ajanda-liste">
                  {c.ogeler.map((o, i) => {
                    const ic = <><i className="material-icons" aria-hidden="true">{o.ikon}</i> <span className="tk-ajanda-metin"><span>{o.metin}</span>{o.etiketAd && <span className="tk-etiket-yan">{" · " + (o.etiketAd || "")}</span>}</span></>;
                    return (
                      <li key={i} className={`tk-ajanda-oge ${o.sinif} ${boyanirMi(o) ? "tk-boyanir" : ""}`} style={ogeStil(o)}>
                        {hedefDetay(o) ? <button type="button" onClick={() => tikla(hedefDetay(o))} {...dokunma(o)} aria-haspopup="menu" className={`tk-ajanda-ic ${FV}`}>{ic}</button> : <span className="tk-ajanda-ic">{ic}</span>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            {!liste.length && !yukleniyor && !hata && <p className="bg-surface-0 border border-surface-200 rounded-xl shadow-sm tk-bos text-text-muted"><i className="material-icons" aria-hidden="true">event_available</i>Bu ay kayıt yok.</p>}
          </section>
        )}

        <aside className="tk-yan space-y-4 min-w-0">
          <section className="bg-surface-0 border border-surface-200 rounded-xl shadow-sm p-4" aria-labelledby="tk-gun-baslik">
            <div className="flex items-start justify-between gap-2 mb-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">{seciliGun ? "Seçili gün" : bugunIzgarada ? "Bugün" : "Gün ayrıntısı"}</p>
                <h2 id="tk-gun-baslik" tabIndex={-1} className="tk-gun-baslik text-sm font-semibold text-text-primary">{seciliGun || bugunIzgarada ? gunEtiketi(seciliGun || bugunOzet.t) : baslik}</h2>
              </div>
              <button type="button" onClick={() => yeniEtkinlik(seciliGun || bugunOzet.t)} className={`inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-md hover:bg-surface-100 text-brand-700 dark:text-brand-300 ${FV}`} aria-label="Bu güne etkinlik ekle"><i className="material-icons text-[20px]" aria-hidden="true">add_circle</i></button>
            </div>
            {!seciliGun && !bugunIzgarada && <p className="tk-bos text-text-muted"><i className="material-icons" aria-hidden="true">touch_app</i>Ayrıntıları görmek için takvimden bir gün seçin.</p>}
            {(seciliGun || bugunIzgarada) && (
              <ul className="tk-gun-liste">
                {gunOgeleri.map((o, i) => (
                  <li key={i} className={`tk-gun-oge ${o.sinif}`} style={ogeStil(o)}>
                    <i className="material-icons text-[16px] shrink-0" aria-hidden="true">{o.ikon}</i>
                    {o.hat && <button type="button" onClick={() => tikla(o.hat!)} {...dokunma(o)} aria-haspopup="menu" className={`tk-boyanir tk-gun-metin hover:underline ${FV}`}>{o.metin}</button>}
                    {o.ayrinti && <button type="button" onClick={() => tikla(o.ayrinti!)} {...dokunma(o)} aria-haspopup="menu" className={`tk-boyanir tk-gun-metin hover:underline ${FV}`}>{o.metin + (o.etkinlik && !o.etkinlik.benim ? " (" + o.etkinlik.sahip + ")" : "")}</button>}
                    {!o.hat && !o.ayrinti && <span className="tk-gun-metin">{o.metin}</span>}
                    {o.etiketAd && <span className="tk-etiket-yan shrink-0">{"· " + (o.etiketAd || "")}</span>}
                  </li>
                ))}
              </ul>
            )}
            {(seciliGun || bugunIzgarada) && !gunOgeleri.length && <p className="tk-bos text-text-muted"><i className="material-icons" aria-hidden="true">event_available</i>Bu gün için kayıt yok.</p>}
          </section>
        </aside>
      </div>

      {menu && typeof document !== "undefined" && createPortal(
        <div id="tk-menu" role="menu" aria-label="Durum rengi" className={`tk-menu${!menu.hazir ? " tk-menu--olcum" : ""}`} style={{ left: menu.x + "px", top: menu.y + "px" }} onKeyDown={menuTus} onContextMenu={(e) => e.preventDefault()}>
          <div>
            {palet.map((p) => {
              const sec = !!menu.hedef.renk_etiketi && menu.hedef.renk_etiketi.anahtar === p.anahtar;
              return <button key={p.anahtar} type="button" role="menuitemradio" tabIndex={-1} aria-checked={sec ? "true" : "false"} onClick={() => menuSec(p.anahtar)} className="tk-menu-oge">{nokta(p.renk)} <span className="tk-renk-ad">{p.ad}</span> <span className="tk-menu-isaret" aria-hidden="true">{sec ? "✓" : ""}</span></button>;
            })}
            {menu.hedef.renk_etiketi && <button type="button" role="menuitem" tabIndex={-1} onClick={() => menuSec(null)} className="tk-menu-oge">Rengi kaldır</button>}
            <div role="separator" className="tk-menu-ayirac" />
            <button type="button" role="menuitem" tabIndex={-1} onClick={menuAyrinti} className="tk-menu-oge">Ayrıntı</button>
            {tasinabilirKayit(menu.hedef) && <button type="button" role="menuitem" tabIndex={-1} onClick={menuTasi} className="tk-menu-oge">Başka güne taşı…</button>}
            {menu.hedef.url && <a role="menuitem" tabIndex={-1} href={menu.hedef.url || "#"} className="tk-menu-oge">Kayda git</a>}
          </div>
        </div>, document.body)}

      {detay && createPortal(
        <div className={MODAL} onClick={(e) => { if (e.target === e.currentTarget) detayKapat(); }} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); detayKapat(); } else odakTuzagi(e, "tk-detay-pencere"); }}>
          <div id="tk-detay-pencere" tabIndex={-1} className={PENCERE} role="dialog" aria-modal="true" aria-labelledby="tk-detay-baslik">
            <div className="space-y-3">
              <span className={`tk-rozet tk-t-${detay.tur}`}>{turAdi(detay.tur)}</span>
              <h3 id="tk-detay-baslik" className="text-lg font-semibold text-text-primary">{detay.baslik}</h3>
              {detay.detay && <p className="text-sm text-text-primary">{detay.detay}</p>}
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <div><dt className="text-xs font-medium text-text-secondary">Tarih</dt><dd className="text-text-primary">{gunEtiketi(detay.tarih)}</dd></div>
                {!detay.ozel && <div><dt className="text-xs font-medium text-text-secondary">Kalan süre</dt><dd className={`tk-kalan${gecikmisMi(detay) ? " tk-kalan--gecikmis" : ""}`}>{kalanMetni(detay)}</dd></div>}
              </dl>
              {palet.length > 0 && detayVarlik() && (
                <div role="group" aria-labelledby="tk-renk-baslik" className="tk-renk-bolum">
                  <p id="tk-renk-baslik" className={LBL}>Durum rengi</p>
                  <div className="tk-renk-secenekler">
                    {palet.map((p) => <button key={p.anahtar} type="button" onClick={() => renkVer(p.anahtar)} disabled={renkMesgul} aria-pressed={detay.renk_etiketi && detay.renk_etiketi.anahtar === p.anahtar ? "true" : "false"} className={`tk-renk-cip ${FV} disabled:opacity-60`}>{nokta(p.renk)} <span className="tk-renk-ad">{p.ad}</span></button>)}
                    {detay.renk_etiketi && <button type="button" onClick={() => renkVer(null)} disabled={renkMesgul} className={`tk-renk-cip ${FV} disabled:opacity-60`}>Kaldır</button>}
                  </div>
                  {detay.renk_etiketi && (detay.renk_etiketi.degistiren || detay.renk_etiketi.tarih) && <p className="mt-1 text-xs text-text-muted">{"Son değiştiren: " + (detay.renk_etiketi.degistiren || "") + " · " + etiketTarihi(detay.renk_etiketi)}</p>}
                </div>
              )}
              {detayEylem("durum") && (
                <div className="flex flex-wrap items-end gap-2">
                  <div className="flex-1 min-w-[10rem]">
                    <label htmlFor="tk-detay-durum" className={LBL}>Durumu değiştir</label>
                    <select id="tk-detay-durum" value={detayDurum} onChange={(e) => setDetayDurum(e.target.value)} className={INP}><option value="">Seçin</option>{DURUMLAR.map((d) => <option key={d[0]} value={d[0]}>{d[1]}</option>)}</select>
                  </div>
                  <button type="button" onClick={durumKaydet} disabled={detayMesgul || !detayDurum} className={`${SEC} disabled:opacity-60`}>Durumu kaydet</button>
                </div>
              )}
              {detay.etkinlik && detay.etkinlik.seri && <p className="text-xs text-text-secondary" role="note">Bu etkinlik tekrarlanıyor. Düzenleme, taşıma ve silme serinin tamamına uygulanır.</p>}
              {tasiForm && (
                <form onSubmit={tasiUygula} className="space-y-2 rounded-lg border border-surface-200 p-3">
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-text-primary">Yeni tarih{detay.etkinlik && !detay.etkinlik.tum_gun && <span> ve saat</span>}</p>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="tk-tasi-tarih" className={LBL}>Tarih {ZORUNLU}</label>
                        <input id="tk-tasi-tarih" type="date" value={tasiForm.tarih} onChange={(e) => setTasiForm({ ...tasiForm, tarih: e.target.value })} required autoComplete="off" className={`${INP} tk-dokunma`} />
                      </div>
                      {detay.etkinlik && !detay.etkinlik.tum_gun && (
                        <div>
                          <label htmlFor="tk-tasi-saat" className={LBL}>Saat</label>
                          <input id="tk-tasi-saat" type="time" value={tasiForm.saat} onChange={(e) => setTasiForm({ ...tasiForm, saat: e.target.value })} className={`${INP} tk-dokunma`} />
                        </div>
                      )}
                    </div>
                    {tasiForm.hata && <p className="text-sm text-red-700 dark:text-red-300" role="alert">{tasiForm.hata}</p>}
                    <div className="flex gap-2">
                      <button type="submit" disabled={tasiMesgul} className={`${BTN} tk-dokunma ${PRI} disabled:opacity-60`}>{tasiMesgul ? "Taşınıyor…" : "Taşı"}</button>
                      <button type="button" onClick={() => setTasiForm(null)} className={`${SEC} tk-dokunma`}>Vazgeç</button>
                    </div>
                  </div>
                </form>
              )}
              {detayHata && <p className="text-sm text-red-700 dark:text-red-300" role="alert">{detayHata}</p>}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {detay.url && <a href={detay.url} className={SEC}>Kayda git</a>}
                {tasinabilirKayit(detay) && !tasiForm && <button type="button" onClick={() => tasiAcFor(detay)} className={SEC}><i className="material-icons text-[18px]" aria-hidden="true">event_repeat</i> Taşı</button>}
                {detay.etkinlik && detay.etkinlik.benim && <button type="button" onClick={detayDuzenle} className={SEC}>Etkinliği düzenle</button>}
                {detayEylem("yeni_teklif") && <button type="button" onClick={yeniTeklif} disabled={detayMesgul} className={`${BTN} ${PRI} disabled:opacity-60`}>{detayMesgul ? "Hazırlanıyor…" : "Yeni dönem teklifini oluştur"}</button>}
                <button type="button" onClick={detayKapat} className={`${SEC} ml-auto`}>Kapat</button>
              </div>
            </div>
          </div>
        </div>, document.body)}

      {form && createPortal(
        <div className={MODAL} onClick={(e) => { if (e.target === e.currentTarget) kapat(); }} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); kapat(); } else odakTuzagi(e, "tk-pencere"); }}>
          <div id="tk-pencere" tabIndex={-1} className={PENCERE} role="dialog" aria-modal="true" aria-labelledby="tk-form-baslik">
            <form onSubmit={kaydet} className="space-y-3" noValidate={false}>
              <h3 id="tk-form-baslik" className="text-lg font-semibold text-text-primary">{form.id ? "Etkinliği düzenle" : "Yeni etkinlik"}</h3>
              <div>
                <label htmlFor="tk-baslik" className={LBL}>Başlık {ZORUNLU}</label>
                <input id="tk-baslik" type="text" value={form.title} onChange={(e) => fset({ title: e.target.value })} maxLength={150} required autoComplete="off" className={INP} data-field="title" />
              </div>
              <label className="inline-flex items-center gap-2 min-h-[40px] text-sm text-text-primary"> <input type="checkbox" checked={form.all_day} onChange={(e) => fset({ all_day: e.target.checked })} className={CB} /> Tüm gün </label>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="tk-bas-t" className={LBL}>Başlangıç {ZORUNLU}</label>
                  <input id="tk-bas-t" type="date" value={form.bas_tarih} onChange={(e) => basDegisti({ ...form, bas_tarih: e.target.value })} required autoComplete="off" className={INP} data-field="starts_at" />
                </div>
                {!form.all_day && <div><label htmlFor="tk-bas-s" className={LBL}>Saat</label><input id="tk-bas-s" type="time" value={form.bas_saat} onChange={(e) => basDegisti({ ...form, bas_saat: e.target.value })} className={INP} /></div>}
                <div>
                  <label htmlFor="tk-bit-t" className={LBL}>Bitiş</label>
                  <input id="tk-bit-t" type="date" value={form.bit_tarih} onChange={(e) => bitDegisti({ ...form, bit_tarih: e.target.value })} className={INP} data-field="ends_at" />
                </div>
                {!form.all_day && <div><label htmlFor="tk-bit-s" className={LBL}>Saat</label><input id="tk-bit-s" type="time" value={form.bit_saat} onChange={(e) => fset({ bit_saat: e.target.value })} disabled={!form.bit_tarih} className={`${INP} disabled:opacity-60`} /></div>}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label htmlFor="tk-gor" className={LBL}>Kimler görsün</label>
                  <select id="tk-gor" value={form.visibility} onChange={(e) => fset({ visibility: e.target.value })} className={INP} data-field="visibility"><option value="private">Yalnız ben</option><option value="staff">Tüm personel</option></select>
                </div>
                <div>
                  <label htmlFor="tk-renk" className={LBL}>Renk</label>
                  <select id="tk-renk" value={form.color} onChange={(e) => fset({ color: e.target.value })} className={INP} data-field="color">{RENKLER.map((r) => <option key={r[0]} value={r[0]}>{r[1]}</option>)}</select>
                </div>
                <div>
                  <label htmlFor="tk-hat" className={LBL}>Hatırlatma</label>
                  <select id="tk-hat" value={String(form.remind_minutes)} onChange={(e) => fset({ remind_minutes: e.target.value })} className={INP} data-field="remind_minutes">{HATIRLATMA.map((h) => <option key={String(h[0])} value={String(h[0])}>{h[1]}</option>)}</select>
                </div>
              </div>
              {!!form.id && form.seri && <p className="text-xs rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-900/30 dark:border-amber-700 px-3 py-2 text-amber-900 dark:text-amber-100" role="note">Bu etkinlik tekrarlanıyor. Yaptığınız değişiklik ve silme, serinin TÜM tekrarlarına uygulanır.</p>}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label htmlFor="tk-tekrar" className={LBL}>Tekrar</label>
                  <select id="tk-tekrar" value={form.tekrar} onChange={(e) => fset({ tekrar: e.target.value })} className={`${INP} tk-dokunma`} data-field="tekrar">{TEKRARLAR.map((t) => <option key={t[0]} value={t[0]}>{t[1]}</option>)}</select>
                </div>
                {form.tekrar !== "yok" && (
                  <div>
                    <label htmlFor="tk-tekrar-aralik" className={LBL}>Her kaç <span>{({ gun: "günde", hafta: "haftada", ay: "ayda", yil: "yılda" } as Record<string, string>)[form.tekrar] || ""}</span> bir</label>
                    <input id="tk-tekrar-aralik" type="number" inputMode="numeric" min={1} max={12} step={1} value={form.tekrar_aralik} onChange={(e) => fset({ tekrar_aralik: Number(e.target.value) })} className={`${INP} tk-dokunma`} data-field="tekrar_aralik" />
                  </div>
                )}
                {form.tekrar !== "yok" && (
                  <div>
                    <label htmlFor="tk-tekrar-bitis" className={LBL}>Tekrar bitişi (boşsa sürekli)</label>
                    <input id="tk-tekrar-bitis" type="date" value={form.tekrar_bitis} onChange={(e) => fset({ tekrar_bitis: e.target.value })} min={form.bas_tarih} className={`${INP} tk-dokunma`} data-field="tekrar_bitis" />
                  </div>
                )}
              </div>
              <fieldset>
                <legend className={LBL}>Hatırlatma nereden gelsin</legend>
                <div className="flex flex-wrap gap-x-4">
                  {KANALLAR.filter((k) => kanalGoster(k[0])).map((k) => (
                    <label key={k[0]} className="inline-flex items-center gap-2 min-h-[44px] text-sm text-text-primary">
                      <input type="checkbox" checked={form.kanallar.includes(k[0])} onChange={() => fset({ kanallar: form.kanallar.includes(k[0]) ? form.kanallar.filter((x) => x !== k[0]) : [...form.kanallar, k[0]] })} className={CB} /> <span>{k[1]}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {personel.length > 0 && (
                <fieldset>
                  <legend className={LBL}>Katılımcılar <span className="font-normal">{form.katilimcilar.length ? "(" + form.katilimcilar.length + " kişi)" : ""}</span></legend>
                  <div className="tk-katilimci-liste">
                    {personel.map((p) => (
                      <label key={p.id} className="inline-flex items-center gap-2 min-h-[44px] text-sm text-text-primary">
                        <input type="checkbox" checked={form.katilimcilar.includes(p.id)} onChange={() => fset({ katilimcilar: form.katilimcilar.includes(p.id) ? form.katilimcilar.filter((x) => x !== p.id) : form.katilimcilar.length >= 50 ? form.katilimcilar : [...form.katilimcilar, p.id] })} className={CB} /> <span>{p.ad}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              <div>
                <label htmlFor="tk-not" className={LBL}>Not</label>
                <textarea id="tk-not" value={form.note} onChange={(e) => fset({ note: e.target.value })} rows={3} maxLength={2000} autoComplete="off" className={INP} data-field="note" />
              </div>
              {formHata && <p className="text-sm text-red-700 dark:text-red-300" role="alert">{formHata}</p>}
              <div className="flex items-center gap-2 pt-1">
                {!!form.id && <button type="button" onClick={sil} className={`${BTN} ${DNG} mr-auto`}> <i className="material-icons text-[18px]" aria-hidden="true">delete</i> Sil </button>}
                <button type="button" onClick={kapat} className={`${SEC} ml-auto`}>Vazgeç</button>
                <button type="submit" disabled={kaydediliyor} className={`${BTN} ${PRI} disabled:opacity-60`}>{kaydediliyor ? "Kaydediliyor…" : "Kaydet"}</button>
              </div>
            </form>
          </div>
        </div>, document.body)}

      {abonelik && createPortal(
        <div className={MODAL} onClick={(e) => { if (e.target === e.currentTarget) abonelikKapat(); }} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); abonelikKapat(); } else odakTuzagi(e, "tk-abonelik-pencere"); }}>
          <div id="tk-abonelik-pencere" tabIndex={-1} className={PENCERE} role="dialog" aria-modal="true" aria-labelledby="tk-abonelik-baslik">
            <div className="space-y-3">
              <h3 id="tk-abonelik-baslik" className="text-lg font-semibold text-text-primary">Telefon takvimi</h3>
              <p className="text-sm text-text-primary">Etkinlikleriniz ve size atanan işler telefonunuzdaki takvim uygulamasında görünür. Bağlantı size özeldir; kimseyle paylaşmayın.</p>
              {abonelik.yukleniyor && <p className="text-sm text-text-muted" role="status">Yükleniyor…</p>}
              {!abonelik.yukleniyor && abonelik.var && !abonelik.url && <p className="text-sm text-text-primary" role="status">Bir abonelik bağlantınız var{abonelik.olusturma && <span>{" (" + abonelik.olusturma.slice(0, 10) + " tarihinde oluşturuldu)"}</span>}. Güvenlik için bağlantı yeniden gösterilmez; kaybettiyseniz yenileyin.</p>}
              {!abonelik.yukleniyor && !abonelik.var && <p className="text-sm text-text-primary">Henüz bir abonelik bağlantınız yok.</p>}
              {abonelik.url && (
                <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-900/30 dark:border-amber-700 p-3">
                  <label htmlFor="tk-abonelik-url" className="block text-sm font-semibold text-amber-900 dark:text-amber-100">Bağlantınız (yalnız şimdi gösterilir)</label>
                  <input id="tk-abonelik-url" type="text" readOnly value={abonelik.url} onFocus={(e) => e.target.select()} className={`${INP} tk-dokunma`} />
                  <button type="button" onClick={abonelikKopyala} className={`${SEC} tk-dokunma`}><i className="material-icons text-[18px]" aria-hidden="true">content_copy</i> Kopyala</button>
                  {abonelik.kopyalandi && <p className="text-sm text-emerald-700 dark:text-emerald-300" role="status">Kopyalandı.</p>}
                </div>
              )}
              {abonelik.hata && <p className="text-sm text-red-700 dark:text-red-300" role="alert">{abonelik.hata}</p>}
              <div className="flex flex-wrap items-center gap-2">
                {!abonelik.yukleniyor && <button type="button" onClick={abonelikOlustur} disabled={abonelik.mesgul} className={`${BTN} tk-dokunma ${PRI} disabled:opacity-60`}>{abonelik.mesgul ? "Bekleyin…" : abonelik.var ? "Bağlantıyı yenile" : "Bağlantı oluştur"}</button>}
                {abonelik.var && <button type="button" onClick={abonelikIptal} disabled={abonelik.mesgul} className={`${BTN} tk-dokunma ${DNG} disabled:opacity-60`}>Aboneliği iptal et</button>}
                <button type="button" onClick={abonelikKapat} disabled={abonelik.mesgul} className={`${SEC} tk-dokunma ml-auto`}>Kapat</button>
              </div>
              <div className="text-sm text-text-primary space-y-2">
                <h4 className="text-sm font-semibold">Nasıl eklenir?</h4>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>iPhone:</strong> Ayarlar → Takvim → Hesaplar → Hesap Ekle → Diğer → Abone Takvimi Ekle; bağlantıyı yapıştırıp Sonraki&apos;ne dokunun.</li>
                  <li><strong>Android (Google Takvim):</strong> Telefon uygulaması bağlantıyla abonelik eklemez; bilgisayarda calendar.google.com açın → &quot;Diğer takvimler&quot; yanındaki + → &quot;URL&apos;den&quot; → bağlantıyı yapıştırın. Takvim telefonunuzdaki uygulamada da görünür.</li>
                  <li><strong>Bilgisayarda Google Takvim:</strong> Aynı adımlar: Diğer takvimler → URL&apos;den → bağlantıyı yapıştırın.</li>
                </ul>
                <p className="text-xs text-text-muted">Telefon takvimi birkaç saat içinde güncellenir; anlık değildir.</p>
              </div>
            </div>
          </div>
        </div>, document.body)}

      {paletYonetebilir && paletPencere && createPortal(
        <div className={MODAL} onClick={(e) => { if (e.target === e.currentTarget) paletKapat(); }} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); paletKapat(); } else odakTuzagi(e, "tk-palet-pencere"); }}>
          <div id="tk-palet-pencere" tabIndex={-1} className={PENCERE} role="dialog" aria-modal="true" aria-labelledby="tk-palet-baslik">
            <form onSubmit={paletKaydet} className="space-y-3">
              <h3 id="tk-palet-baslik" className="text-lg font-semibold text-text-primary">Durum renkleri</h3>
              <p className="text-xs text-text-muted">Bu liste tüm personelin takviminde aynıdır. Kaydedince herkes için geçerli olur.</p>
              <ul className="tk-palet-liste" role="list">
                {paletPencere.liste.map((r, i) => (
                  <li key={i} className="tk-palet-satir">
                    <input type="color" value={r.renk} aria-label={"Renk seçici, satır " + (i + 1)} onChange={(e) => paletDegistir(i, "renk", e.target.value)} className="tk-palet-secici" />
                    <div className="tk-palet-ad-kutu">
                      <input type="text" maxLength={30} autoComplete="off" value={r.ad} aria-label={"Durum adı, satır " + (i + 1)} aria-invalid={paletAdBos(r) ? "true" : "false"} onChange={(e) => paletDegistir(i, "ad", e.target.value)} className={`tk-palet-ad ${INP}`} />
                    </div>
                    <span className="tk-palet-onizleme" style={{ backgroundColor: r.renk, color: gecerliRenk(r.renk) ? yaziRengiSec(r.renk) : "#000000" }}>{r.ad.trim() || "Ad girin"}</span>
                    <button type="button" onClick={() => paletSil(i)} aria-label={"Durumu sil: " + (r.ad || i + 1)} className={`tk-palet-sil ${FV}`}><i className="material-icons" aria-hidden="true">delete</i></button>
                  </li>
                ))}
              </ul>
              {paletPencere.silinen && <p className="text-xs text-text-secondary" role="note">Silinen bir renkle işaretlenmiş kayıtlar etiketsiz görünür.</p>}
              {paletPencere.liste.length >= RENK_EN_COK && <p className="text-xs text-text-muted">En çok 12 durum eklenebilir.</p>}
              {paletPencere.hata && <p className="text-sm text-red-700 dark:text-red-300" role="alert">{paletPencere.hata}</p>}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button type="button" onClick={paletEkle} disabled={paletPencere.liste.length >= RENK_EN_COK} className={`${SEC} disabled:opacity-60`}><i className="material-icons tk-firca-simge" aria-hidden="true">add</i>Durum ekle</button>
                <button type="button" onClick={paletVarsayilan} className={SEC}><i className="material-icons tk-firca-simge" aria-hidden="true">restart_alt</i>Varsayılanlara dön</button>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button type="button" onClick={paletKapat} className={`${SEC} ml-auto`}>Vazgeç</button>
                <button type="submit" disabled={paletPencere.mesgul} className={`${BTN} ${PRI} disabled:opacity-60`}>{paletPencere.mesgul ? "Kaydediliyor…" : "Kaydet"}</button>
              </div>
            </form>
          </div>
        </div>, document.body)}

      <AlertDialog open={!!onay} tone={onay?.type ?? "warning"} title={onay?.title ?? ""} text={onay?.message} ok={onay?.confirmText ?? "Onayla"} cancel={onay?.cancelText ?? "İptal"}
        onOk={() => { onay?.coz(true); setOnay(null); }} onCancel={() => { onay?.coz(false); setOnay(null); }} />
    </div>
  );
}
