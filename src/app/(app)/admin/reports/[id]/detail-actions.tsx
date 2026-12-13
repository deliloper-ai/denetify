"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { approveReports } from "../actions";
import { RejectDialog } from "../report-table";
import { StartDialog } from "../start-dialog";
import { SendModal } from "../../work-orders/wo-bulk";

const hb = "inline-flex items-center gap-1.5 rounded border border-surface-200 bg-surface-0 px-3 py-2 text-sm font-medium text-text-secondary shadow-sm hover:bg-surface-50";

export function DetailActions({ id, no, product, defaultTemplateId, canApprove, canEsign, canStart, canPdf }: {
  id: number; no: string; product: string; defaultTemplateId: number | null; canApprove: boolean; canEsign: boolean; canStart: boolean; canPdf: boolean;
}) {
  const router = useRouter();
  const [dlg, setDlg] = useState<"reject" | "start" | null>(null);
  const [pending, start] = useTransition();
  const approve = (esign: boolean) => start(async () => { const r = await approveReports([id], esign); if (r.error) toast.error(r.error); else toast.success(r.message); router.refresh(); });
  return (
    <>
      {canStart && <button type="button" onClick={() => setDlg("start")} className="inline-flex items-center gap-1.5 rounded bg-green-600 px-3 py-2 text-sm font-medium text-white shadow-sm hover:bg-green-700"><span className="material-icons text-base">play_circle</span> Başla</button>}
      {canApprove && <>
        <button type="button" disabled={pending} onClick={() => approve(false)} className="inline-flex items-center gap-1.5 rounded bg-green-600 px-3 py-2 text-sm font-medium text-white shadow-sm hover:bg-green-700"><span className="material-icons text-base">approval</span> Standart Onay</button>
        {canEsign && <button type="button" disabled={pending} onClick={() => approve(true)} className="inline-flex items-center gap-1.5 rounded bg-blue-600 px-3 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"><span className="material-icons text-base">verified</span> E-İmzalı Onay</button>}
        <button type="button" onClick={() => setDlg("reject")} className={`${hb} text-red-600`}><span className="material-icons text-base">block</span> Reddet</button>
      </>}
      {dlg === "start" && <StartDialog report={{ id, no, product, defaultTemplateId }} canPdf={canPdf} onClose={() => setDlg(null)} />}
      {dlg === "reject" && <RejectDialog ids={[id]} onDone={(m) => { setDlg(null); if (m) toast.success(m); router.refresh(); }} />}
    </>
  );
}

export function CopyLink({ url }: { url: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-blue-100 bg-blue-50/60 p-3 dark:bg-blue-900/20">
      <div className="min-w-0 flex-1"><p className="text-xs text-text-muted">Misafir erişimli bağlantı</p><p className="truncate font-mono text-xs text-blue-700 dark:text-blue-300">{url}</p></div>
      <button type="button" title="Kopyala" onClick={() => { navigator.clipboard.writeText(url); toast.success("Bağlantı kopyalandı."); }} className="flex h-8 w-8 items-center justify-center rounded border border-surface-200 bg-surface-0 text-text-secondary hover:bg-surface-50"><span className="material-icons text-[16px]">content_copy</span></button>
      <a href={url} target="_blank" title="Aç" className="flex h-8 w-8 items-center justify-center rounded bg-blue-600 text-white hover:bg-blue-700"><span className="material-icons text-[16px]">open_in_new</span></a>
    </div>
  );
}

export function SendBox({ id, sentAt, no, canSend, done }: { id: number; sentAt: string | null; no: string; canSend: boolean; done: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded border border-surface-200 bg-surface-0 p-5 shadow-sm">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-text-primary"><span className="material-icons text-base text-green-700">send</span> Müşteriye Gönderim</h3>
        {sentAt ? <span className="rounded-full bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700">Gönderildi</span> : <span className="rounded-full bg-surface-100 px-2 py-0.5 text-xs text-text-muted">Hiç gönderilmedi</span>}
      </div>
      {sentAt && <p className="mb-2 text-xs text-text-muted">Son gönderim: {sentAt} · {no}</p>}
      <button type="button" disabled={!canSend} onClick={() => setOpen(true)} className="flex w-full items-center justify-center gap-1.5 rounded bg-green-700 px-4 py-2 text-sm font-medium text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-40"><span className="material-icons text-base">send</span> Müşteriye Gönder</button>
      {!done && <p className="mt-1.5 text-xs text-text-muted">Yalnız onaylanmış rapor gönderilebilir.</p>}
      {open && <SendModal reports ids={[id]} title="Müşteriye Gönder" onClose={(ok) => { setOpen(false); if (ok) router.refresh(); }} />}
    </div>
  );
}
