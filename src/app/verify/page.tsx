import type { Metadata } from "next";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { ShieldCheck, ShieldX } from "lucide-react";
import { db, schema } from "@/db";
import { RESULT_TEXT } from "@/lib/report-template/evaluate";
import { formatDate } from "@/lib/utils";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: "Rapor doğrulama" };

/** Karekoddan gelen doğrulama: rapor gerçek mi, geçerli mi */
export default async function Page({ searchParams }: PageProps<"/verify">) {
  const code = String((await searchParams).code ?? "").trim().toUpperCase();
  const [row] = code ? await db.select({ r: schema.reports, company: schema.companies.name, product: schema.products.serviceName, tenant: schema.tenants.name })
    .from(schema.reports).innerJoin(schema.companies, eq(schema.companies.id, schema.reports.companyId)).innerJoin(schema.products, eq(schema.products.id, schema.reports.productId))
    .innerJoin(schema.tenants, eq(schema.tenants.id, schema.reports.tenantId)).where(eq(schema.reports.verifyCode, code)) : [];
  const valid = row && !row.r.deletedAt && !row.r.cancelledAt && row.r.status === "completed";
  return (
    <main className="grid min-h-screen place-items-center bg-bg p-6">
      <div className="card w-full max-w-md p-6">
        <div className="mb-4 text-sm font-semibold text-brand">{BRAND.name} · Rapor doğrulama</div>
        <form className="mb-4 flex gap-2"><input name="code" defaultValue={code} placeholder="Doğrulama kodu" className="input font-mono uppercase" /><button className="btn-primary">Sorgula</button></form>
        {code && !row && <div className="flex items-center gap-2 text-danger"><ShieldX className="size-5" />Bu koda ait rapor bulunamadı.</div>}
        {row && (
          <div className="space-y-2 text-sm">
            <div className={`flex items-center gap-2 font-semibold ${valid ? "text-success" : "text-danger"}`}>{valid ? <ShieldCheck className="size-5" /> : <ShieldX className="size-5" />}
              {valid ? "Geçerli rapor" : row.r.cancelledAt ? "Bu rapor revize edilmiştir; güncel revizyonu isteyin." : "Bu rapor geçerli değil."}</div>
            <dl className="grid grid-cols-2 gap-2">
              <dt className="text-muted">Rapor no</dt><dd className="font-mono">{row.r.no}</dd>
              <dt className="text-muted">Düzenleyen</dt><dd>{row.tenant}</dd>
              <dt className="text-muted">Firma</dt><dd>{row.company}</dd>
              <dt className="text-muted">Hizmet</dt><dd>{row.product}</dd>
              <dt className="text-muted">Rapor tarihi</dt><dd>{row.r.reportDate ? formatDate(row.r.reportDate) : "—"}</dd>
              <dt className="text-muted">Gelecek muayene</dt><dd>{row.r.nextInspectionDate ? formatDate(row.r.nextInspectionDate) : "—"}</dd>
              <dt className="text-muted">Sonuç</dt><dd>{RESULT_TEXT[row.r.result]}</dd>
            </dl>
            {valid && <Link href={`/r/${row.r.publicToken}`} className="btn-secondary mt-2 w-full justify-center">Raporu görüntüle</Link>}
          </div>
        )}
      </div>
    </main>
  );
}
