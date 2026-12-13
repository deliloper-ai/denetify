"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { FileUp, LayoutTemplate, Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { searchPreviousReports, searchTemplates, startReport } from "./actions";

type Tpl = Awaited<ReturnType<typeof searchTemplates>>[number];
type Prev = Awaited<ReturnType<typeof searchPreviousReports>>[number];

/** Rapor Başlat modalı: 1) kaynak (taslak / dış PDF)  2) boş başla / önceki rapordan doldur */
export function StartDialog({ report, canPdf, onClose }: { report: { id: number; no: string; product: string; defaultTemplateId: number | null }; canPdf: boolean; onClose: () => void }) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [q, setQ] = useState("");
  const [tpls, setTpls] = useState<Tpl[]>([]);
  const [tpl, setTpl] = useState<number | null>(report.defaultTemplateId);
  const [mode, setMode] = useState<"empty" | "prev">("empty");
  const [pq, setPq] = useState("");
  const [any, setAny] = useState(false);
  const [prev, setPrev] = useState<Prev[]>([]);
  const [prevId, setPrevId] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();

  useEffect(() => { const t = setTimeout(() => searchTemplates(q).then(setTpls), 200); return () => clearTimeout(t); }, [q]);
  useEffect(() => {
    if (mode !== "prev") return;
    const t = setTimeout(() => searchPreviousReports(report.id, pq, any).then(setPrev), 200);
    return () => clearTimeout(t);
  }, [mode, pq, any, report.id]);

  const go = () => start(async () => {
    if (!tpl) { setErr("Taslak seçin."); return; }
    const r = await startReport(report.id, tpl, mode === "prev" ? prevId : null);
    if ("error" in r && r.error) setErr(r.error); else if ("url" in r && r.url) router.push(r.url);
  });

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div className="card flex max-h-[85vh] w-full max-w-2xl flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-border p-4">
          <div><h2 className="font-semibold">Rapor Başlat — <span className="font-mono">{report.no}</span></h2><p className="text-xs text-muted">{report.product} · Adım {step}/2</p></div>
          <button onClick={onClose} aria-label="Kapat"><X className="size-4" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          {err && <div className="mb-3 rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{err}</div>}
          {step === 1 && (<>
            <div className="mb-3 grid grid-cols-2 gap-2">
              <div className="flex items-center gap-2 rounded-lg border border-brand bg-brand-soft p-3 text-sm font-medium"><LayoutTemplate className="size-5" />Rapor Taslağı Seç</div>
              {canPdf ? <a href={`/admin/reports/${report.id}/external-pdf`} className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm hover:border-brand"><FileUp className="size-5" />Dış Kaynak PDF Yükle</a>
                : <div className="rounded-lg border border-dashed border-border p-3 text-xs text-muted">Dış PDF yükleme yetkiniz yok.</div>}
            </div>
            <input className="input mb-2" placeholder="Taslak ara…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
            <div className="space-y-1">
              {tpls.length === 0 && <p className="py-4 text-center text-sm text-muted">Aktif taslak bulunamadı.</p>}
              {tpls.map((t) => (
                <button key={t.id} disabled={!t.versionId} onClick={() => setTpl(t.id)}
                  className={cn("flex w-full items-center justify-between rounded-lg border p-3 text-left text-sm disabled:opacity-50", tpl === t.id ? "border-brand bg-brand-soft" : "border-border hover:border-brand")}>
                  <span>{t.name}</span>
                  <span className="flex gap-1">{t.id === report.defaultTemplateId && <span className="badge bg-brand-soft text-brand">Ürünün taslağı</span>}{t.isDefault && <span className="badge bg-surface-2">Varsayılan</span>}{!t.versionId && <span className="badge bg-warning/10 text-warning">Yayınlanmadı</span>}</span>
                </button>
              ))}
            </div>
          </>)}
          {step === 2 && (<>
            <div className="mb-3 grid grid-cols-2 gap-2">
              {([["empty", "Boş başla"], ["prev", "Önceki bir rapordan doldur"]] as const).map(([k, l]) => (
                <button key={k} onClick={() => setMode(k)} className={cn("rounded-lg border p-3 text-sm", mode === k ? "border-brand bg-brand-soft font-medium" : "border-border")}>{l}</button>
              ))}
            </div>
            {mode === "prev" && (<>
              <div className="mb-2 flex gap-2">
                <input className="input" placeholder="No, firma, ürün, seri no, yer…" value={pq} onChange={(e) => setPq(e.target.value)} />
                <label className="flex shrink-0 items-center gap-2 text-sm"><input type="checkbox" checked={any} onChange={(e) => setAny(e.target.checked)} />Farklı firmadan seç</label>
              </div>
              <div className="space-y-1">
                {prev.length === 0 && <p className="py-4 text-center text-sm text-muted">Uygun rapor bulunamadı.</p>}
                {prev.map((p) => (
                  <button key={p.id} onClick={() => setPrevId(p.id)} className={cn("block w-full rounded-lg border p-2.5 text-left text-sm", prevId === p.id ? "border-brand bg-brand-soft" : "border-border hover:border-brand")}>
                    <div className="flex justify-between"><span className="font-mono font-medium">{p.no}</span><span className="text-xs text-muted">{p.date}</span></div>
                    <div className="text-xs text-muted">{p.company} · {p.product}{p.serial ? ` · ${p.serial}` : ""}{p.location ? ` · ${p.location}` : ""}</div>
                  </button>
                ))}
              </div>
            </>)}
            {mode === "empty" && <p className="text-sm text-muted">Form taslaktaki hazır cevaplarla açılır.</p>}
          </>)}
        </div>
        <div className="flex justify-end gap-2 border-t border-border p-4">
          {step === 2 && <button className="btn-secondary" onClick={() => setStep(1)}>Geri</button>}
          {step === 1 ? <button className="btn-primary" disabled={!tpl} onClick={() => { setErr(""); setStep(2); }}>İleri</button>
            : <button className="btn-primary" disabled={pending || (mode === "prev" && !prevId)} onClick={go}>{pending && <Loader2 className="size-4 animate-spin" />}Raporu Başlat</button>}
        </div>
      </div>
    </div>
  );
}
