"use client";

/* Orijinal /admin/vehicles satır içi betiği (loadVehicles / renderVehicles / vehicleMenu / dueStatus) birebir React karşılığı. */

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { AlertDialog } from "@/components/ui/alert-dialog";
import type { AracJson } from "@/lib/vehicles";

type Sonuc = { data: AracJson[]; recordsTotal: number; recordsFiltered: number };
const BOS = { vehicle_info: "", plate_number: "", vehicle_type: "", inspection_state: "", emission_state: "", insurance_state: "", kasko_state: "", status: "" };
type Filtre = typeof BOS;
const FR = "focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600";
const typeLabels: Record<string, string> = { private: "Hususi", commercial: "Ticari" };
const tipRenk = (t: string) => (t === "commercial" ? "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200" : "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200");

/** Orijinal dueStatus: new Date(tarih) (UTC gece yarısı) ile şimdiki an arasındaki gün farkı yukarı yuvarlanır */
function DueStatus({ d, now }: { d: string | null; now: number }) {
  if (!d) return <span className="text-gray-500 dark:text-gray-400">-</span>;
  const diff = Math.ceil((new Date(d).getTime() - now) / 864e5);
  if (diff < 0) return <span className="text-red-600 font-bold dark:text-red-400">{Math.abs(diff)}g geçti</span>;
  if (diff === 0) return <span className="text-orange-700 font-bold dark:text-orange-400">Bugün</span>;
  if (diff <= 30) return <span className="text-yellow-700 font-semibold dark:text-yellow-400">{diff}g</span>;
  return <span className="text-text-secondary">{diff}g</span>;
}

/** Orijinal vehicleMenu + toggleDD + duzlemMenuKonumla */
function VehicleMenu({ id, onek, boyut = "w-8 h-8", acik, setAcik, onDelete }: { id: number; onek: string; boyut?: string; acik: string | null; setAcik: (v: string | null) => void; onDelete: () => void }) {
  const key = onek + id, open = acik === key;
  const btn = useRef<HTMLButtonElement>(null), menu = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: -9999, left: -9999 });
  useLayoutEffect(() => {
    if (!open || !btn.current || !menu.current) return;
    const r = btn.current.getBoundingClientRect(), w = menu.current.offsetWidth, h = menu.current.offsetHeight;
    const left = Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8));
    const top = r.bottom + 4 + h > window.innerHeight && r.top - 4 - h > 0 ? r.top - 4 - h : r.bottom + 4;
    queueMicrotask(() => setPos({ top, left }));
  }, [open]);
  const it = "flex items-center gap-2 px-3 py-2 text-sm text-gray-700 dark:text-gray-200";
  return (
    <div className="relative inline-block text-left">
      <button ref={btn} type="button" aria-label="İşlemler" aria-haspopup="true" onClick={(e) => { e.stopPropagation(); setAcik(open ? null : key); }}
        className={`${boyut} rounded-full hover:bg-gray-100 dark:hover:bg-gray-600 inline-flex items-center justify-center ${FR}`}>
        <span className="material-icons text-gray-600 dark:text-gray-300" aria-hidden="true">more_vert</span>
      </button>
      {open && createPortal(
        <div ref={menu} id={`dd-${key}`} style={{ top: pos.top, left: pos.left }} onClick={(e) => e.stopPropagation()} className="dropdown-menu fixed z-[110] w-52 rounded-md bg-surface-0 shadow-lg border border-surface-200">
          <div className="py-1">
            <Link href={`/admin/vehicles/${id}`} className={`${it} hover:bg-blue-50 dark:hover:bg-gray-700`}><span className="material-icons text-base text-blue-600 dark:text-blue-400" aria-hidden="true">visibility</span>Detay</Link>
            <Link href={`/admin/vehicles/${id}/edit`} className={`${it} hover:bg-blue-50 dark:hover:bg-gray-700`}><span className="material-icons text-base text-blue-600 dark:text-blue-400" aria-hidden="true">edit</span>Düzenle</Link>
            <Link href={`/admin/vehicles/${id}/logs`} className={`${it} hover:bg-orange-50 dark:hover:bg-gray-700`}><span className="material-icons text-base text-orange-600 dark:text-orange-400" aria-hidden="true">receipt_long</span>Kayıtlar</Link>
            <Link href={`/admin/vehicles/${id}/fuel`} className={`${it} hover:bg-amber-50 dark:hover:bg-gray-700`}><span className="material-icons text-base text-amber-600 dark:text-amber-400" aria-hidden="true">local_gas_station</span>Yakıt</Link>
            <Link href={`/admin/vehicles/${id}/audit`} className={`${it} hover:bg-purple-50 dark:hover:bg-gray-700`}><span className="material-icons text-base text-purple-600 dark:text-purple-400" aria-hidden="true">history</span>İşlem Geçmişi</Link>
            <Link href={`/admin/vehicles/${id}/qr-print`} className={`${it} hover:bg-surface-100`}><span className="material-icons text-base text-gray-600 dark:text-gray-300" aria-hidden="true">qr_code_2</span>QR Yazdır</Link>
            <div className="border-t border-surface-200 my-0.5" />
            <button onClick={() => { setAcik(null); onDelete(); }} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-gray-700 text-left dark:text-red-400"><span className="material-icons text-base" aria-hidden="true">delete</span>Sil</button>
          </div>
        </div>, document.body)}
    </div>
  );
}

export function VehicleList({ initial }: { initial: Sonuc }) {
  const [res, setRes] = useState<Sonuc>(initial);
  const [now] = useState(() => Date.now());
  const [page, setPage] = useState(0);
  const [per, setPer] = useState(25);
  const [f, setF] = useState<Filtre>(BOS);
  const [txt, setTxt] = useState({ vehicle_info: "", plate_number: "" });
  const [dimmed, setDimmed] = useState(false);
  const [acik, setAcik] = useState<string | null>(null);
  const [silinecek, setSilinecek] = useState<number | null>(null);
  const ilk = useRef(true), surum = useRef(0), zaman = useRef<ReturnType<typeof setTimeout>>(undefined);

  async function yukle(p = page, pp = per, ff = f) {
    const v = ++surum.current;
    setDimmed(true);
    try {
      const params = new URLSearchParams({ start: String(p * pp), length: String(pp), draw: "1" });
      Object.entries(ff).forEach(([k, val]) => { if (val !== "") params.append(k, val); });
      const r = await fetch(`/api/vehicles?${params}`, { headers: { Accept: "application/json" } });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const j = (await r.json()) as Sonuc;
      if (v !== surum.current) return;
      setRes(j);
    } catch {
      setRes({ data: [], recordsTotal: 0, recordsFiltered: 0 });
      toast.error("Araç listesi alınamadı; sayfayı yenileyin.");
    } finally { if (v === surum.current) setDimmed(false); }
  }
  useEffect(() => {
    if (ilk.current) { ilk.current = false; return; }
    queueMicrotask(() => yukle());
  }, [page, per, f]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!acik) return;
    const kapat = () => setAcik(null);
    document.addEventListener("click", kapat); window.addEventListener("scroll", kapat, true);
    return () => { document.removeEventListener("click", kapat); window.removeEventListener("scroll", kapat, true); };
  }, [acik]);

  const yaz = (key: "vehicle_info" | "plate_number", v: string) => {
    setTxt((t) => ({ ...t, [key]: v }));
    clearTimeout(zaman.current);
    zaman.current = setTimeout(() => { setF((x) => ({ ...x, [key]: v.trim() })); setPage(0); }, 400);
  };
  const sec = (key: keyof Filtre, v: string) => { setF((x) => ({ ...x, [key]: v })); setPage(0); };
  const sifirla = () => { clearTimeout(zaman.current); setTxt({ vehicle_info: "", plate_number: "" }); setF(BOS); setPer(25); setPage(0); };
  async function sil(id: number) {
    setSilinecek(null);
    const r = await fetch(`/api/vehicles/${id}`, { method: "DELETE", headers: { Accept: "application/json" } });
    if (r.ok) { toast.success("Araç silindi"); yukle(); }
    else { const h = await r.json().catch(() => ({})); toast.error(h.message || "Araç silinirken bir hata oluştu."); }
  }

  const tp = Math.ceil(res.recordsFiltered / per), s = page * per + 1, e = Math.min((page + 1) * per, res.recordsFiltered);
  let st = Math.max(0, page - 2);
  const en = Math.min(tp - 1, st + 4);
  if (en - st < 4) st = Math.max(0, en - 4);
  const sayfalar = [] as number[];
  for (let i = st; i <= en; i++) sayfalar.push(i);
  const pageBtns = <>{sayfalar.map((i) => (
    <button key={i} type="button" onClick={() => setPage(i)} aria-current={i === page ? "page" : undefined} className={`px-3 py-2 border ${i === page ? "bg-brand-600 text-white border-brand-600" : "border-surface-200 bg-surface-0 text-text-secondary hover:bg-gray-50 dark:hover:bg-gray-600"} rounded-md text-sm transition-colors ${FR}`}>{i + 1}</button>
  ))}</>;
  const bos = res.data.length === 0;
  const th = "px-6 py-3 text-left text-[11px] font-semibold text-gray-600 dark:text-gray-300 uppercase";
  const tIn = "column-filter-input w-full min-w-0 px-2 py-2 border border-surface-200 rounded-md bg-surface-0 text-xs text-text-primary placeholder:text-text-muted focus:ring-2 focus:ring-brand-600 focus:border-brand-600";
  const tSel = "column-filter-select block w-full px-2 py-2 border border-surface-200 rounded-md bg-surface-0 text-[11px] leading-tight text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600";
  const mIn = "column-filter-input w-full px-3 py-2 border border-surface-200 rounded-md bg-surface-0 text-sm text-text-primary placeholder:text-text-muted focus:ring-2 focus:ring-brand-600 focus:border-brand-600";
  const mSel = "column-filter-select w-full px-3 py-2 border border-surface-200 rounded-md bg-surface-0 text-sm text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600";
  const VADE_S = [["due", "Gecikmiş"], ["soon", "Yakın"], ["ok", "Uzak"], ["none", "Yok"]] as const;
  const vadeSec = (k: keyof Filtre, a: string, cls: string, ilkEt = "Tümü") => (
    <select data-filter-key={k} aria-label={a} value={f[k]} onChange={(ev) => sec(k, ev.target.value)} className={cls}> <option value="">{ilkEt}</option> {VADE_S.map(([v, t]) => <option key={v} value={v}>{t}</option>)} </select>
  );
  const pBtn = `shrink-0 w-10 h-10 border border-surface-200 rounded-md bg-surface-0 text-text-secondary hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center ${FR}`;
  const dBtn = `px-3 py-2 border border-surface-200 rounded-md bg-surface-0 text-text-secondary hover:bg-gray-50 dark:hover:bg-gray-600 text-sm disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${FR}`;

  return (
    <div className="space-y-6">
      <div>
        <div className="bg-surface-0 shadow rounded-lg p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
            <div className="mb-4 sm:mb-0">
              <h1 className="text-2xl font-bold text-text-primary flex items-center"> <i className="material-icons mr-2 text-[40px] leading-none" aria-hidden="true">directions_car</i> Araç Yönetimi </h1>
              <p className="text-text-secondary mt-1">Araçları, muayene, emisyon, sigorta ve kasko takibini yönetin</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/admin/vehicles/fleet" className="inline-flex flex-1 sm:flex-none justify-center items-center gap-1.5 border border-surface-200 text-text-secondary hover:bg-surface-100 px-3 py-2 rounded-lg text-sm"> <span className="material-icons text-[18px]" aria-hidden="true">analytics</span> Filo Yönetimi </Link>
              <Link href="/admin/vehicles/create" className="inline-flex flex-1 sm:flex-none justify-center bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg items-center transition-colors"> <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg> Yeni Araç </Link>
            </div>
          </div>
        </div>
      </div>
      <div>
        <div className="bg-surface-0 shadow rounded-lg">
          <div className="px-4 md:px-6 py-4 border-b border-surface-200">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <label className="flex items-center gap-2 text-sm text-text-secondary">
                <span className="hidden sm:inline">Göster:</span>
                <select id="per-page" aria-label="Sayfa başına kayıt" value={per} onChange={(ev) => { setPer(parseInt(ev.target.value)); setPage(0); }} className="px-3 py-1.5 border border-surface-200 rounded-md bg-surface-0 text-text-primary text-sm focus:ring-2 focus:ring-brand-600 focus:border-brand-600">
                  <option value="10">10</option><option value="25">25</option><option value="50">50</option><option value="100">100</option>
                </select>
              </label>
              <button type="button" id="reset-filters" onClick={sifirla} className="inline-flex items-center justify-center px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-md transition-colors text-sm"> <span className="material-icons text-base mr-2" aria-hidden="true">refresh</span> Filtreleri Sıfırla </button>
            </div>
          </div>
          <div id="loading-state" className="hidden p-4 space-y-4" />
          <div className="hidden md:block overflow-x-auto overflow-y-visible">
            <table className="eylem-yapiskan min-w-full divide-y divide-[#bfc5ce] dark:divide-gray-700">
              <thead className="bg-surface-100">
                <tr>
                  <th className={th}>Araç</th><th className={th}>Plaka</th><th className={th}>Tip</th><th className={th}>Muayene</th><th className={th}>Emisyon</th><th className={th}>Sigorta</th><th className={th}>Kasko</th>
                  <th className="px-6 py-3 text-right text-[11px] font-semibold text-gray-600 dark:text-gray-300 uppercase">İşlem</th>
                </tr>
                <tr className="border-t border-[#bfc5ce] dark:border-gray-500 bg-gray-50/40 dark:bg-gray-700/30">
                  <th className="px-3 py-2 align-top"> <input type="text" data-filter-key="vehicle_info" aria-label="Marka veya modele göre süz" placeholder="Marka / model" value={txt.vehicle_info} onChange={(ev) => yaz("vehicle_info", ev.target.value)} className={tIn} /> </th>
                  <th className="px-3 py-2 align-top"> <input type="text" data-filter-key="plate_number" aria-label="Plakaya göre süz" placeholder="Plaka" value={txt.plate_number} onChange={(ev) => yaz("plate_number", ev.target.value)} className={tIn} /> </th>
                  <th className="px-3 py-2 align-top"> <select data-filter-key="vehicle_type" aria-label="Araç türüne göre süz" value={f.vehicle_type} onChange={(ev) => sec("vehicle_type", ev.target.value)} className={tSel}> <option value="">Tümü</option> <option value="private">Hususi</option> <option value="commercial">Ticari</option> </select> </th>
                  <th className="px-3 py-2 align-top"> {vadeSec("inspection_state", "Muayene durumuna göre süz", tSel)} </th>
                  <th className="px-3 py-2 align-top"> {vadeSec("emission_state", "Egzoz durumuna göre süz", tSel)} </th>
                  <th className="px-3 py-2 align-top"> {vadeSec("insurance_state", "Sigorta durumuna göre süz", tSel)} </th>
                  <th className="px-3 py-2 align-top"> {vadeSec("kasko_state", "Kasko durumuna göre süz", tSel)} </th>
                  <th className="px-3 py-2 align-top"> <select data-filter-key="status" aria-label="Duruma göre süz" value={f.status} onChange={(ev) => sec("status", ev.target.value)} className={tSel}> <option value="">Tümü</option> <option value="active">Aktif</option> <option value="inactive">Pasif</option> <option value="sold">Satıldı</option> </select> </th>
                </tr>
              </thead>
              <tbody id="vehicles-table-body" className="bg-surface-0 divide-y divide-[#bfc5ce] dark:divide-gray-700 text-[13px]" style={dimmed ? { opacity: 0.45 } : undefined}>
                {res.data.map((v) => (
                  <tr key={v.id} className="hover:bg-surface-100/50 transition-colors">
                    <td className="px-6 py-2"> <span className="font-bold text-text-primary">{v.brand || ""} {v.model || ""}</span> <span className="text-[11px] text-gray-500 ml-1 dark:text-gray-400">{v.model_year || ""}</span> </td>
                    <td className="px-6 py-2"><span className="font-mono text-[12px] font-bold bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded">{v.plate_number}</span></td>
                    <td className="px-6 py-2"><span className={`px-2 py-0.5 text-xs rounded-full ${tipRenk(v.vehicle_type)}`}>{typeLabels[v.vehicle_type] || "-"}</span></td>
                    <td className="px-6 py-2"><DueStatus now={now} d={v.next_inspection_date} /></td>
                    <td className="px-6 py-2"><DueStatus now={now} d={v.next_emission_date} /></td>
                    <td className="px-6 py-2"><DueStatus now={now} d={v.insurance_end_date} /></td>
                    <td className="px-6 py-2"><DueStatus now={now} d={v.kasko_end_date} /></td>
                    <td className="px-6 py-4 text-right"><VehicleMenu id={v.id} onek="dd-" acik={acik} setAcik={setAcik} onDelete={() => setSilinecek(v.id)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="md:hidden p-3 space-y-3">
            <details className="bg-surface-100 rounded-lg border border-surface-200 overflow-hidden">
              <summary className="px-4 py-2.5 cursor-pointer text-sm font-medium text-text-secondary flex items-center justify-between">
                <span className="flex items-center gap-2"> <span className="material-icons text-[18px] text-text-muted" aria-hidden="true">filter_list</span> Filtreler </span>
                <span className="material-icons text-[18px] text-text-muted" aria-hidden="true">expand_more</span>
              </summary>
              <div className="px-4 py-3 grid grid-cols-1 gap-2 border-t border-surface-200">
                <input type="text" data-filter-key="vehicle_info" aria-label="Marka veya modele göre süz" placeholder="Marka / model" value={txt.vehicle_info} onChange={(ev) => yaz("vehicle_info", ev.target.value)} className={mIn} />
                <input type="text" data-filter-key="plate_number" aria-label="Plakaya göre süz" placeholder="Plaka" value={txt.plate_number} onChange={(ev) => yaz("plate_number", ev.target.value)} className={mIn} />
                <select data-filter-key="vehicle_type" aria-label="Araç türüne göre süz" value={f.vehicle_type} onChange={(ev) => sec("vehicle_type", ev.target.value)} className={mSel}> <option value="">Tüm Tipler</option> <option value="private">Hususi</option> <option value="commercial">Ticari</option> </select>
                {vadeSec("inspection_state", "Muayene durumuna göre süz", mSel, "Muayene: Tümü")}
                <select data-filter-key="status" aria-label="Duruma göre süz" value={f.status} onChange={(ev) => sec("status", ev.target.value)} className={mSel}> <option value="">Tüm Durumlar</option> <option value="active">Aktif</option> <option value="inactive">Pasif</option> <option value="sold">Satıldı</option> </select>
              </div>
            </details>
            <div id="vehicles-mobile-cards" className="space-y-3" style={dimmed ? { opacity: 0.45 } : undefined}>
              {res.data.map((v) => (
                <div key={v.id} className="bg-surface-0 border border-surface-200 rounded-xl p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-text-primary truncate">{(v.brand || "") + " " + (v.model || "")}</div>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className="font-mono text-[12px] font-bold bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded">{v.plate_number}</span>
                        <span className={`px-2 py-0.5 text-[11px] rounded-full ${tipRenk(v.vehicle_type)}`}>{typeLabels[v.vehicle_type] || "-"}</span>
                        {v.model_year ? <span className="text-[11px] text-gray-500 dark:text-gray-400">{v.model_year}</span> : null}
                      </div>
                    </div>
                    <div className="shrink-0 -mt-1 -mr-1"><VehicleMenu id={v.id} onek="dd-m-" boyut="w-10 h-10" acik={acik} setAcik={setAcik} onDelete={() => setSilinecek(v.id)} /></div>
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-2 mt-3 pt-2.5 border-t border-surface-200 text-[12px]">
                    {([["Muayene", v.next_inspection_date], ["Emisyon", v.next_emission_date], ["Sigorta", v.insurance_end_date], ["Kasko", v.kasko_end_date]] as const).map(([l, d]) => (
                      <div key={l} className="flex items-center justify-between gap-2"><span className="text-text-muted">{l}</span><DueStatus now={now} d={d} /></div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div id="empty-state" className={`${bos ? "" : "hidden "}px-6 py-12 text-center`}>
            <i className="material-icons text-5xl text-gray-400" aria-hidden="true">directions_car</i>
            <h3 className="mt-2 text-sm font-medium text-text-primary">Araç bulunamadı</h3>
          </div>
          <div className="px-4 md:px-6 py-4 border-t border-surface-200">
            <div className="md:hidden space-y-3">
              <div className="text-sm text-center text-text-secondary"><span id="showing-text-mobile">{res.recordsFiltered > 0 ? `${res.recordsFiltered} kayıttan ${s}-${e}` : "0 kayıt"}</span></div>
              <div className="flex items-center justify-center gap-2">
                <button id="prev-page-mobile" type="button" aria-label="Önceki sayfa" disabled={page === 0} onClick={() => page > 0 && setPage(page - 1)} className={pBtn}><span className="material-icons text-base" aria-hidden="true">chevron_left</span></button>
                <div className="flex items-center gap-1" id="page-numbers-mobile">{pageBtns}</div>
                <button id="next-page-mobile" type="button" aria-label="Sonraki sayfa" disabled={page >= tp - 1} onClick={() => page < tp - 1 && setPage(page + 1)} className={pBtn}><span className="material-icons text-base" aria-hidden="true">chevron_right</span></button>
              </div>
            </div>
            <div className="hidden md:flex items-center justify-between">
              <span id="showing-text" className="text-sm text-text-secondary">{res.recordsFiltered > 0 ? `${res.recordsFiltered} kayıttan ${s}-${e} arası` : "0 kayıt"}</span>
              <div className="flex items-center gap-2">
                <button id="prev-page" type="button" disabled={page === 0} onClick={() => page > 0 && setPage(page - 1)} className={dBtn}>Önceki</button>
                <div className="flex items-center gap-1" id="page-numbers">{pageBtns}</div>
                <button id="next-page" type="button" disabled={page >= tp - 1} onClick={() => page < tp - 1 && setPage(page + 1)} className={dBtn}>Sonraki</button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <AlertDialog open={silinecek !== null} tone="danger" title="Aracı Sil" text="Bu aracı silmek istediğinizden emin misiniz?" ok="Sil" cancel="İptal"
        onOk={() => silinecek !== null && sil(silinecek)} onCancel={() => setSilinecek(null)} />
    </div>
  );
}
