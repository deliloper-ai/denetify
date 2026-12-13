"use client";

/* Orijinal appealsPage() (Alpine) birebir React karşılığı. */

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Itiraz = { id: number; report_id: number; status: string; reason: string; created_at: string; report?: { report_number?: string | null; work_order?: { company?: { name?: string | null } } }; appellant?: { name?: string | null } };
type Sayfa = { current_page: number; last_page: number; per_page: number; total: number };
type Yanit = { success: boolean; data: Itiraz[]; pagination: Sayfa; counts: Record<string, number> };

const TABS = [
  { key: "open", label: "Açık", icon: "gavel" },
  { key: "accepted", label: "Revize Bekleyen", icon: "pending" },
  { key: "resolved", label: "Çözüldü", icon: "check_circle" },
  { key: "dismissed", label: "Reddedildi", icon: "cancel" },
  { key: "withdrawn", label: "Geri Çekilen", icon: "undo" },
];
export const statusLabel = (s: string) => ({ open: "Açık", accepted: "Revize Bekliyor", resolved: "Çözüldü", dismissed: "Reddedildi", withdrawn: "Müşteri geri çekti" } as Record<string, string>)[s] || s;
export const statusBadge = (s: string) => ({
  open: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  accepted: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
  resolved: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
  dismissed: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
  withdrawn: "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300",
} as Record<string, string>)[s] || "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300";
export const formatDate = (s: string | null | undefined) => (s ? new Date(s).toLocaleString("tr-TR") : "—");

export function AppealsPage({ init }: { init: Yanit }) {
  const [loading, setLoading] = useState(false);
  const [yukHata, setYukHata] = useState(false);
  const [items, setItems] = useState<Itiraz[]>(init.data || []);
  const [status, setStatus] = useState("open");
  const [search, setSearch] = useState("");
  const [perPage, setPerPage] = useState(25);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ company: "", appellant: "", reason: "" });
  const [counts, setCounts] = useState(init.counts);
  const [pagination, setPagination] = useState<Sayfa>(init.pagination);
  const cur = { status, search, perPage, page, filters };
  const zam = useRef<ReturnType<typeof setTimeout>>(undefined);
  const istek = useRef(0);

  async function load(o: Partial<typeof cur> = {}) {
    const s = { ...cur, ...o };
    const no = ++istek.current;
    setLoading(true); setYukHata(false);
    try {
      const params = new URLSearchParams({ status: s.status, per_page: String(s.perPage), page: String(s.page) });
      if (s.search) params.set("search", s.search);
      if (s.filters.company) params.set("company", s.filters.company);
      if (s.filters.appellant) params.set("appellant", s.filters.appellant);
      if (s.filters.reason) params.set("reason", s.filters.reason);
      const res = await fetch(`/api/report-appeals?${params}`, { headers: { Accept: "application/json" } });
      const json: Yanit | null = res.ok ? await res.json() : null;
      if (no !== istek.current) return;
      if (json && json.success) { setItems(json.data || []); if (json.counts) setCounts(json.counts); if (json.pagination) setPagination(json.pagination); }
      else { setItems([]); setYukHata(true); }
    } catch { if (no === istek.current) { setItems([]); setYukHata(true); } }
    finally { if (no === istek.current) setLoading(false); }
  }
  /** @input.debounce.350ms="resetAndLoad()" */
  const gecikmeli = (o: Partial<typeof cur>) => { clearTimeout(zam.current); zam.current = setTimeout(() => { setPage(1); load({ ...o, page: 1 }); }, 350); };
  useEffect(() => () => clearTimeout(zam.current), []);

  const switchTab = (key: string) => { setStatus(key); setPage(1); load({ status: key, page: 1 }); };
  const goToPage = (p: number) => { if (p < 1 || p > pagination.last_page) return; setPage(p); load({ page: p }); };
  const resetFilters = () => { const f = { company: "", appellant: "", reason: "" }; setSearch(""); setFilters(f); setPage(1); load({ search: "", filters: f, page: 1 }); };
  const paginationLabel = () => {
    const t = pagination.total;
    if (!t) return "0 kayıt";
    const start = (pagination.current_page - 1) * pagination.per_page + 1, end = Math.min(start + items.length - 1, t);
    return `${t} kayıttan ${start}-${end} arası`;
  };
  const filtre = (k: keyof typeof filters, v: string) => { const f = { ...filters, [k]: v }; setFilters(f); gecikmeli({ filters: f }); };
  const FINP = "px-2 py-1.5 border border-surface-200 rounded bg-surface-0 text-text-primary focus:ring-1 focus:ring-brand-600";

  return (
    <div className="space-y-4">
      <div className="bg-surface-0 border border-surface-200 shadow-sm rounded p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-h2 font-semibold text-text-primary flex items-center"> <i className="material-icons mr-2 text-[40px] leading-none text-amber-600 dark:text-amber-400">gavel</i> Rapor İtirazları </h1>
            <p className="text-text-secondary mt-1 text-crm">Firma yetkililerinden gelen itirazları inceleyin, kabul veya reddedin.</p>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:flex-none">
              <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); gecikmeli({ search: e.target.value }); }} placeholder="Rapor no / gerekçe ara..." className="w-full sm:w-64 pl-9 pr-3 py-2 text-crm border border-surface-200 rounded bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600" />
              <span className="material-icons absolute left-2 top-1/2 -translate-y-1/2 text-text-muted text-[18px]">search</span>
            </div>
            <button onClick={resetFilters} type="button" className="px-3 py-2 text-crm bg-surface-100 hover:bg-surface-200 text-text-secondary rounded flex items-center gap-1 focus:outline-none focus:ring-2 focus:ring-brand-600"> <span className="material-icons text-[16px]">restart_alt</span> Sıfırla </button>
          </div>
        </div>
      </div>

      <div className="bg-surface-0 border border-surface-200 shadow-sm rounded">
        <div className="border-b border-surface-200 px-4 overflow-x-auto scrollbar-hide" data-kaydirma-ipucu="">
          <nav className="flex gap-1 -mb-px" role="tablist" aria-label="İtiraz durumları">
            {TABS.map((t) => (
              <button key={t.key} onClick={() => switchTab(t.key)} role="tab" aria-selected={status === t.key} className={`${status === t.key ? "border-brand-600 text-brand-600 dark:text-brand-400" : "border-transparent text-text-muted hover:text-text-primary"} px-4 py-3 text-crm font-medium border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 focus:outline-none focus:ring-2 focus:ring-brand-600 focus:ring-offset-2`}>
                <span className="material-icons text-[16px]">{t.icon}</span> <span>{t.label}</span>{" "}
                <span className={`${status === t.key ? "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300" : "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300"} ml-1 inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-full text-[11px] font-semibold transition-colors`}>{counts[t.key] ?? 0}</span>
              </button>
            ))}
          </nav>
        </div>
        <div className="px-4 py-2 border-b border-surface-200 bg-surface-50 grid grid-cols-1 md:grid-cols-3 gap-2 text-caption">
          <input type="text" value={filters.company} onChange={(e) => filtre("company", e.target.value)} placeholder="Firma adı..." className={FINP} />
          <input type="text" value={filters.appellant} onChange={(e) => filtre("appellant", e.target.value)} placeholder="İtiraz eden kişi..." className={FINP} />
          <input type="text" value={filters.reason} onChange={(e) => filtre("reason", e.target.value)} placeholder="Gerekçe (içeriği)..." className={FINP} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-50 text-caption text-text-muted">
              <tr>
                <th className="text-left px-2 sm:px-4 py-2">Rapor</th>
                <th className="text-left px-2 sm:px-4 py-2 hidden sm:table-cell">Firma</th>
                <th className="text-left px-2 sm:px-4 py-2 hidden xl:table-cell">İtiraz Eden</th>
                <th className="text-left px-2 sm:px-4 py-2 hidden xl:table-cell">Gerekçe</th>
                <th className="text-left px-2 sm:px-4 py-2 hidden sm:table-cell">Tarih</th>
                <th className="text-left px-2 sm:px-4 py-2">Durum</th>
                <th />
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-200">
              <tr style={loading ? undefined : { display: "none" }}><td colSpan={7} className="px-4 py-8 text-center"><i className="material-icons animate-spin">autorenew</i></td></tr>
              <tr style={!loading && !yukHata && items.length === 0 ? undefined : { display: "none" }}><td colSpan={7} className="px-4 py-8 text-center text-text-muted">Bu durumda itiraz yok.</td></tr>
              <tr style={!loading && yukHata ? undefined : { display: "none" }} role="alert"><td colSpan={7} className="px-4 py-8 text-center text-red-700 dark:text-red-300">İtirazlar yüklenemedi. <button type="button" className="ml-2 underline font-medium" onClick={() => load()}>Yeniden dene</button></td></tr>
              {items.map((a) => {
                const firma = a.report?.work_order?.company?.name;
                return (
                  <tr key={a.id} className="hover:bg-surface-50">
                    <td className="px-2 sm:px-4 py-2 text-caption">
                      <div className="font-mono whitespace-nowrap">{a.report?.report_number || "#" + a.report_id}</div>
                      <div className="sm:hidden itiraz-firma truncate text-text-muted" title={firma ?? undefined}>{firma || "—"}</div>
                    </td>
                    <td className="px-2 sm:px-4 py-2 text-caption hidden sm:table-cell"><div className="itiraz-firma truncate" title={firma ?? undefined}>{firma || "—"}</div></td>
                    <td className="px-2 sm:px-4 py-2 text-caption hidden xl:table-cell">{a.appellant?.name || "—"}</td>
                    <td className="px-2 sm:px-4 py-2 text-caption hidden xl:table-cell"><div className="itiraz-gerekce truncate" title={a.reason}>{a.reason}</div></td>
                    <td className="px-2 sm:px-4 py-2 text-caption text-text-muted hidden sm:table-cell whitespace-nowrap">{formatDate(a.created_at)}</td>
                    <td className="px-2 sm:px-4 py-2"><span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap ${statusBadge(a.status)}`}>{statusLabel(a.status)}</span></td>
                    <td className="px-2 sm:px-4 py-2 text-right"><Link href={"/admin/report-appeals/" + a.id} className="inline-flex items-center min-h-[44px] px-2 text-brand-600 hover:underline text-caption dark:text-brand-400">İncele</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!loading && pagination.total > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-3 border-t border-surface-200 text-caption text-text-secondary">
            <div><span>{paginationLabel()}</span></div>
            <div className="flex items-center gap-2">
              <select value={perPage} onChange={(e) => { const n = Number(e.target.value); setPerPage(n); setPage(1); load({ perPage: n, page: 1 }); }} className="px-2 py-1 border border-surface-200 rounded bg-surface-0 text-text-primary">
                {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
              <button type="button" aria-label="Önceki sayfa" onClick={() => goToPage(pagination.current_page - 1)} disabled={pagination.current_page <= 1} className="px-2 py-1 border border-surface-200 rounded bg-surface-0 text-text-secondary hover:bg-surface-50 disabled:opacity-50 disabled:cursor-not-allowed"><span className="material-icons text-[14px] align-middle">chevron_left</span></button>
              <span className="px-2">{`${pagination.current_page} / ${pagination.last_page}`}</span>
              <button type="button" aria-label="Sonraki sayfa" onClick={() => goToPage(pagination.current_page + 1)} disabled={pagination.current_page >= pagination.last_page} className="px-2 py-1 border border-surface-200 rounded bg-surface-0 text-text-secondary hover:bg-surface-50 disabled:opacity-50 disabled:cursor-not-allowed"><span className="material-icons text-[14px] align-middle">chevron_right</span></button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
