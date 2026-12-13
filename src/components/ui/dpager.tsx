"use client";

import { useRouter } from "next/navigation";

/** Orijinal liste alt sayfalaması: mobil (chevron) + masaüstü (Önceki · numaralar · Sonraki), düğmeler <button> */
export function DPagerClient({ page, pages, total, from, to, hrefs, cls }: { page: number; pages: number; total: number; from: number; to: number; hrefs: Record<number, string>; cls?: string }) {
  const router = useRouter();
  const go = (p: number) => { if (p >= 1 && p <= pages && p !== page) router.push(hrefs[p] ?? `?page=${p}`); };
  const nums = [...new Set([1, page - 1, page, page + 1, pages].filter((n) => n >= 1 && n <= pages))].sort((a, b) => a - b);
  const chev = "flex items-center justify-center w-11 h-11 border border-surface-200 rounded bg-surface-0 text-text-secondary hover:bg-surface-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600";
  const txt = "px-3 py-2 border border-surface-200 rounded bg-surface-0 text-text-secondary hover:bg-surface-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-crm";
  const num = (n: number) => n === page ? "px-3 py-2 border bg-blue-600 text-white border-blue-600 rounded-md transition-colors text-sm" : "px-3 py-2 border border-surface-200 bg-surface-0 text-text-secondary hover:bg-surface-100 rounded-md transition-colors text-sm";
  const numBtns = total === 0 ? null : nums.map((n, i) => (
    <span key={n} className="contents">
      {i > 0 && n - nums[i - 1] > 1 && <span className="px-2 text-text-muted">...</span>}
      <button type="button" onClick={() => go(n)} className={num(n)}>{n}</button>
    </span>
  ));
  // Orijinal: kayıt yoksa "0 kayıt" / "0 kayıt gösteriliyor", sayfa numarası yok
  const shown = total === 0 ? "0 kayıt" : `${total.toLocaleString("tr-TR")} kayıttan ${from} - ${to} arası`;
  return (
    <div className={cls ?? "px-4 md:px-6 py-4 border-t border-surface-200"}>
      <div className="md:hidden space-y-3">
        <div className="text-sm text-center text-text-secondary"><span id="showing-text-mobile">{shown}</span></div>
        <div className="flex items-center justify-center gap-2">
          <button type="button" id="prev-page-mobile" aria-label="Önceki sayfa" disabled={page <= 1} onClick={() => go(page - 1)} className={chev}><span className="material-icons text-base" aria-hidden="true">chevron_left</span></button>
          <div className="flex items-center gap-1" id="page-numbers-mobile">{numBtns}</div>
          <button type="button" id="next-page-mobile" aria-label="Sonraki sayfa" disabled={page >= pages || total === 0} onClick={() => go(page + 1)} className={chev}><span className="material-icons text-base" aria-hidden="true">chevron_right</span></button>
        </div>
      </div>
      <div className="hidden md:flex items-center justify-between">
        <div className="text-sm text-text-secondary"><span id="showing-text">{shown} gösteriliyor</span></div>
        <div className="flex items-center gap-2">
          <button type="button" id="prev-page" disabled={page <= 1} onClick={() => go(page - 1)} className={txt}>Önceki</button>
          <div className="flex items-center gap-1" id="page-numbers">{numBtns}</div>
          <button type="button" id="next-page" disabled={page >= pages || total === 0} onClick={() => go(page + 1)} className={txt}>Sonraki</button>
        </div>
      </div>
    </div>
  );
}
