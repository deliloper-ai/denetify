"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { Aranabilir } from "@/components/ui/aranabilir";
import type { BranchRow } from "@/lib/branches";

type Data = { data: BranchRow[]; recordsTotal: number; recordsFiltered: number };
const inp = "w-full px-3 py-2 border border-surface-200 rounded-md bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600";

function RowMenu({ id, can, onDelete }: { id: number; can: { update: boolean; delete: boolean }; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("click", h);
    return () => document.removeEventListener("click", h);
  }, [open]);
  return (
    <div ref={ref} className="relative z-50">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="İşlemler" aria-haspopup="menu" className="p-2 text-text-muted hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-600 transition-colors">
        <span className="material-icons text-base" aria-hidden="true">more_vert</span>
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-48 bg-surface-0 rounded-md shadow-lg border border-surface-200 z-50">
          <div className="py-1">
            <Link href={`/admin/branches/${id}`} className="flex items-center px-4 py-2 text-sm text-text-secondary hover:bg-gray-100 dark:hover:bg-gray-700"><span className="material-icons text-base mr-2" aria-hidden="true">visibility</span>Görüntüle</Link>
            {can.update && <Link href={`/admin/branches/${id}/edit`} className="flex items-center px-4 py-2 text-sm text-text-secondary hover:bg-gray-100 dark:hover:bg-gray-700"><span className="material-icons text-base mr-2" aria-hidden="true">edit</span>Düzenle</Link>}
            {can.delete && <button type="button" onClick={() => { setOpen(false); onDelete(); }} className="delete-branch w-full flex items-center px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"><span className="material-icons text-base mr-2" aria-hidden="true">delete</span>Sil</button>}
          </div>
        </div>
      )}
    </div>
  );
}

/** Orijinal /admin/branches — üstte süzgeç kartı, kart listesi, sayfalama (GET /api/branches) */
export function BranchList({ companies, can }: { companies: { id: number; name: string }[]; can: { update: boolean; delete: boolean } }) {
  const per = 25;
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(""), [q, setQ] = useState("");
  const [company, setCompany] = useState(""), [status, setStatus] = useState("");
  const [res, setRes] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const [ask, setAsk] = useState<{ id: number; force?: string } | null>(null);
  const ver = useRef(0), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    const v = ++ver.current;
    const qs = new URLSearchParams({ start: String((page - 1) * per), length: String(per), "search[value]": q });
    if (company) qs.append("company_id", company);
    if (status !== "") qs.append("is_active", status);
    queueMicrotask(() => setLoading(true));
    fetch(`/api/branches?${qs}`, { headers: { Accept: "application/json" } })
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then((j) => { if (v === ver.current && j.status === "success") setRes(j.data); })
      .catch(() => toast.error("Şubeler yüklenirken bir hata oluştu."))
      .finally(() => { if (v === ver.current) setLoading(false); });
  }, [page, q, company, status, tick]);

  const sil = async (id: number, zorla: boolean) => {
    try {
      const r = await fetch(`/api/branches/${id}${zorla ? "?force=1" : ""}`, { method: "DELETE", headers: { Accept: "application/json" } });
      const d = await r.json();
      if (r.ok && (d.success || d.status === "success")) { toast.success("Şube başarıyla silindi!"); setTick((t) => t + 1); }
      else if (d.requires_confirmation && !zorla) setAsk({ id, force: d.message });
      else toast.error(d.message || "Şube silinirken bir hata oluştu.");
    } catch { toast.error("Şube silinirken bir hata oluştu."); }
  };

  const filtered = res?.recordsFiltered ?? 0;
  const total = Math.ceil(filtered / per);
  let sp = Math.max(1, page - 2);
  const ep = Math.min(total, sp + 4);
  if (ep - sp < 4) sp = Math.max(1, ep - 4);
  const pages = ep >= sp ? Array.from({ length: ep - sp + 1 }, (_, i) => sp + i) : [];
  const rows = loading ? [] : res?.data ?? [];

  return (
    <>
      <div>
        <div className="bg-surface-0 shadow rounded-lg p-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label htmlFor="search" className="block text-sm font-medium text-text-secondary mb-1">Ara</label>
              <input autoComplete="off" type="text" id="search" placeholder="Şube adı, telefon veya adres..." value={search} className={inp}
                onChange={(e) => { const x = e.target.value; setSearch(x); clearTimeout(timer.current); timer.current = setTimeout(() => { setPage(1); setQ(x); }, 1000); }} />
            </div>
            <div>
              <label htmlFor="company-filter" className="block text-sm font-medium text-text-secondary mb-1" id="dz-ars-etiket-1">Firma</label>
              <Aranabilir id="company-filter" labelId="dz-ars-etiket-1" placeholder="Tüm Firmalar" value={company} onChange={(x) => { setCompany(x); setPage(1); }}
                options={[{ value: "", label: "Tüm Firmalar" }, ...companies.map((c) => ({ value: String(c.id), label: c.name }))]} />
            </div>
            <div>
              <label htmlFor="status-filter" className="block text-sm font-medium text-text-secondary mb-1">Durum</label>
              <select id="status-filter" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className={inp}>
                <option value="">Tümü</option><option value="1">Aktif</option><option value="0">Pasif</option>
              </select>
            </div>
            <div className="flex items-end">
              <button type="button" id="reset-filters" onClick={() => { setSearch(""); setQ(""); setCompany(""); setStatus(""); setPage(1); setTick((t) => t + 1); }} className="w-full inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded text-crm font-medium bg-surface-100 text-text-secondary border border-surface-200 hover:bg-surface-200 transition-colors">
                <span className="material-icons text-base" aria-hidden="true">refresh</span> Sıfırla
              </button>
            </div>
          </div>
        </div>
      </div>
      <div>
        <div className="bg-surface-0 shadow rounded-lg overflow-hidden">
          <div className={loading ? "px-6 py-12 text-center" : "px-6 py-12 text-center hidden"}>
            <svg className="animate-spin h-8 w-8 text-blue-600 dark:text-blue-400 mx-auto" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" /></svg>
            <p className="mt-2 text-sm text-text-muted">Yükleniyor...</p>
          </div>
          <div id="branches-container" className="divide-y divide-surface-200">
            {rows.map((br) => (
              <div key={br.id} className="p-6 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="material-icons text-purple-600 dark:text-purple-400 text-2xl" aria-hidden="true">store</span>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-lg font-semibold text-text-primary truncate">{br.name}</h3>
                        <div className="flex flex-wrap gap-2 mt-1">
                          {br.company && <span className="text-xs text-text-muted flex items-center"><span className="material-icons text-xs mr-1" aria-hidden="true">business</span>{br.company.name}</span>}
                          {br.phone && <span className="text-xs text-text-muted flex items-center"><span className="material-icons text-xs mr-1" aria-hidden="true">phone</span>{br.phone}</span>}
                        </div>
                      </div>
                    </div>
                    {br.address && <p className="text-sm text-gray-600 dark:text-text-muted mt-2 line-clamp-1">{br.address}</p>}
                    <div className="flex flex-wrap gap-2 mt-3">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200"><span className="material-icons text-xs mr-1" aria-hidden="true">people</span>{br.users_count || 0} Kullanıcı</span>
                      {br.is_active
                        ? <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">Aktif</span>
                        : <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">Pasif</span>}
                    </div>
                  </div>
                  <RowMenu id={br.id} can={can} onDelete={() => setAsk({ id: br.id })} />
                </div>
              </div>
            ))}
          </div>
          <div className={!loading && rows.length === 0 ? "px-6 py-12 text-center" : "px-6 py-12 text-center hidden"}>
            <svg className="mx-auto h-12 w-12 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
            <h3 className="mt-2 text-sm font-medium text-text-primary">Şube bulunamadı</h3>
            <p className="mt-1 text-sm text-text-muted">Arama kriterlerinize uygun şube bulunamadı.</p>
          </div>
          <div className="px-4 md:px-6 py-4 border-t border-surface-200">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="text-sm text-text-secondary"><span id="showing-text">{`${filtered} kayıttan ${(page - 1) * per + 1} - ${Math.min(page * per, filtered)} arası gösteriliyor`}</span></div>
              <nav className="flex items-center gap-2" aria-label="Sayfalama">
                <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className="px-3 py-1.5 text-sm border border-surface-200 rounded-md bg-surface-0 text-text-secondary hover:bg-surface-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">Önceki</button>
                <div className="flex items-center gap-1">
                  {pages.map((p) => <button key={p} type="button" aria-label={`Sayfa ${p}`} aria-current={p === page ? "page" : undefined} onClick={() => setPage(p)} className={`page-btn w-8 h-8 text-sm border ${p === page ? "border-brand-600 bg-brand-600 text-white" : "border-surface-200 bg-surface-0 text-text-secondary hover:bg-surface-100"} rounded-md transition-colors`}>{p}</button>)}
                </div>
                <button type="button" disabled={page >= total} onClick={() => setPage(page + 1)} className="px-3 py-1.5 text-sm border border-surface-200 rounded-md bg-surface-0 text-text-secondary hover:bg-surface-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">Sonraki</button>
              </nav>
            </div>
          </div>
        </div>
      </div>
      <AlertDialog open={!!ask} tone="danger" title={ask?.force ? "Şubeye bağlı kullanıcı var" : "Onaylıyor musunuz?"} text={ask?.force ?? "Bu şubeyi silmek istediğinizden emin misiniz?"}
        ok="Onayla" cancel="İptal" onOk={() => { const a = ask!; setAsk(null); sil(a.id, !!a.force); }} onCancel={() => setAsk(null)} />
    </>
  );
}
