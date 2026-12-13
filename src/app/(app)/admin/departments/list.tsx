"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertDialog } from "@/components/ui/alert-dialog";
import type { DeptFilters, DeptPage, DeptRow } from "@/lib/departments";
import { deleteDepartmentJson, listDepartments } from "./actions";

const BOS: Required<DeptFilters> = { name: "", code: "", manager_name: "", backup_manager_name: "", is_active: "" };
const th = "px-3 sm:px-6 py-3 text-xs font-medium text-text-muted uppercase tracking-wider";
const fin = "column-filter-input w-full min-w-0 px-2 py-1.5 border border-surface-200 rounded-md bg-surface-0 text-xs text-text-primary placeholder:text-text-muted";
const pgBtn = "px-3 py-2 border border-surface-200 rounded-md bg-surface-0 text-text-secondary hover:bg-surface-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm";
const mBtn = "flex items-center justify-center w-10 h-10 border border-surface-200 rounded-md bg-surface-0 text-text-secondary hover:bg-surface-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors";

type Ask = { title: string; text: string; ok: string; cancel: string; run: () => void };

function Kisi({ p, renk }: { p: DeptRow["manager"]; renk: "blue" | "green" }) {
  if (!p) return <span className="text-text-muted italic">Atanmamış</span>;
  const c = renk === "blue" ? "bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400" : "bg-green-100 dark:bg-green-900/40 text-green-600 dark:text-green-400";
  return (
    <div className="flex items-center gap-2">
      <div className={`w-6 h-6 rounded-full ${c} flex items-center justify-center text-[10px] font-bold flex-shrink-0`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {p.avatar ? <img loading="lazy" src={p.avatar} alt="" className="w-full h-full rounded-full object-cover" /> : String(p.name || "").charAt(0)}
      </div>
      <span>{p.name}</span>
    </div>
  );
}

/** Orijinal /admin/departments sayfa betiği */
export function DepartmentList({ initial }: { initial: DeptPage }) {
  const [res, setRes] = useState(initial);
  const [page, setPage] = useState(1);
  const [per, setPer] = useState(25);
  const [f, setF] = useState(BOS);
  const [inputs, setInputs] = useState(BOS);
  const [loading, setLoading] = useState(false);
  const [menu, setMenu] = useState<{ id: number; top: number; left: number } | null>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  const ver = useRef(0), ilk = useRef(true), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const load = async (p: number, n: number, flt: typeof BOS) => {
    const v = ++ver.current;
    setLoading(true);
    try {
      const r = await listDepartments((p - 1) * n, n, flt);
      if (v !== ver.current) return;
      setRes(r);
    } catch { if (v === ver.current) setRes({ data: [], recordsFiltered: 0 }); } finally { if (v === ver.current) setLoading(false); }
  };
  useEffect(() => {
    if (ilk.current) { ilk.current = false; return; }
    queueMicrotask(() => { void load(page, per, f); });
  }, [page, per, f]);
  useEffect(() => {
    const m = sessionStorage.getItem("dept_success");
    if (m) { toast.success(m); sessionStorage.removeItem("dept_success"); }
    const kapat = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest?.(".dropdown-container")) setMenu(null); };
    const kaydir = () => setMenu(null);
    document.addEventListener("click", kapat);
    window.addEventListener("scroll", kaydir, true);
    return () => { document.removeEventListener("click", kapat); window.removeEventListener("scroll", kaydir, true); };
  }, []);

  const filtreYaz = (k: keyof DeptFilters, v: string) => {
    setInputs((o) => ({ ...o, [k]: v }));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { setF((o) => ({ ...o, [k]: v })); setPage(1); }, 300);
  };
  const sifirla = () => { setInputs(BOS); setF({ ...BOS }); setPage(1); };
  const reload = () => void load(page, per, f);

  const total = res.recordsFiltered, totalPages = Math.ceil(total / per);
  const start = total > 0 ? (page - 1) * per + 1 : 0, end = Math.min(page * per, total);
  const maxVisible = 5;
  let sp = Math.max(1, page - Math.floor(maxVisible / 2));
  const ep = Math.min(totalPages, sp + maxVisible - 1);
  if (ep - sp < maxVisible - 1) sp = Math.max(1, ep - maxVisible + 1);
  const sayfalar = Array.from({ length: Math.max(0, ep - sp + 1) }, (_, i) => sp + i);
  const sayfaDugmeleri = sayfalar.map((i) => (
    <button key={i} type="button" onClick={() => setPage(i)} className={`px-3 py-2 border ${i === page ? "bg-blue-600 text-white border-blue-600" : "border-surface-200 bg-surface-0 text-text-secondary hover:bg-surface-100"} rounded-md transition-colors text-sm`}>{i}</button>
  ));

  const sil = (id: number) => {
    const calistir = async (zorla: boolean) => {
      try {
        const r = await deleteDepartmentJson(id, zorla);
        if (r.status === "success") { toast.success("Departman başarıyla silindi"); reload(); }
        else if (r.requires_confirmation && !zorla) setAsk({ title: "Departmana tanımlı personel var", text: r.message, ok: "Evet, sil", cancel: "Hayır", run: () => void calistir(true) });
        else toast.error(r.message || "Silme sırasında hata oluştu");
      } catch { toast.error("Sistem hatası oluştu"); }
    };
    setAsk({ title: "Departmanı Sil", text: "Bu departmanı silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.", ok: "Sil", cancel: "İptal", run: () => void calistir(false) });
  };
  const menuAc = (e: React.MouseEvent<HTMLButtonElement>, id: number) => {
    e.stopPropagation();
    if (menu?.id === id) { setMenu(null); return; }
    const r = e.currentTarget.getBoundingClientRect();
    const h = 90, alt = window.innerHeight - r.bottom < h + 8;
    setMenu({ id, top: alt ? r.top - h - 4 : r.bottom + 4, left: Math.max(8, r.right - 176) });
  };

  return (
    <div>
      <div className="bg-surface-0 border border-surface-200 shadow-sm rounded">
        <div className="px-4 md:px-6 py-4 border-b border-surface-200">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <label className="flex items-center gap-2 text-sm text-text-secondary">
                <span>Göster:</span>
                <select id="per-page" value={per} onChange={(e) => { setPer(parseInt(e.target.value)); setPage(1); }} className="px-3 py-1.5 border border-surface-200 rounded-md bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 text-sm">
                  {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
                <span>kayıt</span>
              </label>
            </div>
            <div>
              <button id="reset-filters" type="button" onClick={sifirla} className="px-3 py-2 border border-surface-200 rounded-md bg-surface-0 text-text-secondary hover:bg-surface-100 transition-colors text-sm">Filtreleri Sıfırla</button>
            </div>
          </div>
        </div>
        <div id="loading-state" className={`${loading ? "" : "hidden "}space-y-4 p-4`}>
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="animate-pulse flex items-center justify-between py-4 border-b border-surface-200 last:border-0">
              <div className="flex-1 space-y-2"><div className="h-5 bg-surface-200 rounded w-1/3" /><div className="h-3 bg-surface-200 rounded w-1/4" /></div>
              <div className="w-1/6 space-y-2"><div className="h-4 bg-surface-200 rounded w-3/4 mx-auto" /></div>
              <div className="w-1/6 space-y-2"><div className="h-4 bg-surface-200 rounded w-1/2 mx-auto" /></div>
              <div className="w-24 flex justify-end gap-2"><div className="h-8 w-8 bg-surface-200 rounded-full" /></div>
            </div>
          ))}
        </div>
        <div className="overflow-x-auto overflow-y-visible">
          <table className="min-w-full divide-y divide-surface-200">
            <thead className="bg-surface-100">
              <tr>
                <th className={`${th} text-left`}>Departman Adı</th>
                <th className={`hidden sm:table-cell ${th} text-left`}>Kod</th>
                <th className={`${th} text-left`}>Sorumlu</th>
                <th className={`hidden sm:table-cell ${th} text-left`}>Sorumlu Yedek</th>
                <th className={`${th} text-center`}>Durum</th>
                <th className={`${th} text-right`}>İşlemler</th>
              </tr>
              <tr className="border-t border-gray-200 dark:border-gray-600 bg-gray-50/40 dark:bg-gray-700/30">
                <th className="px-3 py-2 align-top"><input type="text" data-filter-key="name" placeholder="Departman adı" value={inputs.name} onChange={(e) => filtreYaz("name", e.target.value)} className={fin} /></th>
                <th className="hidden sm:table-cell px-3 py-2 align-top"><input type="text" data-filter-key="code" placeholder="Kod" value={inputs.code} onChange={(e) => filtreYaz("code", e.target.value)} className={fin} /></th>
                <th className="px-3 py-2 align-top"><input type="text" data-filter-key="manager_name" placeholder="Sorumlu" value={inputs.manager_name} onChange={(e) => filtreYaz("manager_name", e.target.value)} className={fin} /></th>
                <th className="hidden sm:table-cell px-3 py-2 align-top"><input type="text" data-filter-key="backup_manager_name" placeholder="Sorumlu yedek" value={inputs.backup_manager_name} onChange={(e) => filtreYaz("backup_manager_name", e.target.value)} className={fin} /></th>
                <th className="px-3 py-2 align-top">
                  <select data-filter-key="is_active" value={inputs.is_active} onChange={(e) => { const v = e.target.value; setInputs((o) => ({ ...o, is_active: v })); setF((o) => ({ ...o, is_active: v })); setPage(1); }} className="column-filter-select block w-full px-2 py-1.5 border border-surface-200 rounded-md bg-surface-0 text-xs text-text-primary">
                    <option value="">Tümü</option><option value="1">Aktif</option><option value="0">Pasif</option>
                  </select>
                </th>
                <th className="px-3 py-2 align-top" />
              </tr>
            </thead>
            <tbody id="departments-table-body" className="bg-white dark:bg-gray-800 divide-y divide-surface-200">
              {res.data.length === 0 && <tr><td colSpan={6} className="px-6 py-12 text-center text-sm text-gray-500 dark:text-text-muted">Departman bulunamadı</td></tr>}
              {res.data.map((d) => (
                <tr key={d.id} className="hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                  <td className="px-3 sm:px-6 py-4 text-sm font-medium text-text-primary">
                    <div className="flex items-center gap-2">
                      <span className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400 flex-shrink-0"><span className="material-icons text-xl" aria-hidden="true">category</span></span>
                      <div>
                        <div className="font-medium">{d.name}</div>
                        {d.description && <div className="text-xs text-gray-500 dark:text-text-muted mt-0.5">{d.description.substring(0, 60)}{d.description.length > 60 ? "..." : ""}</div>}
                      </div>
                    </div>
                  </td>
                  <td className="hidden sm:table-cell px-3 sm:px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-text-muted font-mono">{d.code || "-"}</td>
                  <td className="px-3 sm:px-6 py-4 whitespace-nowrap text-sm text-text-secondary"><Kisi p={d.manager} renk="blue" /></td>
                  <td className="hidden sm:table-cell px-3 sm:px-6 py-4 whitespace-nowrap text-sm text-text-secondary"><Kisi p={d.backup_manager} renk="green" /></td>
                  <td className="px-3 sm:px-6 py-4 whitespace-nowrap text-center">
                    <span className={`px-2.5 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${d.is_active ? "bg-green-100 text-green-800 dark:bg-green-800 dark:text-green-100" : "bg-red-100 text-red-800 dark:bg-red-800 dark:text-red-100"}`}>{d.is_active ? "Aktif" : "Pasif"}</span>
                  </td>
                  <td className="px-3 sm:px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="relative inline-block text-left dropdown-container">
                      <button type="button" onClick={(e) => menuAc(e, d.id)} className="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors dropdown-toggle focus:outline-none focus:ring-2 focus:ring-brand-600" aria-label="İşlemler" aria-haspopup="true">
                        <span className="material-icons text-gray-600 dark:text-gray-300" aria-hidden="true">more_vert</span>
                      </button>
                      <div className={`dropdown-menu ${menu?.id === d.id ? "" : "hidden "}fixed z-[100] mt-1 w-44 rounded-md bg-white dark:bg-gray-800 shadow-lg border border-surface-200`} style={menu?.id === d.id ? { top: menu.top, left: menu.left } : undefined}>
                        <div className="py-1">
                          <a href={`/admin/departments/${d.id}/edit`} className="flex items-center gap-2 w-full px-3 py-1.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors text-left">
                            <span className="material-icons text-base text-blue-600 dark:text-blue-400" aria-hidden="true">edit</span><span>Düzenle</span>
                          </a>
                          <div className="border-t border-surface-200 my-0.5" />
                          <button type="button" onClick={() => { setMenu(null); sil(d.id); }} className="flex items-center gap-2 w-full px-3 py-1.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-gray-700 transition-colors text-left">
                            <span className="material-icons text-base" aria-hidden="true">delete</span><span>Sil</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div id="empty-state" className="hidden px-6 py-12 text-center">
          <span className="material-icons text-5xl text-text-muted" aria-hidden="true">category</span>
          <h3 className="mt-2 text-sm font-medium text-text-primary">Departman bulunamadı</h3>
          <p className="mt-1 text-sm text-gray-500 dark:text-text-muted">Aradığınız kriterlere uygun departman bulunamadı.</p>
        </div>
        <div className="px-4 md:px-6 py-4 border-t border-surface-200">
          <div className="md:hidden space-y-3">
            <div className="text-sm text-center text-text-secondary"><span id="showing-text-mobile">{`${total} kayıttan ${start} - ${end} arası`}</span></div>
            <div className="flex items-center justify-center gap-2">
              <button id="prev-page-mobile" type="button" aria-label="Önceki sayfa" disabled={page === 1} onClick={() => setPage(page - 1)} className={mBtn}><span className="material-icons text-base" aria-hidden="true">chevron_left</span></button>
              <div className="flex items-center gap-1" id="page-numbers-mobile">{sayfaDugmeleri}</div>
              <button id="next-page-mobile" type="button" aria-label="Sonraki sayfa" disabled={page >= totalPages || totalPages === 0} onClick={() => setPage(page + 1)} className={mBtn}><span className="material-icons text-base" aria-hidden="true">chevron_right</span></button>
            </div>
          </div>
          <div className="hidden md:flex items-center justify-between">
            <div className="text-sm text-text-secondary"><span id="showing-text">{`${total} kayıttan ${start} - ${end} arası gösteriliyor`}</span></div>
            <div className="flex items-center gap-2">
              <button id="prev-page" type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className={pgBtn}>Önceki</button>
              <div className="flex items-center gap-1" id="page-numbers">{sayfaDugmeleri}</div>
              <button id="next-page" type="button" disabled={page >= totalPages || totalPages === 0} onClick={() => setPage(page + 1)} className={pgBtn}>Sonraki</button>
            </div>
          </div>
        </div>
      </div>
      <AlertDialog open={!!ask} tone="danger" title={ask?.title ?? ""} text={ask?.text ?? ""} ok={ask?.ok ?? "Sil"} cancel={ask?.cancel ?? "İptal"}
        onOk={() => { const r = ask?.run; setAsk(null); r?.(); }} onCancel={() => setAsk(null)} />
    </div>
  );
}
