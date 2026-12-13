"use client";

/* Orijinal /js/pages/leaves-hub.js (Alpine leaveHub) birebir React karşılığı. */

import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { DateInput } from "@/components/ui/flatpickr";

type Tip = { id: number; name: string; color: string | null; icon: string | null; is_paid: boolean; requires_document: boolean; counts_against_annual: boolean; max_days_per_year: number | null; max_days_per_request: number | null; is_active: boolean };
type Talep = { id: number; user: { id: number; name: string; email: string | null }; leave_type: { name: string; color: string | null; icon: string | null }; start_date: string; end_date: string; days_count: number; half_day: boolean; status: string; status_label: string };
type Bakiye = { leave_type_id: number; name: string; color: string; icon: string; is_cumulative: boolean; is_unlimited?: boolean; is_paid?: boolean; entitled_days: number; used_days: number; remaining_days: number; approved_days?: number; pending_days?: number };
type Ozet = { user_id: number; hire_date: string | null; years_of_service: number | null; balances: Bakiye[]; total_accrued?: number } | null;
type Sekme = "mine" | "pending" | "all";
type Pg = { page: number; perPage: number; total: number; lastPage: number };
type Yetki = { default: string; canManage: boolean; canApprove: boolean; canReject: boolean; canTypes: boolean; canCreate: boolean; canCancel: boolean; canCreateForOthers: boolean };
export type HubSSR = { types: Tip[]; mine: { data: Talep[]; pagination: { total: number; per_page: number; last_page: number } }; balance: Ozet; tabCounts: Record<string, number>; currentUserId: number; staff: { id: number; name: string; email: string | null }[]; tatiller: Record<string, number>; bayramYillari: number[] };

const STATUS: Record<string, string> = { pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-200", approved: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200", rejected: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200", cancelled: "bg-gray-100 text-gray-800 dark:bg-gray-900/40 dark:text-gray-200" };
const fmtDate = (d: string | null | undefined) => { if (!d) return "-"; const [y, m, g] = d.split("-"); return `${g}.${m}.${y}`; };
const formatDays = (n: unknown) => { const v = Number(n); return isNaN(v) ? "0" : v % 1 === 0 ? String(v) : v.toFixed(1).replace(/\.0$/, "").replace(".", ","); };
const BOS_FORM = { target_user_id: "", leave_type_id: "", start_date: "", end_date: "", reason: "", attachment: null as File | null, half_day: false, half_day_part: null as string | null };
const SEKME_SINIF = (on: boolean) => `${on ? "border-blue-600 text-blue-600 dark:text-blue-400" : "border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-200 dark:text-gray-400"} px-4 py-3 text-sm font-medium border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap`;
const ROZET = (on: boolean) => `${on ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300" : "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300"} ml-1 inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-bold rounded-full min-w-[18px]`;

async function api(url: string) {
  let res: Response;
  try { res = await fetch(url, { headers: { Accept: "application/json" } }); } catch { toast.error("Sunucuya ulaşılamadı; veriler yüklenemedi."); return null; }
  let json: Record<string, unknown> | null = null;
  try { json = await res.json(); } catch { json = null; }
  if (!res.ok) toast.error((json && (json.message as string)) || `Veriler yüklenemedi (HTTP ${res.status}).`);
  return json as { data?: unknown; pagination?: { total?: number; last_page?: number; per_page?: number } } | null;
}

export function LeaveHub({ can, ssr }: { can: Yetki; ssr: HubSSR }) {
  const [tab, setTab] = useState<string>(can.default || "mine");
  const [types] = useState<Tip[]>(ssr.types);
  const [summary, setSummary] = useState<Ozet>(ssr.balance);
  const [tabCounts, setTabCounts] = useState(ssr.tabCounts);
  const [items, setItems] = useState<Record<Sekme, Talep[]>>({ mine: ssr.mine.data, pending: [], all: [] });
  const [loading, setLoading] = useState<Record<Sekme, boolean>>({ mine: false, pending: false, all: false });
  const [pg, setPg] = useState<Record<Sekme, Pg>>({ mine: { page: 1, perPage: ssr.mine.pagination.per_page ?? 25, total: ssr.mine.pagination.total ?? 0, lastPage: ssr.mine.pagination.last_page ?? 1 }, pending: { page: 1, perPage: 25, total: 0, lastPage: 1 }, all: { page: 1, perPage: 25, total: 0, lastPage: 1 } });
  const [filters, setFilters] = useState({ status: "", leave_type_id: "", from: "", to: "" });
  const [createOpen, setCreateOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectId, setRejectId] = useState<number | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [form, setForm] = useState(BOS_FORM);
  const [onay, setOnay] = useState<{ title: string; message: string; type: "success" | "warning"; coz: (v: boolean) => void } | null>(null);

  const load = useCallback(async (s: Sekme, p: Pg, f = filters) => {
    setLoading((l) => ({ ...l, [s]: true }));
    try {
      const params = new URLSearchParams({ page: String(p.page), per_page: String(p.perPage) });
      if (s === "mine" && can.canManage) params.append("user_id", String(ssr.currentUserId));
      if (s === "pending") params.set("status", "pending");
      if (s === "all") Object.entries(f).forEach(([k, v]) => { if (v) params.append(k, v); });
      const [json, bal] = await Promise.all([api(`/api/leave-requests?${params}`), s === "mine" ? api("/api/leave-requests/balance") : Promise.resolve(null)]);
      setItems((it) => ({ ...it, [s]: (json?.data as Talep[]) || [] }));
      if (s === "mine") setSummary((bal?.data as Ozet) || null);
      const pa = json?.pagination;
      if (pa) {
        setPg((x) => ({ ...x, [s]: { ...p, total: pa.total ?? 0, lastPage: pa.last_page ?? 1 } }));
        if (s !== "all" || !Object.values(f).some((v) => v)) setTabCounts((c) => ({ ...c, [s]: pa.total ?? 0 }));
      }
    } finally { setLoading((l) => ({ ...l, [s]: false })); }
  }, [can.canManage, ssr.currentUserId, filters]);

  useEffect(() => {
    queueMicrotask(() => {
      if (tab === "pending") load("pending", pg.pending);
      if (tab === "all" && can.canManage) load("all", pg.all);
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function switchTab(t: string) {
    setTab(t);
    if (t === "mine" && items.mine.length === 0) load("mine", pg.mine);
    if (t === "pending") load("pending", pg.pending);
    if (t === "all" && can.canManage) load("all", pg.all);
  }
  const yenileHepsi = () => { load("mine", pg.mine); load("pending", pg.pending); if (can.canManage) load("all", pg.all); };
  function gotoPage(s: Sekme, page: number) { const p = pg[s]; const n = Math.max(1, Math.min(p.lastPage, page || 1)); if (n !== p.page) load(s, { ...p, page: n }); }
  function changePerPage(s: Sekme, v: string) { load(s, { ...pg[s], perPage: parseInt(v) || 25, page: 1 }); }
  function filtreDegis(k: keyof typeof filters, v: string) { const f = { ...filters, [k]: v }; setFilters(f); load("all", { ...pg.all, page: 1 }, f); }
  function exportCsv() { const params = new URLSearchParams({ tab }); if (tab === "all") Object.entries(filters).forEach(([k, v]) => { if (v) params.append(k, v); }); window.location.assign(`/admin/leaves/export?${params}`); }

  const selectedType = types.find((t) => String(t.id) === String(form.leave_type_id));
  const dayCount = useMemo(() => { if (!form.start_date || !form.end_date) return 0; const s = new Date(form.start_date), e = new Date(form.end_date); return e < s ? 0 : Math.floor((e.getTime() - s.getTime()) / 864e5) + 1; }, [form.start_date, form.end_date]);
  const yillikGun = () => {
    const [y1, a1, g1] = form.start_date.split("-").map(Number), [y2, a2, g2] = form.end_date.split("-").map(Number), bit = new Date(y2, a2 - 1, g2);
    let toplam = 0, son = 0;
    for (const d = new Date(y1, a1 - 1, g1); d <= bit; d.setDate(d.getDate() + 1)) {
      const k = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
      son = d.getDay() === 0 ? 0 : 1 - Number(ssr.tatiller[k] || 0); toplam += son;
    }
    if (form.half_day) toplam -= son - Math.min(son, 0.5);
    return toplam;
  };
  const effectiveDays = dayCount ? (selectedType?.counts_against_annual ? yillikGun() : form.half_day ? (dayCount === 1 ? 0.5 : dayCount - 0.5) : dayCount) : 0;
  const bayramUyarisi = (() => { if (!selectedType?.counts_against_annual || !form.start_date || !form.end_date) return false; for (let y = Number(form.start_date.slice(0, 4)); y <= Number(form.end_date.slice(0, 4)); y++) if (!ssr.bayramYillari.includes(y)) return true; return false; })();
  const isOnBehalf = can.canCreateForOthers && !!form.target_user_id;
  const belgeGerekir = (b: Bakiye) => !!types.find((x) => String(x.id) === String(b.leave_type_id))?.requires_document;
  const fset = (p: Partial<typeof form>) => setForm((f) => ({ ...f, ...p }));
  const pencereAlt = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 60); return d.toISOString().slice(0, 10); }, []);
  const pencereUst = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setFullYear(d.getFullYear() + 2); return d.toISOString().slice(0, 10); }, []);

  function openCreate() { setFormError(""); setForm(BOS_FORM); setCreateOpen(true); setTimeout(() => document.getElementById("leave-type-select")?.focus(), 50); }
  useEffect(() => { if (!createOpen) return; const f = (e: KeyboardEvent) => { if (e.key === "Escape") setCreateOpen(false); }; window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f); }, [createOpen]);
  useEffect(() => { if (!rejectOpen) return; const f = (e: KeyboardEvent) => { if (e.key === "Escape" && !actionBusy) setRejectOpen(false); }; window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f); }, [rejectOpen, actionBusy]);

  async function submitCreate(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (form.start_date && form.end_date && form.end_date < form.start_date) { setFormError("Bitiş tarihi başlangıç tarihinden önce olamaz."); fset({ end_date: form.start_date }); return; }
    setBusy(true); setFormError("");
    try {
      const fd = new FormData();
      if (can.canCreateForOthers && form.target_user_id) fd.append("target_user_id", form.target_user_id);
      fd.append("leave_type_id", form.leave_type_id); fd.append("start_date", form.start_date); fd.append("end_date", form.end_date);
      fd.append("half_day", form.half_day ? "1" : "0");
      if (form.half_day && form.half_day_part) fd.append("half_day_part", form.half_day_part);
      if (form.reason) fd.append("reason", form.reason);
      if (form.attachment) fd.append("attachment", form.attachment);
      const res = await fetch("/api/leave-requests", { method: "POST", headers: { Accept: "application/json" }, body: fd }), json = await res.json();
      if (res.ok && json.success) {
        const wasOnBehalf = isOnBehalf;
        setCreateOpen(false); toast.success(json.message || "Talebiniz oluşturuldu.");
        if (wasOnBehalf) { load("pending", pg.pending); if (can.canManage) load("all", pg.all); } else { load("mine", pg.mine); load("pending", pg.pending); }
      } else {
        if (res.status === 422 && json.errors) {
          const kap = document.querySelector(".lh-modal");
          for (const k of Object.keys(json.errors)) kap?.querySelector(`[data-field="${k}"]`)?.classList.add("border-red-500");
        }
        setFormError(json.message || (json.errors && Object.values(json.errors).flat().join(", ")) || "Hata.");
      }
    } catch { setFormError("Sunucu hatası."); } finally { setBusy(false); }
  }

  async function sendAction(id: number, verb: string, payload: Record<string, string>, ok: string) {
    try {
      const res = await fetch(`/api/leave-requests/${id}/${verb}`, { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify(payload || {}) });
      let json: { success?: boolean; message?: string } | null = null;
      try { json = await res.json(); } catch { json = null; }
      if (res.ok && json && json.success) { toast.success(json.message || ok); yenileHepsi(); return true; }
      toast.error((json && json.message) || `İşlem yapılamadı (HTTP ${res.status}).`); return false;
    } catch { toast.error("Sunucuya ulaşılamadı; işlem yapılmadı. Lütfen tekrar deneyin."); return false; }
  }
  async function actionConfirm(id: number, verb: "approve" | "cancel", q: string, ok: string) {
    if (actionBusy) return;
    const cfg = { approve: { type: "success" as const, title: "İzin onayı" }, cancel: { type: "warning" as const, title: "İzin iptali" } }[verb];
    setActionBusy(true);
    try {
      const evet = await new Promise<boolean>((coz) => setOnay({ title: cfg.title, message: q, type: cfg.type, coz }));
      if (!evet) return;
      await sendAction(id, verb, {}, ok);
    } finally { setActionBusy(false); }
  }
  function reject(id: number) { if (actionBusy) return; setRejectId(id); setRejectNote(""); setRejectOpen(true); setTimeout(() => document.getElementById("leave-reject-note")?.focus(), 50); }
  async function submitReject() {
    if (actionBusy || !rejectId) return;
    setActionBusy(true);
    try { const note = rejectNote.trim(); if (await sendAction(rejectId, "reject", note ? { note } : {}, "Reddedildi.")) { setRejectOpen(false); setRejectId(null); setRejectNote(""); } } finally { setActionBusy(false); }
  }

  function renderPagination(s: Sekme) {
    const p = pg[s];
    if (!p || p.total === 0) return null;
    const lastPage = Math.max(1, p.lastPage), cur = p.page, start = Math.max(1, cur - 2), end = Math.min(lastPage, cur + 2);
    const info = `${p.total} kayıttan ${(cur - 1) * p.perPage + 1}–${Math.min(cur * p.perPage, p.total)} arası`;
    const btns: React.ReactNode[] = [];
    if (start > 1) btns.push(<button key="f" type="button" onClick={() => gotoPage(s, 1)} className="pg-btn">1</button>);
    if (start > 2) btns.push(<span key="e1" className="px-1 text-gray-400">…</span>);
    for (let i = start; i <= end; i++) btns.push(<button key={i} type="button" onClick={() => gotoPage(s, i)} className={`pg-btn px-3 py-1.5 text-sm border rounded-md ${i === cur ? "bg-blue-600 text-white border-blue-600" : "bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200 border-gray-300 dark:border-slate-500 hover:bg-gray-50 dark:hover:bg-gray-600"}`}>{i}</button>);
    if (end < lastPage - 1) btns.push(<span key="e2" className="px-1 text-gray-400">…</span>);
    if (end < lastPage) btns.push(<button key="l" type="button" onClick={() => gotoPage(s, lastPage)} className="pg-btn">{lastPage}</button>);
    const nav = "pg-btn px-3 py-1.5 text-sm border border-gray-300 dark:border-slate-500 rounded-md bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200";
    return (
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mt-3 pt-3 border-t border-gray-200 dark:border-gray-600">
        <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400">
          <span>{info}</span>
          <span className="hidden sm:inline text-gray-300">·</span>
          <label className="flex items-center gap-1">
            Sayfa başı:
            <select value={p.perPage} onChange={(e) => changePerPage(s, e.target.value)} className="pg-perpage text-xs border border-gray-300 dark:border-slate-500 rounded px-1.5 py-0.5 bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200">{[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}</select>
          </label>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => gotoPage(s, cur - 1)} className={`${nav} ${cur <= 1 ? "opacity-40 cursor-not-allowed" : "hover:bg-gray-50 dark:hover:bg-gray-600"}`} disabled={cur <= 1}>‹ Önceki</button>
          {btns}
          <button type="button" onClick={() => gotoPage(s, cur + 1)} className={`${nav} ${cur >= lastPage ? "opacity-40 cursor-not-allowed" : "hover:bg-gray-50 dark:hover:bg-gray-600"}`} disabled={cur >= lastPage}>Sonraki ›</button>
        </div>
      </div>
    );
  }

  function renderTable(s: Sekme) {
    const arr = items[s] || [], isMine = s === "mine", dcls = actionBusy ? "opacity-40 cursor-not-allowed" : "";
    if (loading[s]) return <div className="text-center py-8 text-gray-500 dark:text-gray-400"><span className="material-icons animate-spin">autorenew</span></div>;
    if (!arr.length) return <div className="text-center py-12 px-4"><span className="material-icons text-[44px] text-gray-300">event_busy</span><p className="text-sm text-gray-500 mt-2 dark:text-gray-400">{isMine ? "Henüz izin talebiniz yok." : s === "pending" ? "Onay bekleyen talep yok." : "Kayıt yok."}</p></div>;
    const eylemler = (r: Talep, mobil: boolean) => {
      const kendi = Number(r.user?.id) === Number(ssr.currentUserId), sz = mobil ? "text-sm px-2 py-1" : "text-xs px-1.5", out: React.ReactNode[] = [];
      const bekl = r.status === "pending" && (mobil || can.canApprove || can.canReject || (isMine && can.canCancel));
      if (bekl && can.canApprove && !kendi) out.push(<button key="o" type="button" disabled={actionBusy} onClick={() => actionConfirm(r.id, "approve", "Onaylansın mı?", "Onaylandı.")} className={`lh-act text-green-600 hover:text-green-700 dark:text-green-400 dark:hover:text-green-300 ${sz} ${dcls}`}>Onayla</button>);
      if (bekl && (can.canApprove || can.canReject) && !kendi) out.push(<button key="r" type="button" disabled={actionBusy} onClick={() => reject(r.id)} className={`lh-act text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 ${sz} ${dcls}`}>Reddet</button>);
      if (bekl && isMine && can.canCancel) out.push(<button key="i" type="button" disabled={actionBusy} onClick={() => actionConfirm(r.id, "cancel", "Bu talep iptal edilsin mi?", "İptal edildi.")} className={`lh-act text-amber-600 hover:text-amber-700 dark:text-amber-400 dark:hover:text-amber-300 ${sz} ${dcls}`}>İptal</button>);
      if (can.canManage || isMine) out.push(<a key="d" href={`/admin/leaves/${r.id}`} className={`lh-act text-blue-600 hover:underline ${sz} dark:text-blue-400`}>Detay</a>);
      return out;
    };
    const tur = (r: Talep) => (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs" style={{ background: `${r.leave_type?.color || "#999"}22`, color: r.leave_type?.color || "#666" }}>
        <span className="material-icons text-[14px]">{r.leave_type?.icon || "event"}</span><span>{r.leave_type?.name || "—"}</span>
      </span>
    );
    return (
      <>
        <div className="sm:hidden divide-y divide-surface-100">
          {arr.map((r) => { const is = eylemler(r, true); return (
            <div key={r.id} className="py-3">
              {!isMine && <div className="mb-1.5"><div className="font-medium text-text-primary text-sm">{r.user?.name}</div><div className="text-[11px] text-gray-400 break-all">{r.user?.email}</div></div>}
              <div className="flex items-start justify-between gap-2">{tur(r)}<span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium shrink-0 ${STATUS[r.status] || ""}`}>{r.status_label}</span></div>
              <div className="mt-2 text-xs text-text-secondary">{fmtDate(r.start_date)} → {fmtDate(r.end_date)} <span className="ml-2 font-semibold text-text-primary">{formatDays(r.days_count)} gün</span> {r.half_day && <span className="text-[10px] text-amber-600 dark:text-amber-400 ml-1">½</span>}</div>
              {is.length > 0 && <div className="mt-2 flex flex-wrap items-center gap-1 -ml-2">{is}</div>}
            </div>
          ); })}
        </div>
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-50 text-xs text-text-muted"><tr>{!isMine && <th className="text-left px-3 py-2">Personel</th>}<th className="text-left px-3 py-2">Tür</th><th className="text-left px-3 py-2">Tarih</th><th className="text-right px-3 py-2">Gün</th><th className="text-left px-3 py-2">Durum</th><th /></tr></thead>
            <tbody className="divide-y divide-surface-100">
              {arr.map((r) => (
                <tr key={r.id} className="hover:bg-surface-50">
                  {!isMine && <td className="px-3 py-2"><div className="font-medium text-text-primary text-sm">{r.user?.name}</div><div className="text-[11px] text-gray-400">{r.user?.email}</div></td>}
                  <td className="px-3 py-2">{tur(r)}</td>
                  <td className="px-3 py-2 text-xs">{fmtDate(r.start_date)} → {fmtDate(r.end_date)}</td>
                  <td className="px-3 py-2 text-right font-semibold">{formatDays(r.days_count)}{r.half_day && <> <span className="text-[10px] text-amber-600 dark:text-amber-400 ml-1">½</span></>}</td>
                  <td className="px-3 py-2"><span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${STATUS[r.status] || ""}`}>{r.status_label}</span></td>
                  <td className="px-3 py-2 text-right">{eylemler(r, false)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    );
  }

  const SEL = "text-sm border border-surface-200 rounded-md px-2 py-1.5 bg-surface-0 text-text-primary";
  const ZOR = <><span className="text-red-500 dark:text-red-400" aria-hidden="true">*</span><span className="sr-only">(zorunlu)</span></>;
  const yarimBtn = (on: boolean) => `${on ? "bg-amber-600 border-amber-600 text-white" : "bg-white dark:bg-gray-700 border-gray-300 dark:border-slate-500 text-gray-700 dark:text-gray-300"} border rounded-md px-2 py-1.5 text-xs font-medium transition-colors flex flex-col items-center gap-0.5`;
  const kumulatif = (summary?.balances || []).find((b) => b.is_cumulative);

  return (
    <div className="space-y-4">
      <div className="bg-surface-0 border border-surface-200 shadow-sm rounded p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-h2 font-semibold text-text-primary flex items-center"> <i className="material-icons mr-2 text-[36px] leading-none text-blue-600 dark:text-blue-400">beach_access</i> İzinler </h1>
            <p className="text-text-muted mt-1 text-sm">İzin talepleri, bakiye takibi ve onay süreci</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {tab !== "types" && <button type="button" onClick={exportCsv} className="inline-flex items-center gap-1.5 border border-surface-200 rounded-lg px-4 py-2 text-sm text-text-secondary hover:bg-surface-100 focus:outline-none focus:ring-2 focus:ring-brand-600 focus:ring-offset-2"> <span className="material-icons text-[18px]">download</span> Dışa Aktar </button>}
            <button type="button" onClick={openCreate} className="inline-flex items-center gap-1.5 bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg text-sm font-medium shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-600 focus:ring-offset-2"> <span className="material-icons text-[18px]">add_circle</span> Yeni İzin Talebi </button>
          </div>
        </div>
        {tab === "mine" && summary && (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="bg-surface-50 rounded-lg p-3 border border-surface-200"><div className="text-xs text-text-muted">İşe Giriş</div><div className="font-semibold text-text-primary">{summary.hire_date ? fmtDate(summary.hire_date) : "Tanımlı değil"}</div></div>
            <div className="bg-surface-50 rounded-lg p-3 border border-surface-200"><div className="text-xs text-text-muted">Hizmet Süresi</div><div className="font-semibold text-text-primary"><span>{summary.years_of_service ?? "—"}</span> yıl</div></div>
            <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3 border border-blue-200 dark:border-blue-800"><div className="text-blue-700 dark:text-blue-300 text-xs">Kullanılabilir Yıllık İzin Bakiyem</div><div className="font-bold text-2xl text-blue-700 dark:text-blue-300"> <span>{formatDays(kumulatif?.remaining_days ?? summary.total_accrued ?? 0)}</span> gün </div></div>
          </div>
        )}
      </div>

      <div className="bg-surface-0 border border-surface-200 shadow-sm rounded">
        <div className="relative">
          <div className="border-b border-surface-200 px-4 overflow-x-auto scrollbar-hide" data-kaydirma-ipucu="">
            <nav className="flex gap-1 sm:gap-2 -mb-px min-w-max" aria-label="İzin sekmeleri">
              <button onClick={() => switchTab("mine")} className={SEKME_SINIF(tab === "mine")}> <span className="material-icons text-[18px]">person</span> İzinlerim <span className={ROZET(tab === "mine")}>{tabCounts.mine}</span> </button>
              <button onClick={() => switchTab("pending")} className={SEKME_SINIF(tab === "pending")}> <span className="material-icons text-[18px]">pending_actions</span> Onay Bekleyenler <span className={`${tabCounts.pending > 0 ? "bg-yellow-500 text-white" : tab === "pending" ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300" : "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300"} ml-1 inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-bold rounded-full min-w-[18px]`}>{tabCounts.pending}</span> </button>
              <button onClick={() => switchTab("all")} className={SEKME_SINIF(tab === "all")}> <span className="material-icons text-[18px]">people</span> Tüm İzinler <span className={ROZET(tab === "all")}>{tabCounts.all}</span> </button>
              <button onClick={() => switchTab("types")} className={SEKME_SINIF(tab === "types")}> <span className="material-icons text-[18px]">category</span> İzin Türleri <span className={ROZET(tab === "types")}>{tabCounts.types}</span> </button>
            </nav>
          </div>
        </div>

        {tab === "mine" && (
          <div className="p-4 space-y-4">
            {!!summary?.balances?.length && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {summary.balances.map((b) => (
                  <div key={b.leave_type_id} className="border border-surface-200 rounded-lg p-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2"><span className="material-icons text-[20px]" style={{ color: b.color }}>{b.icon}</span><span className="font-medium text-text-primary text-sm">{b.name}</span></div>
                      <div className="flex items-center gap-1">
                        {b.is_cumulative && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300" title="Yıllık birikir, hire anniversary üzerinden hesaplanır">Birikir</span>}
                        {!b.is_cumulative && !b.is_unlimited && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300" title="Her 1 Ocak'ta sıfırlanır">Yıllık</span>}
                        {b.is_unlimited && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300" title="Yıllık gün üst sınırı yok">Limitsiz</span>}
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${b.is_paid !== false ? "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300" : "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300"}`}>{b.is_paid !== false ? "Ücretli" : "Ücretsiz"}</span>
                      </div>
                    </div>
                    <div className="mt-2 flex items-end justify-between">
                      <div>
                        {!b.is_unlimited ? <div><div className="text-h2 font-semibold text-text-primary"><span>{formatDays(b.remaining_days)}</span></div><div className="text-[11px] text-gray-500 dark:text-gray-400">Kalan gün</div></div>
                          : <div><div className="text-xl font-bold text-purple-700 dark:text-purple-300 flex items-center gap-1"> <span className="material-icons text-[20px]">all_inclusive</span> Limit Yok </div>{belgeGerekir(b) && <div className="text-[11px] text-gray-500 dark:text-gray-400">Belge sunularak kullanılır</div>}</div>}
                      </div>
                      <div className="text-right text-[11px] text-gray-500 dark:text-gray-400">
                        {!b.is_unlimited ? <div><div>Hak: <strong>{formatDays(b.entitled_days)}</strong></div><div>Onaylanan: <strong>{formatDays(b.approved_days ?? b.used_days ?? 0)}</strong></div>{(b.pending_days || 0) > 0 && <div className="text-amber-600 dark:text-amber-400">Bekleyen: <strong>{formatDays(b.pending_days)}</strong></div>}</div>
                          : <div>Kullanılan: <strong>{formatDays(b.used_days)}</strong></div>}
                      </div>
                    </div>
                    {!b.is_unlimited && b.entitled_days > 0 && <div className="mt-2 h-1.5 bg-surface-100 rounded-full overflow-hidden"><div className="h-full" style={{ width: `${Math.min(100, (b.used_days / Math.max(1, b.entitled_days)) * 100)}%`, background: b.color }} /></div>}
                  </div>
                ))}
              </div>
            )}
            {summary && !summary.hire_date && <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3 text-xs text-amber-800 dark:text-amber-200"> ⚠ İşe giriş tarihiniz tanımlı değil. Yıllık izin hakkı hesaplanamıyor. İK / yöneticinize başvurun. </div>}
            {!summary && !loading.mine && <div className="text-center text-gray-500 py-6 text-sm dark:text-gray-400">Bakiye bilgisi yüklenemedi.</div>}
            <h3 className="text-sm font-semibold text-text-secondary mt-4">Talep Geçmişim</h3>
            <div>{renderTable("mine")}</div>
            <div>{renderPagination("mine")}</div>
          </div>
        )}
        {tab === "pending" && <div className="p-4 space-y-3"><div>{renderTable("pending")}</div><div>{renderPagination("pending")}</div></div>}
        {tab === "all" && (
          <div className="p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <select value={filters.status} onChange={(e) => filtreDegis("status", e.target.value)} aria-label="Durum" className={SEL}><option value="">Tüm durumlar</option><option value="pending">Beklemede</option><option value="approved">Onaylandı</option><option value="rejected">Reddedildi</option><option value="cancelled">İptal Edildi</option></select>
              <select value={filters.leave_type_id} onChange={(e) => filtreDegis("leave_type_id", e.target.value)} aria-label="İzin türü" className={SEL}><option value="">Tüm türler</option>{types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
              <input type="date" value={filters.from} onChange={(e) => filtreDegis("from", e.target.value)} aria-label="Başlangıç tarihi" autoComplete="off" className={SEL} />
              <input type="date" value={filters.to} onChange={(e) => filtreDegis("to", e.target.value)} aria-label="Bitiş tarihi" autoComplete="off" className={SEL} />
            </div>
            <div>{renderTable("all")}</div>
            <div>{renderPagination("all")}</div>
          </div>
        )}
        {tab === "types" && (
          <div className="p-4">
            <div className="sm:hidden divide-y divide-surface-100 -mx-1">
              {types.map((t) => (
                <div key={"m-" + t.id} className="py-3 px-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 min-w-0"><span className="material-icons text-[16px] shrink-0" style={{ color: t.color ?? undefined }}>{t.icon}</span><span className="font-medium">{t.name}</span></span>
                    <span className={`shrink-0 inline-flex items-center gap-1 text-xs ${t.is_active ? "text-green-600 dark:text-green-400" : "text-text-muted"}`}><span className={`inline-block w-2 h-2 rounded-full ${t.is_active ? "bg-green-500" : "bg-gray-300 dark:bg-gray-600"}`} /><span>{t.is_active ? "Aktif" : "Pasif"}</span></span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-secondary">
                    <span>{t.is_paid ? "Ücretli" : "Ücretsiz"}</span>{t.requires_document && <span>Belge gerekir</span>}
                    <span>Max/Yıl: <span>{t.max_days_per_year ?? "—"}</span></span><span>Max/Talep: <span>{t.max_days_per_request ?? "—"}</span></span>
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-surface-50 text-xs text-text-muted"><tr><th className="text-left px-3 py-2">Ad</th><th className="text-center px-3 py-2">Ücretli</th><th className="text-center px-3 py-2">Belge</th><th className="text-right px-3 py-2">Max/Yıl</th><th className="text-right px-3 py-2">Max/Talep</th><th className="text-center px-3 py-2">Aktif</th></tr></thead>
                <tbody className="divide-y divide-surface-100">
                  {types.map((t) => (
                    <tr key={t.id} className="hover:bg-surface-50">
                      <td className="px-3 py-2"><span className="inline-flex items-center gap-2"><span className="material-icons text-[16px]" style={{ color: t.color ?? undefined }}>{t.icon}</span><span className="font-medium">{t.name}</span></span></td>
                      <td className="px-3 py-2 text-center">{t.is_paid ? <span className="material-icons text-green-600 text-[16px] dark:text-green-400">check</span> : <span className="material-icons text-gray-300 text-[16px]">close</span>}</td>
                      <td className="px-3 py-2 text-center">{t.requires_document && <span className="material-icons text-orange-600 text-[16px] dark:text-orange-400">attach_file</span>}</td>
                      <td className="px-3 py-2 text-right text-xs">{t.max_days_per_year ?? "—"}</td>
                      <td className="px-3 py-2 text-right text-xs">{t.max_days_per_request ?? "—"}</td>
                      <td className="px-3 py-2 text-center">{t.is_active ? <span className="inline-block w-2 h-2 rounded-full bg-green-500" /> : <span className="inline-block w-2 h-2 rounded-full bg-gray-300 dark:bg-gray-600" />}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-text-muted mt-3">İzin türü eklemek veya kaldırmak için sistem yöneticinizle iletişime geçin.</p>
          </div>
        )}
      </div>

      {createOpen && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50" onClick={(e) => { if (e.target === e.currentTarget) setCreateOpen(false); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="leave-create-title" className="lh-modal bg-surface-0 border border-surface-200 rounded-xl shadow-xl p-6 w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 id="leave-create-title" className="text-lg font-semibold text-text-primary">Yeni İzin Talebi</h3>
              <button type="button" onClick={() => setCreateOpen(false)} aria-label="Kapat" className="inline-flex items-center justify-center w-8 h-8 rounded text-text-muted hover:text-text-secondary focus:outline-none focus:ring-2 focus:ring-brand-600"><span className="material-icons" aria-hidden="true">close</span></button>
            </div>
            <form onSubmit={submitCreate} className="space-y-3">
              {can.canCreateForOthers && (
                <div className="bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 rounded-md p-3">
                  <label htmlFor="leave-target-user" className="block text-xs font-semibold text-indigo-900 dark:text-indigo-200 mb-1 flex items-center gap-1"> <span className="material-icons text-[16px]" aria-hidden="true">switch_account</span> Talep Sahibi </label>
                  <select id="leave-target-user" value={form.target_user_id} onChange={(e) => fset({ target_user_id: e.target.value })} data-field="target_user_id" autoComplete="off" className="w-full text-sm border border-indigo-200 dark:border-indigo-700 rounded-md p-2 bg-surface-0 text-text-primary">
                    <option value="">Kendim (kendi adıma)</option>
                    {ssr.staff.map((p) => <option key={p.id} value={p.id}>{p.name + (p.email ? " — " + p.email : "")}</option>)}
                  </select>
                  {isOnBehalf && <p className="text-[11px] text-indigo-700 dark:text-indigo-300 mt-1"> Bu talep seçilen personel adına oluşturulacak ve onay bekleyecek. Bakiye/çakışma kontrolü o personele uygulanır. </p>}
                </div>
              )}
              <div>
                <label htmlFor="leave-type-select" className="block text-xs text-gray-500 mb-1 dark:text-gray-400">İzin Türü {ZOR}</label>
                <select id="leave-type-select" value={form.leave_type_id} onChange={(e) => fset({ leave_type_id: e.target.value })} data-field="leave_type_id" required autoComplete="off" className="w-full text-sm border border-surface-200 rounded-md p-2 bg-surface-0 text-text-primary">
                  <option value="">— Seçiniz —</option>
                  {types.filter((x) => x.is_active).map((t) => <option key={t.id} value={t.id}>{t.name + (t.is_paid ? "" : " (Ücretsiz)")}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="leave-start-input" className="block text-xs text-gray-500 mb-1 dark:text-gray-400">Başlangıç {ZOR}</label>
                  <DateInput id="leave-start-input" value={form.start_date} onChange={(v) => fset({ start_date: v, end_date: v && form.end_date && form.end_date < v ? v : form.end_date })} min={pencereAlt} max={pencereUst} placeholder="gg.aa.yyyy" required className="w-full text-sm border border-surface-200 rounded-md p-2 bg-surface-0 text-text-primary" />
                </div>
                <div>
                  <label htmlFor="leave-end-input" className="block text-xs text-gray-500 mb-1 dark:text-gray-400">Bitiş {ZOR}</label>
                  <DateInput id="leave-end-input" value={form.end_date} onChange={(v) => fset({ end_date: v })} min={form.start_date || undefined} placeholder="gg.aa.yyyy" required className="w-full text-sm border border-surface-200 rounded-md p-2 bg-surface-0 text-text-primary" />
                </div>
              </div>
              {form.start_date && form.end_date && form.start_date === form.end_date && (
                <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-md p-3">
                  <p className="text-xs font-semibold text-amber-900 dark:text-amber-200 mb-2 flex items-center gap-1"> <span className="material-icons text-[16px]" aria-hidden="true">schedule</span> Yarım gün izin almak istiyor musunuz? </p>
                  <div className="grid grid-cols-3 gap-2" data-field="half_day_part">
                    <button type="button" onClick={() => fset({ half_day: false, half_day_part: null })} className={yarimBtn(!form.half_day)}> <span className="material-icons text-[18px]" aria-hidden="true">today</span> Tam gün </button>
                    <button type="button" onClick={() => fset({ half_day: true, half_day_part: "am" })} className={yarimBtn(form.half_day && form.half_day_part === "am")}> <span className="material-icons text-[18px]" aria-hidden="true">wb_sunny</span> Öğleden önce </button>
                    <button type="button" onClick={() => fset({ half_day: true, half_day_part: "pm" })} className={yarimBtn(form.half_day && form.half_day_part === "pm")}> <span className="material-icons text-[18px]" aria-hidden="true">brightness_3</span> Öğleden sonra </button>
                  </div>
                </div>
              )}
              {dayCount > 0 && (
                <div className="text-xs bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded p-2 flex items-center gap-2">
                  <span className="material-icons text-blue-600 dark:text-blue-400 text-[16px]" aria-hidden="true">event_note</span>
                  <span className="text-blue-900 dark:text-blue-200"> Talep süresi: <strong>{formatDays(effectiveDays)}</strong> gün {form.half_day && <span className="text-amber-700 dark:text-amber-400 text-[11px] ml-1">(½ <span>{form.half_day_part === "am" ? "öğleden önce" : "öğleden sonra"}</span>)</span>} </span>
                </div>
              )}
              {dayCount > 0 && bayramUyarisi && <p className="text-[11px] text-amber-700 dark:text-amber-400"> Bu yılın bayram günleri henüz tanımlanmadı; bayrama denk gelen günler izinden düşülmüş olabilir. </p>}
              <div>
                <label htmlFor="leave-reason-input" className="block text-xs text-gray-500 mb-1 dark:text-gray-400">Gerekçe</label>
                <textarea id="leave-reason-input" value={form.reason} onChange={(e) => fset({ reason: e.target.value })} data-field="reason" rows={3} maxLength={2000} className="w-full text-sm border border-surface-200 rounded-md p-2 bg-surface-0 text-text-primary" autoComplete="off" placeholder="Opsiyonel" />
              </div>
              {selectedType?.requires_document && (
                <div>
                  <label htmlFor="leave-attachment-input" className="block text-xs text-gray-500 mb-1 dark:text-gray-400">Belge {ZOR}</label>
                  <input id="leave-attachment-input" type="file" data-field="attachment" onChange={(e) => fset({ attachment: e.target.files?.[0] ?? null })} accept=".pdf,.jpg,.jpeg,.png,.webp,.docx,.xlsx,application/pdf,image/jpeg,image/png,image/webp,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="w-full text-sm border border-gray-300 dark:border-slate-500 rounded-md p-2 bg-white dark:bg-gray-700" />
                  <p className="text-[11px] text-amber-700 dark:text-amber-400 mt-1">Bu izin türü için belge eklemek zorunludur. (PDF, Word (docx), Excel (xlsx) veya görsel — en fazla 10 MB; eski .doc/.xls kabul edilmez)</p>
                </div>
              )}
              {formError && <div role="alert" className="text-red-500 text-xs dark:text-red-400">{formError}</div>}
              <div className="flex gap-2 mt-4">
                <button type="button" onClick={() => setCreateOpen(false)} className="flex-1 border border-surface-200 rounded-lg py-2 text-sm text-text-secondary">İptal</button>
                <button type="submit" disabled={busy} className="flex-1 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white rounded-lg py-2 text-sm">{busy ? "Gönderiliyor..." : "Talep Oluştur"}</button>
              </div>
            </form>
          </div>
        </div>, document.body)}

      {rejectOpen && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50" onClick={(e) => { if (e.target === e.currentTarget && !actionBusy) setRejectOpen(false); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="leave-reject-title" className="lh-modal bg-surface-0 border border-surface-200 rounded-xl shadow-xl p-6 w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto">
            <h3 id="leave-reject-title" className="text-lg font-semibold text-text-primary mb-2">İzin talebini reddet</h3>
            <p className="text-xs text-text-muted mb-3">Gerekçe personele iletilen karar kaydında görünür.</p>
            <label htmlFor="leave-reject-note" className="block text-xs text-gray-500 mb-1 dark:text-gray-400">Red gerekçesi (opsiyonel)</label>
            <textarea value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} id="leave-reject-note" rows={3} maxLength={2000} className="w-full text-sm border border-surface-200 rounded-md p-2 bg-surface-0 text-text-primary" />
            <div className="flex gap-2 mt-4">
              <button type="button" onClick={() => setRejectOpen(false)} disabled={actionBusy} className="flex-1 border border-surface-200 rounded-lg py-2 text-sm text-text-secondary">Vazgeç</button>
              <button type="button" onClick={submitReject} disabled={actionBusy} className="flex-1 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-lg py-2 text-sm">{actionBusy ? "Reddediliyor..." : "Reddet"}</button>
            </div>
          </div>
        </div>, document.body)}

      <AlertDialog open={!!onay} tone={onay?.type ?? "warning"} title={onay?.title ?? ""} text={onay?.message} ok="Onayla" cancel="İptal"
        onOk={() => { onay?.coz(true); setOnay(null); }} onCancel={() => { onay?.coz(false); setOnay(null); }} />
    </div>
  );
}
