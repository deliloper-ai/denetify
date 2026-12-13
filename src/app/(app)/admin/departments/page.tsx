import type { Metadata } from "next";
import Link from "next/link";
import { requirePerm } from "@/lib/auth/session";
import { Crumbs } from "@/components/ui/page-header";
import { deptPage } from "@/lib/departments";
import { DepartmentList } from "./list";

export const metadata: Metadata = { title: "Departmanlar" };

/** Orijinal /admin/departments — Departman Yönetimi */
export default async function Page() {
  const user = await requirePerm("departments.view");
  const initial = await deptPage(user.tenantId, 0, 25, {});
  return (
    <>
      <Crumbs items={[{ label: "Departmanlar" }]} />
      <div id="alert-container" className="mb-4" />
      <div className="space-y-6">
        <div>
          <div className="bg-surface-0 border border-surface-200 shadow-sm rounded p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
              <div className="mb-4 sm:mb-0">
                <h1 className="text-h2 font-semibold text-text-primary flex items-center"><i className="material-icons mr-2 text-[40px] leading-none" aria-hidden="true">category</i> Departman Yönetimi</h1>
                <p className="text-text-secondary mt-1">Departmanları yönetin ve sorumluları atayın</p>
              </div>
              <div className="w-full sm:w-auto">
                <Link href="/admin/departments/create" className="w-full sm:w-auto inline-flex items-center justify-center px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-lg transition-colors">
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" /></svg> Yeni Departman Ekle
                </Link>
              </div>
            </div>
          </div>
        </div>
        <DepartmentList initial={initial} />
      </div>
    </>
  );
}
