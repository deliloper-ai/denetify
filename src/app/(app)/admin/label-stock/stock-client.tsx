"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { QrScannerModal } from "@/components/reports/qr-scanner";
import { filterInput, fmt, normalizeCode, Pager, Skeleton, thCls, type Meta } from "./lbl-ui";

type St = "all" | "blank" | "assigned" | "void";
type Row = { id: number; code: string; status: "blank" | "assigned" | "void"; offline?: boolean; report_id: number | null; report_number: string | null; report_name: string | null; report_hidden: boolean; assigned_by: string | null; assigned_at: string | null; batch_id: number | null; batch_date: string | null };
type Lbl = { code: string; status: "blank" | "assigned" | "void"; report_id: number | null; report_number: string | null; report_hidden: boolean; assigned_by: string | null; assigned_at: string | null };
type Rep = { id: number; report_number: string | null; name: string | null; company?: string; serial_no?: string; location?: string; assigned_user?: string };

const TAB_ACTIVE = "bg-brand-600 text-white shadow-sm", TAB_IDLE = "text-text-secondary hover:bg-surface-100";
const TAB_BASE = "inline-flex items-center gap-2 px-3 sm:px-4 py-2 rounded text-sm font-medium transition-colors whitespace-nowrap";
const STATUS_TEXT = { blank: "Boş", assigned: "Tanımlı", void: "İptal" };
const STATUS_CLS = { blank: "bg-slate-100 text-slate-700 dark:bg-gray-700 dark:text-slate-200", assigned: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400", void: "bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400" };
const FILTERS = [["code", "DZL-K7M2QX"], ["report", "Rapor no"], ["user", "Personel"], ["batch", "Parti no"]] as const;
const MSG_CLS = { ok: "bg-green-50 text-green-800 dark:bg-green-900/30 dark:text-green-400", err: "bg-red-50 text-red-800 dark:bg-red-900/30 dark:text-red-400", info: "bg-blue-50 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400" };

export function StockClient() {
  const [status, setStatus] = useState<St>("all");
  const [page, setPage] = useState(1);
  const [per, setPer] = useState("25");
  const [f, setF] = useState<Record<string, string>>({});
  const [applied, setApplied] = useState<Record<string, string>>({});
  const [rows, setRows] = useState<Row[] | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [counts, setCounts] = useState({ blank: 0, assigned: 0, void: 0 });
  const [err, setErr] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sel, setSel] = useState<number[]>([]);
  const [confirm, setConfirm] = useState<number[] | null>(null);
  const [scan, setScan] = useState<null | "query" | "match">(null);
  const [matchOpen, setMatchOpen] = useState(false);
  const [tick, setTick] = useState(0);
  const inflight = useRef<AbortController | null>(null);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  useEffect(() => {
    inflight.current?.abort();
    const ctrl = new AbortController(); inflight.current = ctrl;
    const qs = new URLSearchParams({ status, page: String(page), per_page: per });
    Object.entries(applied).forEach(([k, v]) => v.trim() && qs.set(`f_${k}`, v.trim()));
    queueMicrotask(() => { setLoading(true); setErr(false); });
    fetch(`/admin/label-stock/data?${qs}`, { headers: { Accept: "application/json" }, credentials: "same-origin", signal: ctrl.signal })
      .then((r) => r.json()).then((j) => { setRows(j.data); setMeta(j.meta); setCounts(j.counts); setSel([]); setLoading(false); })
      .catch((e) => { if (e?.name !== "AbortError") { setErr(true); setLoading(false); } });
    return () => ctrl.abort();
  }, [status, page, per, applied, tick]);

  const go = (p: number) => { if (p < 1 || (meta && p > meta.last_page)) return; setPage(p); reload(); };
  const apply = () => { setApplied({ ...f }); setPage(1); reload(); };
  const clear = () => { setF({}); setApplied({}); setPage(1); reload(); };
  const voidSelected = () => { if (!sel.length) { toast.warning("Önce karekod seçin."); return; } setConfirm(sel); };
  const doVoid = async () => {
    const ids = confirm ?? []; setConfirm(null);
    try {
      const j = await (await fetch("/admin/label-stock/void", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ ids }) })).json();
      toast.success(j.message || "Tamam"); reload();
    } catch { toast.error("İptal işlemi başarısız."); }
  };
  const tab = (k: St, label: string, n: number) => (
    <button type="button" data-status={k} onClick={() => { setStatus(k); setPage(1); reload(); }} className={`lbl-tab ${TAB_BASE} ${status === k ? TAB_ACTIVE : TAB_IDLE}`}>
      {label} <span className={`lbl-badge ${status === k ? "bg-white/25 text-white" : "bg-surface-100 text-text-secondary"}`}>{fmt(n)}</span>
    </button>
  );
  const empty = !loading && !err && rows?.length === 0;

  return (
    <div className="space-y-6">
      <div className="px-4 sm:px-6 lg:px-8">
        <div className="bg-surface-0 border border-surface-200 shadow-sm rounded p-4 sm:p-5">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-lg font-semibold text-text-primary flex items-center gap-2"><i className="material-icons text-slate-500 dark:text-slate-400 text-[22px]" aria-hidden="true">inventory_2</i> Stoklarım</h1>
              <p className="text-sm text-text-secondary mt-1 leading-relaxed">Üretilmiş karekod etiketlerinin tamamı. Sahada etiketi ekipmana yapıştırdıktan sonra raporu açıp <strong>Karekod Ata</strong> ile okutun — çevrimdışı da çalışır.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
              <button type="button" onClick={() => setScan("query")} className="inline-flex items-center gap-2 px-3 py-2 bg-surface-100 hover:bg-surface-200 text-text-secondary text-crm font-medium rounded transition-colors"><i className="material-icons text-[18px]" aria-hidden="true">qr_code_scanner</i> <span className="hidden sm:inline">Okut</span></button>
              <button type="button" onClick={() => setMatchOpen(true)} className="inline-flex items-center gap-2 px-3 py-2 bg-slate-700 hover:bg-slate-800 text-white text-crm font-medium rounded transition-colors"><i className="material-icons text-[18px]" aria-hidden="true">link</i> <span className="hidden sm:inline">Rapor Eşleştir</span><span className="sm:hidden">Eşleştir</span></button>
              <Link href="/admin/label-stock/batches" className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-crm font-medium rounded transition-colors"><i className="material-icons text-[18px]" aria-hidden="true">add</i> <span className="hidden sm:inline">Yeni Karekod Üret</span><span className="sm:hidden">Üret</span></Link>
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 sm:px-6 lg:px-8">
        <div className="bg-surface-0 border border-surface-200 shadow-sm rounded p-2 relative">
          <div className="flex items-center gap-1 overflow-x-auto scrollbar-hide" data-kaydirma-ipucu="">
            {tab("all", "Tümü", counts.blank + counts.assigned + counts.void)}{tab("blank", "Boş", counts.blank)}{tab("assigned", "Tanımlı", counts.assigned)}{tab("void", "İptal", counts.void)}
          </div>
        </div>
      </div>

      <div className="px-4 sm:px-6 lg:px-8">
        <div className="bg-surface-0 border border-surface-200 shadow-sm rounded">
          <div className="px-4 md:px-6 py-4 border-b border-surface-200">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <label className="flex items-center gap-2 text-sm text-text-secondary">
                <span className="hidden sm:inline">Göster:</span>
                <select id="per-page" value={per} onChange={(e) => { setPer(e.target.value); setPage(1); reload(); }} className="px-3 py-1.5 border border-surface-200 rounded bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 text-crm">
                  {["10", "25", "50", "100"].map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
                <span className="hidden sm:inline">kayıt</span>
              </label>
              <div className="flex items-center gap-2">
                <button type="button" onClick={apply} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-brand-600 hover:bg-brand-700 text-white text-crm font-medium rounded transition-colors"><i className="material-icons text-[16px]" aria-hidden="true">filter_alt</i> Filtrele</button>
                <button type="button" onClick={clear} className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-surface-200 text-text-secondary hover:bg-surface-100 text-crm font-medium rounded transition-colors"><i className="material-icons text-[16px]" aria-hidden="true">close</i> <span className="hidden sm:inline">Temizle</span></button>
                <button type="button" onClick={voidSelected} className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-surface-200 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 text-crm font-medium rounded transition-colors"><i className="material-icons text-[16px]" aria-hidden="true">block</i> <span className="hidden sm:inline">İptal Et</span></button>
              </div>
            </div>
          </div>
          <div className="dzl-scroll" style={loading ? { opacity: 0.45, pointerEvents: "none" } : undefined}>
            <table className="dzl-table dzl-table-labels">
              <thead className="bg-surface-50 border-b border-surface-200">
                <tr>
                  <th className="px-4 py-3 text-center"><input type="checkbox" checked={!!rows?.length && sel.length === rows.length} onChange={(e) => setSel(e.target.checked ? (rows ?? []).map((r) => r.id) : [])} className="w-4 h-4 rounded border-surface-200 bg-surface-0 text-brand-600 dark:text-brand-400 focus:ring-2 focus:ring-brand-600 cursor-pointer accent-brand-600" /></th>
                  <th className={thCls}>Karekod</th><th className={thCls}>Durum</th><th className={thCls}>Bağlı Rapor</th><th className={thCls}>Tanımlayan</th><th className={thCls}>Parti</th>
                </tr>
                <tr className="bg-surface-0 border-b border-surface-200">
                  <th className="px-3 py-2" />
                  {FILTERS.flatMap(([k, ph], i) => [
                    i === 1 ? <th key="st" className="px-3 py-2 align-top" /> : null,
                    <th key={k} className="px-3 py-2 align-top"><input autoComplete="off" type="text" data-filter-key={k} placeholder={ph} inputMode={k === "batch" ? "numeric" : undefined} value={f[k] ?? ""}
                      onChange={(e) => setF({ ...f, [k]: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); apply(); } }} className={`lbl-filter ${filterInput}`} /></th>,
                  ])}
                </tr>
              </thead>
              <tbody className="bg-surface-0 divide-y divide-surface-200">
                {loading && !rows ? <Skeleton cols={6} rows={6} /> : err ? (
                  <tr><td colSpan={6} className="px-4 py-10 text-center text-red-600">Liste yüklenemedi. <button type="button" onClick={reload} className="underline font-medium">Tekrar dene</button></td></tr>
                ) : (rows ?? []).map((l) => (
                  <tr key={l.id} className="hover:bg-surface-50 transition-colors">
                    <td className="px-4 py-3 text-center"><input type="checkbox" checked={sel.includes(l.id)} onChange={(e) => setSel(e.target.checked ? [...sel, l.id] : sel.filter((x) => x !== l.id))} className="lbl-cb w-4 h-4 rounded border-surface-200 text-brand-600 focus:ring-2 focus:ring-brand-600 accent-brand-600" /></td>
                    <td className="px-4 py-3"><span className="font-mono text-crm font-semibold text-text-primary">{l.code}</span></td>
                    <td className="px-4 py-3"><span className={`inline-flex px-2 py-0.5 text-caption font-medium rounded ${STATUS_CLS[l.status] ?? ""}`}>{STATUS_TEXT[l.status] ?? l.status}</span>
                      {l.offline && <span className="ml-1 inline-flex px-2 py-0.5 text-caption rounded bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" title="Çevrimdışı atandı">offline</span>}</td>
                    <td className="px-4 py-3">{l.report_hidden ? <span className="text-text-muted text-caption">Kapsamınız dışındaki bir rapora bağlı</span> : l.report_id ? (<>
                      <a href={`/admin/reports/${l.report_id}`} className="text-brand-600 hover:underline font-medium text-crm">{l.report_number || `#${l.report_id}`}</a><div className="text-caption text-text-muted truncate">{l.report_name || ""}</div>
                    </>) : <span className="text-text-muted">—</span>}</td>
                    <td className="px-4 py-3 text-crm text-text-secondary">{l.assigned_by ? <>{l.assigned_by}<div className="text-caption text-text-muted">{l.assigned_at || ""}</div></> : <span className="text-text-muted">—</span>}</td>
                    <td className="px-4 py-3 text-caption text-text-muted">#{l.batch_id}<br />{l.batch_date || ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={empty ? "px-6 py-12 text-center" : "hidden"}>
            <i className="material-icons text-5xl text-gray-400" aria-hidden="true">qr_code_2</i>
            <h3 className="mt-2 text-crm font-medium text-text-primary">Karekod bulunamadı</h3>
            <p className="mt-1 text-crm text-text-muted">Süzgeçlere uyan kayıt yok. <Link href="/admin/label-stock/batches" className="text-brand-600 dark:text-brand-400 hover:underline font-medium">Baskılarım</Link> sayfasından yeni karekod üretebilirsiniz.</p>
          </div>
          <Pager meta={meta} go={go} unit="kayıt" />
        </div>
      </div>

      <AlertDialog open={!!confirm} tone="danger" title={`${confirm?.length ?? 0} karekod iptal edilecek`} text="Yalnız BOŞ olanlar iptal edilir; bir rapora bağlı olanlara dokunulmaz. İptal edilen etiket dolaşımdan kalkar ve yeniden basılmaz." ok="İptal Et" cancel="Vazgeç" onOk={doVoid} onCancel={() => setConfirm(null)} />
      <QrScannerModal open={scan === "query"} title="Etiket Sorgula" hint="Etiketi okutun; stokta hangi durumda olduğunu gösterelim." onClose={() => setScan(null)}
        onResult={async (v) => { const c = normalizeCode(v); setF({ ...f, code: c }); setApplied({ ...applied, code: c }); setStatus("all"); setPage(1); reload(); return { close: true }; }} />
      {matchOpen && <MatchModal onClose={() => setMatchOpen(false)} onDone={reload} />}
    </div>
  );
}

function MatchModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [code, setCode] = useState("");
  const [label, setLabel] = useState<Lbl | null>(null);
  const [msg, setMsg] = useState<{ k: keyof typeof MSG_CLS; t: string } | null>(null);
  const [q, setQ] = useState("");
  const [reps, setReps] = useState<{ rows: Rep[]; meta: { searched?: boolean; capped?: boolean } } | "loading" | "error">("loading");
  const [busy, setBusy] = useState<number | null>(null);
  const [ask, setAsk] = useState<{ codes: string[]; id: number } | null>(null);
  const [scan, setScan] = useState(false);
  const codeRef = useRef<HTMLInputElement>(null), searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => { setTimeout(() => codeRef.current?.focus(), 50); }, []);

  const loadReports = useCallback((s: string) => {
    setReps("loading");
    fetch(`/api/reports/label-assignable${s ? `?q=${encodeURIComponent(s)}` : ""}`, { credentials: "same-origin", headers: { Accept: "application/json" } })
      .then((r) => r.json()).then((j) => setReps({ rows: j.data || [], meta: j.meta || {} })).catch(() => setReps("error"));
  }, []);
  useEffect(() => {
    if (label?.status !== "blank") return;
    const t = setTimeout(() => loadReports(q.trim()), q ? 350 : 0);
    return () => clearTimeout(t);
  }, [q, label, loadReports]);

  const lookup = async (value = code) => {
    const v = value.trim();
    if (!v) { setMsg({ k: "err", t: "Karekod okutun ya da kodu yazın." }); return; }
    setMsg({ k: "info", t: "Etiket aranıyor..." });
    try {
      const r = await fetch("/api/reports/label-lookup", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", Accept: "application/json", "X-No-Form-Errors": "1" }, body: JSON.stringify({ value: v }) });
      const j = await r.json();
      if (!r.ok) { setLabel(null); setMsg({ k: "err", t: j.message || "Etiket bulunamadı." }); return; }
      setLabel(j.data); setMsg(null);
      if (j.data.status === "blank") { setQ(""); setTimeout(() => searchRef.current?.focus(), 50); }
    } catch { setMsg({ k: "err", t: "Bağlantı hatası." }); }
  };
  const doMatch = async (id: number, flags?: { replace?: boolean; allow_multiple?: boolean }) => {
    if (!label || busy) return;
    setBusy(id); setMsg({ k: "info", t: "Bağlanıyor..." });
    try {
      const r = await fetch(`/api/reports/${id}/labels`, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", Accept: "application/json", "X-No-Form-Errors": "1" }, body: JSON.stringify({ value: label.code, ...flags }) });
      const j = await r.json();
      if (r.ok) {
        setMsg({ k: "ok", t: j.message }); toast.success(j.message); onDone();
        setTimeout(() => { setLabel(null); setCode(""); setBusy(null); codeRef.current?.focus(); }, 900);
        return;
      }
      setBusy(null);
      if (j.code === "report_has_label") { setMsg(null); setAsk({ codes: j.existing || [], id }); return; }
      setMsg({ k: "err", t: j.message || "Bağlanamadı." });
    } catch { setBusy(null); setMsg({ k: "err", t: "Bağlantı hatası." }); }
  };

  const info = label && (label.status === "assigned" ? (
    <div className="mt-2 rounded border px-3 py-2.5 text-crm border-amber-200 bg-amber-50 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800">
      <strong className="font-mono">{label.code}</strong> {label.report_hidden ? "kapsamınız dışındaki bir rapora bağlı." : <>zaten <strong>{label.report_number || `#${label.report_id}`}</strong> raporuna bağlı.</>}
      <div className="text-caption mt-0.5">{label.assigned_by || ""} · {label.assigned_at || ""}</div>
    </div>
  ) : label.status === "void" ? (
    <div className="mt-2 rounded border px-3 py-2.5 text-crm border-red-200 bg-red-50 text-red-800 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800"><strong className="font-mono">{label.code}</strong> iptal edilmiş. Bu etiket kullanılamaz.</div>
  ) : (
    <div className="mt-2 rounded border px-3 py-2.5 text-crm border-emerald-200 bg-emerald-50 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800"><strong className="font-mono">{label.code}</strong> boş ve kullanıma hazır.</div>
  ));

  return createPortal(<>
    <div role="dialog" aria-modal="true" aria-labelledby="match-modal-title" className="fixed inset-0 z-50 flex justify-center bg-black/50 dzl-modal-wrap" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-surface-0 shadow-lg flex flex-col dzl-modal-panel w-full">
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b border-surface-200 flex-shrink-0">
          <h3 id="match-modal-title" className="text-crm font-semibold text-text-primary flex items-center gap-2"><i className="material-icons text-slate-500 dark:text-slate-400 text-[20px]" aria-hidden="true">link</i> Rapor Eşleştir</h3>
          <button type="button" onClick={onClose} aria-label="Kapat" className="w-8 h-8 rounded flex items-center justify-center text-text-secondary hover:bg-surface-100"><i className="material-icons text-[20px]" aria-hidden="true">close</i></button>
        </div>
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          <div>
            <p className="text-caption font-semibold text-text-muted uppercase tracking-wide mb-2">1. Karekod Etiketi</p>
            <div className="flex gap-2">
              <input ref={codeRef} value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); lookup(); } }} type="text" aria-label="Karekod Etiketi" placeholder="DZL-K7M2QX" autoComplete="off" className="flex-1 min-w-0 px-3 py-2.5 text-crm border border-surface-200 rounded bg-surface-0 text-text-primary placeholder:text-text-muted focus:ring-2 focus:ring-brand-600 dzl-code-input" />
              <button type="button" onClick={() => setScan(true)} title="Kamerayla okut" aria-label="Kamerayla okut" className="flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-2.5 bg-surface-100 hover:bg-surface-200 text-text-secondary text-crm font-medium rounded transition-colors"><i className="material-icons text-[18px]" aria-hidden="true">qr_code_scanner</i></button>
              <button type="button" onClick={() => lookup()} className="flex-shrink-0 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white text-crm font-medium rounded transition-colors">Bul</button>
            </div>
            {info}
          </div>
          {label?.status === "blank" && (
            <div>
              <p className="text-caption font-semibold text-text-muted uppercase tracking-wide mb-2">2. Rapor Seç</p>
              <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} type="text" aria-label="Rapor ara" placeholder="Rapor no, seri no veya konum ara" autoComplete="off" className="w-full px-3 py-2.5 text-crm border border-surface-200 rounded bg-surface-0 text-text-primary placeholder:text-text-muted focus:ring-2 focus:ring-brand-600" />
              <div className="mt-2 space-y-2 max-h-72 overflow-y-auto">
                {reps === "loading" ? <p className="text-crm text-text-muted py-3 text-center">Aranıyor...</p>
                  : reps === "error" ? <p className="text-crm text-red-600 py-3 text-center dark:text-red-400">Raporlar yüklenemedi.</p>
                  : !reps.rows.length ? <p className="text-crm text-text-muted py-3 text-center">{reps.meta.searched ? "Aramanıza uyan rapor bulunamadı." : "Uygun rapor bulunamadı."}</p>
                  : <>
                    {reps.meta.searched ? reps.meta.capped && <p className="text-caption text-text-muted pb-1">İlk {reps.rows.length} sonuç — aramanızı daraltın.</p>
                      : <p className="text-caption text-text-muted pb-1">Son {reps.rows.length} rapor gösteriliyor — aradığınız yoksa yukarıdan arayın.</p>}
                    {reps.rows.map((r) => {
                      const sub = [r.company, r.serial_no, r.location, r.assigned_user].filter(Boolean).join(" · ");
                      return (
                        <button key={r.id} type="button" disabled={busy === r.id} onClick={() => doMatch(r.id)} className="match-item w-full text-left border border-surface-200 rounded px-3 py-2.5 hover:bg-surface-50 transition-colors">
                          <div className="flex items-center justify-between gap-2"><span className="text-crm font-semibold text-text-primary">{r.report_number || `#${r.id}`}</span><i className="material-icons text-text-muted text-[18px]">chevron_right</i></div>
                          <div className="text-caption text-text-secondary mt-0.5">{r.name || ""}</div>
                          {sub && <div className="text-caption text-text-muted mt-0.5">{sub}</div>}
                        </button>
                      );
                    })}
                  </>}
              </div>
            </div>
          )}
          {msg && <p role="status" className={`text-crm rounded px-3 py-2.5 leading-relaxed ${MSG_CLS[msg.k]}`}>{msg.t}</p>}
        </div>
      </div>
    </div>
    {ask && (
      <div role="dialog" aria-modal="true" aria-label="Bu raporda zaten karekod var" className="fixed inset-0 z-[10050] flex items-center justify-center bg-black/50 p-4" onClick={(e) => { if (e.target === e.currentTarget) setAsk(null); }}>
        <div className="bg-surface-0 rounded-lg shadow-xl border border-surface-200 w-full max-w-md p-5">
          <h3 className="text-crm font-semibold text-text-primary flex items-center gap-2 mb-1"><span className="material-icons text-amber-500 text-[20px]" aria-hidden="true">qr_code_2</span>Bu raporda zaten karekod var</h3>
          <p className="text-caption text-text-muted mb-4">Bağlı: <span className="font-mono font-semibold text-text-primary">{ask.codes.join(", ")}</span>. Ne yapmak istersiniz?</p>
          <div className="space-y-2">
            <button autoFocus onClick={() => { const id = ask.id; setAsk(null); doMatch(id, { replace: true }); }} className="w-full text-left px-4 py-3 rounded border border-surface-200 hover:bg-surface-50 transition-colors"><div className="text-crm font-semibold text-text-primary">Değiştir</div><div className="text-caption text-text-muted">Eski karekod(lar) boş stoğa döner, yenisi bağlanır.</div></button>
            <button onClick={() => { const id = ask.id; setAsk(null); doMatch(id, { allow_multiple: true }); }} className="w-full text-left px-4 py-3 rounded border border-surface-200 hover:bg-surface-50 transition-colors"><div className="text-crm font-semibold text-text-primary">Yine de Ekle</div><div className="text-caption text-text-muted">Rapor birden fazla karekod taşır.</div></button>
            <button onClick={() => setAsk(null)} className="w-full px-4 py-2.5 rounded text-crm font-medium text-text-secondary bg-surface-100 hover:bg-surface-200 transition-colors">Vazgeç</button>
          </div>
        </div>
      </div>
    )}
    <QrScannerModal open={scan} title="Etiketi Okut" hint="Eşleştirilecek karekod etiketini kameraya gösterin." onClose={() => setScan(false)}
      onResult={async (v) => { const c = normalizeCode(v); setCode(c); lookup(c); return { close: true }; }} />
  </>, document.body);
}
