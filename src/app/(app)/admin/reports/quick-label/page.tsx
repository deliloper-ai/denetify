import { headers } from "next/headers";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import * as V from "@/lib/hizli-etiket/veri";
import { HizliEtiket } from "@/components/hizli-etiket/sihirbaz";

export const metadata = { title: "Hızlı Etiket" };

const sayilar = (v: string | string[] | undefined) => [...new Set(String(v ?? "").split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0))];

export default async function Page({ searchParams }: PageProps<"/admin/reports/quick-label">) {
  const u = await requirePerm("reports.labels");
  const q = await searchParams, h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const tur = q.tur === "qr_code" ? "qr_code" : "reports";
  let satir: V.RaporSatiri[] = [];
  if (tur === "qr_code") {
    const batchId = Number(q.batch_id);
    if (Number.isInteger(batchId) && batchId > 0) satir = await V.stokKodlari(u.tenantId, { batchId }, origin);
  } else {
    let ids = sayilar(q.ids);
    const woId = Number(q.work_order_id);
    if (!ids.length && Number.isInteger(woId) && woId > 0) {
      ids = (await db.select({ id: schema.reports.id }).from(schema.reports)
        .where(and(eq(schema.reports.tenantId, u.tenantId), eq(schema.reports.workOrderId, woId), isNull(schema.reports.deletedAt), isNull(schema.reports.cancelledAt)))
        .orderBy(schema.reports.id)).map((r) => r.id);
    }
    // orijinal: kimlik verilmezse tüm raporlar (yeniden eskiye)
    if (!ids.length && !q.work_order_id) {
      ids = (await db.select({ id: schema.reports.id }).from(schema.reports)
        .where(and(eq(schema.reports.tenantId, u.tenantId), isNull(schema.reports.deletedAt), isNull(schema.reports.cancelledAt)))
        .orderBy(desc(schema.reports.id)).limit(200)).map((r) => r.id);
    }
    satir = await V.raporlar(u.tenantId, ids.slice(0, 200), origin, await V.ayarlar(u.tenantId), u.can("reports.view") ? undefined : u.id);
  }
  const boot = await V.boot(u.tenantId, satir, { origin, tur, sablonYetkisi: u.can("reports.label_template") });
  return <HizliEtiket boot={boot} />;
}
