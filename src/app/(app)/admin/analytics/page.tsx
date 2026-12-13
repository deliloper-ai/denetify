import type { Metadata } from "next";
import Link from "next/link";
import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { analiz, DONEMLER, GUN_K, sayi, tl, trTarih, yuzde1, yuzdeDegisim, type Filtre } from "@/lib/analytics";
import { CITIES } from "@/lib/tr-cities";
import { localDate } from "@/lib/utils";
import { DonemSuzgec } from "./filters";
import { KirilimGrafik, SonucGrafik, TrendGrafik } from "./charts";

export const metadata: Metadata = { title: "Analiz" };

const KATLA: Record<string, string> = { İ: "i", I: "i", ı: "i", Ç: "c", ç: "c", Ğ: "g", ğ: "g", Ö: "o", ö: "o", Ş: "s", ş: "s", Ü: "u", ü: "u" };
const trKatla = (s: string) => s.replace(/[İIıÇçĞğÖöŞşÜü]/g, (h) => KATLA[h]).toLowerCase();

/* Personel avatar renkleri: orijinal sunucuda belirleniyor, yalnız bir örnek görüldü (Sistem Yoneticisi → gül). Palet tahmini. */
const PALET = ["bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300", "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300", "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300", "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300", "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300", "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-300", "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300", "bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300"];
const toplam = (s: string) => [...s].reduce((a, c) => a + c.codePointAt(0)!, 0);
const KAYMA = (4 - (toplam("Sistem Yoneticisi") % 8) + 8) % 8;
const avatarRenk = (ad: string) => PALET[(toplam(ad) + KAYMA) % 8];
const basHarf = (ad: string) => ad.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w.charAt(0).toLocaleUpperCase("tr")).join("");
const SIRA = ["text-amber-500", "text-gray-400 dark:text-gray-500", "text-orange-700 dark:text-orange-400"];

/** Kart ve finans alt satırındaki değişim göstergesi (orijinal biçimler: "yeni", "değişim yok", "+33,3%", "-100%") */
function Degisim({ cur, prev, kucuk, ek }: { cur: number; prev: number; kucuk?: boolean; ek: string }) {
  const [renk, ikon, yazi] = prev === 0 && cur > 0 ? ["text-text-muted", "remove", "yeni"] : cur === prev ? ["text-text-muted", "trending_flat", "değişim yok"]
    : cur > prev ? ["text-emerald-600 dark:text-emerald-400", "trending_up", yuzdeDegisim(cur, prev)] : ["text-red-600 dark:text-red-400", "trending_down", yuzdeDegisim(cur, prev)];
  return kucuk
    ? <p className={`text-[11px] mt-0.5 flex items-center gap-1 ${renk}`}><i className="material-icons text-[13px]">{ikon}</i>{yazi} <span className="text-text-muted">{ek}</span></p>
    : <p className={`text-xs mt-2 flex items-center gap-1 ${renk}`}><i className="material-icons text-[14px]">{ikon}</i>{yazi} <span className="text-text-muted truncate">{ek}</span></p>;
}
/** Sektör / il tablosundaki değişim rozeti ("yeni" orijinalden; artış/azalış biçimi tahmini) */
function DegisimRozet({ cur, prev }: { cur: number; prev: number }) {
  if (prev === 0) return <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 font-semibold">yeni</span>;
  if (cur === prev) return <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-surface-100 text-text-muted font-semibold">0%</span>;
  return cur > prev
    ? <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 font-semibold">{yuzdeDegisim(cur, prev)}</span>
    : <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 font-semibold">{yuzdeDegisim(cur, prev)}</span>;
}

export default async function Page({ searchParams }: PageProps<"/admin/analytics">) {
  const user = await requirePerm("analytics.view");
  const sp = await searchParams;
  const s = (k: string) => { const v = sp[k]; return typeof v === "string" ? v : undefined; };
  const num = (k: string) => { const n = Number(s(k)); return Number.isInteger(n) && n > 0 ? n : undefined; };
  const f: Filtre = { sector_id: num("sector_id"), company_id: num("company_id"), user_id: num("user_id"), product_id: num("product_id"), city: s("city") || undefined };
  const bugun = localDate();
  const a = await analiz(user.tenantId, { period: s("period"), from: s("from"), to: s("to") }, f, bugun);
  const { d } = a;

  // seçili süzgeçlerin adları (seçicide görünmesi için)
  const T = user.tenantId;
  const ad = async <X extends { id: number; name: string }>(p: Promise<X[]>) => (await p).map((x) => ({ id: x.id, name: x.name }));
  const secili = {
    sector_id: f.sector_id ? await ad(db.select({ id: schema.sectors.id, name: schema.sectors.name }).from(schema.sectors).where(and(eq(schema.sectors.tenantId, T), inArray(schema.sectors.id, [f.sector_id])))) : [],
    company_id: f.company_id ? await ad(db.select({ id: schema.companies.id, name: schema.companies.name }).from(schema.companies).where(and(eq(schema.companies.tenantId, T), eq(schema.companies.id, f.company_id)))) : [],
    user_id: f.user_id ? await ad(db.select({ id: schema.users.id, name: schema.users.name }).from(schema.users).where(and(eq(schema.users.tenantId, T), eq(schema.users.id, f.user_id)))) : [],
    product_id: f.product_id ? await ad(db.select({ id: schema.products.id, name: schema.products.serviceName }).from(schema.products).where(and(eq(schema.products.tenantId, T), eq(schema.products.id, f.product_id)))) : [],
    city: [] as { id: string; name: string }[],
  };
  // orijinal şehir listesi: plaka sırasıyla "01 · Adana", sonra kayıtlarda geçen listede olmayan iller
  const kayitliIller = (await db.selectDistinct({ c: schema.companies.city }).from(schema.companies).where(eq(schema.companies.tenantId, T))).map((x) => x.c).filter((c): c is string => !!c && !(CITIES as readonly string[]).includes(c));
  const sehirler = [...CITIES.map((c, i) => ({ id: c, name: `${String(i + 1).padStart(2, "0")} · ${c}`, ara: `${trKatla(c)} ${String(i + 1).padStart(2, "0")} ${i + 1}` })), ...kayitliIller.map((c) => ({ id: c, name: c, ara: trKatla(c) }))];
  if (f.city) secili.city = sehirler.filter((x) => x.id === f.city).map((x) => ({ id: x.id, name: x.name }));

  const revenue = user.can("analytics.revenue");
  const enIyi = a.personel[0];
  const sonucOran = a.sonuc.karar ? (a.sonuc.uygun / a.sonuc.karar) * 100 : null;
  const yogunGun = a.hafta.some((x) => x > 0) ? a.hafta.indexOf(Math.max(...a.hafta)) : -1;
  const hafMax = Math.max(1, ...a.hafta);
  const enHizmet = a.hizmetler[0];
  const pdfQs = new URLSearchParams(Object.entries({ period: d.period, from: d.from, to: d.to, ...Object.fromEntries(Object.entries(f).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)])) }).filter(([, v]) => v !== "")).toString();
  const vurgu = [
    ["workspace_premium", "Dönemin personeli", enIyi?.name ?? "—", enIyi ? `${sayi(enIyi.tamamlanan)} tamamlanan muayene` : "Veri yok"],
    ["verified", "Uygunluk oranı", sonucOran == null ? "—" : `%${yuzde1(sonucOran)}`, `${sayi(a.sonuc.karar)} sonuçlanmış muayene`],
    ["event_available", "En yoğun gün", yogunGun >= 0 ? GUN_K[yogunGun] : "—", yogunGun >= 0 ? `${sayi(a.hafta[yogunGun])} muayene` : "Veri yok"],
    ["inventory_2", "En çok yapılan", enHizmet?.ad ?? "—", enHizmet ? `${sayi(enHizmet.n)} rapor · %${enHizmet.pay}` : "Veri yok"],
  ];
  const kartlar = [
    ["Teklif", "request_quote", "blue", a.kart.teklif, `· önceki dönem ${sayi(a.kart.teklif[1])}`],
    ["İş Emri", "assignment", "violet", a.kart.ie, `· tamamlanan ${sayi(a.kart.ieTam)} (%${a.kart.ie[0] ? Math.round((a.kart.ieTam / a.kart.ie[0]) * 100) : 0})`],
    ["Rapor (oluşturulan)", "description", "amber", a.kart.rapor, `· önceki dönem ${sayi(a.kart.rapor[1])}`],
    ["Tamamlanan Muayene", "task_alt", "emerald", a.kart.muayene, `· önceki dönem ${sayi(a.kart.muayene[1])}`],
  ] as const;
  const KART_RENK: Record<string, [string, string, string]> = {
    blue: ["bg-blue-500", "bg-blue-50 dark:bg-blue-900/30", "text-blue-600 dark:text-blue-400"], violet: ["bg-violet-500", "bg-violet-50 dark:bg-violet-900/30", "text-violet-600 dark:text-violet-400"],
    amber: ["bg-amber-500", "bg-amber-50 dark:bg-amber-900/30", "text-amber-600 dark:text-amber-400"], emerald: ["bg-emerald-500", "bg-emerald-50 dark:bg-emerald-900/30", "text-emerald-600 dark:text-emerald-400"],
  };
  const HUNI = [["Teklif", "bg-blue-500"], ["Onaylanan Teklif", "bg-indigo-500"], ["İş Emri", "bg-violet-500"], ["Rapor", "bg-amber-500"], ["Tamamlanan Muayene", "bg-emerald-500"]];
  const sure = (n: number | null, birim: string) => (n == null ? "—" : `${sayi(Math.round(n))} ${birim}`);
  const h3 = "text-sm font-semibold text-text-secondary flex items-center gap-2";
  const kirilimTablo = (satirlar: typeof a.sektorKirilim, renk: string, ilk: string, italik?: string) => (
    <table className="w-full text-sm">
      <thead><tr className="text-[11px] uppercase tracking-wider text-text-muted border-b border-surface-200"><th className="text-left font-semibold py-2">{ilk}</th><th className="text-right font-semibold py-2">Rapor</th><th className="text-right font-semibold py-2 hidden sm:table-cell">İş Emri</th><th className="text-right font-semibold py-2 hidden sm:table-cell">Firma</th><th className="text-right font-semibold py-2">Pay</th><th className="text-right font-semibold py-2">Ciro</th><th className="text-right font-semibold py-2">Değişim</th></tr></thead>
      <tbody>
        {satirlar.map((x) => (
          <tr key={x.ad} className="border-b border-surface-100 last:border-0">
            <td className="py-2"><div className="flex items-center gap-2"><span className={`text-text-primary ${x.ad === italik ? "italic text-text-muted" : ""}`}> {x.ad} </span></div><div className="h-1 bg-surface-100 rounded overflow-hidden mt-1 max-w-[260px]"><div className={`h-full ${renk} rounded`} style={{ width: `${satirlar[0].n ? Math.round((x.n / satirlar[0].n) * 100) : 0}%` }} /></div></td>
            <td className="py-2 text-right text-text-primary font-medium tabular-nums">{sayi(x.n)}</td>
            <td className="py-2 text-right text-text-secondary tabular-nums hidden sm:table-cell">{sayi(x.ie)}</td>
            <td className="py-2 text-right text-text-secondary tabular-nums hidden sm:table-cell">{sayi(x.firma)}</td>
            <td className="py-2 text-right text-text-secondary tabular-nums">%{x.pay}</td>
            <td className="py-2 text-right text-text-secondary tabular-nums">{tl(x.tutar)}</td>
            <td className="py-2 text-right tabular-nums"><DegisimRozet cur={x.n} prev={x.onceki} /></td>
          </tr>
        ))}
        {satirlar.length === 0 && <tr><td colSpan={7} className="py-6 text-center text-xs text-text-muted">Dönemde rapor yok.</td></tr>}
      </tbody>
    </table>
  );
  const vadeTablo = (baslik: string, ikon: string, satir: { l: string; donem: number; gecikmis: number }[]) => (
    <div className="bg-surface-0 border border-surface-200 rounded p-4">
      <div className="flex items-center justify-between gap-3 mb-1 flex-wrap"><h3 className={h3}><i className="material-icons text-amber-500 text-[18px] dark:text-amber-400">{ikon}</i> {baslik} </h3></div>
      <p className="text-[11px] text-text-muted mb-3">Dönemde vadesi gelen · gecikmiş sayısı bugüne göre</p>
      <table className="w-full text-sm">
        <thead><tr className="text-[11px] uppercase tracking-wider text-text-muted border-b border-surface-200"><th className="text-left font-semibold py-1.5">Tür</th><th className="text-right font-semibold py-1.5">Dönemde</th><th className="text-right font-semibold py-1.5">Gecikmiş</th></tr></thead>
        <tbody className="divide-y divide-surface-200">
          {satir.map((x) => <tr key={x.l}><td className="py-1.5 text-text-secondary">{x.l}</td><td className="py-1.5 text-right text-text-primary font-medium tabular-nums">{sayi(x.donem)}</td><td className={`py-1.5 text-right font-medium tabular-nums ${x.gecikmis > 0 ? "text-red-600 dark:text-red-400" : "text-text-muted"}`}> {sayi(x.gecikmis)} </td></tr>)}
        </tbody>
      </table>
    </div>
  );
  const yogunluk = (liste: { ad: string; n: number }[]) => liste.length === 0 ? <p className="text-xs text-text-muted py-2">Uygunsuzluk yok.</p> : (
    <div className="space-y-1.5">{liste.map((x) => <div key={x.ad} className="flex items-center justify-between gap-2 text-sm"><span className="text-text-secondary truncate" title={x.ad}>{x.ad}</span><span className="text-red-600 dark:text-red-400 font-semibold tabular-nums flex-shrink-0">{sayi(x.n)}</span></div>)}</div>
  );
  const simdi = new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date()).replace(",", "");

  return (
    <div className="space-y-4 pb-4" id="analytics-root">
      <div>
        <div className="relative overflow-hidden bg-gradient-to-r from-slate-700 to-slate-900 rounded-lg p-5 text-white">
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 w-56 h-56 rounded-full bg-white/5" />
          <div aria-hidden="true" className="pointer-events-none absolute -right-4 top-16 w-32 h-32 rounded-full bg-white/5" />
          <div className="relative flex items-start justify-between gap-4 flex-wrap">
            <div>
              <h1 className="text-xl sm:text-2xl font-semibold flex items-center gap-2"><i className="material-icons text-[26px] leading-none">insights</i> Dönemsel Sistem Analizi </h1>
              <p className="text-sm text-white/80 mt-1"><span className="font-semibold text-white">{d.etiket}</span> · {trTarih(d.bas)} – {trTarih(d.son)} </p>
              <p className="text-[11px] text-white/55 mt-0.5"> Karşılaştırma dönemi: {trTarih(d.onBas)} – {trTarih(d.onSon)} · {d.gunSayisi} gün </p>
            </div>
            {user.can("analytics.export") && <a href={`/admin/analytics/pdf?${pdfQs}`} id="analytics-export" className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 px-3.5 py-2 bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/20 text-white text-sm font-medium rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"><i className="material-icons text-[18px]">picture_as_pdf</i> PDF İndir </a>}
          </div>
          <div className="relative grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 mt-4 pt-4 border-t border-white/15">
            {vurgu.map(([ic, l, v, alt]) => (
              <div key={l} className="flex items-start gap-2.5 min-w-0">
                <span className="flex-shrink-0 w-8 h-8 rounded bg-white/10 flex items-center justify-center"><i className="material-icons text-[17px] text-white/85">{ic}</i></span>
                <div className="min-w-0"><p className="text-[10px] uppercase tracking-wider text-white/55 font-semibold">{l}</p><p className="text-sm font-semibold text-white truncate" title={v}>{v}</p><p className="text-[11px] text-white/60 truncate">{alt}</p></div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div><DonemSuzgec period={d.period} from={d.from} to={d.to} secili={secili} sehirler={sehirler} donemler={DONEMLER} /></div>
      <div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {kartlar.map(([l, ic, r, [cur, prev], ek]) => (
            <div key={l} className="relative bg-surface-0 border border-surface-200 rounded overflow-hidden">
              <span aria-hidden="true" className={`absolute left-0 top-0 bottom-0 w-1 ${KART_RENK[r][0]}`} />
              <div className="p-4 pl-5">
                <div className="flex items-start justify-between gap-2"><p className="text-[11px] uppercase tracking-wider text-text-muted font-semibold">{l}</p><span className={`flex-shrink-0 w-8 h-8 rounded flex items-center justify-center ${KART_RENK[r][1]}`}><i className={`material-icons text-[17px] ${KART_RENK[r][2]}`}>{ic}</i></span></div>
                <p className="text-3xl font-bold text-text-primary mt-1 leading-none">{sayi(cur)}</p>
                <Degisim cur={cur} prev={prev} ek={ek} />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-surface-0 border border-surface-200 rounded p-4">
            <div className="flex items-center justify-between gap-3 mb-1 flex-wrap"><h3 className={h3}><i className="material-icons text-brand-600 text-[18px] dark:text-brand-400">filter_alt</i> Dönüşüm Hunisi </h3><span className="text-[11px] text-text-muted">Her basamak kendi tarih ölçütüyle</span></div>
            <p className="text-[11px] text-text-muted mb-4"> Yüzdeler bir üst basamağa oranı gösterir; kayıtlar basamaklar arasında tek tek izlenmez. </p>
            <div className="space-y-2.5">
              {a.huni.map((x, i) => (
                <div key={i}>
                  <div className="flex items-center justify-between text-sm mb-1 gap-2">
                    <span className="text-text-secondary flex items-center gap-2 min-w-0"><span className="w-5 h-5 rounded-full bg-surface-100 text-text-muted text-[10px] font-bold flex items-center justify-center flex-shrink-0">{i + 1}</span><span className="truncate">{HUNI[i][0]}</span></span>
                    <span className="flex items-center gap-2 flex-shrink-0">{x.oran != null && <span className="text-[11px] px-1.5 py-0.5 rounded bg-surface-100 text-text-muted font-medium">%{x.oran}</span>}<span className="text-text-primary font-semibold tabular-nums">{sayi(x.n)}</span></span>
                  </div>
                  <div className="h-2.5 bg-surface-100 rounded overflow-hidden"><div className={`h-full ${HUNI[i][1]} rounded transition-all`} style={{ width: `${x.w}%` }} /></div>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-surface-0 border border-surface-200 rounded p-4">
            <h3 className={`${h3} mb-1`}><i className="material-icons text-cyan-500 text-[18px] dark:text-cyan-400">speed</i> Operasyonel Hız </h3>
            <p className="text-[11px] text-text-muted mb-3">Ölçüm yoksa “—” gösterilir</p>
            <div className="space-y-2.5">
              {([["Ortalama muayene süresi", `${sayi(a.hiz.sureN)} ölçüm`, sure(a.hiz.sure, "dk")], ["İş emri kapanış süresi", `${sayi(a.hiz.kapanisN)} kapanan iş emri`, sure(a.hiz.kapanis, "gün")], ["Onay bekleme süresi", `${sayi(a.hiz.onayN)} onaylanan rapor`, sure(a.hiz.onay, "saat")]] as const).map(([l, alt, v]) => (
                <div key={l} className="flex items-center justify-between gap-2 py-1.5 border-b border-surface-200 last:border-0"><div className="min-w-0"><p className="text-xs text-text-secondary truncate">{l}</p><p className="text-[10px] text-text-muted">{alt}</p></div><span className="text-base font-bold text-text-primary flex-shrink-0 tabular-nums">{v}</span></div>
              ))}
            </div>
            <div className="mt-3 pt-3 border-t border-surface-200 grid grid-cols-2 gap-2">
              <div className="rounded p-2 bg-amber-50 dark:bg-amber-900/20 text-center"><p className="text-lg font-bold text-amber-600 dark:text-amber-400 leading-none">{sayi(a.hiz.onayBekleyen)}</p><p className="text-[10px] text-text-muted mt-1">onay bekleyen</p></div>
              <div className="rounded p-2 bg-surface-100 text-center"><p className="text-lg font-bold text-text-secondary leading-none">{sayi(a.hiz.taslak)}</p><p className="text-[10px] text-text-muted mt-1">taslak</p></div>
            </div>
            <p className="text-[10px] text-text-muted mt-2 text-center">Bu iki sayı dönemden bağımsız, anlık durumdur.</p>
          </div>
        </div>
      </div>
      <div>
        <div className="bg-surface-0 border border-surface-200 rounded p-4">
          <div className="flex items-center justify-between mb-3 gap-3 flex-wrap"><h3 className={h3}><i className="material-icons text-brand-600 text-[18px] dark:text-brand-400">show_chart</i> Son 12 Ay Trendi </h3><span className="text-[11px] text-text-muted">Dönem seçiminden bağımsız</span></div>
          <div className="h-56"><TrendGrafik trend={a.trend} /></div>
        </div>
      </div>
      <div>
        <div className="bg-surface-0 border border-surface-200 rounded p-4">
          <div className="flex items-center justify-between gap-3 mb-1 flex-wrap"><h3 className={h3}><i className="material-icons text-amber-500 text-[18px] dark:text-amber-400">emoji_events</i> Personel Performansı </h3></div>
          <p className="text-[11px] text-text-muted mb-3"> Sıralama tamamlanan muayeneye göre · atanan personel bazında </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[640px]">
              <thead><tr className="text-[11px] uppercase tracking-wider text-text-muted border-b border-surface-200"><th className="text-left font-semibold py-2 pl-1">Personel</th><th className="text-right font-semibold py-2">Tamamlanan</th><th className="text-right font-semibold py-2">Rapor</th><th className="text-right font-semibold py-2">Uygunsuzluk</th><th className="text-right font-semibold py-2">Teklif</th><th className="text-right font-semibold py-2 pr-1">Tamamlanan Tutar</th></tr></thead>
              <tbody className="divide-y divide-surface-200">
                {a.personel.map((p, i) => (
                  <tr key={p.id} className="hover:bg-surface-50 transition-colors">
                    <td className="py-2 pl-1"><div className="flex items-center gap-2.5 min-w-0"><span className={`w-5 text-center text-[11px] font-bold flex-shrink-0 ${SIRA[i] ?? "text-text-muted"}`}> {i + 1} </span><span className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold flex-shrink-0 ${avatarRenk(p.name)}`}> {basHarf(p.name)} </span><div className="min-w-0"><p className="text-text-primary font-medium truncate"> {p.name} </p></div></div></td>
                    <td className="py-2 text-right"><span className="text-text-primary font-semibold tabular-nums">{sayi(p.tamamlanan)}</span><div className="h-1 w-20 ml-auto mt-1 bg-surface-100 rounded overflow-hidden"><div className="h-full bg-emerald-500 rounded" style={{ width: `${a.personel[0].tamamlanan ? Math.round((p.tamamlanan / a.personel[0].tamamlanan) * 100) : 0}%` }} /></div></td>
                    <td className="py-2 text-right text-text-secondary tabular-nums">{sayi(p.rapor)}</td>
                    <td className="py-2 text-right tabular-nums"><span className={p.uygunsuz > 0 ? "text-red-600 dark:text-red-400 font-semibold" : "text-text-secondary"}>{sayi(p.uygunsuz)}</span> <span className="text-[11px] text-text-muted">(%{p.uygunsuzOran})</span></td>
                    <td className="py-2 text-right text-text-secondary tabular-nums"> {sayi(p.teklif)} <span className="text-[11px] text-text-muted">/ {sayi(p.teklifOnay)} onaylı</span></td>
                    <td className="py-2 pr-1 text-right text-text-primary font-medium tabular-nums">{tl(p.tutar)}</td>
                  </tr>
                ))}
                {a.personel.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-xs text-text-muted">Dönemde personel hareketi yok.</td></tr>}
              </tbody>
            </table>
          </div>
          {(a.havuz.rapor > 0 || a.havuz.tamamlanan > 0) && <p className="text-[11px] text-text-muted mt-3 pt-3 border-t border-surface-200 flex items-center gap-1.5"><i className="material-icons text-[14px]">groups</i> Havuzda (personele atanmamış): {sayi(a.havuz.rapor)} rapor, {sayi(a.havuz.tamamlanan)} tamamlanan muayene </p>}
        </div>
      </div>
      <div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-surface-0 border border-surface-200 rounded p-4">
            <h3 className={`${h3} mb-1`}><i className="material-icons text-emerald-500 text-[18px] dark:text-emerald-400">fact_check</i> Uygunluk Dağılımı </h3>
            <p className="text-[11px] text-text-muted mb-3">Muayene tarihine göre · {sayi(a.sonuc.karar)} sonuçlanmış</p>
            <div className="h-44"><SonucGrafik data={[a.sonuc.uygun, a.sonuc.sartli, a.sonuc.degil]} decided={a.sonuc.karar} /></div>
            <div className="mt-3 space-y-1.5">
              {([["Uygun", "bg-emerald-500", a.sonuc.uygun], ["Şartlı Uygun", "bg-amber-500", a.sonuc.sartli], ["Uygun Değil", "bg-red-500", a.sonuc.degil]] as const).map(([l, r, n]) => (
                <div key={l} className="flex items-center justify-between text-sm"><span className="flex items-center gap-2 text-text-secondary"><span className={`w-2 h-2 rounded-full ${r}`} />{l} </span><span className="text-text-primary font-medium">{sayi(n)} <span className="text-text-muted text-xs">(%{yuzde1(a.sonuc.karar ? (n / a.sonuc.karar) * 100 : 0)})</span></span></div>
              ))}
              <div className="flex items-center justify-between text-sm pt-1.5 border-t border-surface-200"><span className="text-text-muted">Henüz sonuçlanmamış</span><span className="text-text-muted">{sayi(a.sonuc.bekleyen)}</span></div>
            </div>
          </div>
          <div className="bg-surface-0 border border-surface-200 rounded p-4">
            <h3 className={`${h3} mb-1`}><i className="material-icons text-violet-500 text-[18px] dark:text-violet-400">calendar_view_week</i> Haftalık Yoğunluk </h3>
            <p className="text-[11px] text-text-muted mb-3"> Muayene günlerine göre · toplam {sayi(a.hafta.reduce((x, y) => x + y, 0))} </p>
            <div className="space-y-2">
              {GUN_K.map((g, i) => (
                <div key={g} className="flex items-center gap-2">
                  <span className={`w-8 text-[11px] flex-shrink-0 ${i >= 5 ? "text-text-muted" : "text-text-secondary font-medium"}`}>{g}</span>
                  <div className="flex-1 h-4 bg-surface-100 rounded overflow-hidden">{a.hafta[i] > 0 && <div className="h-full rounded bg-violet-500" style={{ width: `${Math.round((a.hafta[i] / hafMax) * 100)}%` }} />}</div>
                  <span className="w-8 text-right text-xs text-text-secondary tabular-nums flex-shrink-0">{sayi(a.hafta[i])}</span>
                </div>
              ))}
            </div>
            {yogunGun >= 0 && <p className="text-[11px] text-text-muted mt-3 pt-3 border-t border-surface-200"> En yoğun gün <span className="font-semibold text-text-secondary">{GUN_K[yogunGun]}</span> ({sayi(a.hafta[yogunGun])} muayene) </p>}
          </div>
          <div className="bg-surface-0 border border-surface-200 rounded p-4">
            <h3 className={`${h3} mb-3`}><i className="material-icons text-red-500 text-[18px] dark:text-red-400">report_problem</i> Uygunsuzluk Yoğunlaşması </h3>
            <p className="text-[11px] uppercase tracking-wider text-text-muted font-semibold mb-2">Ürün / Hizmet</p>
            {yogunluk(a.uygunsuzUrun)}
            <p className="text-[11px] uppercase tracking-wider text-text-muted font-semibold mt-4 mb-2">Firma</p>
            {yogunluk(a.uygunsuzFirma)}
          </div>
        </div>
      </div>
      <div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-surface-0 border border-surface-200 rounded p-4">
            <h3 className={`${h3} mb-1`}><i className="material-icons text-blue-500 text-[18px] dark:text-blue-400">inventory_2</i> En Çok Yapılan Hizmetler </h3>
            <p className="text-[11px] text-text-muted mb-3">Dönemdeki {sayi(a.rpN)} rapor içindeki payı</p>
            {a.hizmetler.length === 0 ? <p className="text-xs text-text-muted py-2">Dönemde rapor yok.</p> : (
              <div className="space-y-2.5">
                {a.hizmetler.map((x) => (
                  <div key={x.ad}>
                    <div className="flex items-center justify-between text-sm mb-1 gap-2"><span className="text-text-primary truncate" title={x.ad}>{x.ad}</span><span className="flex items-center gap-2 flex-shrink-0">{revenue && <span className="text-[11px] text-text-muted tabular-nums">{tl(x.tutar)}</span>}<span className="text-text-secondary font-medium tabular-nums">{sayi(x.n)}</span></span></div>
                    <div className="flex items-center gap-2"><div className="flex-1 h-1.5 bg-surface-100 rounded overflow-hidden"><div className="h-full bg-blue-500 rounded" style={{ width: `${x.pay}%` }} /></div><span className="text-[10px] text-text-muted w-8 text-right tabular-nums">%{x.pay}</span></div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="bg-surface-0 border border-surface-200 rounded p-4">
            <h3 className={`${h3} mb-1`}><i className="material-icons text-emerald-600 text-[18px] dark:text-emerald-400">business</i> En Çok İş Yapılan Firmalar </h3>
            <p className="text-[11px] text-text-muted mb-3">Dönemde oluşturulan rapor sayısına göre</p>
            {a.firmaListe.length === 0 ? <p className="text-xs text-text-muted py-2">Dönemde rapor yok.</p> : (
              <div className="space-y-2.5">
                {a.firmaListe.map((x) => (
                  <div key={x.ad}>
                    <div className="flex items-center justify-between text-sm mb-1 gap-2"><span className="text-text-primary truncate" title={x.ad}>{x.ad}</span><span className="flex items-center gap-2 flex-shrink-0"><span className="text-[11px] text-text-muted">{sayi(x.ie)} iş emri</span>{revenue && <span className="text-[11px] text-text-muted tabular-nums">{tl(x.tutar)}</span>}<span className="text-text-secondary font-medium tabular-nums">{sayi(x.n)}</span></span></div>
                    <div className="h-1.5 bg-surface-100 rounded overflow-hidden"><div className="h-full bg-emerald-500 rounded" style={{ width: `${Math.round((x.n / a.firmaMax) * 100)}%` }} /></div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      <div>
        <div className="bg-surface-0 border border-surface-200 rounded p-4">
          <div className="flex items-center justify-between gap-3 mb-1 flex-wrap"><h3 className={h3}><i className="material-icons text-indigo-600 text-[18px] dark:text-indigo-400">category</i> Sektör Analizi </h3><span className="text-[11px] text-text-muted"> Dönemde {sayi(a.rpN)} rapor · önceki dönemle karşılaştırmalı </span></div>
          {a.hicSektorYok && (
            <div className="mt-3 p-4 rounded border border-dashed border-surface-300 bg-surface-50">
              <p className="text-sm text-text-secondary flex items-start gap-2"><i className="material-icons text-[18px] text-amber-500 dark:text-amber-400">info</i><span> Hiçbir firmaya sektör atanmamış; bu yüzden kırılım tek satır. <Link href="/admin/sectors" className="text-brand-600 hover:underline font-medium dark:text-brand-400">Sektörleri tanımlayın</Link>, ardından firma kayıtlarında sektör seçin — bu tablo kendiliğinden dolar. </span></p>
            </div>
          )}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-3">
            <div className="lg:col-span-1"><div className="h-56"><KirilimGrafik id="analytics-sectors" labels={a.sektorKirilim.map((x) => x.ad)} data={a.sektorKirilim.map((x) => x.n)} renk="#6366f1" aria="Sektörlere göre rapor dağılımı" /></div></div>
            <div className="lg:col-span-2 overflow-x-auto">{kirilimTablo(a.sektorKirilim, "bg-indigo-500", "Sektör", a.sektorYok)}</div>
          </div>
        </div>
      </div>
      <div>
        <div className="bg-surface-0 border border-surface-200 rounded p-4">
          <div className="flex items-center justify-between gap-3 mb-1 flex-wrap"><h3 className={h3}><i className="material-icons text-teal-600 text-[18px] dark:text-teal-400">location_city</i> İl Analizi </h3><span className="text-[11px] text-text-muted"> Dönemde {sayi(a.rpN)} rapor · plaka kodlu · önceki dönemle karşılaştırmalı </span></div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-3">
            <div className="lg:col-span-1"><div className="h-56"><KirilimGrafik id="analytics-cities" labels={a.ilKirilim.map((x) => x.ad)} data={a.ilKirilim.map((x) => x.n)} renk="#14b8a6" aria="İllere göre rapor dağılımı" /></div></div>
            <div className="lg:col-span-2 overflow-x-auto">{kirilimTablo(a.ilKirilim, "bg-teal-500", "İl")}</div>
          </div>
        </div>
      </div>
      <div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {vadeTablo("Cihaz Periyotları", "precision_manufacturing", a.cihaz)}
          {vadeTablo("Araç Vadeleri", "directions_car", a.arac)}
        </div>
      </div>
      {revenue && (
        <div>
          <div className="bg-surface-0 border border-surface-200 rounded p-4">
            <div className="flex items-center justify-between gap-3 mb-4 flex-wrap"><h3 className={h3}><i className="material-icons text-brand-600 text-[18px] dark:text-brand-400">payments</i> Finansal Özet </h3><span className="text-[11px] text-text-muted">Tutarlar KDV hariç</span></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded p-3 bg-surface-50 border border-surface-200"><p className="text-[11px] uppercase tracking-wider text-text-muted font-semibold">Teklif Tutarı</p><p className="text-lg font-bold text-text-primary mt-1">{tl(a.fin.tkTutar)}</p><Degisim kucuk cur={a.fin.tkTutar} prev={a.fin.tkTutarO} ek={`· ${sayi(a.fin.tkN)} teklif`} /></div>
              <div className="rounded p-3 bg-surface-50 border border-surface-200"><p className="text-[11px] uppercase tracking-wider text-text-muted font-semibold">Onaylanan Teklif</p><p className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-1">{tl(a.fin.onayTutar)}</p><Degisim kucuk cur={a.fin.onayTutar} prev={a.fin.onayTutarO} ek={`· ${sayi(a.fin.onayN)} teklif`} /></div>
              <div className="rounded p-3 bg-surface-50 border border-surface-200"><p className="text-[11px] uppercase tracking-wider text-text-muted font-semibold">Onay Oranı</p><p className="text-lg font-bold text-brand-700 mt-1 dark:text-brand-300">%{a.fin.onayOranTutar}</p><div className="h-1.5 bg-surface-100 rounded overflow-hidden mt-2"><div className="h-full bg-brand-600 rounded" style={{ width: `${a.fin.onayOranTutar}%` }} /></div><p className="text-[11px] text-text-muted mt-1"> tutar bazlı · adet bazlı %{a.fin.onayOranAdet} </p></div>
              <div className="rounded p-3 bg-surface-50 border border-surface-200"><p className="text-[11px] uppercase tracking-wider text-text-muted font-semibold">Gerçekleşen İş</p><p className="text-lg font-bold text-text-primary mt-1">{tl(a.fin.gerceklesen)}</p><Degisim kucuk cur={a.fin.gerceklesen} prev={a.fin.gerceklesenO} ek={`· ${sayi(a.fin.muN)} tamamlanan muayene`} /></div>
            </div>
            <p className="text-[11px] text-text-muted mt-3"> Ortalama teklif tutarı {tl(a.fin.ortTeklif)}. “Gerçekleşen İş”, muayenesi bu dönemde tamamlanan raporların tutar toplamıdır. </p>
          </div>
        </div>
      )}
      <div><p className="text-[11px] text-text-muted text-right"> Oluşturulma: {simdi} </p></div>
    </div>
  );
}
