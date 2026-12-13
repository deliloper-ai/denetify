import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { PortalSayfa } from "@/components/portal/sayfa";
import { KirintiAdi } from "@/components/shell/kirinti";
import { isEmriDetayHtml } from "@/lib/portal/detay";
import { firmaIdleri, isEmriDurum, raporKayitlari, raporTarihi, trTarih } from "@/lib/portal/veri";

export const metadata: Metadata = { title: "İş Emri Detayı" };

/** Orijinal /admin/my-work-orders/{id}: iş emri özeti + firmaya açık (onaylı) bağlı raporlar */
export default async function Page({ params }: PageProps<"/admin/my-work-orders/[id]">) {
  const u = await requirePerm("my_work_orders.view");
  const id = Number((await params).id);
  const W = schema.workOrders, C = schema.companies;
  const [row] = await db.select({ w: W, c: C, yetkili: schema.users.name }).from(W).innerJoin(C, eq(C.id, W.companyId)).leftJoin(schema.users, eq(schema.users.id, W.contactUserId))
    .where(and(eq(W.id, Number.isFinite(id) ? id : -1), eq(W.tenantId, u.tenantId), inArray(W.companyId, await firmaIdleri(u)), isNull(W.deletedAt)));
  if (!row) notFound();
  const raporlar = (await raporKayitlari(u)).filter((x) => x.r.workOrderId === row.w.id).reverse()
    .map((x) => ({ id: x.r.id, no: x.r.no, hizmet: x.hizmet, tarih: trTarih(raporTarihi(x.r)) ?? "—", sonuc: x.r.result }));
  return <><KirintiAdi ad={row.w.no} /><PortalSayfa html={isEmriDetayHtml({ no: row.w.no, tarih: trTarih(row.w.openedOn) ?? "", durum: isEmriDurum(row.w.status), adres: row.w.inspectionAddress, firma: row.c.name, vkn: row.c.taxNumber, vd: row.c.taxOffice, yetkili: row.yetkili }, raporlar)} /></>;
}
