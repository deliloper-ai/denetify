import type { Metadata } from "next";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { Crumbs } from "@/components/ui/page-header";
import { OrigHeader } from "@/components/ui/orig-header";
import { SectorForm } from "../../form";

export const metadata: Metadata = { title: "Sektör Düzenle" };

/** Orijinal /admin/sectors/{id}/edit — oluşturma formuyla aynı düzen */
export default async function Page({ params }: PageProps<"/admin/sectors/[id]/edit">) {
  const user = await requirePerm("sectors.all");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const [s] = await db.select().from(schema.sectors).where(and(eq(schema.sectors.id, id), eq(schema.sectors.tenantId, user.tenantId)));
  if (!s) notFound();
  return (
    <>
      <Crumbs items={[{ label: "Firmalar", href: "/admin/companies", muted: true }, { label: "Sektör", href: "/admin/sectors", muted: true }, { label: "Sektör Düzenle" }]} />
      <div className="space-y-6">
        <OrigHeader title="Sektör Düzenle" description="Sektör bilgilerini güncelleyin" back="/admin/sectors" />
        <div><SectorForm id={s.id} init={{ name: s.name, slug: s.slug, description: s.description ?? "", is_active: s.isActive }} /></div>
      </div>
    </>
  );
}
