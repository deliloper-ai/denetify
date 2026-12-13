import "server-only";
import QRCode from "qrcode";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { esc } from "@/lib/pdf";
import { formatDate } from "@/lib/utils";

export async function labelRows(tenantId: number, ids: number[]) {
  const R = schema.reports;
  return db.select({ id: R.id, no: R.no, result: R.result, inspectionAt: R.inspectionAt, next: R.nextInspectionDate, verifyCode: R.verifyCode,
    company: schema.companies.name, city: schema.companies.city, product: schema.products.serviceName, staff: schema.users.name, label: schema.labels.code })
    .from(R).innerJoin(schema.companies, eq(schema.companies.id, R.companyId)).innerJoin(schema.products, eq(schema.products.id, R.productId))
    .leftJoin(schema.users, eq(schema.users.id, R.assignedUserId))
    .leftJoin(schema.labels, and(eq(schema.labels.reportId, R.id), eq(schema.labels.status, "assigned")))
    .where(and(eq(R.tenantId, tenantId), inArray(R.id, ids), isNull(R.deletedAt))).orderBy(asc(R.id));
}
type Row = Awaited<ReturnType<typeof labelRows>>[number];

export const qrFor = (base: string, r: Row) => QRCode.toDataURL(r.label ? `${base}/scan/${r.label}` : `${base}/verify?code=${r.verifyCode}`, { margin: 0, width: 260 });

const up = (s: string) => s.toLocaleUpperCase("tr-TR");
const RES: Record<string, [string, string, string]> = {
  suitable: ["UYGUN", "#d1fae5", "#047857"], conditional: ["ŞARTLI UYGUN", "#ffedd5", "#c2410c"], unsuitable: ["UYGUN DEĞİL", "#fee2e2", "#b91c1c"],
};
const CSS = `@page { size: A4; margin: 4.2mm 4mm; } * { box-sizing: border-box; } body { margin: 0; font-family: "DejaVu Sans", Verdana, Arial, sans-serif; color: #111827; }
.grid { display: flex; flex-wrap: wrap; gap: 4.2mm 4.2mm; align-content: flex-start; }
.card { border: 1px solid #e5e7eb; border-top: 3px solid #2563eb; border-radius: 6px; overflow: hidden; break-inside: avoid; background: #fff; }`;

/** Orijinal /admin/reports/labels-progress çıktısı: A4'te 3 sütun rapor etiketi */
export function labelsHtml(rows: Row[], qrs: string[]) {
  const cards = rows.map((r, i) => {
    const res = RES[r.result];
    const kv = (k: string, v: string, blue = false) => `<tr><td class="k">${k}</td><td class="v${blue ? " b" : ""}">${esc(v)}</td></tr>`;
    return `<div class="card l"><div class="in"><div class="co">${esc(up(r.company))}<span> · ${esc(up(r.city || ""))}</span></div>
<div class="pr">${esc(r.product)}</div>${res ? `<span class="chip" style="background:${res[1]};color:${res[2]}">${res[0]}</span>` : ""}
<table class="kv">${kv("RAPOR NO", r.no, true)}${kv("PERSONEL", r.staff ?? "-")}${kv("KONTROL", r.inspectionAt ? formatDate(r.inspectionAt) : "-")}${kv("SONRAKI", r.next ? formatDate(r.next) : "-")}</table></div>
<div class="qr"><img src="${qrs[i]}" alt=""><div>KAREKODU OKUTARAK DOĞRULAYIN</div></div><div class="ft">Denetify</div></div>`;
  }).join("");
  return `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>Etiketler</title><style>${CSS}
.card.l { width: 64.4mm; }
.in { padding: 3.6mm 3.6mm 2.6mm; }
.co { font-size: 5.6pt; font-weight: 700; letter-spacing: .4px; color: #9ca3af; } .co span { font-weight: 400; color: #c3c8d0; }
.pr { font-size: 9.6pt; font-weight: 800; line-height: 1.3; margin: 1.4mm 0 1.6mm; padding-bottom: 1.6mm; border-bottom: 1px solid #eef0f3; }
.chip { display: inline-block; font-size: 5.6pt; font-weight: 800; letter-spacing: .6px; padding: .6mm 2mm; border-radius: 3px; margin: -0.6mm 0 1.6mm; }
.kv { border-collapse: collapse; width: 100%; } .kv td { padding: .55mm 0; vertical-align: middle; } .kv td.k { width: 36%; font-size: 5.2pt; font-weight: 700; color: #9ca3af; letter-spacing: .3px; }
.kv td.v { font-size: 6.8pt; font-weight: 700; color: #1f2937; } .kv td.v.b { color: #1d4ed8; font-size: 8pt; }
.qr { background: #f6f8fa; text-align: center; padding: 3mm 0 2mm; } .qr img { width: 16.5mm; height: 16.5mm; background: #fff; padding: .8mm; }
.qr div { font-size: 4.6pt; letter-spacing: .4px; color: #8a929e; margin-top: 1mm; }
.ft { text-align: center; font-size: 4.4pt; letter-spacing: .6px; color: #c8ccd3; padding: 1.8mm 0; border-top: 1px solid #f0f1f3; }
</style></head><body><div class="grid">${cards}</div></body></html>`;
}

/** Orijinal /admin/reports/qr-codes-progress çıktısı: A4'te 4 sütun karekod kartı */
export function qrCodesHtml(rows: Row[], qrs: string[]) {
  const cards = rows.map((r, i) => `<div class="card q"><div class="co">${esc(up(r.company))}</div><div class="no">${esc(r.no)}</div><img src="${qrs[i]}" alt=""><div class="cap">KAREKODU OKUTARAK DOĞRULAYIN</div></div>`).join("");
  return `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>Karekodlar</title><style>${CSS}
.card.q { width: 46.5mm; text-align: center; padding: 1.8mm 2mm 1.6mm; }
.co { font-size: 4.8pt; font-weight: 700; letter-spacing: .4px; color: #9ca3af; } .no { font-size: 8.4pt; font-weight: 800; color: #1d4ed8; margin: .8mm 0 1.4mm; }
.q img { width: 22mm; height: 22mm; } .cap { font-size: 3.8pt; letter-spacing: .3px; color: #b0b6bf; margin-top: 1.6mm; }
</style></head><body><div class="grid">${cards}</div></body></html>`;
}
