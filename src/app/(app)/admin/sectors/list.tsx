"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { deleteSector } from "./actions";

type Sector = { id: number; name: string; slug: string; description: string | null; is_active: boolean; companies_count: number };
type Filters = { name: string; slug: string; description: string; companies_count: string; status: string };
const EMPTY: Filters = { name: "", slug: "", description: "", companies_count: "", status: "" };
const th = "px-6 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider";
const fIn = "column-filter-input w-full min-w-0 px-2 py-1.5 border border-surface-200 rounded-md bg-surface-0 text-xs text-text-primary placeholder:text-text-muted focus:ring-2 focus:ring-brand-600 focus:border-brand-600";
const mIn = "column-filter-input w-full px-3 py-2 text-sm border border-surface-200 rounded-md bg-surface-0 text-text-primary placeholder:text-text-muted focus:ring-2 focus:ring-brand-600";
const low = (v: string | null | undefined) => String(v || "").toLocaleLowerCase("tr-TR");

/** Orijinal toggleSectorDropdown + duzlemMenuKonumla: sabit konumlu, kaydırınca kapanan menü */
function Menu({ id, onDelete }: { id: number; onDelete: () => void }) {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null), menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!pos) return;
    const close = (e: Event) => { if (!(e.target as Element).closest?.(".dropdown-container") && !menu.current?.contains(e.target as Node)) setPos(null); };
    const scroll = () => setPos(null);
    document.addEventListener("click", close); window.addEventListener("scroll", scroll, true);
    return () => { document.removeEventListener("click", close); window.removeEventListener("scroll", scroll, true); };
  }, [pos]);
  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (pos) { setPos(null); return; }
    const r = btn.current!.getBoundingClientRect(), h = 100;
    setPos({ left: Math.max(8, r.right - 192), top: r.bottom + h > window.innerHeight ? Math.max(8, r.top - h) : r.bottom + 4 });
  };
  return (
    <div className="relative dropdown-container dz-adm-inline-block">
      <button ref={btn} type="button" aria-label="İşlemler" aria-haspopup="menu" onClick={toggle} className="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-gray-100 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-brand-600 transition-colors">
        <span className="material-icons text-text-secondary" aria-hidden="true">more_vert</span>
      </button>
      {pos && createPortal(
        <div ref={menu} id={`sector-dropdown-${id}`} style={pos} className="dropdown-menu fixed z-[9999] w-48 rounded-md bg-surface-0 shadow-xl border border-surface-200">
          <div className="py-1">
            <Link href={`/admin/sectors/${id}/edit`} className="flex items-center gap-2 px-3 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors">
              <span className="material-icons text-base text-indigo-600 dark:text-indigo-400" aria-hidden="true">edit</span><span>Düzenle</span>
            </Link>
            <div className="border-t border-surface-200 my-1" />
            <button type="button" onClick={() => { setPos(null); onDelete(); }} className="delete-sector w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-gray-700 transition-colors text-left">
              <span className="material-icons text-base" aria-hidden="true">delete</span><span>Sil</span>
            </button>
          </div>
        </div>, document.body)}
    </div>
  );
}

export function SectorList({ initial }: { initial: Sector[] }) {
  const [rows, setRows] = useState(initial);
  const [page, setPage] = useState(1);
  const [per, setPer] = useState(25);
  const [f, setF] = useState<Filters>(EMPTY);
  const [applied, setApplied] = useState<Filters>(EMPTY);
  const [mobile, setMobile] = useState(false);
  const [del, setDel] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Orijinal: metin süzgeçleri 300 ms gecikmeli, durum seçimi anında; masaüstü/mobil süzgeçler eşlenir
  const setInput = (k: keyof Filters, v: string) => {
    setF((o) => ({ ...o, [k]: v }));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { setApplied((o) => ({ ...o, [k]: v.trim() })); setPage(1); }, 300);
  };
  const setSelect = (v: string) => { setF((o) => ({ ...o, status: v })); setApplied((o) => ({ ...o, status: v })); setPage(1); };
  const reset = () => { clearTimeout(timer.current); setF(EMPTY); setApplied(EMPTY); setPer(25); setPage(1); };

  const filtered = rows.filter((s) =>
    (!applied.name || low(s.name).includes(low(applied.name)))
    && (!applied.slug || low(s.slug).includes(low(applied.slug)))
    && (!applied.description || low(s.description).includes(low(applied.description)))
    && (applied.companies_count === "" || Number(s.companies_count || 0) === Number(applied.companies_count))
    && (applied.status === "" || String(s.is_active ? 1 : 0) === applied.status));
  const total = filtered.length, totalPages = Math.ceil(total / per);
  const startIdx = (page - 1) * per, current = filtered.slice(startIdx, Math.min(startIdx + per, total));
  const suzgecVar = Object.values(applied).some((v) => v !== "");
  let sp = Math.max(1, page - 2);
  const ep = Math.min(totalPages, sp + 4);
  if (ep - sp < 4) sp = Math.max(1, ep - 4);
  const pages = ep >= sp ? Array.from({ length: ep - sp + 1 }, (_, i) => sp + i) : [];

  const doDelete = async () => {
    const id = del!; setDel(null);
    try {
      const r = await deleteSector(id);
      if (r.success) {
        toast.success("Sektör başarıyla silindi!");
        const next = rows.filter((s) => s.id !== id);
        setRows(next);
        const tp = Math.ceil(next.length / per);
        if (page > tp && tp > 0) setPage(tp);
      } else toast.error(r.message || "Sektör silinirken bir hata oluştu.");
    } catch { toast.error("Sektör silinirken bir hata oluştu."); }
  };

  return (
    <div className="bg-surface-0 shadow rounded-lg dz-adm-ov-visible">
      <div className="px-4 md:px-6 py-4 border-b border-surface-200">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex items-center gap-2 text-sm text-text-secondary">
            <span className="hidden sm:inline">Göster:</span>
            <select id="per-page" value={per} onChange={(e) => { setPer(Number(e.target.value)); setPage(1); }} className="px-3 py-1.5 border border-surface-200 rounded-md bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600 text-sm">
              {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <span className="hidden sm:inline">kayıt</span>
          </label>
          <button type="button" id="reset-filters" onClick={reset} className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded text-crm font-medium bg-surface-100 text-text-secondary border border-surface-200 hover:bg-surface-200 transition-colors">
            <span className="material-icons text-base" aria-hidden="true">refresh</span> Filtreleri Sıfırla
          </button>
        </div>
      </div>
      <div className="lg:hidden border-b border-surface-200">
        <button type="button" id="mobil-filtre-ac" aria-expanded={mobile} aria-controls="mobil-filtre-govde" onClick={() => setMobile(!mobile)} className="w-full min-h-[44px] flex items-center justify-between px-4 py-3 text-sm font-medium text-text-secondary focus:outline-none focus:ring-2 focus:ring-inset focus:ring-brand-600">
          <span className="flex items-center gap-2"><span className="material-icons text-[18px]" aria-hidden="true">filter_list</span> Filtrele</span>
          <span className={`material-icons text-[20px] transition-transform${mobile ? " rotate-180" : ""}`} aria-hidden="true" id="mobil-filtre-ok">expand_more</span>
        </button>
        <div id="mobil-filtre-govde" className={`${mobile ? "" : "hidden "}px-4 pb-4 grid grid-cols-1 gap-3`}>
          <input type="text" placeholder="Sektör adı" aria-label="Sektör adı" value={f.name} onChange={(e) => setInput("name", e.target.value)} className={mIn} />
          <div className="grid grid-cols-2 gap-2">
            <input type="text" placeholder="Slug" aria-label="Slug" value={f.slug} onChange={(e) => setInput("slug", e.target.value)} className={mIn} />
            <input type="number" inputMode="numeric" min={0} placeholder="Firma sayısı" aria-label="Firma sayısı" value={f.companies_count} onChange={(e) => setInput("companies_count", e.target.value)} className={mIn} />
          </div>
          <input type="text" placeholder="Açıklama" aria-label="Açıklama" value={f.description} onChange={(e) => setInput("description", e.target.value)} className={mIn} />
          <select aria-label="Durum" value={f.status} onChange={(e) => setSelect(e.target.value)} className="column-filter-select w-full px-3 py-2 text-sm border border-surface-200 rounded-md bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600">
            <option value="">Durum: Tümü</option><option value="1">Aktif</option><option value="0">Pasif</option>
          </select>
        </div>
      </div>
      <div className="overflow-x-auto dz-adm-ovy-visible">
        <table className="min-w-full divide-y divide-surface-200">
          <thead className="bg-surface-100">
            <tr>
              <th scope="col" className={th}>Sektör Adı</th>
              <th scope="col" className={`hidden lg:table-cell ${th}`}>Slug</th>
              <th scope="col" className={`hidden lg:table-cell ${th}`}>Açıklama</th>
              <th scope="col" className={`hidden lg:table-cell ${th}`}>Firma Sayısı</th>
              <th scope="col" className={`hidden sm:table-cell ${th}`}>Durum</th>
              <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-text-muted uppercase tracking-wider">İşlemler</th>
            </tr>
            <tr className="hidden lg:table-row border-t border-surface-200 bg-surface-50/40">
              <th className="px-3 py-2 align-top"><input type="text" placeholder="Sektör adı" value={f.name} onChange={(e) => setInput("name", e.target.value)} className={fIn} /></th>
              <th className="px-3 py-2 align-top"><input type="text" placeholder="Slug" value={f.slug} onChange={(e) => setInput("slug", e.target.value)} className={fIn} /></th>
              <th className="px-3 py-2 align-top"><input type="text" placeholder="Açıklama" value={f.description} onChange={(e) => setInput("description", e.target.value)} className={fIn} /></th>
              <th className="px-3 py-2 align-top"><input type="number" inputMode="numeric" min={0} placeholder="Firma" value={f.companies_count} onChange={(e) => setInput("companies_count", e.target.value)} className={fIn} /></th>
              <th className="px-3 py-2 align-top">
                <select value={f.status} onChange={(e) => setSelect(e.target.value)} className="column-filter-select block w-full max-w-[145px] px-2 py-1.5 border border-surface-200 rounded-md bg-surface-0 text-[11px] leading-tight text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600">
                  <option value="">Tümü</option><option value="1">Aktif</option><option value="0">Pasif</option>
                </select>
              </th>
              <th className="px-3 py-2 align-top" />
            </tr>
          </thead>
          <tbody id="sectors-container" className="bg-surface-0 divide-y divide-surface-200 dz-adm-pos-rel">
            {current.map((s) => {
              const d = s.description ? (s.description.length > 80 ? s.description.substring(0, 80) + "..." : s.description) : "-";
              return (
                <tr key={s.id} className="hover:bg-surface-100 transition-colors dz-adm-pos-rel">
                  <td className="px-3 sm:px-6 py-4 max-w-0 w-full">
                    <div className="flex items-center min-w-0">
                      <span className="material-icons text-brand-600 dark:text-brand-400 text-2xl mr-3 shrink-0" aria-hidden="true">business_center</span>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-text-primary truncate">{s.name || "-"}</div>
                        <div className="text-xs text-text-muted">#{s.id}</div>
                        <div className="lg:hidden mt-1 space-y-0.5 text-[11px] text-text-secondary">
                          <div className="font-mono truncate">{s.slug || "-"}</div>
                          <div>{s.companies_count || 0} firma</div>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="hidden lg:table-cell px-6 py-4 whitespace-nowrap"><span className="text-sm text-text-primary">{s.slug || "-"}</span></td>
                  <td className="hidden lg:table-cell px-6 py-4"><div className="text-sm text-text-secondary max-w-md" title={s.description || ""}>{d}</div></td>
                  <td className="hidden lg:table-cell px-6 py-4 whitespace-nowrap">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-brand-50 dark:bg-brand-900/30 text-brand-700 dark:text-brand-200">{s.companies_count || 0}</span>
                  </td>
                  <td className="hidden sm:table-cell px-6 py-4 whitespace-nowrap">
                    {s.is_active
                      ? <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-success-50 text-success-700">Aktif</span>
                      : <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-danger-50 text-danger-700">Pasif</span>}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium"><Menu id={s.id} onDelete={() => setDel(s.id)} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div id="empty-state" className={current.length === 0 ? "px-6 py-12 text-center" : "hidden"}>
        <span className="material-icons text-gray-500 dark:text-gray-400 text-5xl" aria-hidden="true">business_center</span>
        <h3 id="empty-state-title" className="mt-2 text-sm font-medium text-text-primary">{suzgecVar ? "Sektör bulunamadı" : "Henüz sektör eklenmemiş"}</h3>
        <p id="empty-state-text" className="mt-1 text-sm text-text-muted">{suzgecVar ? "Arama kriterlerinize uygun sektör bulunamadı." : "İlk sektörü ekleyerek başlayın."}</p>
        <Link id="empty-state-add" href="/admin/sectors/create" className={`mt-4 ${suzgecVar ? "hidden" : "inline-flex"} items-center gap-1.5 bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg text-sm font-medium`}>
          <span className="material-icons text-[18px]" aria-hidden="true">add</span> Yeni Sektör Ekle
        </Link>
      </div>
      <div className="px-4 md:px-6 py-4 border-t border-surface-200">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="text-sm text-text-secondary"><span id="showing-text">{total === 0 ? "0 kayıt gösteriliyor" : `${total} kayıttan ${startIdx + 1} - ${Math.min(page * per, total)} arası gösteriliyor`}</span></div>
          <nav className="flex items-center gap-2" aria-label="Sayfalama">
            <button type="button" id="prev-page" disabled={page === 1} onClick={() => setPage(page - 1)} className="px-3 py-1.5 text-sm border border-surface-200 rounded-md bg-surface-0 text-text-secondary hover:bg-surface-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">Önceki</button>
            <div id="page-numbers" className="flex items-center gap-1">
              {pages.map((p) => <button key={p} type="button" aria-label={`Sayfa ${p}`} aria-current={p === page ? "page" : undefined} onClick={() => setPage(p)} className={`page-btn w-8 h-8 text-sm border ${p === page ? "border-brand-600 bg-brand-600 text-white" : "border-surface-200 bg-surface-0 text-text-secondary hover:bg-surface-100"} rounded-md transition-colors`}>{p}</button>)}
            </div>
            <button type="button" id="next-page" disabled={page >= totalPages || totalPages === 0} onClick={() => setPage(page + 1)} className="px-3 py-1.5 text-sm border border-surface-200 rounded-md bg-surface-0 text-text-secondary hover:bg-surface-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">Sonraki</button>
          </nav>
        </div>
      </div>
      <AlertDialog open={del !== null} tone="danger" title="Bu sektörü silmek istediğinize emin misiniz?" text="Bu işlem geri alınamaz. Sektöre bağlı firmalar varsa silme işlemi gerçekleştirilemeyebilir." ok="Sil" cancel="İptal" onOk={doDelete} onCancel={() => setDel(null)} />
    </div>
  );
}
