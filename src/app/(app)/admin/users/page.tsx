import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, count, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { Crumbs } from "@/components/ui/page-header";
import { staffPage } from "@/lib/staff-list";
import { StaffList } from "./list";

export const metadata: Metadata = { title: "Tüm Personeller" };

const btn = "inline-flex items-center justify-center gap-2 font-medium leading-none select-none transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 h-10 px-4 text-crm rounded";

/** Orijinal /admin/users — Personel Yönetimi */
export default async function Page() {
  const user = await requirePerm("users.view");
  const T = user.tenantId;
  const u = schema.users;
  const [initial, [{ n: active }], roles] = await Promise.all([
    staffPage(T, { start: 0, length: 25 }),
    db.select({ n: count() }).from(u).where(and(eq(u.tenantId, T), eq(u.kind, "staff"), eq(u.isActive, true), isNull(u.deletedAt))),
    db.select({ id: schema.roles.id, name: schema.roles.name }).from(schema.roles).where(eq(schema.roles.tenantId, T)).orderBy(asc(schema.roles.id)),
  ]);
  const limit = user.tenant.userLimit;
  const dolu = active >= limit;
  return (
    <>
      <Crumbs items={[{ label: "Personeller" }]} />
      <div className="space-y-6">
        <div>
          <div className="mb-6">
            <div className="flex flex-col sm:flex-row items-start justify-between gap-3 sm:gap-4 min-h-[2.5rem]">
              <div className="flex items-start gap-3 min-w-0">
                <div className="min-w-0">
                  <h1 className="text-h2 font-semibold text-text-primary dark:text-text-primary leading-tight truncate">Personel Yönetimi</h1>
                  <p className="mt-0.5 text-crm text-text-secondary dark:text-text-secondary">Sistem personellerini yönetin, roller atayın ve izinleri düzenleyin</p>
                  <div className="mt-1.5 flex items-center flex-wrap gap-x-3 gap-y-1 text-caption text-text-muted dark:text-text-muted">
                    <span className={`inline-flex items-center font-medium border whitespace-nowrap text-caption px-2 py-1 gap-1.5 rounded-full ${dolu
                      ? "bg-warning-50 text-warning-700 border-warning-500/30 dark:bg-[var(--color-warning-bg)] dark:text-[var(--color-warning-text)] dark:border-[var(--color-warning-border)]"
                      : "bg-success-50 text-success-700 border-success-500/30 dark:bg-[var(--color-success-bg)] dark:text-[var(--color-success-text)] dark:border-[var(--color-success-border)]"}`}>
                      <span className="material-icons text-[14px] leading-none" aria-hidden="true">{dolu ? "warning" : "check_circle"}</span>
                      <span><strong className="font-semibold">{active}</strong> / {limit} personel</span>
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 mt-0.5">
                <Link href="/admin/users/import/form" className={`${btn} bg-surface-100 text-text-primary border border-surface-200 hover:bg-surface-200 hover:text-text-primary active:bg-surface-300 focus-visible:ring-brand-600 dark:bg-surface-50 dark:text-text-primary dark:border-surface-200 dark:hover:bg-surface-100 dark:hover:text-text-primary dark:active:bg-surface-200 hidden sm:inline-flex`}>
                  <span aria-hidden="true" className="material-icons text-lg leading-none">import_export</span><span className="truncate">İçe/Dışa Aktar</span>
                </Link>
                <Link href="/admin/users/create" className={`${btn} bg-brand-600 text-white border border-brand-700 hover:bg-brand-700 hover:text-white active:bg-brand-800 focus-visible:ring-brand-600 dark:bg-brand-600 dark:text-white dark:border-brand-500 dark:hover:bg-brand-700 dark:hover:text-white hidden sm:inline-flex`}>
                  <span aria-hidden="true" className="material-icons text-lg leading-none">add</span><span className="truncate">Yeni Personel</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
        <Link href="/admin/users/create" aria-label="Yeni Personel" className="sm:hidden fixed bottom-6 right-6 w-14 h-14 bg-brand-600 hover:bg-brand-700 text-white rounded-full shadow-lg flex items-center justify-center transition-all hover:scale-110 z-50">
          <span className="material-icons text-2xl" aria-hidden="true">add</span>
        </Link>
        <StaffList initial={initial} selfId={user.id} roles={roles} />
      </div>
    </>
  );
}
