"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { cn, formatDateTime } from "@/lib/utils";
import { deleteFile, uploadFiles } from "./actions";

export const FILE_CATS: Record<string, string> = { document: "Döküman", image: "Resim", contract: "Sözleşme", certificate: "Sertifika", report: "Rapor", other: "Diğer" };
type Row = { id: number; name: string; mime: string | null; size: number | null; category: string | null; description: string | null; createdAt: string; by: string | null };
const size = (n: number | null) => (n == null ? "—" : n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);
const icon = (m: string | null) => (m?.startsWith("image/") ? ["image", "text-purple-600"] : m === "application/pdf" ? ["picture_as_pdf", "text-red-600"] : m?.includes("sheet") || m?.includes("excel") ? ["table_chart", "text-green-600"] : ["description", "text-blue-600"]);
const sel = "rounded-md border border-surface-200 bg-surface-0 px-3 py-1.5 text-sm text-text-primary";
const th = "px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-text-secondary";

export function FilesTable({ ownerType, ownerId, path, rows, emptyText }: { ownerType: string; ownerId: number; path: string; rows: Row[]; emptyText: string }) {
  const [per, setPer] = useState(10); const [page, setPage] = useState(1);
  const [cat, setCat] = useState(""); const [q, setQ] = useState("");
  const [up, setUp] = useState(false); const [del, setDel] = useState<Row | null>(null);
  const [pending, start] = useTransition();
  const norm = (s: string) => s.toLocaleLowerCase("tr");
  const list = rows.filter((r) => (!cat || r.category === cat) && (!q || norm(r.name).includes(norm(q))));
  const pages = Math.max(1, Math.ceil(list.length / per)), cur = Math.min(page, pages);
  const shown = list.slice((cur - 1) * per, cur * per);
  return (
    <div className="overflow-hidden rounded-lg bg-surface-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-200 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-text-secondary"><span>Göster:</span>
            <select className={sel} value={per} onChange={(e) => { setPer(Number(e.target.value)); setPage(1); }}>{[10, 25, 50, 100].map((n) => <option key={n}>{n}</option>)}</select><span>kayıt</span></label>
          <select className={sel} value={cat} onChange={(e) => { setCat(e.target.value); setPage(1); }}><option value="">Tüm Kategoriler</option>{Object.entries(FILE_CATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative"><span className="material-icons absolute left-3 top-1/2 -translate-y-1/2 text-base text-gray-500">search</span>
            <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Dosya ara..." className="w-full rounded-md border border-surface-200 bg-surface-0 py-2 pl-10 pr-4 text-sm text-text-primary sm:w-64" /></div>
          <button type="button" onClick={() => setUp(true)} className="inline-flex items-center rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"><span className="material-icons mr-1 text-[18px]">upload</span> Dosya Yükle</button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b-2 border-surface-200 bg-surface-50"><tr>
            <th className={th}>Dosya</th><th className={th}>Kategori</th><th className={th}>Boyut</th><th className={th}>Yükleyen</th><th className={th}>Tarih</th><th className={cn(th, "text-center")}>İşlemler</th></tr></thead>
          <tbody className="divide-y divide-surface-200">
            {list.length === 0 && <tr><td colSpan={6} className="px-6 py-12 text-center text-text-muted">
              <span className="material-icons text-4xl opacity-50">folder_open</span>
              <h3 className="mb-1 mt-2 text-base font-medium text-text-primary">Dosya yok</h3><p className="text-sm">{emptyText}</p>
              {!rows.length && <button type="button" onClick={() => setUp(true)} className="mt-4 inline-flex items-center rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"><span className="material-icons mr-1 text-[18px]">upload</span> İlk dosyayı yükle</button>}
            </td></tr>}
            {shown.map((r) => { const [ic, c] = icon(r.mime); return (
              <tr key={r.id} className="hover:bg-surface-50">
                <td className="px-4 py-3"><div className="flex items-center gap-2"><span className={`material-icons text-[20px] ${c}`}>{ic}</span>
                  <div className="min-w-0"><a href={`/files/${r.id}?inline=1`} target="_blank" className="block truncate font-medium text-text-primary hover:text-brand-600">{r.name}</a>
                    {r.description && <div className="truncate text-xs text-text-muted">{r.description}</div>}</div></div></td>
                <td className="px-4 py-3"><span className="rounded-full bg-surface-100 px-2 py-0.5 text-xs font-medium text-text-secondary">{FILE_CATS[r.category ?? ""] ?? "Diğer"}</span></td>
                <td className="whitespace-nowrap px-4 py-3 text-text-secondary">{size(r.size)}</td>
                <td className="px-4 py-3 text-text-secondary">{r.by ?? "—"}</td>
                <td className="whitespace-nowrap px-4 py-3 text-text-secondary">{formatDateTime(r.createdAt)}</td>
                <td className="px-4 py-3 text-center"><div className="inline-flex gap-1">
                  <a href={`/files/${r.id}?inline=1`} target="_blank" title="Görüntüle" className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-blue-600 hover:bg-blue-50"><span className="material-icons text-[18px]">visibility</span></a>
                  <a href={`/files/${r.id}`} title="İndir" className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-green-600 hover:bg-green-50"><span className="material-icons text-[18px]">download</span></a>
                  <button type="button" title="Sil" onClick={() => setDel(r)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-red-600 hover:bg-red-50"><span className="material-icons text-[18px]">delete</span></button>
                </div></td>
              </tr>); })}
          </tbody>
        </table>
      </div>
      {list.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-200 px-4 py-3 text-sm text-text-secondary sm:px-5">
          <div>{list.length} kayıttan {(cur - 1) * per + 1}-{Math.min(cur * per, list.length)} arası</div>
          <div className="flex items-center gap-2">
            <button type="button" disabled={cur <= 1} onClick={() => setPage(cur - 1)} className="inline-flex items-center rounded-md border border-surface-200 px-2 py-1 disabled:opacity-50"><span className="material-icons text-base">chevron_left</span>Önceki</button>
            <span>Sayfa {cur} / {pages}</span>
            <button type="button" disabled={cur >= pages} onClick={() => setPage(cur + 1)} className="inline-flex items-center rounded-md border border-surface-200 px-2 py-1 disabled:opacity-50">Sonraki<span className="material-icons text-base">chevron_right</span></button>
          </div>
        </div>
      )}
      {up && <UploadModal action={uploadFiles.bind(null, ownerType, ownerId, path)} onClose={() => setUp(false)} />}
      <AlertDialog open={!!del} tone="danger" title="Dosyayı sil" text={`"${del?.name}" silinecek.`} ok="Sil" busy={pending} onCancel={() => setDel(null)}
        onOk={() => start(async () => { await deleteFile(del!.id, path); toast.success("Dosya silindi."); setDel(null); })} />
    </div>
  );
}

function UploadModal({ action, onClose }: { action: (s: object, fd: FormData) => Promise<{ ok?: boolean; error?: string; message?: string }>; onClose: () => void }) {
  const [state, formAction, pending] = useActionState(action, {});
  useEffect(() => { if (state.ok) { toast.success(state.message ?? "Yüklendi."); onClose(); } else if (state.error) toast.error(state.error); }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
  const inp = "w-full rounded-lg border border-surface-200 bg-surface-0 px-3 py-2 text-sm text-text-primary";
  return createPortal(
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <form action={formAction} className="w-full max-w-md rounded-xl bg-surface-0 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-surface-200 p-5">
          <div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100"><span className="material-icons text-blue-600">upload_file</span></div>
            <div><h3 className="text-base font-semibold text-text-primary">Dosya Yükle</h3><p className="text-xs text-text-muted">En fazla 20 MB</p></div></div>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600"><span className="material-icons">close</span></button>
        </div>
        <div className="space-y-3 p-5">
          <div><label className="mb-1 block text-sm font-medium text-text-secondary">Dosya <span className="text-red-500">*</span></label><input type="file" name="files" multiple required className={inp} /></div>
          <div><label className="mb-1 block text-sm font-medium text-text-secondary">Kategori</label>
            <select name="category" className={inp}>{Object.entries(FILE_CATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div><label className="mb-1 block text-sm font-medium text-text-secondary">Açıklama</label><textarea name="description" rows={2} className={inp} /></div>
        </div>
        <div className="flex items-center justify-end gap-2 px-5 pb-5">
          <button type="button" onClick={onClose} className="rounded-lg border border-surface-200 px-4 py-2 text-sm text-text-secondary hover:bg-surface-50">Vazgeç</button>
          <button type="submit" disabled={pending} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50">{pending ? "Yükleniyor…" : "Yükle"}</button>
        </div>
      </form>
    </div>, document.body);
}
