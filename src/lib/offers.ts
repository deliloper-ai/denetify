import "server-only";
import { and, asc, eq, isNull } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";
import { calcOffer } from "@/lib/offer-calc";

/** Teklifi tüm ilişkileriyle yükler (panel, müşteri sayfası ve PDF için ortak) */
export async function loadOffer(where: { id?: number; token?: string; tenantId?: number }) {
  const o = schema.offers;
  const contact = alias(schema.users, "contact");
  const preparer = alias(schema.users, "preparer");
  const cond = and(
    where.id ? eq(o.id, where.id) : undefined,
    where.token ? eq(o.publicToken, where.token) : undefined,
    where.tenantId ? eq(o.tenantId, where.tenantId) : undefined,
    isNull(o.deletedAt),
  );
  const [row] = await db.select({
    offer: o, company: schema.companies, branch: schema.companyBranches, template: schema.offerTemplates,
    contactName: contact.name, contactTitle: contact.title, preparerName: preparer.name, preparerPhone: preparer.phone,
    tenant: schema.tenants,
  }).from(o)
    .innerJoin(schema.companies, eq(schema.companies.id, o.companyId))
    .innerJoin(schema.tenants, eq(schema.tenants.id, o.tenantId))
    .leftJoin(schema.companyBranches, eq(schema.companyBranches.id, o.branchId))
    .leftJoin(schema.offerTemplates, eq(schema.offerTemplates.id, o.templateId))
    .leftJoin(contact, eq(contact.id, o.contactUserId))
    .leftJoin(preparer, eq(preparer.id, o.preparedBy))
    .where(cond);
  if (!row) return null;
  const items = await db.select().from(schema.offerItems).where(eq(schema.offerItems.offerId, row.offer.id)).orderBy(asc(schema.offerItems.sort));
  const totals = calcOffer({
    items: items.map((i) => ({ quantity: i.quantity, extraPoints: i.extraPoints, unitPrice: Number(i.unitPrice), extraPointPrice: Number(i.extraPointPrice), taxRate: Number(i.taxRate) })),
    discountType: row.offer.discountType as "percent" | "amount", discountValue: Number(row.offer.discountValue), transportCost: Number(row.offer.transportCost),
  });
  return { ...row, items, totals };
}
export type LoadedOffer = NonNullable<Awaited<ReturnType<typeof loadOffer>>>;
