import type { Metadata } from "next";
import { KirintiAdi } from "@/components/shell/kirinti";
import { and, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { sectorOptions } from "@/lib/queries";
import { Crumbs } from "@/components/ui/page-header";
import { OrigHeader } from "@/components/ui/orig-header";
import { CompanyEditForm } from "./edit-form";

export const metadata: Metadata = { title: "Firma Düzenle" };

/** Orijinal /admin/companies/{id}/edit */
export default async function Page({ params }: PageProps<"/admin/companies/[id]/edit">) {
  const user = await requirePerm("companies.update");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const [c] = await db.select().from(schema.companies)
    .where(and(eq(schema.companies.id, id), eq(schema.companies.tenantId, user.tenantId), isNull(schema.companies.deletedAt)));
  if (!c) notFound();
  let referrer = null;
  if (c.referrerUserId) {
    const [r] = await db.select({ id: schema.users.id, name: schema.users.name, kind: schema.users.kind }).from(schema.users)
      .where(and(eq(schema.users.id, c.referrerUserId), eq(schema.users.tenantId, user.tenantId)));
    if (r) referrer = { id: r.id, name: r.name, is_staff: r.kind === "staff" };
  }
  const num = (v: string | number | null) => (v == null ? null : Number(v));
  return (
    <>
      <Crumbs items={[{ label: "Firmalar", href: "/admin/companies", muted: true }, { label: c.name, href: `/admin/companies/${c.id}`, muted: true }, { label: "Firma Düzenle" }]} />
      <KirintiAdi ad={c.name} />
      <div className="space-y-6">
        <OrigHeader title="Firma Düzenle" description="Firma bilgilerini güncelleyin" back="/admin/companies" />
        <CompanyEditForm sectors={(await sectorOptions(user.tenantId)).map((s) => ({ id: s.value, name: s.label }))} c={{
          id: c.id, name: c.name, city: c.city ?? "", district: c.district ?? "", address: c.address ?? "", lat: num(c.lat), lng: num(c.lng), sector_id: c.sectorId,
          phone: c.phone ?? "", email: c.email ?? "", tax_office: c.taxOffice ?? "", tax_number: c.taxNumber ?? "", invoice_title: c.invoiceTitle ?? "", sgk_registration_no: c.sgkNo ?? "",
          discount_rate: c.discountRate != null ? Number(c.discountRate).toFixed(2) : "0.00", invoice_due_days: String(c.invoiceDueDays ?? 0), has_diff: c.hasDifferentInvoiceAddress,
          invoice_city: c.invoiceCity ?? "", invoice_district: c.invoiceDistrict ?? "", invoice_address: c.invoiceAddress ?? "", is_active: c.isActive, referrer,
        }} />
      </div>
    </>
  );
}
