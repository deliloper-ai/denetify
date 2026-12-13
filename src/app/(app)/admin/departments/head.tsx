import Link from "next/link";

/** Orijinal departman create/edit başlık kartı */
export function DeptHead({ icon, title, children }: { icon: string; title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="bg-surface-0 border border-surface-200 shadow-sm rounded p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
          <div className="mb-4 sm:mb-0">
            <h1 className="text-h2 font-semibold text-text-primary flex items-center"><i className="material-icons mr-2 text-[40px] leading-none" aria-hidden="true">{icon}</i> {title}</h1>
            {children}
          </div>
          <div className="w-full sm:w-auto">
            <Link href="/admin/departments" className="w-full sm:w-auto inline-flex items-center justify-center px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors">
              <span className="material-icons text-base mr-2" aria-hidden="true">arrow_back</span> Geri Dön
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
