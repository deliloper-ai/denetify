import "server-only";
import { e } from "./html";

/* Orijinal portal detay gövdeleri (Blade çıktısı birebir); yalnız veri alanları değişkendir.
   Kaynak: fc.duzlem.io /admin/my-company, /admin/my-work-orders/{id}, /admin/my-offers/{id}, /admin/my-reports/{id}. */

const tire = (v: string | null | undefined) => (v && v.trim() ? e(v) : "—");

/* ───────── Firma Bilgilerim ───────── */
const GERI_DON = `<a
href="/dashboard"             class="inline-flex items-center justify-center gap-2 font-medium leading-none
select-none transition-all focus-visible:outline-none
focus-visible:ring-2 focus-visible:ring-offset-2
disabled:pointer-events-none disabled:opacity-50 h-10 px-4 text-crm rounded bg-surface-100 text-text-primary border border-surface-200
hover:bg-surface-200 hover:text-text-primary active:bg-surface-300
focus-visible:ring-brand-600
dark:bg-surface-50 dark:text-text-primary dark:border-surface-200
dark:hover:bg-surface-100 dark:hover:text-text-primary dark:active:bg-surface-200"
x-data="{ loading: false }"
> <span
x-show="loading"
x-cloak
aria-hidden="true"
class="inline-block w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin opacity-70"
></span> <span x-show="!loading" aria-hidden="true" class="material-icons text-lg leading-none">arrow_back</span> <span x-show="!loading" class="truncate">Geri Dön</span> <span x-show="loading" x-cloak aria-hidden="true" class="truncate opacity-60">Geri Dön</span> </a>`;

const alan = (etiket: string, deger: string, genis = false, ek = "") =>
  `<div${genis ? ' class="sm:col-span-2"' : ""}> <dt class="block text-sm font-medium text-text-secondary mb-1">${etiket}</dt> <dd class="text-text-primary${ek}">${deger}</dd> </div>`;
const bolum = (id: string, ikon: string, baslik: string, ic: string) =>
  `<section class="bg-surface-0 shadow rounded-lg p-6" aria-labelledby="${id}"> <h2 id="${id}" class="text-h3 font-semibold text-text-primary mb-4 flex items-center border-b border-surface-200 pb-3"> <span class="material-icons text-xl mr-2" aria-hidden="true">${ikon}</span>
${baslik}
</h2> ${ic} </section>`;

type Firma = {
  id: number; name: string; tradeTitle: string | null; city: string; district: string; address: string; phone: string | null; email: string | null;
  taxOffice: string | null; taxNumber: string | null; invoiceTitle: string | null; sgkNo: string | null;
};
type Sube = { name: string; city: string | null; district: string | null; address: string | null; phone: string | null };
const ilIlce = (c: { city: string | null; district: string | null }) => [c.district, c.city].filter(Boolean).map((x) => e(x)).join(" / ");

export function firmaBilgilerimHtml(f: Firma, tumu: Firma[], sektor: string | null, sb: Sube[]) {
  const firmalar = tumu.map((x) => x.id === f.id
    ? `<li> <div aria-current="page" class="border border-brand-600 rounded-md p-3"> <p class="font-medium text-text-primary">${e(x.name)} <span class="text-xs text-text-muted">(görüntüleniyor)</span></p> <p class="text-sm text-text-secondary">${ilIlce(x)}</p> </div> </li>`
    : `<li> <a href="/admin/my-company?firma=${x.id}" class="block border border-surface-200 rounded-md p-3 hover:bg-surface-50"> <p class="font-medium text-text-primary">${e(x.name)}</p> <p class="text-sm text-text-secondary">${ilIlce(x)}</p> </a> </li>`).join(" ");
  // orijinal düz metin basar (canlıdaki [email protected] bağlantısı Cloudflare e-posta gizlemesidir)
  const eposta = tire(f.email);
  const subeIc = sb.length
    ? `<ul class="grid grid-cols-1 lg:grid-cols-2 gap-3"> ${sb.map((s) => `<li class="border border-surface-200 rounded-md p-3"> <p class="font-medium text-text-primary">${e(s.name)}</p> <p class="text-sm text-text-secondary">${[ilIlce(s), s.address ? e(s.address) : ""].filter(Boolean).join(" · ")}</p>${s.phone ? ` <p class="text-sm text-text-secondary">${e(s.phone)}</p>` : ""} </li>`).join(" ")} </ul>`
    : `<p class="text-sm text-text-muted">Kayıtlı şube yok.</p>`;
  return `<div class="space-y-6"> <div> <div class="mb-6"> <div class="flex flex-col sm:flex-row items-start justify-between gap-3 sm:gap-4 min-h-[2.5rem]"> <div class="flex items-start gap-3 min-w-0"> <div class="min-w-0"> <h1 class="text-h2 font-semibold text-text-primary dark:text-text-primary leading-tight truncate">
${e(f.name)}
</h1> <p class="mt-0.5 text-crm text-text-secondary dark:text-text-secondary">
Firma bilgilerinizi görüntülüyorsunuz. Bir bilgi yanlışsa değişiklik için bizimle iletişime geçin.
</p> </div> </div> <div class="flex items-center gap-2 shrink-0 mt-0.5"> ${GERI_DON} </div> </div> </div> </div> `
    + bolum("fb-firmalar", "domain", `Firmalarım (${tumu.length})`, `<ul class="grid grid-cols-1 lg:grid-cols-2 gap-3"> ${firmalar} </ul>`)
    + ` <div class="grid grid-cols-1 lg:grid-cols-2 gap-6"> `
    + bolum("fb-genel", "business", "Genel Bilgiler", `<dl class="grid grid-cols-1 sm:grid-cols-2 gap-3"> ${alan("Firma Adı", e(f.name), true)} ${alan("Ticari Unvan", tire(f.tradeTitle), true)} ${alan("Sektör", tire(sektor))} ${alan("İl / İlçe", ilIlce(f) || "—")} ${alan("Adres", tire(f.address), true)} </dl>`)
    + ` <div class="space-y-6"> `
    + bolum("fb-iletisim", "call", "İletişim Bilgileri", `<dl class="grid grid-cols-1 sm:grid-cols-2 gap-3"> ${alan("Telefon", tire(f.phone))} ${alan("E-posta", eposta, false, " break-all")} </dl>`)
    + " "
    + bolum("fb-fatura", "receipt_long", "Fatura Bilgileri", `<dl class="grid grid-cols-1 sm:grid-cols-2 gap-3"> ${alan("Vergi Dairesi", tire(f.taxOffice))} ${alan("Vergi No", tire(f.taxNumber))} ${alan("Fatura Unvanı", tire(f.invoiceTitle))} ${alan("SGK Sicil No", tire(f.sgkNo))} </dl>`)
    + ` </div> </div> `
    + bolum("fb-sube", "store", `Şubeler (${sb.length})`, subeIc)
    + ` </div>`;
}

/* ───────── İş emri detayı ───────── */
const IE_ROZET: Record<string, { cls: string; ikon: string; metin: string }> = {
  pending: { cls: "bg-warning-50 text-warning-700 dark:bg-amber-900/60 dark:text-amber-200", ikon: "pending", metin: "Devam Ediyor" },
  completed: { cls: "bg-success-50 text-success-700 dark:bg-green-900/60 dark:text-green-200", ikon: "check_circle", metin: "Tamamlandı" },
  cancelled: { cls: "bg-danger-50 text-danger-700 dark:bg-red-900/60 dark:text-red-200", ikon: "cancel", metin: "İptal Edildi" },
};
const SONUC_KUCUK: Record<string, string> = {
  suitable: "bg-success-50 text-success-700 dark:bg-green-900/60 dark:text-green-200",
  unsuitable: "bg-danger-50 text-danger-700 dark:bg-red-900/60 dark:text-red-200",
  conditional: "bg-warning-50 text-warning-700 dark:bg-amber-900/60 dark:text-amber-200",
  pending: "bg-surface-100 text-text-secondary",
};
const SONUC_ADI: Record<string, string> = { suitable: "Uygun", unsuitable: "Uygun Değil", conditional: "Şartlı Uygun", pending: "Beklemede" };

export function isEmriDetayHtml(w: { no: string; tarih: string; durum: string; adres: string; firma: string; vkn: string | null; vd: string | null; yetkili: string | null },
  raporlar: { id: number; no: string; hizmet: string; tarih: string; sonuc: string }[]) {
  const r = IE_ROZET[w.durum] ?? IE_ROZET.pending;
  const satirlar = raporlar.map((x) => `<tr class="hover:bg-surface-50"> <td class="px-4 py-2 font-mono text-xs">${e(x.no)}</td> <td class="px-4 py-2 text-xs">${e(x.hizmet)}</td> <td class="px-4 py-2 text-caption text-text-secondary">
${e(x.tarih)}
</td> <td class="px-4 py-2"> <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${SONUC_KUCUK[x.sonuc] ?? SONUC_KUCUK.pending}">${SONUC_ADI[x.sonuc] ?? e(x.sonuc)}</span> </td> <td class="px-4 py-2"> <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-success-50 text-success-700 dark:bg-green-900/60 dark:text-green-200">Onaylandı</span> </td> <td class="px-4 py-2 text-right"> <a href="/admin/my-reports/${x.id}" class="text-brand-600 hover:underline text-caption dark:text-brand-400">Detay</a> </td> </tr>`).join(" ");
  const tablo = raporlar.length
    ? `<div class="overflow-x-auto"> <table class="w-full text-sm"> <thead class="bg-surface-50 text-caption text-text-muted"> <tr> <th class="text-left px-4 py-2">Rapor No</th> <th class="text-left px-4 py-2">Hizmet / Ürün</th> <th class="text-left px-4 py-2">Muayene Tarihi</th> <th class="text-left px-4 py-2">Sonuç</th> <th class="text-left px-4 py-2">Onay Durumu</th> <th class="px-4 py-2"><span class="sr-only">İşlem</span></th> </tr> </thead> <tbody class="divide-y divide-surface-200"> ${satirlar} </tbody> </table> </div>`
    : `<div class="p-6 text-center text-sm text-text-muted">Bu iş emrine ait onaylı rapor henüz yok.</div>`;
  return `<div class="space-y-4"> <div class="bg-surface-0 border border-surface-200 shadow-sm rounded p-6"> <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"> <div> <h1 class="text-h2 font-semibold text-text-primary flex items-center gap-2"> <span class="material-icons text-[36px] text-blue-600 dark:text-blue-400">assignment_turned_in</span> <span>${e(w.no)}</span> </h1> <p class="text-text-secondary mt-1 text-crm">
${e(w.tarih)}
</p> </div> <div class="flex items-center gap-2"> <span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${r.cls}"> <span class="material-icons text-[14px] mr-1">${r.ikon}</span>
${r.metin}
</span> <a href="/admin/my-work-orders" class="inline-flex items-center px-3 py-2 text-xs font-medium text-text-secondary bg-surface-100 hover:bg-surface-200 rounded transition-colors"> <span class="material-icons text-[14px] mr-1">arrow_back</span>Listeye Dön
</a> </div> </div> </div> <div class="grid grid-cols-1 lg:grid-cols-3 gap-4"> <div class="bg-surface-0 border border-surface-200 shadow-sm rounded p-5 space-y-2"> <h3 class="text-caption font-semibold text-text-muted uppercase tracking-wide flex items-center gap-1"> <span class="material-icons text-[14px]">business</span>Firma
</h3> <div class="text-crm font-medium text-text-primary">${e(w.firma)}</div>${w.vkn ? ` <div class="text-caption text-text-muted">VKN: ${e(w.vkn)}</div>` : ""}${w.vd ? ` <div class="text-caption text-text-muted">${e(w.vd)} V.D.</div>` : ""} </div> <div class="bg-surface-0 border border-surface-200 shadow-sm rounded p-5 space-y-2"> <h3 class="text-caption font-semibold text-text-muted uppercase tracking-wide flex items-center gap-1"> <span class="material-icons text-[14px]">place</span>Muayene Yeri
</h3> <div class="text-crm text-text-secondary">${tire(w.adres)}</div> </div> <div class="bg-surface-0 border border-surface-200 shadow-sm rounded p-5 space-y-2"> <h3 class="text-caption font-semibold text-text-muted uppercase tracking-wide flex items-center gap-1"> <span class="material-icons text-[14px]">person</span>Firma Yetkilisi
</h3> <div class="text-crm font-medium text-text-primary">${tire(w.yetkili)}</div> </div> </div> <div class="bg-surface-0 border border-surface-200 shadow-sm rounded"> <div class="p-4 border-b border-surface-200 flex items-center justify-between"> <h3 class="text-crm font-semibold text-text-primary flex items-center gap-2"> <span class="material-icons text-blue-500 dark:text-blue-400">description</span>
Bağlı Raporlar
<span class="text-caption text-text-muted font-normal">(${raporlar.length})</span> </h3> </div> ${tablo} </div> </div>`;
}

/* ───────── Teklif detayı ───────── */
const TK: Record<string, { rozet: string; ikon: string; metin: string; kutu: string; ikonRenk: string; yazi: string; not: string }> = {
  approved: { rozet: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300", ikon: "check_circle", metin: "Onaylandı", kutu: "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800", ikonRenk: "text-green-700 dark:text-green-400", yazi: "text-green-800 dark:text-green-200", not: "Bu teklifi daha önce onayladınız." },
  rejected: { rozet: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300", ikon: "cancel", metin: "Reddedildi", kutu: "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800", ikonRenk: "text-red-700 dark:text-red-400", yazi: "text-red-800 dark:text-red-200", not: "Bu teklifi daha önce reddettiniz." },
  expired: { rozet: "bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300", ikon: "schedule", metin: "Süresi Doldu", kutu: "bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800", ikonRenk: "text-orange-700 dark:text-orange-400", yazi: "text-orange-800 dark:text-orange-200", not: "Bu teklifin geçerlilik süresi doldu. Güncel teklif için teklifi hazırlayan firmayla iletişime geçin." },
  sent: { rozet: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300", ikon: "send", metin: "Gönderildi", kutu: "bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800", ikonRenk: "text-blue-700 dark:text-blue-400", yazi: "text-blue-800 dark:text-blue-200", not: "Bu teklif onayınızı bekliyor." },
};

export function teklifDetayHtml(o: { id: number; no: string; durum: string; firma: string; toplam: string; araToplam: string; tarih: string; gecerlilik: string; hazirlayan: string; onaylayabilir: boolean; reddedebilir: boolean }, betikler: string) {
  const t = TK[o.durum] ?? TK.sent;
  const pdf = `/admin/my-offers/${o.id}/pdf`;
  const dugmeler = o.onaylayabilir || o.reddedebilir
    ? ` <div class="flex gap-2 flex-wrap mt-2">${o.onaylayabilir ? ` <button type="button" data-teklif-karar onclick="approveOffer()" class="inline-flex items-center px-4 py-2 rounded-md text-sm font-medium text-white bg-green-600 hover:bg-green-700 disabled:opacity-50"> <i class="material-icons text-[16px] mr-1.5">check_circle</i>
Teklifi Onayla
</button>` : ""}${o.reddedebilir ? ` <button type="button" data-teklif-karar onclick="rejectOffer()" class="inline-flex items-center px-4 py-2 rounded-md text-sm font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-50"> <i class="material-icons text-[16px] mr-1.5">cancel</i>
Teklifi Reddet
</button>` : ""} </div>`
    : "";
  return `<div class="space-y-4 px-4 sm:px-6 lg:px-8"> <div class="bg-surface-0 shadow rounded-lg p-5"> <div class="flex flex-col gap-4"> <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4"> <div class="flex items-start gap-4 min-w-0"> <div class="w-14 h-14 rounded-lg bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center shadow flex-shrink-0"> <i class="material-icons text-[28px]">description</i> </div> <div class="min-w-0"> <div class="flex items-center gap-2 flex-wrap"> <h1 class="text-xl sm:text-2xl font-bold text-text-primary truncate">${e(o.no)}</h1> <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${t.rozet}"> <i class="material-icons text-[14px]">${t.ikon}</i>
${t.metin}
</span> </div> <p class="mt-1 text-sm text-text-secondary"> <i class="material-icons text-[14px] align-text-bottom">business</i>
${e(o.firma)}
</p> </div> </div> <div class="flex gap-2 flex-wrap"> <a href="${pdf}/download"
class="inline-flex items-center px-4 py-2 border border-surface-200 rounded-md shadow-sm text-sm font-medium text-text-secondary bg-surface-0 hover:bg-surface-50"> <i class="material-icons text-[16px] mr-1.5">download</i>
PDF İndir
</a> <a href="/admin/my-offers"
class="inline-flex items-center px-4 py-2 border border-surface-200 rounded-md shadow-sm text-sm font-medium text-text-secondary bg-surface-0 hover:bg-surface-50"> <i class="material-icons text-[16px] mr-1.5">arrow_back</i>
Listeye Dön
</a> </div> </div> <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-surface-200"> <div class="bg-surface-50 rounded-lg p-3"> <p class="text-[10px] uppercase tracking-wider text-text-muted">Toplam Tutar</p> <p class="text-base sm:text-lg font-bold text-brand-600 dark:text-brand-400 mt-0.5">
${e(o.toplam)}
</p> <p class="text-[10px] text-text-muted mt-0.5">KDV hariç ${e(o.araToplam)}</p> </div> <div class="bg-surface-50 rounded-lg p-3"> <p class="text-[10px] uppercase tracking-wider text-text-muted">Teklif Tarihi</p> <p class="text-sm font-semibold text-text-secondary mt-0.5">
${e(o.tarih)}
</p> </div> <div class="bg-surface-50 rounded-lg p-3"> <p class="text-[10px] uppercase tracking-wider text-text-muted">Geçerlilik</p> <p class="text-sm font-semibold text-text-secondary mt-0.5">
${e(o.gecerlilik)}
</p> </div> <div class="bg-surface-50 rounded-lg p-3"> <p class="text-[10px] uppercase tracking-wider text-text-muted">Hazırlayan</p> <p class="text-sm font-semibold text-text-secondary mt-0.5 truncate">
${e(o.hazirlayan)}
</p> </div> </div> <div class="border rounded-lg p-3 flex items-start gap-2 ${t.kutu}"> <i class="material-icons text-[20px] flex-shrink-0 ${t.ikonRenk}">${t.ikon}</i> <div class="text-sm ${t.yazi}">
${t.not}${dugmeler}
</div> </div> </div> </div> <div class="bg-surface-0 shadow rounded-lg p-4"> <div class="flex items-center justify-between mb-3"> <h2 class="text-sm font-semibold text-text-secondary flex items-center gap-1"> <i class="material-icons text-[18px]">picture_as_pdf</i>
Teklif Belgesi
</h2> <a href="${pdf}/download"
class="text-xs text-brand-600 dark:text-brand-400 hover:underline flex items-center gap-1"> <i class="material-icons text-[14px]">download</i>
PDF İndir
</a> </div> <div class="md:hidden bg-surface-50 rounded-lg p-6 text-center"> <i class="material-icons text-[40px] text-text-muted">picture_as_pdf</i> <p class="mt-2 text-sm text-text-secondary">Teklif belgesini açmak için dokunun.</p> <div class="mt-3 flex flex-col gap-2"> <a href="${pdf}/view" target="_blank" rel="noopener" class="inline-flex items-center justify-center px-4 py-2 rounded-md text-sm font-medium bg-brand-600 text-white">PDF'i Aç</a> <a href="${pdf}/download" class="inline-flex items-center justify-center px-4 py-2 rounded-md text-sm font-medium border border-surface-200 text-text-secondary">PDF İndir</a> </div> </div> <div class="hidden md:block bg-surface-50 rounded-lg dz-adm-h-tekliflerim-pdf"> <iframe id="pdfViewer"
src="${pdf}/view"
class="w-full h-full rounded-lg border border-surface-200"
frameborder="0"
title="Teklif PDF"> </iframe> </div> </div> </div>
<script>
const offerId = ${o.id};
const token = localStorage.getItem('token');

const yenile = (basarili) => { if (basarili) setTimeout(() => window.location.reload(), 600); };
function approveOffer() { window.teklifKarar.onayla(offerId, yenile); }
function rejectOffer() { window.teklifKarar.reddet(offerId, yenile); }
</script>
${betikler}`;
}

/* ───────── Rapor detayı ───────── */
const RAPOR_ROZET: Record<string, string> = {
  suitable: "bg-green-100 text-green-800 dark:bg-green-900/60 dark:text-green-200",
  unsuitable: "bg-red-100 text-red-800 dark:bg-red-900/60 dark:text-red-200",
  conditional: "bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200",
  pending: "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200",
};
const ITIRAZ_ROZET: Record<string, [string, string]> = {
  open: ["İtiraz açık", "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"],
  revision_pending: ["Revize bekliyor", "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300"],
  resolved: ["Revize edildi", "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300"],
  rejected: ["Reddedildi", "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300"],
  withdrawn: ["Geri çekildi", "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200"],
};

export type Itiraz = { id: number; durum: string; gerekce: string; yanit: string | null; tarih: string; kanitlar: { sira: number; ad: string }[] };

export function raporDetayHtml(r: {
  id: number; no: string; firma: string; sonuc: string; tarih: string; hizmet: string; dolduran: string; seri: string | null; yer: string | null;
  sonraki: string | null; kalan: number | null; token: string; itirazEdebilir: boolean; itirazlar: Itiraz[];
}, betik: string) {
  const kalanMetin = r.kalan == null ? "" : r.kalan < 0 ? `${-r.kalan} gün gecikti` : r.kalan === 0 ? "Bugün" : `${r.kalan} gün kaldı`;
  const sonraki = r.sonraki
    ? `${e(r.sonraki)}
<span class="block text-[11px] text-text-muted">${kalanMetin}</span>`
    : "—";
  const itirazDugme = r.itirazEdebilir
    ? ` <button type="button" @click="appealOpen = true" class="inline-flex items-center px-4 py-2 bg-warning-700 dark:bg-amber-700 hover:opacity-90 text-white rounded text-crm font-medium"> <span class="material-icons text-base mr-2">gavel</span>
İtiraz Et
</button>`
    : "";
  const itirazlar = r.itirazlar.length
    ? ` <div class="bg-surface-0 border border-surface-200 shadow-sm rounded p-6"> <h2 class="text-crm font-semibold text-text-primary mb-3 flex items-center gap-2"> <span class="material-icons text-amber-600 dark:text-amber-400">gavel</span>
İtirazlarım
</h2> <ul class="divide-y divide-surface-200"> ${r.itirazlar.map((i) => {
      const [m, c] = ITIRAZ_ROZET[i.durum] ?? ITIRAZ_ROZET.open;
      return `<li class="py-3 text-sm"> <div class="flex flex-wrap items-center gap-2"> <span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${c}">${m}</span> <span class="text-caption text-text-muted">${e(i.tarih)}</span>${i.durum === "open" ? ` <button type="button" @click="withdraw(${i.id})" :disabled="saving" class="ml-auto text-xs font-medium text-danger-600 hover:underline disabled:opacity-50">Geri çek</button>` : ""} </div> <p class="mt-1 text-text-primary whitespace-pre-line break-words">${e(i.gerekce)}</p>${i.kanitlar.length ? ` <div class="mt-1 flex flex-wrap gap-2">${i.kanitlar.map((k) => ` <button type="button" @click="kanitIndir(${i.id}, ${k.sira})" class="inline-flex items-center gap-1 text-xs text-brand-600 hover:underline dark:text-brand-400"> <span class="material-icons text-[14px]">attach_file</span>${e(k.ad)}</button>`).join("")} </div>` : ""}${i.yanit ? ` <p class="mt-2 text-caption text-text-secondary"><strong>Yanıt:</strong> ${e(i.yanit)}</p>` : ""} </li>`;
    }).join(" ")} </ul> </div>`
    : "";
  return `<div x-data="myReportShow()" class="space-y-4 px-4 sm:px-6 lg:px-8 py-6"> <div class="bg-surface-0 border border-surface-200 shadow-sm rounded p-6"> <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3"> <div class="min-w-0"> <h1 class="text-h2 font-semibold text-text-primary flex items-center gap-2"> <i class="material-icons text-blue-600 dark:text-blue-400">description</i>
${e(r.no)}
</h1> <p data-kayit-firma class="mt-1 text-sm text-text-secondary flex items-center gap-1 min-w-0"> <span class="material-icons text-[16px] flex-shrink-0" aria-hidden="true">business</span> <span class="truncate">${e(r.firma)}</span> </p> <div class="mt-2 flex flex-wrap items-center gap-2"> <span class="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${RAPOR_ROZET[r.sonuc] ?? RAPOR_ROZET.pending}">
${SONUC_ADI[r.sonuc] ?? e(r.sonuc)}
</span> <span class="text-caption text-text-secondary">${e(r.tarih)}</span> <span class="text-xs text-gray-600 dark:text-gray-400">· ${e(r.hizmet)}</span> <span class="text-caption text-text-secondary">· Dolduran: <strong>${e(r.dolduran)}</strong></span> </div> </div> <div class="flex flex-wrap gap-2"> <a href="/admin/my-reports" class="inline-flex items-center px-4 py-2 bg-surface-200 hover:bg-surface-200 text-text-primary rounded transition-colors text-crm font-medium whitespace-nowrap"> <span class="material-icons text-base mr-2">arrow_back</span>
Listeye Dön
</a> </div> </div> </div> <div class="bg-surface-0 border border-surface-200 shadow-sm rounded p-6"> <h2 class="text-crm font-semibold text-text-primary mb-3 flex items-center gap-2"> <span class="material-icons text-brand-600 dark:text-brand-400">event</span>
Ekipman ve Vade
</h2> <dl class="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm"> <div> <dt class="text-xs text-text-muted">Seri No</dt> <dd class="text-text-primary break-words">${tire(r.seri)}</dd> </div> <div> <dt class="text-xs text-text-muted">Bulunduğu Yer</dt> <dd class="text-text-primary break-words">${tire(r.yer)}</dd> </div> <div> <dt class="text-xs text-text-muted">Sonraki Muayene</dt> <dd class="text-text-primary">
${sonraki} </dd> </div> </dl> <a href="/admin/my-reports/vade" class="inline-block mt-3 text-xs font-medium text-brand-600 hover:underline dark:text-brand-400">Vade takvimini gör</a> </div> <div class="bg-surface-0 border border-surface-200 shadow-sm rounded p-6 flex flex-wrap items-center gap-3"> <a href="/r/${e(r.token)}" target="_blank" rel="noopener"
class="inline-flex items-center px-4 py-2 bg-brand-600 hover:opacity-90 text-white rounded text-crm font-medium"> <span class="material-icons text-base mr-2">visibility</span>
PDF'i Görüntüle
</a> <a href="/r/${e(r.token)}/download"
class="inline-flex items-center px-4 py-2 bg-surface-200 hover:bg-surface-200 text-text-primary rounded text-crm font-medium"> <span class="material-icons text-base mr-2">download</span>
PDF'i İndir
</a>${itirazDugme} </div>${itirazlar} ${betik}`;
}

/* ───────── Gösterge paneli: firma rol satırı (sunucuda basılan widget'lar) ───────── */
const SON_RAPOR_ROZET: Record<string, string> = { suitable: "bg-success-50 text-success-700", unsuitable: "bg-danger-50 text-danger-700", conditional: "bg-warning-50 text-warning-700", pending: "bg-surface-100 text-text-secondary" };

export function panoRolSatiri(g: {
  isEmri: { acik: number; buHafta: number; buAyBiten: number; toplam: number } | null;
  bekleyen: { id: number; no: string; tutar: string; gecerlilik: string }[] | null;
  raporlar: { id: number; no: string; hizmet: string; sonuc: string; tarih: string }[] | null;
}) {
  const p: string[] = [];
  if (g.isEmri) {
    const kutu = (etiket: string, n: number, vurgu = false) => `<div class="text-center p-3 rounded-lg bg-surface-50 border border-surface-200"> <p class="text-[10px] uppercase tracking-wide ${vurgu ? "text-brand-600 dark:text-brand-400" : "text-text-muted"} font-semibold">${etiket}</p> <p class="text-2xl font-bold ${vurgu ? "text-blue-700 dark:text-blue-300" : "text-text-primary"} mt-1">${n}</p> </div>`;
    p.push(`<div class="bg-surface-0 rounded-lg border border-surface-200 p-4 dashboard-widget" data-widget-id="company-work-orders" data-widget-title="Firmamın İş Emirleri"> <div class="flex items-center justify-between mb-3"> <h2 class="text-sm font-semibold text-text-secondary flex items-center gap-2"> <span aria-hidden="true" class="material-icons text-brand-600 dark:text-brand-400 text-[18px]">engineering</span>
Firmamın İş Emirleri
</h2> <a href="/admin/my-work-orders" class="inline-flex items-center gap-0.5 min-h-[36px] text-[11px] text-brand-600 dark:text-brand-400 hover:text-brand-800">
Tümü (${g.isEmri.toplam}) <span aria-hidden="true" class="material-icons text-[12px]">arrow_forward</span> </a> </div> <div class="grid grid-cols-2 sm:grid-cols-4 gap-2"> ${kutu("Açık", g.isEmri.acik, true)} ${kutu("Bu Hafta", g.isEmri.buHafta)} ${kutu("Bu Ay Biten", g.isEmri.buAyBiten)} ${kutu("Toplam", g.isEmri.toplam)} </div> </div>`);
  }
  if (g.bekleyen) {
    const ic = g.bekleyen.length
      ? `<div class="divide-y divide-surface-200"> ${g.bekleyen.slice(0, 5).map((o) => `<a href="/admin/my-offers/${o.id}" class="block px-4 py-2.5 hover:bg-surface-100 transition-colors"> <div class="flex items-center justify-between gap-2"> <p class="text-sm font-medium text-text-primary truncate">${e(o.no)}</p> <span class="text-sm font-bold text-brand-600 dark:text-brand-400 flex-shrink-0">${e(o.tutar)}</span> </div> <p class="text-[11px] text-text-muted">Geçerlilik: ${e(o.gecerlilik)}</p> </a>`).join(" ")} </div>`
      : `<div class="px-4 py-8 text-center"> <span aria-hidden="true" class="material-icons text-green-500 dark:text-green-400 text-3xl">check_circle</span> <p class="text-sm text-text-muted mt-2">Onay bekleyen teklif yok</p> </div>`;
    p.push(`<div class="bg-surface-0 rounded-lg border border-surface-200 dashboard-widget" data-widget-id="company-pending-offers" data-widget-title="Onay Bekleyen Teklifler"> <div class="px-4 py-3 border-b border-surface-200 flex items-center justify-between"> <h2 class="text-sm font-semibold text-text-secondary flex items-center gap-2"> <span aria-hidden="true" class="material-icons text-amber-600 dark:text-amber-400 text-[18px]">pending_actions</span>
Onayım Bekleyenler
</h2> <span class="text-xs font-medium text-amber-700 dark:text-amber-400">${g.bekleyen.length} teklif</span> </div> ${ic} </div>`);
  }
  if (g.raporlar) {
    const ic = g.raporlar.length
      ? `<div class="divide-y divide-surface-200"> ${g.raporlar.map((r) => `<a href="/admin/my-reports/${r.id}" class="block px-4 py-2.5 hover:bg-surface-100 transition-colors"> <div class="flex items-start gap-2"> <span aria-hidden="true" class="material-icons text-blue-500 dark:text-blue-400 text-[16px] mt-0.5 flex-shrink-0">assessment</span> <div class="min-w-0 flex-1"> <div class="flex items-center gap-1.5"> <p class="text-sm font-medium text-text-primary truncate">${e(r.no)}</p> <span class="text-[10px] font-medium px-1.5 py-0.5 rounded ${SON_RAPOR_ROZET[r.sonuc] ?? SON_RAPOR_ROZET.pending}">${SONUC_ADI[r.sonuc] ?? e(r.sonuc)}</span> </div> <p class="text-xs text-text-muted truncate">${e(r.hizmet)}</p> </div> <span class="text-[10px] text-text-muted flex-shrink-0">${e(r.tarih)}</span> </div> </a>`).join(" ")} </div>`
      : `<div class="px-4 py-8 text-center"> <span aria-hidden="true" class="material-icons text-text-muted text-3xl">fact_check</span> <p class="text-sm text-text-muted mt-2">Henüz rapor yok</p> </div>`;
    p.push(`<div class="bg-surface-0 rounded-lg border border-surface-200 dashboard-widget" data-widget-id="company-recent-reports" data-widget-title="Firmamın Son Raporları"> <div class="px-4 py-3 border-b border-surface-200 flex items-center justify-between"> <h2 class="text-sm font-semibold text-text-secondary flex items-center gap-2"> <span aria-hidden="true" class="material-icons text-blue-500 dark:text-blue-400 text-[18px]">fact_check</span>
Firmamın Son Raporları
</h2> <a href="/admin/my-reports" class="inline-flex items-center gap-0.5 min-h-[36px] text-[11px] text-brand-600 dark:text-brand-400 hover:text-brand-800">
Tümü <span aria-hidden="true" class="material-icons text-[12px]">arrow_forward</span> </a> </div> ${ic} </div>`);
  }
  return p.join(" ");
}
