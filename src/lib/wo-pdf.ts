import "server-only";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { formatDate } from "@/lib/utils";
import { esc, pdfBrand, pdfShell } from "@/lib/pdf";

async function load(tenantId: number, id: number) {
  const W = schema.workOrders;
  const [row] = await db.select({ w: W, company: schema.companies, contact: schema.users.name, contactPhone: schema.users.phone }).from(W)
    .innerJoin(schema.companies, eq(schema.companies.id, W.companyId)).leftJoin(schema.users, eq(schema.users.id, W.contactUserId))
    .where(and(eq(W.id, id), eq(W.tenantId, tenantId), isNull(W.deletedAt)));
  if (!row) return null;
  const [items, staff, reports] = await Promise.all([
    db.select({ name: schema.workOrderItems.name, period: schema.workOrderItems.periodMonths, qty: schema.workOrderItems.quantity, code: schema.products.serviceCode })
      .from(schema.workOrderItems).leftJoin(schema.products, eq(schema.products.id, schema.workOrderItems.productId))
      .where(eq(schema.workOrderItems.workOrderId, id)).orderBy(asc(schema.workOrderItems.sort)),
    db.select({ name: schema.users.name }).from(schema.workOrderStaff).innerJoin(schema.users, eq(schema.users.id, schema.workOrderStaff.userId)).where(eq(schema.workOrderStaff.workOrderId, id)),
    db.select({ no: schema.reports.no, result: schema.reports.result, status: schema.reports.status, findings: schema.reports.findings, service: schema.products.serviceName })
      .from(schema.reports).innerJoin(schema.products, eq(schema.products.id, schema.reports.productId))
      .where(and(eq(schema.reports.workOrderId, id), isNull(schema.reports.deletedAt))).orderBy(asc(schema.reports.id)),
  ]);
  return { ...row, items, staff, reports };
}

const today = () => formatDate(new Date());
const dt = (d: Date | null) => d ? `${formatDate(d)} ${d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" })}` : "-";

/** Orijinal /api/work-orders/{id}/summary-pdf → "MUAYENE ÖZET RAPORU" */
export async function woSummaryHtml(tenantId: number, id: number) {
  const d = await load(tenantId, id); if (!d) return null;
  const brand = await pdfBrand(tenantId);
  // sonuç → [etiket, rozet zemini, yazı, satır şeridi]
  const RES: Record<string, [string, string, string, string]> = {
    pending: ["Beklemede", "#eef0f3", "#4b5563", "#9ca3af"], suitable: ["Uygun", "#d1fae5", "#047857", "#10b981"],
    unsuitable: ["Uygun Değil", "#fee2e2", "#b91c1c", "#dc2626"], conditional: ["Şartlı Uygun", "#ffedd5", "#c2410c", "#f97316"],
  };
  const c = (k: string) => d.reports.filter((r) => r.result === k).length;
  const kpi = ([[d.reports.length, "Toplam Muayene", "#1e3a5f", "#f5f7fa", "#1e3a5f"], [c("suitable"), "Uygun", "#10b981", "#ecfdf5", "#065f46"],
    [c("unsuitable"), "Uygun Değil", "#dc2626", "#fef2f2", "#991b1b"], [c("conditional"), "Şartlı Uygun", "#f97316", "#fff7ed", "#9a3412"],
    [c("pending"), "Beklemede", "#9ca3af", "#f3f4f6", "#4b5563"]] as const)
    .map(([n, l, top, bg, fg]) => `<td style="border-top:3px solid ${top};background:${bg};text-align:center;padding:12px 4px 9px;border-right:1px solid #d1d9e6"><div style="font-size:19px;font-weight:800;color:${fg}">${n}</div><div style="font-size:7.5px;color:#4b5563;margin-top:3px">${l}</div></td>`).join("");
  const rows = d.reports.map((r, i) => {
    const [lbl, bg, fg, strip] = RES[r.result] ?? RES.pending;
    const note = r.result === "pending" ? `<i style="color:#b0b7c3">Beklemede</i>` : r.findings ? esc(r.findings) : `<span style="color:#b0b7c3">—</span>`;
    return `<tr><td class="n" style="border-left:3px solid ${strip};width:18px">${i + 1}</td><td class="l">${esc(r.service.toLocaleUpperCase("tr-TR"))}</td><td style="width:70px">${esc(r.no)}</td><td style="width:40px">1</td>
<td style="width:68px"><span style="display:inline-block;padding:2px 7px;border-radius:3px;background:${bg};color:${fg};font-weight:700;font-size:8px">${lbl}</span></td><td class="l" style="width:150px">${note}</td></tr>`;
  }).join("");
  const body = `<table class="info">
<tr><td class="k" style="width:18%">İş Emri No</td><td style="width:32%">${esc(d.w.no)}</td><td class="k" style="width:18%">Tarih</td><td>${formatDate(d.w.openedOn)}</td></tr>
<tr><td class="k">Firma Ünvanı</td><td colspan="3">${esc(d.company.tradeTitle || d.company.name)}</td></tr>
<tr><td class="k">Adres</td><td colspan="3">${esc(d.w.inspectionAddress || d.company.address)}</td></tr>
<tr><td class="k">Firma Yetkilisi</td><td>${esc(d.contact ?? "-")}</td><td class="k">Rapor Tarihi</td><td>${today()}</td></tr></table>
<table style="border:1px solid #d1d9e6;margin-bottom:6px"><tr>${kpi}</tr></table>
<div class="sec">Muayene Sonuçları</div>
<table class="grid"><thead><tr><th>#</th><th class="l">Ekipman / Hizmet</th><th>Rapor No</th><th>Adet</th><th>Sonuç</th><th class="l">Kusurlar / Açıklama</th></tr></thead><tbody>${rows}</tbody></table>
<div class="sig"><div><b>Muayeneyi Yapan</b><span>Ad Soyad / İmza</span></div><div><b>Firma Yetkilisi</b><span>Ad Soyad / İmza</span></div></div>`;
  return { no: d.w.no, html: pdfShell({ title: "MUAYENE ÖZET RAPORU", docTitle: `Özet Rapor — ${d.w.no}`, brand, body,
    footer: `${esc(brand.name)} &nbsp;·&nbsp; ${esc(d.w.no)} &nbsp;·&nbsp; Muayene Özet Raporu &nbsp;·&nbsp; ${today()}` }) };
}

/** Orijinal /api/work-orders/{id}/field-form-pdf → "SAHA GÖREV FORMU" */
export async function woFieldFormHtml(tenantId: number, id: number) {
  const d = await load(tenantId, id); if (!d) return null;
  const brand = await pdfBrand(tenantId);
  const info: [string, string][] = [
    ["İş Emri No", d.w.no], ["Planlanan Muayene Tarihi", `${dt(d.w.startAt)} – ${dt(d.w.endAt)}`],
    ["Firma Ünvanı", d.company.tradeTitle || d.company.name], ["Firma Adresi", d.w.inspectionAddress || d.company.address],
    ["Görevli Personeller", d.staff.map((s) => s.name).join(", ") || "-"], ["Firma Yetkilisi", d.contact ?? "-"], ["Telefon", d.contactPhone || d.company.phone || "-"],
  ];
  const rows = d.items.map((it, i) => `<tr><td class="n" style="width:18px">${i + 1}</td><td class="l">${esc(it.name.toLocaleUpperCase("tr-TR"))}</td><td style="width:80px">${esc(it.code || "-")}</td><td style="width:48px">${it.period ?? "-"}</td><td style="width:48px">${it.qty}</td></tr>`).join("");
  const body = `<table class="info">${info.map(([k, v]) => `<tr><td class="k" style="width:28%">${k}</td><td>${esc(v)}</td></tr>`).join("")}</table>
<div class="sec">Yapılacak Hizmetler</div>
<table class="grid"><thead><tr><th>#</th><th class="l">Ekipman / Hizmet</th><th>Hizmet Kodu</th><th>Periyot</th><th>Adet</th></tr></thead><tbody>${rows}</tbody></table>
<div style="margin-top:12px;border:1px solid #d1d9e6;border-left:3px solid #1e3a5f;background:#f5f7fa;padding:9px 10px"><b style="color:#1e3a5f;font-size:9px">Açıklamalar:</b><div style="margin-top:6px">${d.w.notes ? esc(d.w.notes) : "Açıklama bulunmamaktadır."}</div></div>
<div style="margin-top:12px;font-size:7px;font-style:italic;color:#6b7280">Yukarıda belirtilen konularda firmamıza hizmet verilmiş olup bu tutanak taraflarca imzalanmıştır.</div>
<div class="sig"><div><b>Görevli Personel</b><span>İmza</span></div><div><b>Firma Yetkilisi</b><span>İmza</span></div></div>`;
  return { no: d.w.no, html: pdfShell({ title: "SAHA GÖREV FORMU", docTitle: `Saha Formu — ${d.w.no}`, brand, body,
    footer: `${esc(brand.name)} &nbsp;·&nbsp; ${esc(d.w.no)} &nbsp;·&nbsp; ${today()}` }) };
}
