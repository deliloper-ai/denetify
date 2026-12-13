import "server-only";
import { esc } from "@/lib/pdf";
import { GUN_K, sayi, trTarih, yuzde1, yuzdeDegisim, type Analiz } from "@/lib/analytics";

/* Orijinal /admin/analytics/pdf (dompdf, A4 dikey, 2 sayfa) düzeni: logo | başlık + dönem | karşılaştırma; lacivert bölüm şeritleri,
   açık çerçeveli tablolar, çubuklar tablo hücresinde. Hizmetler bölümü ikinci sayfadan başlar. */
const tl = (n: number) => n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " TL";
const degisim = (cur: number, prev: number) => (prev === 0 && cur > 0 ? "yeni" : cur === prev ? "değişim yok" : yuzdeDegisim(cur, prev));
const cubuk = (w: number, renk: string, bos = false) => `<div class="bar"><div style="width:${Math.max(0, Math.min(100, w))}%;background:${bos ? "transparent" : renk}"></div></div>`;

export function analizPdfHtml({ a, marka, olusturma, revenue }: { a: Analiz; marka: { name: string; logo: string | null }; olusturma: string; revenue: boolean }) {
  const { d } = a;
  const sec = (t: string, ek = "") => `<div class="sec">${esc(t)}${ek ? ` <small>${esc(ek)}</small>` : ""}</div>`;
  const not = (t: string) => `<p class="nt">${esc(t)}</p>`;
  const kpi = (l: string, v: string, alt: string) => `<td><div class="kp"><div class="kl">${esc(l)}</div><div class="kv">${v}</div><div class="ks">${esc(alt)}</div></div></td>`;
  const HUNI = ["Teklif", "Onaylanan Teklif", "İş Emri", "Rapor", "Tamamlanan Muayene"];

  // trend: aylık üç seri yan yana, en yükseğe göre ölçek
  const tMax = Math.max(1, ...a.trend.offers, ...a.trend.work_orders, ...a.trend.reports);
  const trend = `<table class="tr"><tr>${a.trend.labels.map((_, i) => `<td>${([[a.trend.offers[i], "#3b82f6"], [a.trend.work_orders[i], "#10b981"], [a.trend.reports[i], "#f59e0b"]] as const).map(([n, r]) => `<span style="height:${Math.round((n / tMax) * 46)}px;background:${r}"></span>`).join("")}</td>`).join("")}</tr>
    <tr class="tl">${a.trend.labels.map((l) => `<td>${esc(l)}</td>`).join("")}</tr></table>
    <div class="lg"><i style="background:#3b82f6"></i>Teklif <i style="background:#10b981"></i>İş Emri <i style="background:#f59e0b"></i>Rapor <span>(en yüksek: ${sayi(tMax === 1 && !a.trend.reports.concat(a.trend.offers, a.trend.work_orders).some(Boolean) ? 0 : tMax)})</span></div>`;

  const s = a.sonuc;
  const sonucBar = s.karar ? `<div class="stk">${([[s.uygun, "#10b981"], [s.sartli, "#f59e0b"], [s.degil, "#ef4444"]] as const).filter(([n]) => n > 0).map(([n, r]) => `<span style="width:${(n / s.karar) * 100}%;background:${r}"></span>`).join("")}</div>` : "";
  const yogun = (liste: { ad: string; n: number }[]) => liste.length ? liste.map((x) => `<tr><td>${esc(x.ad)}</td><td class="r">${sayi(x.n)}</td></tr>`).join("") : `<tr><td class="c m" colspan="2">Uygunsuzluk yok.</td></tr>`;
  const kirilim = (satir: Analiz["sektorKirilim"], ilk: string, renk: string) => {
    const mx = Math.max(1, ...satir.map((x) => x.n));
    return `<table class="g"><tr><th class="c" style="width:4%">#</th><th>${ilk}</th><th class="r">Rapor</th><th class="r">İş Emri</th><th class="r">Firma</th><th class="r">Pay</th><th class="r">Ciro</th><th class="r">Değişim</th><th style="width:17%">Yoğunluk</th></tr>
      ${satir.map((x, i) => `<tr><td class="c">${i + 1}</td><td>${esc(x.ad)}</td><td class="r">${sayi(x.n)}</td><td class="r">${sayi(x.ie)}</td><td class="r">${sayi(x.firma)}</td><td class="r">%${x.pay}</td><td class="r">${tl(x.tutar)}</td><td class="r">${degisim(x.n, x.onceki)}</td><td>${cubuk((x.n / mx) * 100, renk)}</td></tr>`).join("") || `<tr><td class="c m" colspan="9">Dönemde rapor yok.</td></tr>`}</table>`;
  };
  const hMax = Math.max(1, ...a.hafta);
  const uMap = new Map(a.uygunsuzUrun.map((x) => [x.ad, x.n]));
  const vade = (baslik: string, satir: { l: string; donem: number; gecikmis: number }[]) => `<table class="g"><tr><th>${baslik}</th><th class="r">Dönemde</th><th class="r">Gecikmiş</th></tr>${satir.map((x) => `<tr><td>${x.l}</td><td class="r">${sayi(x.donem)}</td><td class="r ${x.gecikmis > 0 ? "red" : "m"}">${sayi(x.gecikmis)}</td></tr>`).join("")}</table>`;
  const f = a.fin;

  const body = `
<div class="hd"><div class="lg1">${marka.logo ? `<img src="${marka.logo}" alt="">` : `<b>${esc(marka.name)}</b>`}</div>
<div class="tt"><h1>DÖNEMSEL SİSTEM ANALİZİ</h1><div>${esc(d.etiket)} · ${trTarih(d.bas)} – ${trTarih(d.son)}</div></div>
<div class="cmp">Karşılaştırma<br>${trTarih(d.onBas)} – ${trTarih(d.onSon)}</div></div>
${sec("Genel Bakış")}
<table class="kps"><tr>
${kpi("Teklif", sayi(a.kart.teklif[0]), `${degisim(a.kart.teklif[0], a.kart.teklif[1])} · önceki ${sayi(a.kart.teklif[1])}`)}
${kpi("İş Emri", sayi(a.kart.ie[0]), `${degisim(a.kart.ie[0], a.kart.ie[1])} · tamamlanan ${sayi(a.kart.ieTam)} (%${a.kart.ie[0] ? Math.round((a.kart.ieTam / a.kart.ie[0]) * 100) : 0})`)}
${kpi("Rapor (oluşturulan)", sayi(a.kart.rapor[0]), `${degisim(a.kart.rapor[0], a.kart.rapor[1])} · önceki ${sayi(a.kart.rapor[1])}`)}
${kpi("Tamamlanan Muayene", sayi(a.kart.muayene[0]), `${degisim(a.kart.muayene[0], a.kart.muayene[1])} · önceki ${sayi(a.kart.muayene[1])}`)}
</tr></table>
${sec("Dönüşüm Hunisi")}
<table class="g"><tr><th class="c" style="width:6%">#</th><th style="width:25%">Basamak</th><th class="r" style="width:12%">Adet</th><th class="r" style="width:12%">Üst Basamağa</th><th>Oran</th></tr>
${a.huni.map((x, i) => `<tr><td class="c">${i + 1}</td><td>${HUNI[i]}</td><td class="r">${sayi(x.n)}</td><td class="r">${x.oran == null ? "—" : "%" + x.oran}</td><td>${cubuk(x.w, "#3b82f6")}</td></tr>`).join("")}</table>
${not("Her basamak kendi tarih ölçütüyle sayılır; kayıtlar basamaklar arasında tek tek izlenmez.")}
${sec("Son 12 Ay Trendi")}
${trend}
${sec("Personel Performansı")}
<table class="g"><tr><th class="c" style="width:5%">#</th><th>Personel</th><th class="r">Tamamlanan</th><th class="r">Rapor</th><th class="r">Uygunsuzluk</th><th class="r">Teklif (onaylı)</th>${revenue ? `<th class="r">Tutar</th>` : ""}</tr>
${a.personel.map((p, i) => `<tr><td class="c">${i + 1}</td><td>${esc(p.name)}</td><td class="r">${sayi(p.tamamlanan)}</td><td class="r">${sayi(p.rapor)}</td><td class="r">${sayi(p.uygunsuz)} <span class="m">(%${p.uygunsuzOran})</span></td><td class="r">${sayi(p.teklif)} <span class="m">(${sayi(p.teklifOnay)})</span></td>${revenue ? `<td class="r">${tl(p.tutar)}</td>` : ""}</tr>`).join("") || `<tr><td class="c m" colspan="7">Dönemde personel hareketi yok.</td></tr>`}</table>
${not(`Sıralama tamamlanan muayeneye göre · atanan personel bazında. Havuzda (personele atanmamış): ${sayi(a.havuz.rapor)} rapor, ${sayi(a.havuz.tamamlanan)} tamamlanan muayene.`)}
${sec("Rapor Sonuç Analizi")}
${sonucBar}
<table class="g"><tr><th>Sonuç</th><th class="r">Adet</th><th class="r">Oran</th></tr>
${([["Uygun", s.uygun], ["Şartlı Uygun", s.sartli], ["Uygun Değil", s.degil]] as const).map(([l, n]) => `<tr><td>${l}</td><td class="r">${sayi(n)}</td><td class="r">%${yuzde1(s.karar ? (n / s.karar) * 100 : 0)}</td></tr>`).join("")}
<tr class="m"><td>Henüz sonuçlanmamış</td><td class="r">${sayi(s.bekleyen)}</td><td class="r">—</td></tr></table>
${not(`Muayene tarihine göre · ${sayi(s.karar)} sonuçlanmış muayene üzerinden`)}
<table class="two"><tr><td><table class="g"><tr><th colspan="2">En Çok Uygunsuzluk — Ürün / Hizmet</th></tr>${yogun(a.uygunsuzUrun)}</table></td><td><table class="g"><tr><th colspan="2">En Çok Uygunsuzluk — Firma</th></tr>${yogun(a.uygunsuzFirma)}</table></td></tr></table>

<div class="pb"></div>
${sec("En Çok Yapılan Hizmetler")}
<table class="g"><tr><th class="c" style="width:5%">#</th><th>Hizmet</th><th class="r">Adet</th><th class="r">Uygunsuz</th>${revenue ? `<th class="r">Tutar</th>` : ""}<th style="width:26%">Pay</th></tr>
${a.hizmetler.map((x, i) => `<tr><td class="c">${i + 1}</td><td>${esc(x.ad)}</td><td class="r">${sayi(x.n)}</td><td class="r">${uMap.get(x.ad) ? sayi(uMap.get(x.ad)!) : "—"}</td>${revenue ? `<td class="r">${tl(x.tutar)}</td>` : ""}<td>${cubuk(x.pay, "#3b82f6")}<div class="pp">%${x.pay}</div></td></tr>`).join("") || `<tr><td class="c m" colspan="6">Dönemde rapor yok.</td></tr>`}</table>
${not(`Dönemdeki ${sayi(a.rpN)} rapor içindeki payı`)}
${sec("En Çok İş Yapılan Firmalar")}
<table class="g"><tr><th class="c" style="width:5%">#</th><th>Firma</th><th class="r">Rapor</th><th class="r">İş Emri</th>${revenue ? `<th class="r">Tutar</th>` : ""}<th style="width:26%">Yoğunluk</th></tr>
${a.firmaListe.map((x, i) => `<tr><td class="c">${i + 1}</td><td>${esc(x.ad)}</td><td class="r">${sayi(x.n)}</td><td class="r">${sayi(x.ie)}</td>${revenue ? `<td class="r">${tl(x.tutar)}</td>` : ""}<td>${cubuk((x.n / a.firmaMax) * 100, "#10b981")}</td></tr>`).join("") || `<tr><td class="c m" colspan="6">Dönemde rapor yok.</td></tr>`}</table>
${not("Dönemde oluşturulan rapor sayısına göre")}
${sec("Sektör Analizi")}
${kirilim(a.sektorKirilim, "Sektör", "#6366f1")}
${not("Rapor → iş emri → firma → sektör zinciri · değişim önceki döneme göre")}
${sec("İl Analizi")}
${kirilim(a.ilKirilim, "İl", "#14b8a6")}
${not("İl bilgisi firma kaydından · plaka kodlu · değişim önceki döneme göre")}
${sec("Operasyonel Hız ve Yoğunluk")}
<table class="two"><tr><td>
<table class="g"><tr><th colspan="3">Süreç Göstergeleri</th></tr>
<tr><td>Ortalama muayene süresi</td><td class="r b">${a.hiz.sure == null ? "—" : sayi(Math.round(a.hiz.sure)) + " dk"}</td><td class="r m">${sayi(a.hiz.sureN)} ölçüm</td></tr>
<tr><td>İş emri kapanış süresi</td><td class="r b">${a.hiz.kapanis == null ? "—" : sayi(Math.round(a.hiz.kapanis)) + " gün"}</td><td class="r m">${sayi(a.hiz.kapanisN)} kapanan</td></tr>
<tr><td>Onay bekleme süresi</td><td class="r b">${a.hiz.onay == null ? "—" : sayi(Math.round(a.hiz.onay)) + " saat"}</td><td class="r m">${sayi(a.hiz.onayN)} onaylanan</td></tr>
<tr><td>Onay bekleyen rapor <span class="m">(anlık)</span></td><td class="r b">${sayi(a.hiz.onayBekleyen)}</td><td class="r m">taslak ${sayi(a.hiz.taslak)}</td></tr></table>
</td><td>
<table class="g"><tr><th>Gün</th><th class="r">Muayene</th><th style="width:60%">Yoğunluk</th></tr>
${GUN_K.map((g, i) => `<tr${i >= 5 ? ' class="m"' : ""}><td>${g}</td><td class="r" style="color:#1f2937">${sayi(a.hafta[i])}</td><td>${cubuk((a.hafta[i] / hMax) * 100, "#8b5cf6", a.hafta[i] === 0)}</td></tr>`).join("")}</table>
</td></tr></table>
${not(`Toplam ${sayi(a.hafta.reduce((x, y) => x + y, 0))} muayene${a.hafta.some(Boolean) ? ` · en yoğun gün ${GUN_K[a.hafta.indexOf(Math.max(...a.hafta))]}` : ""} · anlık sayılar dönemden bağımsızdır`)}
${sec("Cihaz ve Araç Vade Analizi")}
<table class="two"><tr><td>${vade("Cihaz Periyotları", a.cihaz)}</td><td>${vade("Araç Vadeleri", a.arac)}</td></tr></table>
${not("Dönemde vadesi gelen · gecikmiş sayısı rapor tarihine göre")}
${revenue ? `${sec("Finansal Özet", "(tutarlar KDV hariç)")}
<table class="kps"><tr>
${kpi("Teklif Tutarı", tl(f.tkTutar), `${degisim(f.tkTutar, f.tkTutarO)} · ${sayi(f.tkN)} teklif`)}
${kpi("Onaylanan Teklif", tl(f.onayTutar), `${degisim(f.onayTutar, f.onayTutarO)} · ${sayi(f.onayN)} teklif`)}
${kpi("Onay Oranı", `%${f.onayOranTutar}`, `tutar bazlı · adet bazlı %${f.onayOranAdet}`)}
${kpi("Gerçekleşen İş", tl(f.gerceklesen), `${degisim(f.gerceklesen, f.gerceklesenO)} · ${sayi(f.muN)} tamamlanan muayene`)}
</tr></table>
${not(`Ortalama teklif tutarı ${tl(f.ortTeklif)}. “Gerçekleşen İş”, muayenesi bu dönemde tamamlanan raporların tutar toplamıdır.`)}` : ""}`;

  const kisa = marka.name.toLocaleLowerCase("tr").replace(/(^|\s)(\S)/g, (_, b, c) => b + c.toLocaleUpperCase("tr"));
  return `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>Dönemsel Sistem Analizi</title><style>
@page { size: A4; margin: 10mm 10mm 14mm 10mm;
  @bottom-left { content: "${esc(kisa).replace(/"/g, "")}"; font: 6pt "DejaVu Sans", Arial, sans-serif; color: #6b7280; vertical-align: top; padding-top: 2mm; border-top: .6pt solid #9aa5b5; }
  @bottom-center { content: "Dönemsel Sistem Analizi · ${olusturma}"; text-align: right; font: 6pt "DejaVu Sans", Arial, sans-serif; color: #6b7280; vertical-align: top; padding-top: 2mm; border-top: .6pt solid #9aa5b5; }
  @bottom-right { content: counter(page) " / " counter(pages); font: 6pt "DejaVu Sans", Arial, sans-serif; color: #6b7280; vertical-align: top; padding-top: 2mm; border-top: .6pt solid #9aa5b5; } }
* { box-sizing: border-box; }
body { margin: 0; font-family: "DejaVu Sans", "Open Sans", Arial, sans-serif; font-size: 7.2px; color: #1f2937; }
.hd { display: table; width: 100%; border-bottom: 1.2px solid #1e4a7c; padding-bottom: 6px; margin-bottom: 7px; }
.hd > div { display: table-cell; vertical-align: middle; }
.lg1 { width: 25%; } .lg1 img { max-height: 22px; max-width: 120px; } .lg1 b { font-size: 11px; }
.tt { text-align: center; } .tt h1 { margin: 0 0 3px; font-size: 12.5px; color: #1e4a7c; letter-spacing: .3px; } .tt div { color: #6b7280; font-size: 7px; }
.cmp { width: 25%; text-align: right; color: #6b7280; font-size: 6.4px; line-height: 1.5; }
.sec { background: #1e4a7c; color: #fff; font-weight: 700; text-transform: uppercase; font-size: 7.6px; padding: 5px 6px; margin: 9px 0 4px; }
.sec small { text-transform: none; font-weight: 400; font-size: 6px; }
table { border-collapse: collapse; width: 100%; }
.g { border: 1px solid #d6dde8; } .g th { background: #eef2f7; text-align: left; font-weight: 700; font-size: 6.6px; padding: 4px 5px; border: 1px solid #d6dde8; }
.g td { padding: 4px 5px; border: 1px solid #e3e8ef; font-size: 6.8px; vertical-align: top; } .g tr:nth-child(odd) td { background: #f8fafc; }
.r, .g .r { text-align: right; } .c, .g td.c { text-align: center; } .m { color: #9ca3af; } .b { font-weight: 700; } .red { color: #dc2626; }
.nt { color: #6b7280; font-size: 5.8px; margin: 4px 0 0; }
.kps { border-spacing: 4px 0; border-collapse: separate; margin: 0 -4px; } .kps td { width: 25%; }
.kp { border: 1px solid #d6dde8; background: #f8fafc; padding: 6px; } .kl { font-size: 5.6px; text-transform: uppercase; color: #6b7280; letter-spacing: .2px; }
.kv { font-size: 11px; font-weight: 700; margin: 5px 0 4px; } .ks { font-size: 5.6px; color: #6b7280; }
.bar { height: 8px; background: #e2e8f0; border: 1px solid #d6dde8; } .bar div { height: 100%; }
.pp { font-size: 5.4px; color: #6b7280; margin-top: 2px; }
.tr td { vertical-align: bottom; text-align: right; height: 48px; border-bottom: 1px solid #d1d5db; padding: 0 1px; } .tr span { display: inline-block; width: 17px; margin-left: 1px; }
.tr .tl td { height: auto; border: 0; text-align: center; font-size: 5.4px; color: #6b7280; padding-top: 3px; }
.lg { font-size: 5.8px; margin-top: 4px; color: #374151; } .lg i { display: inline-block; width: 6px; height: 6px; margin: 0 2px 0 4px; vertical-align: -1px; } .lg i:first-child { margin-left: 0; } .lg span { color: #9ca3af; }
.stk { height: 8px; background: #e2e8f0; margin-bottom: 5px; font-size: 0; } .stk span { display: inline-block; height: 8px; }
.two { border-spacing: 0; margin-top: 8px; } .two > tbody > tr > td, .two > tr > td { width: 50%; vertical-align: top; padding: 0; } .two td + td { padding-left: 6px; }
.pb { break-before: page; }
</style></head><body>${body}</body></html>`;
}
