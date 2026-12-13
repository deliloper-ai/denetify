import { BackBtn } from "../back-btn";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/page-header";
import { WorkOrderForm } from "../form";
import { woFormData } from "../form-data";
import { isgPreset } from "../../isg-katip/preset";
import { IsgBanner } from "./isg-banner";

export const metadata = { title: "Yeni İş Emri" };

export default async function Page({ searchParams }: PageProps<"/admin/work-orders/create">) {
  const user = await requirePerm("work_orders.create");
  const sp = await searchParams;
  const T = user.tenantId;
  // orijinal: ?isg_contract_id=<İSG Katip sözleşme no>
  const isgNo = typeof sp.isg_contract_id === "string" ? sp.isg_contract_id.trim() : "";
  const pre = isgNo ? await isgPreset(T, isgNo) : null;
  // teklif listesindeki "İş Emrine Dönüştür": onaylı teklifin kalemleri hazır gelir
  const offerId = Number(sp.from_offer_id ?? sp.offer) || undefined;
  const [offer] = offerId ? await db.select({ id: schema.offers.id, companyId: schema.offers.companyId }).from(schema.offers)
    .where(and(eq(schema.offers.id, offerId), eq(schema.offers.tenantId, T), eq(schema.offers.status, "approved"), isNull(schema.offers.deletedAt))) : [];
  const offerItems = offer ? await db.select().from(schema.offerItems).where(eq(schema.offerItems.offerId, offer.id)).orderBy(asc(schema.offerItems.sort)) : [];
  const company = offer?.companyId ?? (Number(sp.company) || pre?.company?.id || undefined);
  return (
    <div className="space-y-6">
      <PageHeader title="Yeni İş Emri Oluştur" icon="assignment" description="Firma, ürün/hizmet ve personel bilgilerini girerek iş emri oluşturun" back={false}
        crumbs={[{ label: "İş Emirleri", href: "/admin/work-orders" }, { label: "Tüm İş Emirleri", href: "/admin/work-orders" }, { label: "Yeni İş Emri" }]} actions={<BackBtn href="/admin/work-orders" />} />
      {pre && <IsgBanner k={pre} />}
      <WorkOrderForm {...await woFormData(T)} presetCompany={company} isgKisayol={pre ?? undefined}
        presetOffer={offer ? { id: offer.id, items: offerItems.filter((i) => i.productId).map((i) => ({ productId: i.productId!, name: i.name, isAccredited: i.isAccredited, periodMonths: i.periodMonths, quantity: i.quantity, extraPoints: i.extraPoints, unitPrice: Number(i.unitPrice) })) } : undefined} />
    </div>
  );
}
