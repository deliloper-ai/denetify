import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { loadBranch } from "@/lib/branches";
import { Crumbs } from "@/components/ui/page-header";
import { OrigHeader } from "@/components/ui/orig-header";

export const metadata: Metadata = { title: "Şube Detayı" };

export default async function Page({ params }: PageProps<"/admin/branches/[id]">) {
  const user = await requirePerm("branches.view");
  const b = await loadBranch(user.tenantId, Number((await params).id));
  if (!b) notFound();
  const [c] = await db.select({ name: schema.companies.name }).from(schema.companies).where(eq(schema.companies.id, b.companyId));
  const rows: [string, string | null][] = [["Firma", c?.name ?? null], ["Şube Kodu", b.code], ["SGK Sicil No", b.sgkNo], ["Telefon", b.phone], ["E-posta", b.email], ["Posta Kodu", b.postalCode], ["Şehir", b.city], ["İlçe", b.district], ["Adres", b.address]];
  return (
    <>
      <Crumbs items={[{ label: "Şubeler", href: "/admin/branches" }, { label: b.name }]} />
      <div className="space-y-6">
        <OrigHeader title={b.name} description="Şube bilgileri" action={user.can("branches.update") && { href: `/admin/branches/${b.id}/edit`, label: "Düzenle", icon: "edit" }} />
        <div className="bg-surface-0 shadow rounded-lg p-4 sm:p-6">
          <dl className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {rows.map(([k, v]) => <div key={k}><dt className="text-sm font-medium text-text-secondary">{k}</dt><dd className="mt-1 text-sm text-text-primary">{v || "-"}</dd></div>)}
            <div><dt className="text-sm font-medium text-text-secondary">Durum</dt><dd className="mt-1">{b.isActive ? <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">Aktif</span> : <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">Pasif</span>}</dd></div>
          </dl>
        </div>
      </div>
    </>
  );
}
