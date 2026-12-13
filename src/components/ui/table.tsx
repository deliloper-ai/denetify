import Link from "next/link";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/shell/icon";
import { ListToolbar } from "./list-toolbar";

/**
 * Orijinal DÜZLEM liste düzeni:
 *  [Göster: 25 ............ Filtreleri Sıfırla]   ← ListToolbar (isteğe bağlı)
 *  [BAŞLIK | BAŞLIK ...]  [sütun filtreleri]      ← Table + FilterRow
 *  [N kayıttan a - b arası gösteriliyor  Önceki 1 2 Sonraki] ← Pagination
 * Üçü üst üste bitişik tek kart gibi görünür.
 */
export function Table({ children, toolbar = true, className }: { children: React.ReactNode; toolbar?: boolean; className?: string }) {
  return (
    <div className={cn("dz-list card overflow-hidden", className)}>
      {toolbar && <ListToolbar />}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-[#e2e8f0] text-sm dark:divide-border">{children}</table>
      </div>
    </div>
  );
}

export function Th({ children, className }: { children?: React.ReactNode; className?: string }) {
  return <th className={cn("bg-[#f1f5f9] px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-[#4b5563] dark:bg-surface-2 dark:text-muted", className)}>{children}</th>;
}

export function Td({ children, className }: { children?: React.ReactNode; className?: string }) {
  return <td className={cn("border-b border-[#e2e8f0] px-6 py-4 align-middle dark:border-border", className)}>{children}</td>;
}

export function EmptyRow({ cols, text = "Kayıt bulunamadı", icon }: { cols: number; text?: string; icon?: string }) {
  return (
    <tr>
      <td colSpan={cols} className="px-6 py-12 text-center text-sm text-[#475569] dark:text-muted">
        <Icon name={icon ?? "inbox"} size={40} className="mx-auto mb-2 block text-[#94a3b8]" />{text}
      </td>
    </tr>
  );
}

/** URL tabanlı sayfalama: mevcut sorgu parametrelerini korur */
export function Pagination({ page, pageSize, total, params }: { page: number; pageSize: number; total: number; params: Record<string, string | undefined> }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const href = (p: number) => {
    const sp = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]);
    if (pageSize !== 25) sp.set("per", String(pageSize));
    sp.set("page", String(p));
    return "?" + sp.toString();
  };
  const from = total ? (page - 1) * pageSize + 1 : 0;
  const to = Math.min(page * pageSize, total);
  const nums = [...new Set([1, page - 1, page, page + 1, pages].filter((n) => n >= 1 && n <= pages))].sort((a, b) => a - b);
  const btn = "inline-flex items-center rounded border border-[#c0cad7] bg-white px-3 py-1.5 text-sm text-[#475569] hover:bg-[#f8fafc] dark:border-border dark:bg-surface dark:text-fg";
  return (
    <div className="dz-pager flex flex-wrap items-center justify-between gap-3 border-t border-[#c0cad7] bg-surface px-6 py-4 text-sm dark:border-border">
      <span>{total ? `${total.toLocaleString("tr-TR")} kayıttan ${from} - ${to} arası gösteriliyor` : "0 kayıt"}</span>
      {total > 0 && (
        <div className="flex items-center gap-1">
          <Link aria-disabled={page <= 1} href={href(Math.max(1, page - 1))} className={cn(btn, page <= 1 && "pointer-events-none opacity-50")}>Önceki</Link>
          {nums.map((n, i) => (
            <span key={n} className="flex items-center gap-1">
              {i > 0 && n - nums[i - 1] > 1 && <span className="px-1 text-[#94a3b8]">…</span>}
              <Link href={href(n)} className={cn(btn, n === page && "border-[#2563eb] bg-[#2563eb] text-white hover:bg-[#1d4ed8]")}>{n}</Link>
            </span>
          ))}
          <Link aria-disabled={page >= pages} href={href(Math.min(pages, page + 1))} className={cn(btn, page >= pages && "pointer-events-none opacity-50")}>Sonraki</Link>
        </div>
      )}
    </div>
  );
}

export function StatusBadge({ active, on = "Aktif", off = "Pasif" }: { active: boolean; on?: string; off?: string }) {
  return (
    <span className={cn("badge", active ? "bg-[#dcfce7] text-[#15803d]" : "bg-[#f1f5f9] text-[#475569]")}>
      {active ? on : off}
    </span>
  );
}
