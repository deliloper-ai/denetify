import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { appUrl } from "@/lib/mail";
import { companyProfile } from "@/lib/settings";
import { formatDate } from "@/lib/utils";
import { PrintBar } from "../print-button";

export const metadata = { title: "Etiketler" };

type Label = { qr: string; code: string; lines: string[] };

/** A4 etiket sayfası: 4×5 = 20 etiket. ?batch=ID (boş stok) | ?reports=1,2 (rapor etiketleri) [&qr=1 yalnız karekod, &quick=1 kompakt] */
export default async function Page({ searchParams }: PageProps<"/print/labels">) {
  const sp = await searchParams;
  const user = await requirePerm("reports.labels", "reports.label_stock", "reports.qr_codes");
  const base = appUrl((await headers()).get("host"));
  const profile = await companyProfile(user.tenantId);
  const qrOnly = sp.qr === "1", quick = sp.quick === "1";
  let labels: Label[] = [];
  if (sp.batch) {
    const rows = await db.select().from(schema.labels).where(and(eq(schema.labels.tenantId, user.tenantId), eq(schema.labels.batchId, Number(sp.batch)), eq(schema.labels.status, "empty"))).orderBy(asc(schema.labels.id));
    labels = await Promise.all(rows.map(async (l) => ({ code: l.code, qr: await QRCode.toDataURL(`${base}/scan/${l.code}`, { margin: 0, width: 220 }), lines: [profile.name, "Periyodik kontrol etiketi"] })));
  } else if (sp.reports) {
    const ids = String(sp.reports).split(",").map(Number).filter(Boolean);
    const rows = await db.select({ r: schema.reports, company: schema.companies.name, product: schema.products.serviceName, label: schema.labels.code }).from(schema.reports)
      .innerJoin(schema.companies, eq(schema.companies.id, schema.reports.companyId)).innerJoin(schema.products, eq(schema.products.id, schema.reports.productId))
      .leftJoin(schema.labels, and(eq(schema.labels.reportId, schema.reports.id), eq(schema.labels.status, "assigned")))
      .where(and(eq(schema.reports.tenantId, user.tenantId), inArray(schema.reports.id, ids), isNull(schema.reports.deletedAt))).orderBy(asc(schema.reports.id));
    labels = await Promise.all(rows.map(async ({ r, company, product, label }) => ({
      code: label ?? r.no,
      qr: await QRCode.toDataURL(label ? `${base}/scan/${label}` : `${base}/verify?code=${r.verifyCode}`, { margin: 0, width: 220 }),
      lines: quick ? [r.no, r.nextInspectionDate ? `Sonraki: ${formatDate(r.nextInspectionDate)}` : ""] : [
        profile.name, product, company, `Rapor: ${r.no}`, r.equipmentSerial ? `Seri: ${r.equipmentSerial}` : "",
        r.reportDate ? `Kontrol: ${formatDate(r.reportDate)}` : "", r.nextInspectionDate ? `Sonraki: ${formatDate(r.nextInspectionDate)}` : "",
      ],
    })));
  }
  const pages: Label[][] = [];
  for (let i = 0; i < labels.length; i += 20) pages.push(labels.slice(i, i + 20));
  return (
    <>
      <PrintBar title={`${labels.length} etiket · A4 4×5`} />
      {labels.length === 0 && <p className="text-center">Yazdırılacak etiket yok.</p>}
      {pages.map((p, i) => (
        <div key={i} className="mx-auto mb-4 grid bg-white print:mb-0" style={{ width: "210mm", height: "297mm", padding: "10mm 6mm", gridTemplateColumns: "repeat(4, 1fr)", gridTemplateRows: "repeat(5, 1fr)", gap: "2mm", breakAfter: "page", boxSizing: "border-box" }}>
          {p.map((l) => (
            <div key={l.code} className="flex flex-col items-center justify-center overflow-hidden rounded border border-dashed border-neutral-400 p-1 text-center text-black" style={{ fontSize: "7pt", lineHeight: 1.2 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={l.qr} alt="" style={{ width: qrOnly ? "38mm" : "24mm", height: qrOnly ? "38mm" : "24mm" }} />
              <div className="mt-1 font-mono font-bold" style={{ fontSize: "8pt" }}>{l.code}</div>
              {!qrOnly && l.lines.filter(Boolean).map((x, j) => <div key={j} className={j === 0 ? "font-semibold" : ""}>{x}</div>)}
            </div>
          ))}
        </div>
      ))}
    </>
  );
}
