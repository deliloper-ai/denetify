"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { formatDate, statusBadge, statusLabel } from "../list";

type A = { id: number; report_id: number; status: string; reason: string; response: string | null; created_at: string; handled_at: string | null; report: { report_number: string | null; work_order: { id: number | null; company: { name: string | null } } }; appellant: { name: string | null; email: string | null }; handler: { name: string } | null };
type Verb = "accept" | "dismiss" | "resolve";
const ONAY: Record<Verb, { title: string; text: string; tone: "success" | "warning" | "danger"; ok: string }> = {
  accept: { title: "İtirazı kabul et", text: "İtiraz kabul edilsin mi? Rapor revize bekleyen olarak işaretlenir.", tone: "success", ok: "Kabul Et" },
  dismiss: { title: "İtirazı reddet", text: "İtiraz reddedilsin mi?", tone: "danger", ok: "Reddet" },
  resolve: { title: "İtirazı çözüldü işaretle", text: "İtiraz çözüldü olarak işaretlensin mi?", tone: "success", ok: "Onayla" },
};

export function AppealDetail({ init }: { init: A }) {
  const [a, setA] = useState(init);
  const [yanit, setYanit] = useState("");
  const [busy, setBusy] = useState(false);
  const [onay, setOnay] = useState<Verb | null>(null);

  async function gonder(verb: Verb) {
    setOnay(null); setBusy(true);
    try {
      const res = await fetch(`/api/report-appeals/${a.id}/${verb}`, { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify(yanit.trim() ? { response: yanit.trim() } : {}) });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) { toast.success(json.message); setA(json.data); setYanit(""); } else toast.error(json?.message || `İşlem yapılamadı (HTTP ${res.status}).`);
    } catch { toast.error("Sunucuya ulaşılamadı; işlem yapılmadı. Lütfen tekrar deneyin."); } finally { setBusy(false); }
  }
  const satir = (k: string, v: React.ReactNode) => <div className="bg-surface-50 rounded-lg p-3 border border-surface-200"><div className="text-caption text-text-muted">{k}</div><div className="font-semibold text-text-primary text-crm">{v}</div></div>;
  const acik = a.status === "open", revize = a.status === "accepted";

  return (
    <div className="space-y-4">
      <div className="bg-surface-0 border border-surface-200 shadow-sm rounded p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-h2 font-semibold text-text-primary flex items-center"> <i className="material-icons mr-2 text-[40px] leading-none text-amber-600 dark:text-amber-400">gavel</i> Rapor İtirazı </h1>
            <p className="text-text-secondary mt-1 text-crm font-mono">{a.report.report_number || "#" + a.report_id}</p>
          </div>
          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap ${statusBadge(a.status)}`}>{statusLabel(a.status)}</span>
            <Link href="/admin/report-appeals" className="px-3 py-2 text-crm bg-surface-100 hover:bg-surface-200 text-text-secondary rounded flex items-center gap-1"> <span className="material-icons text-[16px]">arrow_back</span> Geri Dön </Link>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          {satir("Firma", a.report.work_order.company.name || "—")}
          {satir("İtiraz Eden", <>{a.appellant.name || "—"}{a.appellant.email && <span className="block text-[11px] font-normal text-text-muted">{a.appellant.email}</span>}</>)}
          {satir("Tarih", formatDate(a.created_at))}
        </div>
      </div>

      <div className="bg-surface-0 border border-surface-200 shadow-sm rounded p-4 sm:p-6 space-y-4">
        <div>
          <h2 className="text-crm font-semibold text-text-primary mb-2 flex items-center gap-2"><span className="material-icons text-[18px] text-amber-600 dark:text-amber-400">format_quote</span> Gerekçe</h2>
          <p className="text-crm text-text-primary whitespace-pre-line bg-surface-50 border border-surface-200 rounded p-3">{a.reason}</p>
        </div>
        {a.response && (
          <div>
            <h2 className="text-crm font-semibold text-text-primary mb-2 flex items-center gap-2"><span className="material-icons text-[18px] text-brand-600 dark:text-brand-400">reply</span> Yanıt</h2>
            <p className="text-crm text-text-primary whitespace-pre-line bg-surface-50 border border-surface-200 rounded p-3">{a.response}</p>
            {a.handler && <p className="text-caption text-text-muted mt-1">{a.handler.name} · {formatDate(a.handled_at)}</p>}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Link href={`/admin/reports/${a.report_id}`} className="inline-flex items-center gap-1.5 px-3 py-2 text-crm border border-surface-200 rounded text-text-secondary hover:bg-surface-100"> <span className="material-icons text-[16px]">description</span> Raporu Aç </Link>
          {a.report.work_order.id && <Link href={`/admin/work-orders/${a.report.work_order.id}`} className="inline-flex items-center gap-1.5 px-3 py-2 text-crm border border-surface-200 rounded text-text-secondary hover:bg-surface-100"> <span className="material-icons text-[16px]">assignment</span> İş Emrini Aç </Link>}
        </div>
      </div>

      {(acik || revize) && (
        <div className="bg-surface-0 border border-surface-200 shadow-sm rounded p-4 sm:p-6 space-y-3">
          <label htmlFor="appeal-response" className="block text-caption text-text-muted">Yanıt {acik ? "(reddederken zorunlu)" : "(opsiyonel)"}</label>
          <textarea id="appeal-response" value={yanit} onChange={(e) => setYanit(e.target.value)} rows={3} maxLength={2000} className="w-full text-crm border border-surface-200 rounded p-2 bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600" />
          <div className="flex flex-wrap gap-2 justify-end">
            {acik && <button type="button" disabled={busy} onClick={() => { if (!yanit.trim()) { toast.error("Red gerekçesi zorunludur."); return; } setOnay("dismiss"); }} className="px-4 py-2 text-crm bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded flex items-center gap-1"> <span className="material-icons text-[16px]">cancel</span> Reddet </button>}
            {acik && <button type="button" disabled={busy} onClick={() => setOnay("accept")} className="px-4 py-2 text-crm bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white rounded flex items-center gap-1"> <span className="material-icons text-[16px]">check</span> Kabul Et </button>}
            <button type="button" disabled={busy} onClick={() => setOnay("resolve")} className="px-4 py-2 text-crm bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white rounded flex items-center gap-1"> <span className="material-icons text-[16px]">check_circle</span> Çözüldü </button>
          </div>
        </div>
      )}

      <AlertDialog open={!!onay} tone={onay ? ONAY[onay].tone : "warning"} title={onay ? ONAY[onay].title : ""} text={onay ? ONAY[onay].text : ""} ok={onay ? ONAY[onay].ok : "Onayla"} cancel="İptal"
        onOk={() => onay && gonder(onay)} onCancel={() => setOnay(null)} />
    </div>
  );
}
