"use client";

import { AlertDialog } from "@/components/ui/alert-dialog";
import { createContext, useContext, useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { downloadPdf } from "@/lib/download-pdf";
import { cancelWorkOrder, sendWorkOrderReports, woBulkPreview, woBulkSend, woRecipients, type WoBulkRow } from "./actions";
import { reportRecipients, sendSelectedReports } from "../reports/actions";

const Ctx = createContext<{ sel: Set<number>; toggle: (id: number) => void; setAll: (ids: number[] | null) => void; ids: number[] }>(null!);

/** Liste satırı seçimi + alttaki "N seçildi · Raporları gönder" çubuğu */
export function WoSelection({ ids, children, canSend }: { ids: number[]; children: React.ReactNode; canSend: boolean }) {
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [send, setSend] = useState<number[] | null>(null);
  const [cancel, setCancel] = useState<{ id: number; no: string } | null>(null);
  useEffect(() => {
    const s = (e: Event) => setSend([(e as CustomEvent<number>).detail]);
    const c = (e: Event) => setCancel((e as CustomEvent<{ id: number; no: string }>).detail);
    const dl = (e: Event) => { const d = (e as CustomEvent<{ url: string; file: string; err: string }>).detail; downloadPdf(d.url, d.file, d.err); };
    window.addEventListener("wo-send", s); window.addEventListener("wo-cancel", c); window.addEventListener("wo-download", dl);
    return () => { window.removeEventListener("wo-send", s); window.removeEventListener("wo-cancel", c); window.removeEventListener("wo-download", dl); };
  }, []);
  const [busy, setBusy] = useState(false);
  const [dlg, setDlg] = useState<{ title: string; text: string; ok: string; tone: "warning" | "info"; onOk?: () => void } | null>(null);
  // orijinal topluGonder: önizle → (gönderilecek yoksa bilgi) → onay → gönder → özet
  const bulkSend = async () => {
    const ids = [...sel];
    if (ids.length > 50) { toast.warning("Tek seferde en çok 50 iş emri için gönderim yapılabilir. Seçimi azaltın."); return; }
    setBusy(true);
    try {
      const p = await woBulkPreview(ids);
      if (p.error) { toast.error(p.error); return; }
      const text = previewText(p.data);
      if (!p.data.some((r) => r.will_send)) { setDlg({ title: "Gönderilecek iş emri yok", text, ok: "Tamam", tone: "warning" }); return; }
      setDlg({ title: "Raporlar bu alıcılara gönderilsin mi?", text, ok: "Gönder", tone: "warning", onOk: async () => {
        setBusy(true);
        try {
          const r = await woBulkSend(ids);
          if (r.error) { toast.error(r.error); return; }
          if (r.skipped.length) setDlg({ title: "Gönderim özeti", text: r.message + "\n" + r.skipped.map((s) => `${s.work_order_number || "Bilinmeyen iş emri"}: ${s.reason}`).join("\n"), ok: "Tamam", tone: "info" });
          else toast.success(r.message);
          setAll(null);
        } catch { toast.error("Toplu gönderim sırasında bir hata oluştu."); } finally { setBusy(false); }
      } });
    } catch { toast.error("Önizleme alınamadı."); } finally { setBusy(false); }
  };
  const toggle = (id: number) => setSel((x) => { const n = new Set(x); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const setAll = (v: number[] | null) => setSel(new Set(v ?? []));
  return (
    <Ctx.Provider value={{ sel, toggle, setAll, ids }}>
      {children}
      {sel.size > 0 && canSend && (
        <div id="wo-bulk-float" className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[9998]" role="region" aria-label="Toplu işlemler">
          <div className="flex items-center gap-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-2xl shadow-2xl px-4 py-2.5">
            <span id="wo-bulk-count" aria-live="polite" className="pr-3 border-r border-gray-200 dark:border-gray-600 text-sm font-semibold text-blue-700 dark:text-blue-300 whitespace-nowrap">{sel.size} seçildi</span>
            <button type="button" id="wo-bulk-send" disabled={busy} onClick={bulkSend} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-900/20 hover:bg-green-100 dark:hover:bg-green-900/40 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
              <span className="material-icons text-base" aria-hidden="true">send</span> <span>Raporları gönder (<span id="wo-bulk-send-n">{sel.size}</span>)</span></button>
            <button type="button" id="wo-bulk-clear" disabled={busy} onClick={() => setAll(null)} className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
              <span className="material-icons text-base" aria-hidden="true">close</span> Temizle</button>
          </div>
        </div>
      )}
      {dlg && <AlertDialog long open tone={dlg.tone} title={dlg.title} text={dlg.text} ok={dlg.ok} cancel="Kapat" busy={busy}
        onOk={() => { const f = dlg.onOk; setDlg(null); f?.(); }} onCancel={() => setDlg(null)} />}
      {send && <SendModal ids={send} onClose={(ok) => { setSend(null); if (ok) setAll(null); }} />}
      {cancel && <CancelModal wo={cancel} onClose={() => setCancel(null)} />}
    </Ctx.Provider>
  );
}

function previewText(rows: WoBulkRow[]) {
  const go = rows.filter((s) => s.will_send), skip = rows.filter((s) => !s.will_send), p: string[] = [];
  if (go.length) { p.push(`Gönderilecek (${go.length}):`); go.forEach((s) => p.push(`• ${s.work_order_number} → ${s.recipients.join(", ")}`)); }
  if (skip.length) { if (p.length) p.push(""); p.push(`Atlanacak (${skip.length}):`); skip.forEach((s) => p.push(`• ${s.work_order_number || "Bilinmeyen iş emri"} — ${s.reason}`)); }
  return p.join("\n");
}

export function HeadCheck() {
  const { sel, setAll, ids } = useContext(Ctx);
  const all = ids.length > 0 && ids.every((i) => sel.has(i));
  return <input type="checkbox" aria-label="Tümünü seç" checked={all} onChange={() => setAll(all ? null : ids)} className="h-4 w-4 rounded border-gray-300" />;
}
export function RowCheck({ id }: { id: number }) {
  const { sel, toggle } = useContext(Ctx);
  return <input type="checkbox" aria-label="Seç" checked={sel.has(id)} onChange={() => toggle(id)} className="h-4 w-4 rounded border-gray-300" />;
}

function Shell({ icon, tone, title, sub, children, onClose, z = "z-[10000]" }: { icon: string; tone: string; title: string; sub?: string; children: React.ReactNode; onClose: () => void; z?: string }) {
  return createPortal(
    <div className={`fixed inset-0 ${z} flex items-center justify-center bg-black/50 backdrop-blur-sm`} onClick={onClose}>
      <div className="mx-4 w-full max-w-lg rounded-xl border border-surface-200 bg-surface-0 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-surface-200 p-5">
          <div className="flex items-center gap-3">
            <div className={`flex h-10 w-10 items-center justify-center rounded-full ${tone}`}><span className="material-icons">{icon}</span></div>
            <div><h3 className="text-base font-semibold text-text-primary">{title}</h3>{sub && <p className="text-xs text-text-muted">{sub}</p>}</div>
          </div>
          <button type="button" onClick={onClose} className="rounded text-text-muted hover:text-text-primary"><span className="material-icons">close</span></button>
        </div>
        {children}
      </div>
    </div>, document.body);
}

export function SendModal({ ids, onClose, title = "Rapor Gönder", reports = false }: { ids: number[]; onClose: (ok?: boolean) => void; title?: string; reports?: boolean }) {
  const [to, setTo] = useState<string[]>([]); const [typed, setTyped] = useState("");
  const [suggest, setSuggest] = useState<string[]>([]);
  const [onlyUnsent, setOnlyUnsent] = useState(false); const [summary, setSummary] = useState(false);
  const [pending, start] = useTransition();
  useEffect(() => { (reports ? reportRecipients(ids) : woRecipients(ids)).then(setSuggest); }, [ids, reports]);
  const add = (v: string) => { const e = v.trim().toLowerCase(); if (e && /^\S+@\S+\.\S+$/.test(e) && !to.includes(e)) setTo((x) => [...x, e]); setTyped(""); };
  const submit = () => start(async () => {
    const list = typed ? [...to, typed.trim().toLowerCase()] : to;
    if (!list.length) { toast.error("En az bir alıcı ekleyin."); return; }
    const r = reports ? await sendSelectedReports(ids, list, onlyUnsent, summary) : await sendWorkOrderReports(ids, list, onlyUnsent, summary);
    if ("ok" in r && r.ok) { toast.success(r.message); onClose(true); } else toast.error(("error" in r && r.error) || "Gönderilemedi.");
  });
  return (
    <Shell icon="send" tone="bg-green-50 text-green-700" title={title} sub="Muayene raporlarını e-posta ile gönderin" onClose={() => onClose()}>
      <div className="space-y-4 p-5">
        <div>
          <label className="mb-1 block text-sm font-medium text-text-secondary">Alıcılar</label>
          <div className="flex min-h-[42px] cursor-text flex-wrap gap-1.5 rounded-lg border border-surface-200 bg-surface-0 p-2">
            {to.map((e) => <span key={e} className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-800">{e}<button type="button" onClick={() => setTo((x) => x.filter((y) => y !== e))} className="material-icons text-[14px]">close</button></span>)}
            <input type="email" value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(typed); } }} onBlur={() => typed && add(typed)}
              placeholder="E-posta ekle ve Enter'a bas..." className="min-w-[180px] flex-1 bg-transparent text-sm text-text-primary outline-none placeholder:text-text-muted" />
          </div>
          {suggest.filter((s) => !to.includes(s)).length > 0 && (
            <div className="mt-2"><p className="mb-1 text-xs text-text-muted">Önerilen alıcılar:</p>
              <div className="flex flex-wrap gap-1.5">{suggest.filter((s) => !to.includes(s)).map((s) => <button key={s} type="button" onClick={() => add(s)} className="rounded-full border border-surface-200 px-2 py-0.5 text-xs text-text-secondary hover:bg-surface-50">+ {s}</button>)}</div></div>
          )}
        </div>
        <fieldset className="space-y-1.5">
          <legend className="mb-1 block text-sm font-medium text-text-secondary">Gönderilecek raporlar</legend>
          <label className="flex cursor-pointer items-start gap-2 text-sm text-text-secondary"><input type="radio" checked={!onlyUnsent} onChange={() => setOnlyUnsent(false)} className="mt-0.5 h-4 w-4" /><span>Tümünü gönder</span></label>
          <label className="flex cursor-pointer items-start gap-2 text-sm text-text-secondary"><input type="radio" checked={onlyUnsent} onChange={() => setOnlyUnsent(true)} className="mt-0.5 h-4 w-4" /><span>Yalnız gönderilmemiş ve revize edilmiş raporları gönder</span></label>
        </fieldset>
        <label className="flex cursor-pointer items-center gap-3 rounded-lg bg-surface-50 p-3 text-sm text-text-secondary"><input type="checkbox" checked={summary} onChange={(e) => setSummary(e.target.checked)} className="h-4 w-4 rounded border-surface-200" /> Özet raporu da ekle (muayene sonuçları tablosu)</label>
      </div>
      <div className="flex items-center justify-end gap-3 border-t border-surface-200 p-5">
        <button type="button" onClick={() => onClose()} className="rounded border border-surface-200 bg-surface-0 px-4 py-2 text-sm font-medium text-text-secondary hover:bg-surface-50">İptal</button>
        <button type="button" disabled={pending} onClick={submit} className="flex items-center gap-2 rounded bg-green-700 px-4 py-2 text-sm font-medium text-white hover:bg-green-800 disabled:opacity-50"><span className="material-icons text-base">send</span>{pending ? "Gönderiliyor…" : "Gönder"}</button>
      </div>
    </Shell>
  );
}

function CancelModal({ wo, onClose }: { wo: { id: number; no: string }; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [ask, setAsk] = useState(false);
  const [pending, start] = useTransition();
  const ta = useRef<HTMLTextAreaElement>(null);
  // orijinal submitCancelWorkOrder: neden boşsa uyarı, sonra ikinci (danger) onay
  const submit = () => { if (!reason.trim()) { toast.warning("İptal nedenini yazmalısınız."); ta.current?.focus(); return; } setAsk(true); };
  const run = () => start(async () => {
    const fd = new FormData(); fd.set("reason", reason.trim());
    const r = await cancelWorkOrder(wo.id, {}, fd);
    setAsk(false);
    if (r.ok) { toast.success(r.message ?? "İş emri iptal edildi."); onClose(); } else toast.error(r.error ?? "İş emri iptal edilemedi.");
  });
  return createPortal(
    <div id="cancel-wo-modal" className="fixed inset-0 z-[10000] items-center justify-center bg-black/50 backdrop-blur-sm flex" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="cancel-wo-modal-title" className="bg-surface-0 border border-surface-200 rounded-xl shadow-2xl w-full max-w-lg mx-4">
        <div className="flex items-center justify-between p-5 border-b border-surface-200">
          <div><h3 id="cancel-wo-modal-title" className="text-base font-semibold text-text-primary">İş Emrini İptal Et</h3><p className="text-xs text-text-muted" id="cancel-wo-modal-subtitle">{wo.no}</p></div>
          <button type="button" onClick={onClose} aria-label="Kapat" className="text-text-muted hover:text-text-secondary rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"><span className="material-icons" aria-hidden="true">close</span></button>
        </div>
        <div className="p-5 space-y-3">
          <p className="text-sm text-text-secondary">İptal edilen iş emri silinmez; raporları yerinde kalır ama yeni rapor başlatılamaz ve müşteriye gönderilemez. Bu işlem geri alınamaz.</p>
          <label htmlFor="cancel-wo-reason" className="block text-sm font-medium text-text-secondary">İptal nedeni</label>
          <textarea ref={ta} id="cancel-wo-reason" data-field="reason" rows={3} maxLength={1000} autoFocus value={reason} onChange={(e) => setReason(e.target.value)} className="w-full px-3 py-2 border border-surface-200 rounded-lg bg-surface-0 text-crm text-text-primary" />
        </div>
        <div className="flex items-center justify-end gap-3 p-5 border-t border-surface-200">
          <button type="button" onClick={onClose} className="px-4 py-2 text-crm font-medium text-text-secondary bg-surface-0 border border-surface-200 rounded hover:bg-surface-100 transition-colors"> Vazgeç </button>
          <button type="button" onClick={submit} id="cancel-wo-submit-btn" disabled={pending} className="px-4 py-2 text-crm font-medium text-white bg-red-600 hover:opacity-90 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"> İptal Et </button>
        </div>
      </div>
      <AlertDialog open={ask} tone="danger" title="İş emri iptal edilsin mi?" text={`${wo.no} numaralı iş emri iptal edilecek. Bu işlem geri alınamaz.`} ok="İptal Et" cancel="Vazgeç" busy={pending} onOk={run} onCancel={() => setAsk(false)} />
    </div>, document.body);
}
