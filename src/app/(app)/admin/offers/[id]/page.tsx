import { and, eq, isNull, sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { loadOffer } from "@/lib/offers";
import { effectiveStatus } from "@/lib/offer-status";
import { formatDate, formatMoney } from "@/lib/utils";
import { KirintiAdi } from "@/components/shell/kirinti";
import { historyRows } from "@/components/history";
import { TEKLIF_DETAY_HTML } from "@/components/teklif-detay/sablon";
import { durumHtml, duzenleHtml, eylemHtml, gecmisHtml, kartHtml } from "@/components/teklif-detay/sunucu";
import { TeklifDetay } from "@/components/teklif-detay/detay";

export const metadata = { title: "Teklif Detayı" };

/* "2026-12-07" → orijinal Carbon çıktısı "2026-12-07T00:00:00+03:00" */
const gun = (v: string) => `${v}T00:00:00+03:00`;
const sayi = (v: string | number) => Number(v).toFixed(2);

export default async function Page({ params }: PageProps<"/admin/offers/[id]">) {
  const user = await requirePerm("offers.view", "offers.view_own");
  const id = Number((await params).id);
  const data = await loadOffer({ id, tenantId: user.tenantId });
  if (!data) notFound();
  const { offer: o, company, branch, totals } = data;
  if (!user.can("offers.view") && o.preparedBy !== user.id) notFound();
  const T = user.tenantId;
  const W = schema.workOrders;

  const [isEmirleri, [say], contactEmail, gecmis, [dosya]] = await Promise.all([
    db.select({ id: W.id }).from(W).where(and(eq(W.offerId, id), isNull(W.deletedAt))).orderBy(W.id),
    db.select({ n: sql<number>`count(*)::int` }).from(schema.reports).innerJoin(W, eq(W.id, schema.reports.workOrderId))
      .where(and(eq(W.offerId, id), isNull(W.deletedAt), isNull(schema.reports.deletedAt))),
    o.contactUserId ? db.select({ email: schema.userEmails.email }).from(schema.userEmails).where(and(eq(schema.userEmails.userId, o.contactUserId), eq(schema.userEmails.isPrimary, true))) : Promise.resolve([]),
    historyRows(T, "offer", id),
    db.select({ n: sql<number>`count(*)::int` }).from(schema.files)
      .where(and(eq(schema.files.tenantId, T), eq(schema.files.ownerType, "offer"), eq(schema.files.ownerId, id), isNull(schema.files.deletedAt))),
  ]);
  const contact = o.contactUserId ? { id: o.contactUserId, name: data.contactName, email: contactEmail[0]?.email ?? null } : null;
  const src = branch ?? company;
  const durum = effectiveStatus(o.status, o.validUntil);
  const aktifIsEmri = isEmirleri.at(-1)?.id ?? null;

  const parca: Record<string, string> = {
    __NO__: o.no,
    __DURUM__: durumHtml(durum),
    __ARA__: formatMoney(totals.subtotal),
    __GENEL__: formatMoney(totals.total),
    __GECERLI__: formatDate(o.validUntil),
    __EYLEM__: eylemHtml({ id, no: o.no, firma: company.name, status: o.status, isEmriId: aktifIsEmri, mail: user.can("offers.send"), isEmriAc: user.can("work_orders.create") }),
    __DUZENLE__: user.can("offers.update") ? duzenleHtml(id) : "",
    __KART__: kartHtml({ company, branch, contact, src }),
    __ID__: String(id),
    __WO_SAY__: String(isEmirleri.length),
    __RAP_SAY__: String(say?.n ?? 0),
    __DOSYA_SAY__: String(dosya?.n ?? 0),
    __GECMIS_SAY__: String(gecmis.length),
    __GECMIS__: gecmisHtml(gecmis),
  };
  const html = TEKLIF_DETAY_HTML.replace(/__[A-Z_]+__/g, (k) => parca[k] ?? k);

  // orijinal satır içi betikteki initialOffer
  const veri = {
    id, offer_number: o.no, offer_date: gun(o.offerDate), valid_until: gun(o.validUntil), status: durum,
    total: sayi(totals.subtotal), discount_rate: sayi(o.discountValue), discount_type: o.discountType, transport_cost: sayi(o.transportCost),
    pdf_status: "ready", pdf_path: `offers/${T}/${o.no}.pdf`, pdf_url: `/admin/offers/${id}/pdf/view`, is_parasut: false, parasut_invoice_no: null,
    company: { id: company.id, name: company.name }, branch: branch ? { id: branch.id, name: branch.name } : null,
    companyOfficial: contact, user: { id: o.preparedBy ?? user.id, name: data.preparerName ?? user.name },
  };
  return (
    <>
      <KirintiAdi ad={o.no} />
      <TeklifDetay id={id} html={html} veri={veri} />
    </>
  );
}
