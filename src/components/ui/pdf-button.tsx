"use client";
import { useState } from "react";
import { downloadPdf } from "@/lib/download-pdf";

/** Sunucuda üretilen PDF'i indirir (orijinaldeki fetch + blob indirme davranışı) */
export function PdfButton({ url, file, what, className, children }: { url: string; file: string; what: string; className?: string; children: React.ReactNode }) {
  const [busy, setBusy] = useState(false);
  return <button type="button" disabled={busy} className={className} onClick={async () => { setBusy(true); try { await downloadPdf(url, file, what); } finally { setBusy(false); } }}>{children}</button>;
}
