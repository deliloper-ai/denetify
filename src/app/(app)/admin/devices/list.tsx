"use client";

/* Orijinal /admin/devices satır içi betiği (loadDevices / renderDevices / periodCell / deviceMenu) birebir React karşılığı. */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { AlertDialog } from "@/components/ui/alert-dialog";
import type { CihazJson } from "@/lib/devices";

type Sonuc = { data: CihazJson[]; recordsTotal: number; recordsFiltered: number };
const BOS = { device_info: "", serial_number: "", usage_type: "", status: "", maintenance_state: "", verification_state: "", calibration_state: "" };
type Filtre = typeof BOS;
const FR = "focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600";

function formatDate(s: string | null) {
  if (!s) return "-";
  const d = new Date(s);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function parseDateString(s: string | null) {
  if (!s) return null;
  const [y, m, d] = String(s).split("-").map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
}
const StatusBadge = ({ s }: { s: string }) =>
  s === "active" ? <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">Aktif</span>
  : s === "inactive" ? <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200">Pasif</span>
  : s === "maintenance" ? <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200">Bakımda</span> : null;
const UsageBadge = ({ s }: { s: string }) =>
  s === "field" ? <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">Saha</span>
  : s === "intermediate_verification" ? <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200">Ara Doğrulama</span>
  : <span className="text-gray-500 dark:text-gray-400">-</span>;
function atamaEtiketi(d: CihazJson) {
  if (d.assignment_type === "department") return `Birim: ${d.assigned_departments.map((x) => x.name).join(", ") || "-"}`;
  if (d.assignment_type === "user") return `Personel: ${d.assigned_users.map((x) => x.name).join(", ") || "-"}`;
  return "";
}
function PeriodStatus({ d, type }: { d: CihazJson; type: string }) {
  const s = d.schedules.find((x) => x.type === type && x.is_active);
  if (!s) return <span className="text-gray-500 dark:text-gray-400" title="Bu tür için periyot tanımlı değil">—</span>;
  if (!s.last_date && !s.next_date) return <span className="text-gray-500 dark:text-gray-400 text-[11px]">Henüz işlem yok</span>;
  const now = new Date(); now.setHours(0, 0, 0, 0);
  const base = <span className="text-text-primary font-medium text-[12px]" title="Son işlem">Son: {s.last_date ? formatDate(s.last_date) : "—"}</span>;
  const next = parseDateString(s.next_date);
  if (!next) return <div className="flex flex-col"> {base} <span className="text-gray-500 dark:text-gray-400 text-[11px]">Plan tarihi yok</span> </div>;
  const diff = Math.ceil((next.getTime() - now.getTime()) / 864e5);
  let txt: React.ReactNode, bg = "";
  if (diff < 0) { txt = <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-300 text-[11px] font-semibold"> <span className="material-icons text-[12px]" aria-hidden="true">error</span> Plan: {Math.abs(diff)} gün gecikmiş</span>; bg = "bg-red-50/50 dark:bg-red-900/10"; }
  else if (diff === 0) { txt = <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-300 text-[11px] font-semibold"><span className="material-icons text-[12px]" aria-hidden="true">today</span>Plan: bugün</span>; bg = "bg-red-50/50 dark:bg-red-900/10"; }
  else if (diff <= 7) { txt = <span className="inline-flex items-center gap-1 text-yellow-700 dark:text-yellow-300 text-[11px] font-semibold"> <span className="material-icons text-[12px]" aria-hidden="true">warning</span> Plan: {diff} gün kaldı</span>; bg = "bg-yellow-50/50 dark:bg-yellow-900/10"; }
  else if (diff <= 30) txt = <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 text-[11px]"> <span className="material-icons text-[12px]" aria-hidden="true">schedule</span> Plan: {diff} gün sonra</span>;
  else txt = <span className="inline-flex items-center gap-1 text-green-700 dark:text-green-400 text-[11px]"> <span className="material-icons text-[12px]" aria-hidden="true">check_circle</span> Plan: {diff} gün sonra</span>;
  return <div className={`flex flex-col px-2 py-1 -mx-2 rounded ${bg}`} title={`Sonraki: ${formatDate(s.next_date)}`}> {base} {txt} </div>;
}
function PeriodCell({ d, type, title, can }: { d: CihazJson; type: string; title: string; can: boolean }) {
  const sch = d.schedules.find((x) => x.type === type);
  if (!can || !sch) return <PeriodStatus d={d} type={type} />;
  return <Link href={`/admin/devices/${d.id}/maintenance/create?schedule_id=${sch.id}`} title={title} className="block -mx-2 px-2 py-1 rounded hover:bg-brand-50 dark:hover:bg-gray-700 transition-colors cursor-pointer"><PeriodStatus d={d} type={type} /></Link>;
}

/** Orijinal deviceMenu + toggleDropdown + duzlemMenuKonumla */
function DeviceMenu({ id, onek, acik, setAcik, onDelete, can }: { id: number; onek: string; acik: string | null; setAcik: (v: string | null) => void; onDelete: () => void; can: { update: boolean; create: boolean; del: boolean; maint: boolean } }) {
  const key = onek + id, open = acik === key;
  const router = useRouter();
  const btn = useRef<HTMLButtonElement>(null), menu = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: -9999, left: -9999 });
  useLayoutEffect(() => {
    if (!open || !btn.current || !menu.current) return;
    const r = btn.current.getBoundingClientRect(), w = menu.current.offsetWidth, h = menu.current.offsetHeight;
    const left = Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8));
    const top = r.bottom + 4 + h > window.innerHeight && r.top - 4 - h > 0 ? r.top - 4 - h : r.bottom + 4;
    queueMicrotask(() => setPos({ top, left }));
  }, [open]);
  const it = "flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 dark:text-gray-200 transition-colors";
  return (
    <div className="relative inline-block text-left dropdown-container">
      <button ref={btn} type="button" aria-label="İşlemler" aria-haspopup="true" onClick={(e) => { e.stopPropagation(); setAcik(open ? null : key); }}
        className={`inline-flex items-center justify-center w-10 h-10 md:w-8 md:h-8 rounded-full hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors dropdown-toggle ${FR}`}>
        <span className="material-icons text-gray-600 dark:text-gray-300" aria-hidden="true">more_vert</span>
      </button>
      {open && createPortal(
        <div ref={menu} id={`dropdown-${key}`} style={{ top: pos.top, left: pos.left }} onClick={(e) => e.stopPropagation()} className="dropdown-menu fixed z-[110] mt-1 w-44 origin-top-right rounded-md bg-surface-0 shadow-lg border border-surface-200">
          <div className="py-1">
            <Link href={`/admin/devices/${id}`} className={`${it} hover:bg-blue-50 dark:hover:bg-gray-700`}> <span className="material-icons text-base text-blue-600 dark:text-blue-400" aria-hidden="true">visibility</span> <span>Detay</span> </Link>
            {can.update && <Link href={`/admin/devices/${id}/edit`} className={`${it} hover:bg-blue-50 dark:hover:bg-gray-700`}> <span className="material-icons text-base text-blue-600 dark:text-blue-400" aria-hidden="true">edit</span> <span>Düzenle</span> </Link>}
            <Link href={`/admin/devices/${id}/maintenance`} className={`${it} hover:bg-orange-50 dark:hover:bg-gray-700`}> <span className="material-icons text-base text-orange-600 dark:text-orange-400" aria-hidden="true">timeline</span> <span>Cihaz İzlenebilirlik Ağacı</span> </Link>
            <a href={`/admin/devices/${id}/qr-print`} target="_blank" rel="noopener noreferrer" className={`${it} hover:bg-purple-50 dark:hover:bg-gray-700`}> <span className="material-icons text-base text-purple-600 dark:text-purple-400" aria-hidden="true">qr_code_2</span> <span>QR Kod</span> </a>
            {can.create && <button onClick={() => router.push(`/admin/devices/${id}/save-as`)} className={`w-full ${it} hover:bg-green-50 dark:hover:bg-gray-700 text-left`}> <span className="material-icons text-base text-green-600 dark:text-green-400" aria-hidden="true">content_copy</span> <span>Farklı Kaydet</span> </button>}
            {can.del && <>
              <div className="border-t border-surface-200 my-0.5" />
              <button onClick={() => { setAcik(null); onDelete(); }} className="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-gray-700 transition-colors text-left"> <span className="material-icons text-base" aria-hidden="true">delete</span> <span>Sil</span> </button>
            </>}
          </div>
        </div>, document.body)}
    </div>
  );
}

export function DeviceList({ initial, can }: { initial: Sonuc; can: { create: boolean; update: boolean; del: boolean; maint: boolean; fleet: boolean } }) {
  const [res, setRes] = useState<Sonuc>(initial);
  const [page, setPage] = useState(0);
  const [per, setPer] = useState(25);
  const [f, setF] = useState<Filtre>(BOS);
  const [txt, setTxt] = useState({ device_info: "", serial_number: "" });
  const [dimmed, setDimmed] = useState(false);
  const [acik, setAcik] = useState<string | null>(null);
  const [mobil, setMobil] = useState(false);
  const [silinecek, setSilinecek] = useState<number | null>(null);
  const ilk = useRef(true), surum = useRef(0), zaman = useRef<ReturnType<typeof setTimeout>>(undefined);

  async function yukle(p = page, pp = per, ff = f) {
    const v = ++surum.current;
    setDimmed(true);
    try {
      const params = new URLSearchParams({ start: String(p * pp), length: String(pp), draw: "1" });
      Object.entries(ff).forEach(([k, val]) => { if (val !== "") params.append(k, val); });
      const r = await fetch(`/api/devices?${params}`, { headers: { Accept: "application/json" } });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const j = (await r.json()) as Sonuc;
      if (v !== surum.current) return;
      setRes(j);
    } catch {
      setRes({ data: [], recordsTotal: 0, recordsFiltered: 0 });
      toast.error("Cihaz listesi alınamadı; sayfayı yenileyin.");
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

  const yaz = (key: "device_info" | "serial_number", v: string) => {
    setTxt((t) => ({ ...t, [key]: v }));
    clearTimeout(zaman.current);
    zaman.current = setTimeout(() => { setF((x) => ({ ...x, [key]: v.trim() })); setPage(0); }, 400);
  };
  const sec = (key: keyof Filtre, v: string) => { setF((x) => ({ ...x, [key]: v })); setPage(0); };
  const sifirla = () => { clearTimeout(zaman.current); setTxt({ device_info: "", serial_number: "" }); setF(BOS); setPer(25); setPage(0); };
  async function sil(id: number) {
    setSilinecek(null);
    try {
      const r = await fetch(`/api/devices/${id}`, { method: "DELETE", headers: { Accept: "application/json" } });
      if (r.ok) { toast.success("Cihaz başarıyla silindi"); yukle(); }
      else { const h = await r.json().catch(() => ({})); toast.error(h.message || "Silme işlemi başarısız"); }
    } catch { toast.error("Sistem hatası!"); }
  }

  const total = Math.ceil(res.recordsFiltered / per), start = page * per + 1, end = Math.min((page + 1) * per, res.recordsFiltered);
  let sp = Math.max(0, page - 2);
  const ep = Math.min(total - 1, sp + 4);
  if (ep - sp < 4) sp = Math.max(0, ep - 4);
  const sayfalar = [] as number[];
  for (let i = sp; i <= ep; i++) sayfalar.push(i);
  const pageBtns = <>{sayfalar.map((i) => (
    <button key={i} type="button" onClick={() => setPage(i)} aria-current={i === page ? "page" : undefined} className={`px-3 py-2 border ${i === page ? "bg-brand-600 text-white border-brand-600" : "border-surface-200 bg-surface-0 text-text-secondary hover:bg-gray-50 dark:hover:bg-gray-600"} rounded-md transition-colors text-sm ${FR}`}> {i + 1} </button>
  ))}</>;
  const bos = res.data.length === 0;
  const mIn = "column-filter-input w-full px-3 py-2 border border-surface-200 rounded-md bg-surface-0 text-sm text-text-primary placeholder:text-text-muted focus:ring-2 focus:ring-brand-600 focus:border-brand-600";
  const mSel = "column-filter-select w-full px-3 py-2 border border-surface-200 rounded-md bg-surface-0 text-sm text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600";
  const tSel = "column-filter-select block w-full px-2 py-2 border border-surface-200 rounded-md bg-surface-0 text-[11px] leading-tight text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600";
  const tIn = "column-filter-input w-full min-w-0 px-2 py-2 border border-surface-200 rounded-md bg-surface-0 text-xs text-text-primary placeholder:text-text-muted focus:ring-2 focus:ring-brand-600 focus:border-brand-600";
  const DURUM = [["due", "Gecikmiş"], ["planned", "Planlı"], ["none", "Yok"]] as const;
  const th = "px-6 py-3 text-left text-[11px] font-semibold text-gray-600 dark:text-gray-300 uppercase";

  return (
    <div className="space-y-6">
      <div>
        <div className="bg-surface-0 border border-surface-200 shadow-sm rounded-lg p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
            <div className="mb-4 sm:mb-0">
              <h1 className="text-2xl font-bold text-text-primary flex items-center"> <i className="material-icons mr-2 text-[40px] leading-none" aria-hidden="true">cable</i> Cihaz Yönetimi </h1>
              <p className="text-text-secondary mt-1">Cihazlarını yönetin, bakım ve kalibrasyon takibi yapın</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              {can.fleet && <Link href="/admin/devices/fleet" className="inline-flex justify-center items-center gap-1.5 border border-surface-200 text-text-secondary hover:bg-surface-100 px-3 py-2 rounded-lg text-sm transition-colors"> <span className="material-icons text-[18px]" aria-hidden="true">fact_check</span> Olay Takip Yönetimi </Link>}
              {can.create && <Link href="/admin/devices/create" className="flex justify-center bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg items-center transition-colors"> <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"> <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /> </svg> Yeni Cihaz </Link>}
            </div>
          </div>
        </div>
      </div>
      <div>
        <div className="bg-surface-0 border border-surface-200 shadow-sm rounded-lg">
          <div className="px-4 md:px-6 py-4 border-b border-surface-200">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <label className="flex items-center gap-2 text-sm text-text-secondary">
                <span className="hidden sm:inline">Göster:</span>
                <select id="per-page" aria-label="Sayfa başına kayıt" value={per} onChange={(e) => { setPer(parseInt(e.target.value)); setPage(0); }} className="px-3 py-1.5 border border-surface-200 rounded-md bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600 text-sm">
                  <option value="10">10</option><option value="25">25</option><option value="50">50</option><option value="100">100</option>
                </select>
                <span className="hidden sm:inline">kayıt</span>
              </label>
              <button type="button" id="reset-filters" onClick={sifirla} className="inline-flex items-center justify-center px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-md transition-colors text-sm"> <span className="material-icons text-base mr-2" aria-hidden="true">refresh</span> Filtreleri Sıfırla </button>
            </div>
          </div>
          <div className="md:hidden border-b border-surface-200">
            <button type="button" id="mobil-filtre-ac" aria-expanded={mobil} aria-controls="mobil-filtre-govde" onClick={() => setMobil(!mobil)} className={`w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-text-secondary ${FR}`}>
              <span className="flex items-center gap-2"> <span className="material-icons text-[18px]" aria-hidden="true">filter_list</span> Filtrele </span>
              <span className={`material-icons text-[20px] transition-transform ${mobil ? "rotate-180" : ""}`} aria-hidden="true" id="mobil-filtre-ok">expand_more</span>
            </button>
            <div id="mobil-filtre-govde" className={`${mobil ? "" : "hidden "}px-4 pb-4 grid grid-cols-1 gap-3`}>
              <input type="text" placeholder="Cihaz adı / model" aria-label="Cihaz adı veya modele göre süz" value={txt.device_info} onChange={(e) => yaz("device_info", e.target.value)} className={mIn} />
              <input type="text" placeholder="Cihaz kodu" aria-label="Cihaz koduna göre süz" value={txt.serial_number} onChange={(e) => yaz("serial_number", e.target.value)} className={mIn} />
              <select aria-label="Kullanım türüne göre süz" value={f.usage_type} onChange={(e) => sec("usage_type", e.target.value)} className={mSel}> <option value="">Kullanım türü: Tümü</option> <option value="field">Saha</option> <option value="intermediate_verification">Ara Doğrulama</option> </select>
              <select aria-label="Duruma göre süz" value={f.status} onChange={(e) => sec("status", e.target.value)} className={mSel}> <option value="">Durum: Tümü</option> <option value="active">Aktif</option> <option value="inactive">Pasif</option> <option value="maintenance">Bakımda</option> </select>
              {([["maintenance_state", "Bakım", "Bakım durumuna göre süz"], ["verification_state", "Doğrulama", "Doğrulama durumuna göre süz"], ["calibration_state", "Kalibrasyon", "Kalibrasyon durumuna göre süz"]] as const).map(([k, l, a]) => (
                <select key={k} aria-label={a} value={f[k]} onChange={(e) => sec(k, e.target.value)} className={mSel}> <option value="">{l}: Tümü</option> {DURUM.map(([v, t]) => <option key={v} value={v}>{t}</option>)} </select>
              ))}
            </div>
          </div>
          <div id="devices-cards" className="md:hidden divide-y divide-[#bfc5ce] dark:divide-surface-200" style={dimmed ? { opacity: 0.45 } : undefined}>
            {res.data.map((d) => (
              <div key={d.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <Link href={`/admin/devices/${d.id}`} className="block py-1.5 font-bold text-text-primary hover:text-brand-600 hover:underline">{d.name}</Link>
                    <div className="text-[11px] text-gray-500 mt-0.5 dark:text-gray-400">{atamaEtiketi(d)}</div>
                    <div className="mt-1.5"> <span className="font-mono text-[12px] text-text-secondary bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded">{d.serial_number || "-"}</span> </div>
                  </div>
                  <div className="shrink-0"><DeviceMenu id={d.id} onek="m-" acik={acik} setAcik={setAcik} onDelete={() => setSilinecek(d.id)} can={can} /></div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2"> <UsageBadge s={d.usage_type} /> <StatusBadge s={d.status} /> </div>
                <div className="mt-3 grid grid-cols-1 gap-2 text-[13px]">
                  {([["maintenance", "Bakım", "Bakım kaydı ekle"], ["verification", "Doğrulama", "Doğrulama kaydı ekle"], ["calibration", "Kalibrasyon", "Kalibrasyon kaydı ekle"]] as const).map(([t, l, ti]) => (
                    <div key={t} className="flex items-start gap-2"> <span className="w-24 shrink-0 text-text-muted text-xs pt-0.5">{l}</span> <div className="min-w-0"><PeriodCell d={d} type={t} title={ti} can={can.maint} /></div> </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="hidden md:block overflow-x-auto overflow-y-visible">
            <table className="eylem-yapiskan min-w-full divide-y divide-[#bfc5ce] dark:divide-gray-700">
              <thead className="bg-surface-100">
                <tr>
                  <th className={th}>Cihaz Bilgileri</th><th className={th}>Cihaz Kodu</th><th className={th}>Kullanım Türü</th><th className={th}>Durum</th><th className={th}>Bakım</th><th className={th}>Doğrulama</th><th className={th}>Kalibrasyon</th>
                  <th className="px-6 py-3 text-right text-[11px] font-semibold text-gray-600 dark:text-gray-300 uppercase">İşlemler</th>
                </tr>
                <tr className="border-t border-[#bfc5ce] dark:border-gray-500 bg-gray-50/40 dark:bg-gray-700/30">
                  <th className="px-3 py-2 align-top"> <input type="text" placeholder="Cihaz adı / model" aria-label="Cihaz adı veya modele göre süz" value={txt.device_info} onChange={(e) => yaz("device_info", e.target.value)} className={tIn} /> </th>
                  <th className="px-3 py-2 align-top"> <input type="text" placeholder="Cihaz kodu" aria-label="Cihaz koduna göre süz" value={txt.serial_number} onChange={(e) => yaz("serial_number", e.target.value)} className={tIn} /> </th>
                  <th className="px-3 py-2 align-top"> <select aria-label="Kullanım türüne göre süz" value={f.usage_type} onChange={(e) => sec("usage_type", e.target.value)} className={tSel}> <option value="">Tümü</option> <option value="field">Saha</option> <option value="intermediate_verification">Ara Doğrulama</option> </select> </th>
                  <th className="px-3 py-2 align-top"> <select aria-label="Duruma göre süz" value={f.status} onChange={(e) => sec("status", e.target.value)} className={tSel}> <option value="">Tümü</option> <option value="active">Aktif</option> <option value="inactive">Pasif</option> <option value="maintenance">Bakımda</option> </select> </th>
                  {([["maintenance_state", "Bakım durumuna göre süz"], ["verification_state", "Doğrulama durumuna göre süz"], ["calibration_state", "Kalibrasyon durumuna göre süz"]] as const).map(([k, a]) => (
                    <th key={k} className="px-3 py-2 align-top"> <select aria-label={a} value={f[k]} onChange={(e) => sec(k, e.target.value)} className={tSel}> <option value="">Tümü</option> {DURUM.map(([v, t]) => <option key={v} value={v}>{t}</option>)} </select> </th>
                  ))}
                  <th className="px-3 py-2 align-top" />
                </tr>
              </thead>
              <tbody id="devices-table-body" className="bg-surface-0 divide-y divide-[#bfc5ce] dark:divide-gray-700 text-[13px]" style={dimmed ? { opacity: 0.45 } : undefined}>
                {res.data.map((d) => (
                  <tr key={d.id} className="hover:bg-surface-100/50 transition-colors">
                    <td className="px-6 py-2"> <div className="flex flex-col"> <Link href={`/admin/devices/${d.id}`} className="font-bold text-text-primary hover:text-brand-600 hover:underline">{d.name}</Link> <div className="text-[11px] text-gray-500 mt-0.5 dark:text-gray-400"> {atamaEtiketi(d)} </div> </div> </td>
                    <td className="px-6 py-2"> <span className="font-mono text-[12px] text-text-secondary bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded"> {d.serial_number || "-"} </span> </td>
                    <td className="px-6 py-2"> <UsageBadge s={d.usage_type} /> </td>
                    <td className="px-6 py-2"> <StatusBadge s={d.status} /> </td>
                    <td className="px-6 py-2 text-left"> <PeriodCell d={d} type="maintenance" title="Bakım kaydı ekle" can={can.maint} /> </td>
                    <td className="px-6 py-2 text-left"> <PeriodCell d={d} type="verification" title="Doğrulama kaydı ekle" can={can.maint} /> </td>
                    <td className="px-6 py-2 text-left"> <PeriodCell d={d} type="calibration" title="Kalibrasyon kaydı ekle" can={can.maint} /> </td>
                    <td className="px-6 py-4 text-right"> <DeviceMenu id={d.id} onek="" acik={acik} setAcik={setAcik} onDelete={() => setSilinecek(d.id)} can={can} /> </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div id="empty-state" className={`${bos ? "" : "hidden "}px-6 py-12 text-center`}>
            <svg className="mx-auto h-12 w-12 text-gray-500 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"> <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z" /> </svg>
            <h3 className="mt-2 text-sm font-medium text-text-primary">Cihaz bulunamadı</h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Arama kriterlerinize uygun cihaz bulunamadı.</p>
          </div>
          <div className="px-4 md:px-6 py-4 border-t border-surface-200">
            <div className="md:hidden space-y-3">
              <div className="text-sm text-center text-text-secondary"> <span id="showing-text-mobile">{res.recordsFiltered > 0 ? `${res.recordsFiltered} kayıttan ${start} - ${end} arası` : "0 kayıt"}</span> </div>
              <div className="flex items-center justify-center gap-2">
                <button id="prev-page-mobile" type="button" aria-label="Önceki sayfa" disabled={page === 0} onClick={() => page > 0 && setPage(page - 1)} className={`shrink-0 flex items-center justify-center w-10 h-10 border border-surface-200 rounded-md bg-surface-0 text-text-secondary hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${FR}`}> <span className="material-icons text-base" aria-hidden="true">chevron_left</span> </button>
                <div className="flex items-center gap-1" id="page-numbers-mobile"> {pageBtns} </div>
                <button id="next-page-mobile" type="button" aria-label="Sonraki sayfa" disabled={page >= total - 1} onClick={() => page < total - 1 && setPage(page + 1)} className={`shrink-0 flex items-center justify-center w-10 h-10 border border-surface-200 rounded-md bg-surface-0 text-text-secondary hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${FR}`}> <span className="material-icons text-base" aria-hidden="true">chevron_right</span> </button>
              </div>
            </div>
            <div className="hidden md:flex items-center justify-between">
              <div className="text-sm text-text-secondary"> <span id="showing-text">{res.recordsFiltered > 0 ? `${res.recordsFiltered} kayıttan ${start} - ${end} arası gösteriliyor` : "0 kayıt gösteriliyor"}</span> </div>
              <div className="flex items-center gap-2">
                <button id="prev-page" type="button" disabled={page === 0} onClick={() => page > 0 && setPage(page - 1)} className={`px-3 py-2 border border-surface-200 rounded-md bg-surface-0 text-text-secondary hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm ${FR}`}> Önceki </button>
                <div className="flex items-center gap-1" id="page-numbers"> {pageBtns} </div>
                <button id="next-page" type="button" disabled={page >= total - 1} onClick={() => page < total - 1 && setPage(page + 1)} className={`px-3 py-2 border border-surface-200 rounded-md bg-surface-0 text-text-secondary hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm ${FR}`}> Sonraki </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <AlertDialog open={silinecek !== null} tone="danger" title="Cihazı Sil" text="Bu cihazı silmek istediğinizden emin misiniz? Bu işlem geri alınamaz." ok="Sil" cancel="İptal"
        onOk={() => silinecek !== null && sil(silinecek)} onCancel={() => setSilinecek(null)} />
    </div>
  );
}
