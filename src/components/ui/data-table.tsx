import Link from "next/link";
import { cn } from "@/lib/utils";
import { DtToolbar } from "./dt-toolbar";
import { DPagerClient } from "./dpager";

/**
 * Orijinal DÜZLEM "yeni" liste kartı (Teklifler, İş Emirleri, Raporlar…):
 * yuvarlak kart · gri araç çubuğu (Göster: [25] kayıt · Filtreyi temizle) · sütun filtreleri · alt sayfalama
 */
export function DTable({ children, pager, filterKeys = [], variant }: {
  children: React.ReactNode; filterKeys?: string[]; variant?: "wo";
  pager: { page: number; pageSize: number; total: number; params: Record<string, string | undefined> };
}) {
  // İş emirleri listesi orijinalde ayrı kart: köşe "rounded", araç çubuğu zeminsiz, tablo "w-full table-auto"
  if (variant === "wo") return (
    <div className="bg-surface-0 border border-surface-200 shadow-sm rounded overflow-hidden">
      <div className="px-4 md:px-6 py-4 border-b border-surface-200"><DtToolbar filterKeys={filterKeys} variant="wo" /></div>
      <div className="overflow-x-auto"><table className="w-full table-auto">{children}</table></div>
      <DPager {...pager} />
    </div>
  );
  return (
    <div className="rounded-xl border border-surface-200 bg-surface-0 shadow-sm">
      <div className="rounded-t-xl border-b border-surface-200 bg-surface-50 px-4 py-3 sm:px-5"><DtToolbar filterKeys={filterKeys} /></div>
      <div className="overflow-x-auto overflow-y-visible">
        <table className="min-w-full divide-y divide-surface-200">{children}</table>
      </div>
      <DPager {...pager} cls="px-4 sm:px-6 py-4 border-t border-surface-200 bg-surface-50 rounded-b-xl" />
    </div>
  );
}

export function DTh({ children, className, sub }: { children?: React.ReactNode; className?: string; sub?: string }) {
  return <th className={cn("whitespace-nowrap px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-text-muted lg:px-6", className)}>{children}{sub && <span className="block text-[10px] font-normal normal-case tracking-normal">{sub}</span>}</th>;
}
export function DFh({ children, className, raw }: { children?: React.ReactNode; className?: string; raw?: boolean }) {
  // raw: varsayılan dolgu yok; sınıflar yalnız className'den (orijinal "px-2 py-2 align-top")
  return <th className={raw ? cn("py-2 align-top", className) : cn("px-3 lg:px-4 py-2 align-top", className)}>{children}</th>;
}
export function DTd({ children, className }: { children?: React.ReactNode; className?: string }) {
  return <td className={cn("px-4 py-3 lg:px-6", className)}>{children}</td>;
}
export const dHead = "bg-surface-50";
export const dFilterRow = "border-t border-surface-200 bg-surface-50";
export const dBody = "divide-y divide-surface-100 bg-surface-0 text-[13px]";
export const dRow = "hover:bg-blue-50/40 dark:hover:bg-gray-700/40 transition-colors";

export function DEmpty({ cols, icon, title, text = "Filtre kriterlerinize uygun kayıt yok." }: { cols: number; icon: string; title: string; text?: string }) {
  return (
    <tr><td colSpan={cols} className="px-6 py-16 text-center">
      <div className="mb-3 inline-flex h-16 w-16 items-center justify-center rounded-full bg-surface-100"><span className="material-icons text-3xl text-text-muted">{icon}</span></div>
      <h3 className="text-sm font-medium text-text-primary">{title}</h3>
      <p className="mt-1 text-xs text-text-muted">{text}</p>
    </td></tr>
  );
}

export function DPager({ page, pageSize, total, params, cls }: { page: number; pageSize: number; total: number; params: Record<string, string | undefined>; cls?: string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const href = (p: number) => {
    const sp = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]);
    if (pageSize !== 25) sp.set("per", String(pageSize));
    sp.set("page", String(p));
    return "?" + sp.toString();
  };
  const from = total ? (page - 1) * pageSize + 1 : 0, to = Math.min(page * pageSize, total);
  const hrefs = Object.fromEntries([1, page - 1, page, page + 1, pages].filter((n) => n >= 1 && n <= pages).map((n) => [n, href(n)]));
  return <DPagerClient page={page} pages={pages} total={total} from={from} to={to} hrefs={hrefs} cls={cls} />;
}
