"use client";
import { useEffect, useState } from "react";

type St = { title: string; msg: string; count: string; pct: number; bar: string } | null;

/** Orijinal streamDocDownload: "etiket" | "karekod" PDF'ini SSE ile üretir, ilerleme penceresi gösterir, bitince indirir. */
export function startLabelDownload(kind: "labels" | "qr", ids: number[]) {
  window.dispatchEvent(new CustomEvent("label-progress", { detail: { kind, ids } }));
}

export function LabelProgressModal() {
  const [s, setS] = useState<St>(null);
  useEffect(() => {
    const on = (e: Event) => {
      const { kind, ids } = (e as CustomEvent<{ kind: "labels" | "qr"; ids: number[] }>).detail;
      const ep = kind === "labels" ? "/admin/reports/labels-progress" : "/admin/reports/qr-codes-progress";
      const title = kind === "labels" ? "Etiket PDF Oluşturuluyor" : "Karekod PDF Oluşturuluyor";
      const def = kind === "labels" ? "etiketler.pdf" : "karekodlar.pdf";
      let cur: NonNullable<St> = { title, msg: "Hazırlanıyor...", count: "", pct: 0, bar: "bg-indigo-500" };
      const set = (p: Partial<NonNullable<St>>) => { cur = { ...cur, ...p }; setS(cur); };
      set({});
      const close = (ms: number) => setTimeout(() => setS(null), ms);
      const es = new EventSource(`${ep}?ids=${ids.join(",")}`);
      es.onmessage = (m) => {
        const d = JSON.parse(m.data);
        if (d.type === "start") set({ msg: d.message, pct: 5, count: `${d.total} rapor` });
        else if (d.type === "progress") set({ pct: d.pct, msg: d.message, ...(d.done && d.total ? { count: `${d.done} / ${d.total}` } : {}) });
        else if (d.type === "done") {
          set({ pct: 100, bar: "bg-emerald-500", msg: d.message, count: "" }); es.close();
          const bin = atob(d.pdf), arr = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
          const url = URL.createObjectURL(new Blob([arr], { type: "application/pdf" })), a = document.createElement("a");
          a.href = url; a.download = d.filename || def; document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 5000); close(1500);
        } else if (d.type === "error") { set({ pct: 100, bar: "bg-red-500", msg: d.message }); es.close(); close(3500); }
      };
      es.onerror = () => { es.close(); set({ pct: 100, bar: "bg-red-500", msg: "Bağlantı hatası. Tekrar deneyin." }); close(3500); };
    };
    window.addEventListener("label-progress", on);
    return () => window.removeEventListener("label-progress", on);
  }, []);
  if (!s) return null;
  return (
    <div id="labels-progress-modal" className="fixed inset-0 z-[10002] flex items-center justify-center">
      <div className="fixed inset-0 bg-black bg-opacity-50" />
      <div role="dialog" aria-modal="true" aria-labelledby="labels-progress-title" className="relative bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-sm mx-4 p-6 z-10">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-indigo-100 dark:bg-indigo-900/40 rounded-xl flex items-center justify-center flex-shrink-0"><span className="material-icons text-indigo-600 dark:text-indigo-400" aria-hidden="true">label</span></div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h3 id="labels-progress-title" className="text-base font-semibold text-gray-900 dark:text-white" tabIndex={-1}>{s.title}</h3>
              <span id="labels-progress-count" className="text-xs font-mono text-indigo-600 dark:text-indigo-400 whitespace-nowrap">{s.count}</span>
            </div>
            <p id="labels-progress-msg" className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{s.msg}</p>
          </div>
        </div>
        <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2"><div id="labels-progress-bar" className={`${s.bar} h-2 rounded-full transition-all duration-300`} style={{ width: `${s.pct}%` }} /></div>
      </div>
    </div>
  );
}
