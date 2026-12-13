import type { Metadata } from "next";
import Link from "next/link";
import { requirePerm } from "@/lib/auth/session";
import { Crumbs } from "@/components/ui/page-header";
import { StaffImport } from "./import";
import { staffImport } from "../../actions";

export const metadata: Metadata = { title: "Personel İçe Aktar" };

/** Orijinal /admin/users/import/form — userImportExport() */
export default async function Page() {
  await requirePerm("users.import");
  return (
    <>
      <Crumbs items={[{ label: "Personeller", href: "/admin/users", muted: true }, { label: "İçe / Dışa Aktar" }]} />
      <div id="alert-container" className="mb-4" />
      <div className="space-y-4">
        <div className="bg-surface-0 border border-surface-200 rounded shadow-sm p-6">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h1 className="text-h2 font-semibold text-text-primary flex items-center"><i className="material-icons mr-2 text-[36px] leading-none text-brand-600 dark:text-brand-400" aria-hidden="true">upload_file</i> Personel İçe Aktar</h1>
              <p className="text-text-muted text-crm mt-1">Excel ile toplu personel oluşturma</p>
            </div>
            <Link href="/admin/users" className="text-crm text-text-secondary hover:underline">← Personel Listesi</Link>
          </div>
        </div>
        <StaffImport submit={staffImport} />
      </div>
    </>
  );
}
