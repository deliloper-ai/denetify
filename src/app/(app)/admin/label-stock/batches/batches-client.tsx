"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { DateInput } from "@/components/ui/flatpickr";
import { filterInput, Pager, Skeleton, type Meta } from "../lbl-ui";

type Batch = { id: number; name: string | null; date: string; creator: string | null; quantity: number; blank: number; assigned: number; void: number };
type Prog = { title: string; pct: number; color: string; msg: string; count: string };
const th = "px-4 py-3 text-caption font-medium text-text-muted uppercase tracking-wider";

export function BatchesClient() {
  const [page, setPage] = useState(1);
  const [per, setPer] = useState("15");
  const [f, setF] = useState<Record<string, string>>({});
  const [applied, setApplied] = useState<Record<string, string>>({});
  const [rows, setRows] = useState<Batch[] | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(false);
  const [tick, setTick] = useState(0);
  const [name, setName] = useState("");
  const [qty, setQty] = useState("20");
  const [prog, setProg] = useState<Prog | null>(null);
  const inflight = useRef<AbortController | null>(null);
  // Orijinal: batchDurum = 'bos' (varsayılan) | 'dolu' | '' (tümü) → f_durum
  const [durum, setDurum] = useState<"bos" | "dolu" | "">("bos");
  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    inflight.current?.abort();
    const ctrl = new AbortController(); inflight.current = ctrl;
    const qs = new URLSearchParams({ page: String(page), per_page: per });
    Object.entries(applied).forEach(([k, v]) => v.trim() && qs.set(`f_${k}`, v.trim()));
    if (durum) qs.set("f_durum", durum);
    queueMicrotask(() => { setLoading(true); setErr(false); });
    fetch(`/admin/label-stock/batches/data?${qs}`, { headers: { Accept: "application/json" }, credentials: "same-origin", signal: ctrl.signal })
      .then((r) => r.json()).then((j) => { setRows(j.data); setMeta(j.meta); setLoading(false); })
      .catch((e) => { if (e?.name !== "AbortError") { setErr(true); setLoading(false); } });
    return () => ctrl.abort();
  }, [page, per, applied, tick, durum]);

  const go = (p: number) => { if (p < 1 || (meta && p > meta.last_page)) return; setPage(p); reload(); };
  const apply = (next = f) => { setApplied({ ...next }); setPage(1); reload(); };
  const clear = () => { setF({}); setApplied({}); setPage(1); reload(); };

  /** Orijinal streamPdf: SSE olaylarıyla ilerleme çubuğu, sonunda PDF indirilir */
  const streamPdf = async (endpoint: string, defaultName: string, title: string, postBody?: object) => {
    let finished = false;
    const set = (p: Partial<Prog>) => setProg((o) => ({ ...(o ?? { title, pct: 0, color: "bg-indigo-500", msg: "", count: "" }), ...p }));
    const close = (ms: number) => setTimeout(() => setProg(null), ms);
    setProg({ title, pct: 0, color: "bg-indigo-500", msg: "Bağlanıyor...", count: "" });
    const fail = (text?: string | null) => { if (finished) return; finished = true; set({ pct: 100, color: "bg-red-500", msg: text || "Bağlantı hatası, lütfen tekrar deneyin.", count: "" }); close(3000); };
    const onEvent = (d: { type: string; message: string; total?: number; pct?: number; done?: number; pdf?: string; filename?: string }) => {
      if (d.type === "start") set({ msg: d.message, pct: 5, count: `${d.total} etiket` });
      else if (d.type === "progress") set({ pct: d.pct, msg: d.message, ...(d.done && d.total ? { count: `${d.done} / ${d.total}` } : {}) });
      else if (d.type === "done") {
        finished = true;
        set({ pct: 100, color: "bg-emerald-500", msg: d.message, count: "" });
        const bytes = atob(d.pdf!), arr = new Uint8Array(bytes.length);
        for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
        const url = URL.createObjectURL(new Blob([arr], { type: "application/pdf" }));
        const a = document.createElement("a"); a.href = url; a.download = d.filename || defaultName;
        document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
        close(1500); setName(""); clear();
      } else if (d.type === "error") { finished = true; set({ pct: 100, color: "bg-red-500", msg: d.message, count: "" }); close(3500); }
    };
    if (!postBody) {
      const es = new EventSource(endpoint);
      es.onmessage = (e) => { const d = JSON.parse(e.data); onEvent(d); if (d.type === "done" || d.type === "error") es.close(); };
      es.onerror = () => { es.close(); fail(); };
      return;
    }
    try {
      const r = await fetch(endpoint, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", Accept: "text/event-stream" }, body: JSON.stringify(postBody) });
      if (!r.ok || !r.body) throw new Error(r.status === 429 ? "rate" : "http");
      const reader = r.body.getReader(), dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const x = await reader.read();
        if (x.done) { if (!finished) fail(); return; }
        buf += dec.decode(x.value, { stream: true });
        let idx;
        while ((idx = buf.indexOf("\n\n")) !== -1) {
          const chunk = buf.slice(0, idx); buf = buf.slice(idx + 2);
          chunk.split("\n").forEach((line) => { if (line.startsWith("data: ")) { try { onEvent(JSON.parse(line.slice(6))); } catch { /* yut */ } } });
        }
      }
    } catch (e) { fail(e instanceof Error && e.message === "rate" ? "Çok sık deneme yapıldı, bir dakika sonra tekrar deneyin." : null); }
  };
  const generate = () => streamPdf("/admin/label-stock/generate-progress", "bos-karekodlar.pdf", "Boş Karekod Üretiliyor", { quantity: parseInt(qty, 10) || 20, name: name.trim() || null });
  const reprint = (id: number) => streamPdf(`/admin/label-stock/print-progress?batch_id=${id}`, "karekod-parti.pdf", "Parti Yeniden Basılıyor");
  const empty = !loading && !err && rows?.length === 0;
  const fIn = (k: string, ph: string, label: string) => (
    <input autoComplete="off" type="text" data-filter-key={k} placeholder={ph} aria-label={label} value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })}
      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); apply(); } }} className={`batch-filter ${filterInput} min-w-[96px]`} />
  );

  return (
    <div className="space-y-6">
      <div className="px-4 sm:px-6 lg:px-8">
        <div className="bg-surface-0 border border-surface-200 shadow-sm rounded p-4 sm:p-5">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-lg font-semibold text-text-primary flex items-center gap-2"><i className="material-icons text-slate-500 dark:text-slate-400 text-[22px]" aria-hidden="true">print</i> Baskılarım</h1>
              <p className="text-sm text-text-secondary mt-1 leading-relaxed">Sahaya götürmek üzere boş karekod üretin ve yazdırın. Üretilen etiketler <Link href="/admin/label-stock" className="text-brand-600 dark:text-brand-400 hover:underline font-medium">Stoklarım</Link> sayfasında görünür.</p>
            </div>
            <div className="flex flex-wrap items-end gap-2 flex-shrink-0">
              <div className="dzl-name-field">
                <label htmlFor="gen-name" className="block text-caption font-medium text-text-muted mb-1">Parti Adı <span className="dzl-optional">(opsiyonel)</span></label>
                <input autoComplete="off" id="gen-name" type="text" maxLength={100} placeholder="Örn. Ereğli 2. etap" value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 text-crm border border-surface-200 rounded bg-surface-0 text-text-primary placeholder:text-text-muted focus:ring-2 focus:ring-brand-600" />
              </div>
              <div className="dzl-qty-field">
                <label htmlFor="gen-qty" className="block text-caption font-medium text-text-muted mb-1">Adet</label>
                <input id="gen-qty" type="number" min={1} max={500} value={qty} onChange={(e) => setQty(e.target.value)} className="w-full px-3 py-2 text-crm border border-surface-200 rounded bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600" />
              </div>
              <button type="button" onClick={generate} className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-crm font-medium rounded transition-colors"><i className="material-icons text-[18px]" aria-hidden="true">add</i> <span className="hidden sm:inline">Üret ve Yazdır</span><span className="sm:hidden">Üret</span></button>
            </div>
          </div>
          <p className="text-caption text-text-muted mt-3">Bir A4 sayfaya <strong>20 karekod</strong> sığar (4×5). Etiketleri kesip ekipmana yapıştırın.</p>
        </div>
      </div>

      <div className="px-4 sm:px-6 lg:px-8">
        <div className="bg-surface-0 border border-surface-200 shadow-sm rounded p-2 relative">
          <div className="flex items-center gap-1 overflow-x-auto scrollbar-hide" data-kaydirma-ipucu="">
            {([["bos", "Boşu olan"], ["dolu", "Kullanılmış"], ["", "Tümü"]] as const).map(([v, l]) => (
              <button key={v} type="button" data-durum={v} aria-pressed={durum === v} onClick={() => { setDurum(v); setPage(1); reload(); }}
                className={`batch-durum inline-flex items-center gap-2 px-3 sm:px-4 py-2 rounded text-sm font-medium transition-colors whitespace-nowrap ${durum === v ? "bg-brand-600 text-white shadow-sm" : "text-text-secondary hover:bg-surface-100"}`}>{l}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="px-4 sm:px-6 lg:px-8">
        <div className="bg-surface-0 border border-surface-200 shadow-sm rounded">
          <div className="px-4 md:px-6 py-4 border-b border-surface-200">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <label className="flex items-center gap-2 text-sm text-text-secondary">
                <span className="hidden sm:inline">Göster:</span>
                <select id="batch-per-page" value={per} onChange={(e) => { setPer(e.target.value); setPage(1); reload(); }} className="px-3 py-1.5 border border-surface-200 rounded bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 text-crm">
                  {["10", "15", "25", "50"].map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
                <span className="hidden sm:inline">kayıt</span>
              </label>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => apply()} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-brand-600 hover:bg-brand-700 text-white text-crm font-medium rounded transition-colors"><i className="material-icons text-[16px]" aria-hidden="true">filter_alt</i> Filtrele</button>
                <button type="button" onClick={clear} className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-surface-200 text-text-secondary hover:bg-surface-100 text-crm font-medium rounded transition-colors"><i className="material-icons text-[16px]" aria-hidden="true">close</i> <span className="hidden sm:inline">Temizle</span></button>
              </div>
            </div>
          </div>
          <div className="dzl-scroll overflow-x-auto" style={loading ? { opacity: 0.45, pointerEvents: "none" } : undefined}>
            <table className="dzl-table dzl-table-batches min-w-[640px]">
              <thead className="bg-surface-50 border-b border-surface-200">
                <tr>
                  <th className={`${th} text-left`}>Parti</th><th className={`${th} text-left`}>Tarih</th><th className={`${th} text-left`}>Üreten</th>
                  <th className={`${th} text-center`}>Adet</th><th className={`${th} text-center`}>Boş / Tanımlı / İptal</th><th className={`${th} text-right`} />
                </tr>
                <tr className="bg-surface-0 border-b border-surface-200">
                  <th className="px-3 py-2 align-top">{fIn("q", "No veya ad", "Parti no veya ad süz")}</th>
                  <th className="px-3 py-2 align-top"><DateInput name="f_date" value={f.date ?? ""} onChange={(v) => { const n = { ...f, date: v }; setF(n); apply(n); }} placeholder="" className={`batch-filter ${filterInput} min-w-[112px]`} /></th>
                  <th className="px-3 py-2 align-top">{fIn("creator", "Personel", "Üreten personel süz")}</th>
                  <th className="px-3 py-2" /><th className="px-3 py-2" /><th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody className="bg-surface-0 divide-y divide-surface-200">
                {loading && !rows ? <Skeleton cols={6} rows={5} /> : err ? (
                  <tr><td colSpan={6} className="px-4 py-10 text-center text-red-600 dark:text-red-400">Partiler yüklenemedi. <button type="button" onClick={reload} className="underline font-medium">Tekrar dene</button></td></tr>
                ) : (rows ?? []).map((b) => (
                  <tr key={b.id} className="hover:bg-surface-50 transition-colors">
                    <td className="px-4 py-3"><span className="text-crm font-semibold text-text-primary">#{b.id}</span>{b.name && <div className="text-caption text-text-secondary truncate" title={b.name}>{b.name}</div>}</td>
                    <td className="px-4 py-3 text-crm text-text-secondary">{b.date}</td>
                    <td className="px-4 py-3 text-crm text-text-secondary truncate">{b.creator || "—"}</td>
                    <td className="px-4 py-3 text-center text-crm text-text-secondary">{b.quantity}</td>
                    <td className="px-4 py-3 text-center text-crm"><span className="text-slate-600 dark:text-slate-300">{b.blank}</span> / <span className="text-emerald-600 dark:text-emerald-400">{b.assigned}</span> / <span className="text-red-600 dark:text-red-400">{b.void}</span></td>
                    <td className="px-4 py-3 text-right">
                      <a href={`/admin/reports/quick-label?tur=qr_code&batch_id=${b.id}`} title="Hızlı etiketle bas (tasarımı seç, PDF/Excel indir)" className="inline-flex items-center gap-1 h-8 px-2 rounded text-crm font-medium text-brand-600 dark:text-brand-400 hover:bg-surface-100 transition-colors"><i className="material-icons text-[18px]" aria-hidden="true">label</i><span>Baskı al</span></a>
                      <button type="button" onClick={() => reprint(b.id)} title="Standart A4 PDF (4×5)" className="inline-flex items-center justify-center w-8 h-8 rounded text-text-secondary hover:bg-surface-100 transition-colors"><i className="material-icons text-[18px]" aria-hidden="true">print</i><span className="sr-only">Standart A4 PDF</span></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={empty ? "px-6 py-12 text-center" : "hidden"}>
            <i className="material-icons text-5xl text-gray-400" aria-hidden="true">print_disabled</i>
            <h3 className="mt-2 text-crm font-medium text-text-primary">Parti bulunamadı</h3>
            <p className="mt-1 text-crm text-text-muted">Süzgeçlere uyan baskı partisi yok.</p>
          </div>
          <Pager meta={meta} go={go} unit="parti" />
        </div>
      </div>

      {prog && (
        <div role="dialog" aria-modal="true" aria-labelledby="labels-progress-title" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-surface-0 rounded shadow-lg w-full max-w-sm p-5">
            <h3 id="labels-progress-title" className="text-base font-semibold text-text-primary mb-3">{prog.title}</h3>
            <div className="w-full bg-surface-200 rounded-full h-2 mb-3"><div className={`${prog.color} h-2 rounded-full transition-all duration-300`} style={{ width: `${prog.pct}%` }} /></div>
            <p role="status" className="text-sm text-text-secondary">{prog.msg}</p>
            <p className="text-caption text-text-muted mt-1">{prog.count}</p>
          </div>
        </div>
      )}
    </div>
  );
}
