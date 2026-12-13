"use client";
import { toast } from "sonner";

/** Orijinal downloadSummaryPdf/downloadFieldForm: fetch → blob → <a download> ; hata → toastr.error */
export async function downloadPdf(url: string, file: string, what: string) {
  try {
    const res = await fetch(url, { headers: { "X-Loading-Blocking": "1" } });
    if (!res.ok) { const e = await res.json().catch(() => ({})); toast.error(e.message || `${what} oluşturulamadı.`); return; }
    const blob = await res.blob(), u = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = u; a.download = file; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(u);
  } catch { toast.error(`${what} indirilemedi.`); }
}
