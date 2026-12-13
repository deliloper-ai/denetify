import Link from "next/link";

/** Orijinal <x-page-header>: başlık + açıklama + sağda birincil buton */
export function OrigHeader({ title, description, action, back }: { title: string; description?: string; action?: { href: string; label: string; icon?: string } | false; back?: string }) {
  return (
    <div>
      <div className="mb-6">
        <div className="flex flex-col sm:flex-row items-start justify-between gap-3 sm:gap-4 min-h-[2.5rem]">
          <div className="flex items-start gap-3 min-w-0">
            <div className="min-w-0">
              <h1 className="text-h2 font-semibold text-text-primary dark:text-text-primary leading-tight truncate">{title}</h1>
              {description && <p className="mt-0.5 text-crm text-text-secondary dark:text-text-secondary">{description}</p>}
            </div>
          </div>
          {(back || action) && (
            <div className="flex items-center gap-2 shrink-0 mt-0.5">
              {back && <Link href={back} className="inline-flex items-center justify-center gap-2 font-medium leading-none select-none transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 h-10 px-4 text-crm rounded bg-surface-100 text-text-primary border border-surface-200 hover:bg-surface-200 hover:text-text-primary active:bg-surface-300 focus-visible:ring-brand-600 dark:bg-surface-50 dark:text-text-primary dark:border-surface-200 dark:hover:bg-surface-100 dark:hover:text-text-primary dark:active:bg-surface-200">
                <span aria-hidden="true" className="material-icons text-lg leading-none">arrow_back</span>
                <span className="truncate">Geri Dön</span>
              </Link>}
              {action && <Link href={action.href} className="inline-flex items-center justify-center gap-2 font-medium leading-none select-none transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 h-10 px-4 text-crm rounded bg-brand-600 text-white border border-brand-700 hover:bg-brand-700 hover:text-white active:bg-brand-800 focus-visible:ring-brand-600 dark:bg-brand-600 dark:text-white dark:border-brand-500 dark:hover:bg-brand-700 dark:hover:text-white">
                <span aria-hidden="true" className="material-icons text-lg leading-none">{action.icon ?? "add"}</span>
                <span className="truncate">{action.label}</span>
              </Link>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
