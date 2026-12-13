import "server-only";
import { AFTER, AFTER_LBL, ENTITY, EV, statusLabel, type historyRows } from "@/components/history";

/* Orijinal teklif detayının sunucuda üretilen parçaları (Blade çıktısıyla aynı işaretleme). */
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const iki = (n: number) => String(n).padStart(2, "0");
const ist = (d: Date) => new Date(d.toLocaleString("en-US", { timeZone: "Europe/Istanbul" }));
const tam = (d: Date) => { const x = ist(d); return `${iki(x.getDate())}.${iki(x.getMonth() + 1)}.${x.getFullYear()} ${iki(x.getHours())}:${iki(x.getMinutes())}`; };
const saniyeli = (d: Date) => `${tam(d)}:${iki(ist(d).getSeconds())}`;
const kisa = (d: Date) => { const x = ist(d); return `${iki(x.getDate())}.${iki(x.getMonth() + 1)} ${iki(x.getHours())}:${iki(x.getMinutes())}`; };

/* bg-X-100 → dark:bg-X-900/40 (slate: dark:bg-slate-700); text-X-600/700 → dark:text-X-400 (slate: 300) */
const renk = (c: string) => c.split("-")[1];
const koyuBg = (bg: string) => (renk(bg) === "slate" ? "dark:bg-slate-700" : `dark:bg-${renk(bg)}-900/40`);
const koyuFg = (fg: string) => (renk(fg) === "slate" ? "dark:text-slate-300" : `dark:text-${renk(fg)}-400`);
const NOKTA = '<span class="text-gray-300 dark:text-gray-500">·</span>';

/** "İşlem Geçmişi" sekmesindeki <ol> içeriği */
export function gecmisHtml(rows: Awaited<ReturnType<typeof historyRows>>) {
  const ent = ENTITY.offer;
  return rows.map(({ log, actor, times, changed }, idx) => {
    const ev = EV[log.action] ?? { icon: "radio_button_checked", bg: "bg-slate-100", fg: "text-slate-600", title: () => log.action };
    const meta = (log.meta ?? {}) as { recipients?: string[]; workOrderId?: number; no?: string; email?: string };
    const before = (log.before ?? {}) as Record<string, unknown>, after = (log.after ?? {}) as Record<string, unknown>;
    const musteri = log.actorType === "customer";
    const kim = musteri ? "Müşteri" : actor ?? log.actorLabel ?? "Sistem";
    let p = `<span class="inline-flex items-center gap-1"> <span class="material-icons text-[13px]" aria-hidden="true">${musteri ? "business" : "person"}</span> <span class="font-medium text-text-secondary"> ${esc(kim)} </span> </span>`;
    const eposta = musteri ? meta.email ?? log.actorLabel : null;
    if (eposta) p += ` ${NOKTA} <span>${esc(eposta)}</span>`;
    if (log.ip && log.action !== "email_sent") p += ` ${NOKTA} <span class="font-mono text-[11px]">${esc(log.ip)}</span>`;
    if (log.action === "status_changed") p += ` ${NOKTA} <span class="font-medium">${esc(statusLabel("offer", before.status))} → ${esc(statusLabel("offer", after.status))}</span>`;
    let ek = "";
    if (meta.recipients?.length) ek += ` <p class="text-xs text-text-secondary mt-1.5"> <span class="text-text-muted">Alıcı:</span> ${meta.recipients.map(esc).join(", ")} </p>`;
    const sonra = log.action === "email_sent" ? AFTER.map((a) => rows.slice(0, idx).reverse().find((x) => x.log.action === a)).filter((x) => !!x) : [];
    if (sonra.length) ek += ` <div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs bg-surface-0 border border-surface-200 rounded px-2.5 py-1.5"> <span class="text-text-muted">Sonrasında:</span> ${sonra.map((x) => {
      const e = EV[x.log.action];
      return `<span class="inline-flex items-center gap-1 ${e.fg} ${koyuFg(e.fg)}"> <span class="material-icons text-[13px]" aria-hidden="true">${e.icon}</span> <span class="font-medium">${AFTER_LBL[x.log.action]}</span> <span class="text-text-muted">${kisa(x.log.createdAt)}</span> </span>`;
    }).join(" ")} </div>`;
    if (meta.workOrderId) ek += ` <a href="/admin/work-orders/${meta.workOrderId}" class="inline-flex items-center gap-1 text-xs text-brand-600 dark:text-brand-400 hover:underline mt-1.5"> <span class="material-icons text-[13px]" aria-hidden="true">open_in_new</span> ${esc(meta.no)} </a>`;
    if (changed.size) ek += ` <p class="text-xs text-text-muted mt-1.5"> Değişen: ${[...changed].map(esc).join(", ")} </p>`;
    if (ev.note) ek += ` <p class="text-[11px] text-text-muted/80 mt-1.5 italic">${esc(ev.note)}</p>`;
    const kez = times > 1 ? ` <span class="text-[11px] font-normal px-1.5 py-0.5 rounded-full bg-surface-200 text-text-secondary"> ${times} kez </span>` : "";
    return `<li class="mb-7 last:mb-0 ms-8"> <span class="absolute flex items-center justify-center w-9 h-9 rounded-full ring-4 ring-surface-0 ${ev.bg} ${koyuBg(ev.bg)} dz-adm-audit-nokta"> <span class="material-icons text-[18px] ${ev.fg} ${koyuFg(ev.fg)}" aria-hidden="true">${ev.icon}</span> </span> <div class="bg-surface-50 rounded px-4 py-3 border border-surface-200"> <div class="flex items-start justify-between gap-3 flex-wrap"> <h3 class="text-crm font-semibold text-text-primary flex items-center gap-2"> ${esc(ev.title(ent))}${kez} </h3> <time class="text-xs text-text-muted flex items-center gap-1 flex-shrink-0" title="${saniyeli(log.createdAt)}"> <span class="material-icons text-[13px]" aria-hidden="true">schedule</span> ${tam(log.createdAt)} </time> </div> <p class="text-xs text-text-muted mt-1 flex items-center gap-1.5 flex-wrap"> ${p} </p>${ek} </div> </li>`;
  }).join(" ");
}

type Kaynak = { email: string | null; phone: string | null; sgkNo: string | null; city: string | null; district: string | null; address: string | null };
const etiket = (ikon: string, ad: string) => `<div class="flex items-center gap-1.5 text-[11px] font-semibold text-text-muted uppercase tracking-wider mb-2"> <span class="material-icons text-[14px]" aria-hidden="true">${ikon}</span> ${ad} </div>`;
const bilgi = (ikon: string, ad: string, ic: string) => `<div class="bg-surface-50 rounded-lg p-3"> <div class="flex items-center gap-1.5 text-[10px] text-text-muted uppercase mb-1"> <span class="material-icons text-[12px]" aria-hidden="true">${ikon}</span> ${ad} </div> ${ic} </div>`;

/** Firma / Şube / Yetkili kartı ve iletişim bilgileri */
export function kartHtml(a: { company: { id: number; name: string; taxNumber: string | null }; branch: { name: string } | null; contact: { id: number; name: string | null; email?: string | null } | null; src: Kaynak }) {
  const { company, branch, contact, src } = a;
  const sube = branch
    ? `<div class="text-sm font-semibold text-text-primary">${esc(branch.name)}</div> <div class="text-[11px] text-text-muted mt-1">Şube adına düzenlendi</div>`
    : `<div class="text-sm text-text-muted italic">Şube seçilmedi</div> <div class="text-[11px] text-text-muted mt-1">Firma adına düzenlendi</div>`;
  const yetkili = contact
    ? `<a href="/admin/companies-users/${contact.id}" class="text-sm font-semibold text-brand-600 dark:text-brand-400 hover:underline break-words"> ${esc(contact.name)} </a>${contact.email ? ` <div class="text-[11px] text-text-muted mt-1 break-all">${esc(contact.email)}</div>` : ""}`
    : `<div class="text-sm text-text-muted italic">Yetkili seçilmedi</div>`;
  const yer = [src.district, src.city].filter(Boolean).join(" / ") || "-";
  return `<div> <div class="bg-surface-0 shadow-sm border border-surface-200 rounded-xl p-5"> <div class="grid grid-cols-1 md:grid-cols-3 gap-5"> <div> ${etiket("business", "Firma")} <a href="/admin/companies/${company.id}" class="text-sm font-semibold text-brand-600 dark:text-brand-400 hover:underline break-words"> ${esc(company.name)} </a> <div class="text-[11px] text-text-muted font-mono mt-1">VKN: ${esc(company.taxNumber || "-")}</div> </div> <div> ${etiket("store", "Şube")} ${sube} </div> <div> ${etiket("person", "Yetkili")} ${yetkili} </div> </div> <div class="mt-5 pt-4 border-t border-surface-200"> <div class="flex items-center justify-between mb-3 flex-wrap gap-2"> <div class="flex items-center gap-1.5 text-[11px] font-semibold text-text-muted uppercase tracking-wider"> <span class="material-icons text-[14px]" aria-hidden="true">contact_mail</span> İletişim Bilgileri </div> <span class="text-[10px] text-text-muted"> ${branch ? "Şube bilgileri kullanılıyor" : "Firma bilgileri kullanılıyor"} </span> </div> <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm"> ${bilgi("email", "E-posta", `<div class="text-text-primary break-all">${esc(src.email || "-")}</div>`)} ${bilgi("phone", "Telefon", `<div class="text-text-primary">${esc(src.phone || "-")}</div>`)} ${bilgi("badge", "SGK Sicil No", `<div class="text-text-primary font-mono text-[13px]">${esc(src.sgkNo || "-")}</div>`)} ${bilgi("place", "Şehir / İlçe", `<div class="text-text-primary"> ${esc(yer)} </div>`)} </div> <div class="mt-3 bg-surface-50 rounded-lg p-3 text-sm"> <div class="flex items-center gap-1.5 text-[10px] text-text-muted uppercase mb-1"> <span class="material-icons text-[12px]" aria-hidden="true">home_work</span> Adres </div> <div class="text-text-primary whitespace-pre-line">${esc(src.address || "-")}</div> </div> </div> </div> </div>`;
}

/* Orijinal Offer::status_badge renkleri */
const DURUM: Record<string, [string, string]> = {
  draft: ["Taslak", "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200"],
  sent: ["Gönderildi", "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200"],
  approved: ["Onaylandı", "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200"],
  rejected: ["Reddedildi", "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200"],
  expired: ["Süresi Doldu", "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"],
};
export const durumHtml = (s: string) => { const [ad, cls] = DURUM[s] ?? DURUM.draft; return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${cls}">${ad}</span>`; };

const DUGME = "inline-flex items-center px-4 py-2 border border-surface-200 rounded-md shadow-sm text-sm font-medium text-text-secondary bg-surface-0 hover:bg-surface-100 focus:outline-none focus:ring-2 focus:ring-blue-500";
/** Başlıktaki duruma bağlı düğme: iş emri varsa "İş Emrini Aç", taslak/gönderildi ise "Mail Gönder", onaylı ve iş emri yoksa "Hızlı İş Emri" */
export function eylemHtml(a: { id: number; no: string; firma: string; status: string; isEmriId: number | null; mail: boolean; isEmriAc: boolean }) {
  if (a.isEmriId) return `<a id="offerHeaderWorkOrderLink" href="/admin/work-orders/${a.isEmriId}" class="${DUGME}"> <span class="material-icons text-[16px] mr-2" aria-hidden="true">open_in_new</span> İş Emrini Aç </a>`;
  if (a.mail && (a.status === "draft" || a.status === "sent")) return `<button type="button" id="offerHeaderMailBtn" onclick="openSendEmailModal(${a.id}, event)" data-offer-number="${esc(a.no)}" data-company-name="${esc(a.firma)}" class="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-600 focus:ring-offset-2"> <span class="material-icons text-[16px] mr-2" aria-hidden="true">email</span> Mail Gönder </button>`;
  if (a.isEmriAc && a.status === "approved") return `<button type="button" id="offerHeaderQuickWoBtn" onclick="hizliIsEmri(${a.id}, this)" data-offer-number="${esc(a.no)}" data-company-name="${esc(a.firma)}" class="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-600 focus:ring-offset-2"> <span class="material-icons text-[16px] mr-2" aria-hidden="true">assignment_add</span> İş Emri Aç </button>`;
  return "";
}
export const duzenleHtml = (id: number) => `<a href="/admin/offers/${id}/edit" class="inline-flex items-center px-4 py-2 border border-surface-200 rounded-md shadow-sm text-sm font-medium text-text-secondary bg-surface-0 hover:bg-surface-100 focus:outline-none focus:ring-2 focus:ring-brand-600"> <svg class="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"> <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/> </svg> Düzenle </a>`;
export { esc };
