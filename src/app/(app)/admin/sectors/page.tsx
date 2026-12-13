import type { Metadata } from "next";
import { nit } from "@/lib/nitelik";
import { asc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { Crumbs } from "@/components/ui/page-header";
import { OrigHeader } from "@/components/ui/orig-header";
import { SectorList } from "./list";

export const metadata: Metadata = { title: "Tüm Sektörler" };

/** Orijinal /admin/sectors — "Sektör Yönetimi" (tüm kayıtlar sayfada, süzme/sayfalama istemcide) */
export default async function Page() {
  const user = await requirePerm("sectors.all");
  const s = schema.sectors;
  const rows = await db.select({
    id: s.id, name: s.name, slug: s.slug, description: s.description, is_active: s.isActive,
    companies_count: sql<number>`(select count(*)::int from companies c where c.sector_id = ${nit(s.id)} and c.deleted_at is null)`,
  }).from(s).where(eq(s.tenantId, user.tenantId)).orderBy(asc(s.name));
  return (
    <>
      <Crumbs items={[{ label: "Firmalar", href: "/admin/companies", muted: true }, { label: "Sektör" }]} />
      <div className="space-y-6">
        <OrigHeader title="Sektör Yönetimi" description="Sektörleri yönetin ve bilgilerini düzenleyin" action={{ href: "/admin/sectors/create", label: "Yeni Sektör Ekle" }} />
        <div><SectorList initial={rows} /></div>
      </div>
    </>
  );
}
