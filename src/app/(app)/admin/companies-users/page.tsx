import type { Metadata } from "next";
import Link from "next/link";
import { requirePerm } from "@/lib/auth/session";
import { companyUsersPage } from "@/lib/company-users-list";
import { Crumbs } from "@/components/ui/page-header";
import { CompanyUserList } from "./list";

export const metadata: Metadata = { title: "Firma Yetkilileri" };

const btn = "inline-flex items-center justify-center gap-2 font-medium leading-none select-none transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 h-10 px-4 text-crm rounded";

/** Orijinal /admin/companies-users — "Firma Yetkilileri" (ilk sayfa sunucuda, sonrası istemcide) */
export default async function Page() {
  const user = await requirePerm("companies_users.view");
  const initial = await companyUsersPage(user.tenantId, { start: 0, length: 25 });
  return (
    <>
      <Crumbs items={[{ label: "Firmalar", href: "/admin/companies", muted: true }, { label: "Tüm Yetkililer" }]} />
      <div className="space-y-6">
        <div className="mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-6">
            <div className="flex flex-col sm:flex-row items-start justify-between gap-3 sm:gap-4 min-h-[2.5rem]">
              <div className="flex items-start gap-3 min-w-0">
                <div className="min-w-0">
                  <h1 className="text-h2 font-semibold text-text-primary dark:text-text-primary leading-tight truncate">Firma Yetkilileri</h1>
                  <p className="mt-0.5 text-crm text-text-secondary dark:text-text-secondary">Firma yetkililerini yönetin, roller atayın ve izinleri düzenleyin</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 mt-0.5">
                <Link href="/admin/companies-users/referrals" className={`${btn} bg-surface-100 text-text-primary border border-surface-200 hover:bg-surface-200 hover:text-text-primary active:bg-surface-300 focus-visible:ring-brand-600 dark:bg-surface-50 dark:text-text-primary dark:border-surface-200 dark:hover:bg-surface-100 dark:hover:text-text-primary dark:active:bg-surface-200 hidden sm:inline-flex`}>
                  <span aria-hidden="true" className="material-icons text-lg leading-none">handshake</span><span className="truncate">Referans Raporu</span>
                </Link>
                <Link href="/admin/companies-users/create" className={`${btn} bg-brand-600 text-white border border-brand-700 hover:bg-brand-700 hover:text-white active:bg-brand-800 focus-visible:ring-brand-600 dark:bg-brand-600 dark:text-white dark:border-brand-500 dark:hover:bg-brand-700 dark:hover:text-white hidden sm:inline-flex`}>
                  <span aria-hidden="true" className="material-icons text-lg leading-none">add</span><span className="truncate">Yeni Yetkili</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
        <Link href="/admin/companies-users/create" aria-label="Yeni Yetkili" className="sm:hidden fixed bottom-6 right-6 w-14 h-14 bg-brand-600 hover:bg-brand-700 text-white rounded-full shadow-lg flex items-center justify-center transition-all hover:scale-110 z-50">
          <span className="material-icons text-2xl" aria-hidden="true">add</span>
        </Link>
        <CompanyUserList initial={initial} />
      </div>
    </>
  );
}
