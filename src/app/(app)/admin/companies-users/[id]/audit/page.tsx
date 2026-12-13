import type { Metadata } from "next";
import Link from "next/link";
import { and, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { Crumbs } from "@/components/ui/page-header";
import { userAuditPage } from "@/lib/user-audit";
import { UserAuditTable } from "@/components/user-audit";
import { companyUserAudit } from "../../actions";

export const metadata: Metadata = { title: "İşlem Geçmişi" };

/** Orijinal /admin/companies-users/{id}/audit */
export default async function Page({ params }: PageProps<"/admin/companies-users/[id]/audit">) {
  const user = await requirePerm("companies_users.audit");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const [u] = await db.select({ name: schema.users.name }).from(schema.users)
    .where(and(eq(schema.users.id, id), eq(schema.users.tenantId, user.tenantId), eq(schema.users.kind, "company"), isNull(schema.users.deletedAt)));
  if (!u) notFound();
  const initial = await userAuditPage(user.tenantId, id, "all", 1);
  return (
    <>
      <Crumbs items={[{ label: "Tüm Yetkililer", href: "/admin/companies-users", muted: true }, { label: u.name, href: `/admin/companies-users/${id}`, muted: true }, { label: "İşlem Geçmişi" }]} />
      <div className="space-y-6">
        <div>
          <div className="bg-surface-0 border border-surface-200 rounded shadow-sm p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h1 className="text-h2 font-semibold text-text-primary flex items-center">
                  <i className="material-icons mr-2 text-[40px] leading-none text-brand-600 dark:text-brand-400" aria-hidden="true">history</i> İşlem Geçmişi
                </h1>
                <p className="text-text-secondary mt-1"><strong>{u.name}</strong> için sistemdeki tüm hesap, yetki ve işlem değişiklikleri</p>
              </div>
              <div className="flex items-center gap-2">
                <Link href={`/admin/companies-users/${id}`} className="inline-flex items-center px-4 py-2 bg-surface-100 hover:bg-surface-200 text-text-secondary rounded transition-colors">
                  <span className="material-icons text-base mr-2" aria-hidden="true">arrow_back</span> Geri Dön
                </Link>
              </div>
            </div>
          </div>
        </div>
        <UserAuditTable initial={initial} load={companyUserAudit.bind(null, id)} />
      </div>
    </>
  );
}
