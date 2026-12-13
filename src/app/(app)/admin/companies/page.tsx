import type { Metadata } from "next";
import Link from "next/link";
import { requirePerm } from "@/lib/auth/session";
import { companiesPage } from "@/lib/companies-list";
import { Crumbs } from "@/components/ui/page-header";
import { CompanyList } from "./list";

export const metadata: Metadata = { title: "Tüm Firmalar" };

/** Orijinal /admin/companies — "Firma Yönetimi" (ilk sayfa sunucuda, sonrası /api/companies) */
export default async function Page() {
  const user = await requirePerm("companies.view");
  const initial = await companiesPage(user.tenantId, new URLSearchParams({ start: "0", length: "25", draw: "1" }));
  return (
    <>
      <Crumbs items={[{ label: "Firmalar" }]} />
      <div className="space-y-6">
        <div>
          <div className="mb-6">
            <div className="flex flex-col sm:flex-row items-start justify-between gap-3 sm:gap-4 min-h-[2.5rem]">
              <div className="flex items-start gap-3 min-w-0">
                <div className="min-w-0">
                  <h1 className="text-h2 font-semibold text-text-primary dark:text-text-primary leading-tight truncate">Firma Yönetimi</h1>
                  <p className="mt-0.5 text-crm text-text-secondary dark:text-text-secondary">Firmaları yönetin ve bilgilerini düzenleyin</p>
                </div>
              </div>
              {user.can("companies.create") && (
                <div className="flex items-center gap-2 shrink-0 mt-0.5">
                  <Link href="/admin/companies/create" className="inline-flex items-center justify-center gap-2 font-medium leading-none select-none transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 h-10 px-4 text-crm rounded bg-brand-600 text-white border border-brand-700 hover:bg-brand-700 hover:text-white active:bg-brand-800 focus-visible:ring-brand-600 dark:bg-brand-600 dark:text-white dark:border-brand-500 dark:hover:bg-brand-700 dark:hover:text-white">
                    <span aria-hidden="true" className="material-icons text-lg leading-none">add</span>
                    <span className="truncate">Yeni Firma Ekle</span>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
        <CompanyList initial={initial} canDelete={user.can("companies.delete")} />
      </div>
    </>
  );
}
