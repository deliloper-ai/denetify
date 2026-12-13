"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { AlertDialog } from "@/components/ui/alert-dialog";
import type { CompanyRow } from "@/lib/companies-list";

type Resp = { status: string; data: { data: CompanyRow[]; recordsTotal: number; recordsFiltered: number } };
type Filters = { name: string; city: string; district: string; users_count: string; status: string };
const EMPTY: Filters = { name: "", city: "", district: "", users_count: "", status: "" };
const th = "px-6 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider";
const fIn = "column-filter-input w-full min-w-0 px-2 py-1.5 border border-surface-200 rounded-md bg-surface-0 text-xs text-text-primary placeholder:text-text-muted focus:ring-2 focus:ring-brand-600 focus:border-brand-600";
const mIn = "column-filter-input w-full px-3 py-2 text-sm border border-surface-200 rounded-md bg-surface-0 text-text-primary placeholder:text-text-muted focus:ring-2 focus:ring-brand-600";
const item = "flex items-center gap-2 px-3 py-2 text-sm text-gray-700 dark:text-gray-200 transition-colors";
const chip = (on: boolean, small = false) => on
  ? <span className={`inline-flex items-center ${small ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-xs"} rounded-full font-medium bg-success-50 text-success-700`}>Aktif</span>
  : <span className={`inline-flex items-center ${small ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-xs"} rounded-full font-medium bg-danger-50 text-danger-700`}>Pasif</span>;

function Skeleton() {
  return <>{Array.from({ length: 10 }, (_, i) => (
    <tr key={i} className="animate-pulse border-b border-surface-200">
      <td className="px-6 py-4"><div className="flex items-center"><div className="h-10 w-10 rounded-lg bg-gray-200 dark:bg-gray-700 mr-3" /><div><div className="h-4 w-32 bg-gray-200 dark:bg-gray-700 rounded mb-2" /><div className="h-3 w-48 bg-gray-200 dark:bg-gray-700 rounded" /></div></div></td>
      <td className="px-6 py-4"><div className="h-4 w-24 bg-gray-200 dark:bg-gray-700 rounded" /></td><td className="px-6 py-4"><div className="h-4 w-24 bg-gray-200 dark:bg-gray-700 rounded" /></td>
      <td className="px-6 py-4"><div className="h-6 w-10 bg-gray-200 dark:bg-gray-700 rounded-full" /></td><td className="px-6 py-4"><div className="h-6 w-16 bg-gray-200 dark:bg-gray-700 rounded-full" /></td>
      <td className="px-6 py-4"><div className="h-8 w-8 bg-gray-200 dark:bg-gray-700 rounded-full ml-auto" /></td>
    </tr>
  ))}</>;
}

function Menu({ id, onDelete, canDelete }: { id: number; onDelete: () => void; canDelete: boolean }) {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null), menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!pos) return;
    const close = (e: Event) => { if (!menu.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setPos(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setPos(null); };
    const scroll = () => setPos(null);
    document.addEventListener("click", close); document.addEventListener("keydown", esc); window.addEventListener("scroll", scroll, true);
    return () => { document.removeEventListener("click", close); document.removeEventListener("keydown", esc); window.removeEventListener("scroll", scroll, true); };
  }, [pos]);
  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (pos) { setPos(null); return; }
    const r = btn.current!.getBoundingClientRect(), h = 260;
    setPos({ left: Math.max(8, r.right - 192), top: r.bottom + h > window.innerHeight ? Math.max(8, r.top - h) : r.bottom + 4 });
  };
  return (
    <div className="relative dropdown-container inline-block">
      <button ref={btn} type="button" aria-label="İşlemler" aria-haspopup="menu" onClick={toggle} className="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-gray-100 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-brand-600 transition-colors">
        <span aria-hidden="true" className="material-icons text-text-secondary">more_vert</span>
      </button>
      {pos && createPortal(
        <div ref={menu} role="menu" aria-label="İşlemler" style={pos} className="dropdown-menu fixed z-[9999] w-48 rounded-md bg-surface-0 shadow-xl border border-surface-200">
          <div className="py-1">
            <Link href={`/admin/companies/${id}`} className={`${item} hover:bg-blue-50 dark:hover:bg-gray-700`}><span aria-hidden="true" className="material-icons text-base text-brand-600 dark:text-blue-400">visibility</span><span>Görüntüle</span></Link>
            <Link href={`/admin/companies/${id}/edit`} className={`${item} hover:bg-blue-50 dark:hover:bg-gray-700`}><span aria-hidden="true" className="material-icons text-base text-indigo-600 dark:text-indigo-400">edit</span><span>Düzenle</span></Link>
            <div className="border-t border-surface-200 my-1" />
            <Link href={`/admin/branches/create?company_id=${id}`} className={`${item} hover:bg-green-50 dark:hover:bg-gray-700`}><span aria-hidden="true" className="material-icons text-base text-green-600 dark:text-green-400">store</span><span>Şube Ekle</span></Link>
            <Link href={`/admin/companies/${id}?active_tab=files`} className={`${item} hover:bg-orange-50 dark:hover:bg-gray-700`}><span aria-hidden="true" className="material-icons text-base text-orange-600 dark:text-orange-400">upload_file</span><span>Dosya Yükle</span></Link>
            <Link href={`/admin/companies-users/create?company_id=${id}`} className={`${item} hover:bg-blue-50 dark:hover:bg-gray-700`}><span aria-hidden="true" className="material-icons text-base text-brand-600 dark:text-blue-400">person_add</span><span>Yetkili Ekle</span></Link>
            {canDelete && <>
              <div className="border-t border-surface-200 my-1" />
              <button type="button" onClick={() => { setPos(null); onDelete(); }} className="delete-company w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-gray-700 transition-colors text-left"><span aria-hidden="true" className="material-icons text-base">delete</span><span>Sil</span></button>
            </>}
          </div>
        </div>, document.body)}
    </div>
  );
}

export function CompanyList({ initial, canDelete }: { initial: Resp; canDelete: boolean }) {
  const [page, setPage] = useState(1);
  const [per, setPer] = useState(25);
  const [f, setF] = useState<Filters>(EMPTY);
  const [applied, setApplied] = useState<Filters>(EMPTY);
  const [res, setRes] = useState<Resp["data"]>(initial.data);
  const [loading, setLoading] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [del, setDel] = useState<number | null>(null);
  const [tick, setTick] = useState(0);
  const first = useRef(true), ver = useRef(0);
  const [cred, setCred] = useState<{ email: string; pass: string } | null>(null);

  // Orijinal: oluşturma sonrası sessionStorage mesajı / yeni yetkili giriş bilgileri (confirmSuccess)
  useEffect(() => {
    const msg = sessionStorage.getItem("company_action_message");
    if (msg) { toast.success(msg); sessionStorage.removeItem("company_action_message"); }
    const email = sessionStorage.getItem("new_user_email"), pass = sessionStorage.getItem("new_user_password");
    if (email && pass) { queueMicrotask(() => setCred({ email, pass })); sessionStorage.removeItem("new_user_email"); sessionStorage.removeItem("new_user_password"); }
  }, []);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const v = ++ver.current;
    const qs = new URLSearchParams({ start: String((page - 1) * per), length: String(per), draw: "1" });
    Object.entries(applied).forEach(([k, val]) => { if (val !== "") qs.append(k, val); });
    queueMicrotask(() => setLoading(true));
    fetch(`/api/companies?${qs}`, { headers: { Accept: "application/json" } })
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then((j: Resp) => { if (v === ver.current && j.status === "success") setRes(j.data); })
      .catch(() => toast.error("Firmalar yüklenirken bir hata oluştu."))
      .finally(() => { if (v === ver.current) setLoading(false); });
  }, [page, per, applied, tick]);

  // Orijinal: sütun süzgeçleri 400 ms gecikmeli, durum seçimi anında
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const setInput = (k: keyof Filters, val: string) => {
    setF((o) => ({ ...o, [k]: val }));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { setApplied((o) => ({ ...o, [k]: val.trim() })); setPage(1); }, 400);
  };
  const setSelect = (k: keyof Filters, val: string) => { setF((o) => ({ ...o, [k]: val })); setApplied((o) => ({ ...o, [k]: val })); setPage(1); };
  const reset = () => { setF(EMPTY); setApplied(EMPTY); setPer(25); setPage(1); setTick((t) => t + 1); };
  const doDelete = async () => {
    const id = del; setDel(null);
    try {
      const r = await fetch(`/api/companies/${id}`, { method: "DELETE", headers: { Accept: "application/json" } });
      const j = await r.json();
      if (r.ok && j.success) { toast.success("Firma başarıyla silindi!"); setTick((t) => t + 1); }
      else toast.error(j.message || "Firma silinirken bir hata oluştu.");
    } catch { toast.error("Firma silinirken bir hata oluştu."); }
  };

  const total = Math.ceil(res.recordsFiltered / per);
  const start = (page - 1) * per + 1, end = Math.min(page * per, res.recordsFiltered);
  let sp = Math.max(1, page - 2);
  const ep = Math.min(total, sp + 4);
  if (ep - sp < 4) sp = Math.max(1, ep - 4);
  const pages = ep >= sp ? Array.from({ length: ep - sp + 1 }, (_, i) => sp + i) : [];

  return (
    <div>
      <div className="bg-surface-0 shadow rounded-lg dz-adm-ov-visible">
        <div className="px-4 md:px-6 py-4 border-b border-surface-200">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <label className="flex items-center gap-2 text-sm text-text-secondary">
              <span className="hidden sm:inline">Göster:</span>
              <select id="per-page" aria-label="Sayfa başına kayıt" value={per} onChange={(e) => { setPer(Number(e.target.value)); setPage(1); }} className="px-3 py-1.5 border border-surface-200 rounded-md bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600 text-sm">
                {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
              <span className="hidden sm:inline">kayıt</span>
            </label>
            <button type="button" id="reset-filters" onClick={reset} className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded text-crm font-medium bg-surface-100 text-text-secondary border border-surface-200 hover:bg-surface-200 transition-colors"><span aria-hidden="true" className="material-icons text-base">refresh</span> Filtreleri Sıfırla</button>
          </div>
        </div>
        <div className="lg:hidden border-b border-surface-200">
          <button type="button" aria-expanded={mobile} onClick={() => setMobile(!mobile)} className="w-full min-h-[44px] flex items-center justify-between px-4 py-3 text-sm font-medium text-text-secondary focus:outline-none focus:ring-2 focus:ring-inset focus:ring-brand-600">
            <span className="flex items-center gap-2"><span aria-hidden="true" className="material-icons text-[18px]">filter_list</span> Filtrele</span>
            <span aria-hidden="true" className={`material-icons text-[20px] transition-transform${mobile ? " rotate-180" : ""}`}>expand_more</span>
          </button>
          <div className={`${mobile ? "" : "hidden "}px-4 pb-4 grid grid-cols-1 gap-3`}>
            <input type="text" placeholder="Firma adı" aria-label="Firma adı süz" autoComplete="off" value={f.name} onChange={(e) => setInput("name", e.target.value)} className={mIn} />
            <div className="grid grid-cols-2 gap-2">
              <input type="text" placeholder="İl" aria-label="İl süz" autoComplete="off" value={f.city} onChange={(e) => setInput("city", e.target.value)} className={mIn} />
              <input type="text" placeholder="İlçe" aria-label="İlçe süz" autoComplete="off" value={f.district} onChange={(e) => setInput("district", e.target.value)} className={mIn} />
            </div>
            <input type="number" inputMode="numeric" min={0} placeholder="Kullanıcı sayısı" aria-label="Kullanıcı sayısı süz" autoComplete="off" value={f.users_count} onChange={(e) => setInput("users_count", e.target.value)} className={mIn} />
            <select aria-label="Duruma göre süz" value={f.status} onChange={(e) => setSelect("status", e.target.value)} className="column-filter-select w-full px-3 py-2 text-sm border border-surface-200 rounded-md bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600">
              <option value="">Durum: Tümü</option><option value="1">Aktif</option><option value="0">Pasif</option>
            </select>
          </div>
        </div>
        <div className="overflow-x-auto dz-adm-ovy-visible">
          <table className="min-w-full divide-y divide-surface-200">
            <thead className="bg-surface-100">
              <tr>
                <th scope="col" className={th}>Firma Adı</th>
                <th scope="col" className={`hidden lg:table-cell ${th}`}>İl</th><th scope="col" className={`hidden lg:table-cell ${th}`}>İlçe</th><th scope="col" className={`hidden lg:table-cell ${th}`}>Kullanıcı</th>
                <th scope="col" className={`hidden sm:table-cell ${th}`}>Durum</th>
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-text-muted uppercase tracking-wider">İşlemler</th>
              </tr>
              <tr className="hidden lg:table-row border-t border-surface-200 bg-surface-50/40">
                <th className="px-3 py-2 align-top"><input type="text" placeholder="Firma adı" aria-label="Firma adı süz" autoComplete="off" value={f.name} onChange={(e) => setInput("name", e.target.value)} className={fIn} /></th>
                <th className="px-3 py-2 align-top"><input type="text" placeholder="İl" aria-label="İl süz" autoComplete="off" value={f.city} onChange={(e) => setInput("city", e.target.value)} className={fIn} /></th>
                <th className="px-3 py-2 align-top"><input type="text" placeholder="İlçe" aria-label="İlçe süz" autoComplete="off" value={f.district} onChange={(e) => setInput("district", e.target.value)} className={fIn} /></th>
                <th className="px-3 py-2 align-top"><input type="number" inputMode="numeric" min={0} placeholder="Kullanıcı" aria-label="Kullanıcı sayısı süz" autoComplete="off" value={f.users_count} onChange={(e) => setInput("users_count", e.target.value)} className={fIn} /></th>
                <th className="px-3 py-2 align-top">
                  <select aria-label="Duruma göre süz" value={f.status} onChange={(e) => setSelect("status", e.target.value)} className="column-filter-select block w-full max-w-[145px] px-2 py-1.5 border border-surface-200 rounded-md bg-surface-0 text-[11px] leading-tight text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600">
                    <option value="">Tümü</option><option value="1">Aktif</option><option value="0">Pasif</option>
                  </select>
                </th>
                <th className="px-3 py-2 align-top" />
              </tr>
            </thead>
            <tbody id="companies-container" className="bg-surface-0 divide-y divide-surface-200 relative">
              {loading ? <Skeleton /> : res.data.map((c) => (
                <tr key={c.id} className="hover:bg-surface-100 transition-colors relative">
                  <td className="px-3 sm:px-6 py-4 max-w-0 w-full">
                    <div className="flex items-center min-w-0">
                      <span aria-hidden="true" className="material-icons text-brand-600 dark:text-brand-400 text-2xl mr-3">business</span>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-text-primary truncate">{c.name}</div>
                        {c.email && <div className="text-xs text-text-muted truncate">{c.email}</div>}
                        <div className="lg:hidden mt-1 space-y-0.5 text-[11px] text-text-secondary">
                          <div className="truncate">{[c.city, c.district].filter(Boolean).join(" / ") || "-"}</div>
                          <div>{c.users_count || 0} kullanıcı</div>
                          <div className="sm:hidden pt-0.5">{chip(c.is_active, true)}</div>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="hidden lg:table-cell px-6 py-4 whitespace-nowrap"><div className="text-sm text-text-primary">{c.city || "-"}</div></td>
                  <td className="hidden lg:table-cell px-6 py-4 whitespace-nowrap"><div className="text-sm text-text-primary">{c.district || "-"}</div></td>
                  <td className="hidden lg:table-cell px-6 py-4 whitespace-nowrap"><span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-brand-50 dark:bg-brand-900/30 text-brand-700 dark:text-brand-200">{c.users_count || 0}</span></td>
                  <td className="hidden sm:table-cell px-6 py-4 whitespace-nowrap">{chip(c.is_active)}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium"><Menu id={c.id} canDelete={canDelete} onDelete={() => setDel(c.id)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div role="status" className={!loading && res.data.length === 0 ? "px-6 py-12 text-center" : "hidden"}>
          <svg aria-hidden="true" className="mx-auto h-12 w-12 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
          <h3 className="mt-2 text-sm font-medium text-text-primary">Firma bulunamadı</h3>
          <p className="mt-1 text-sm text-text-muted">Arama kriterlerinize uygun firma bulunamadı.</p>
        </div>
        <div className="px-4 md:px-6 py-4 border-t border-surface-200">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="text-sm text-text-secondary"><span id="showing-text" role="status">{res.recordsFiltered > 0 ? `${res.recordsFiltered} kayıttan ${start} - ${end} arası gösteriliyor` : "0 kayıt gösteriliyor"}</span></div>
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
      <AlertDialog open={!!cred} tone="success" title="Yetkili Kullanıcı Oluşturuldu" ok="Tamam" cancel="Kapat" onOk={() => setCred(null)} onCancel={() => setCred(null)}
        text={<span className="whitespace-pre-line">{cred ? `Email: ${cred.email}\nŞifre: ${cred.pass}\n\nLütfen bu bilgileri güvenli bir yere kaydediniz.` : ""}</span>} />
      <AlertDialog open={del !== null} tone="danger" title="Bu firmayı silmek istediğinize emin misiniz?" text="Bu işlem geri alınamaz ve firmaya bağlı tüm veriler silinecektir." ok="Sil" cancel="İptal" onOk={doDelete} onCancel={() => setDel(null)} />
    </div>
  );
}
