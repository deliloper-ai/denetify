"use client";
import { useEffect } from "react";
import { Printer } from "lucide-react";

export function PrintBar({ title }: { title: string }) {
  // ?print=1 ile açılırsa yazdırma (PDF olarak kaydet) penceresi kendiliğinden açılır
  useEffect(() => { if (new URLSearchParams(location.search).get("print") === "1") setTimeout(() => window.print(), 400); }, []);
  return (
    <div className="sticky top-0 z-10 mb-4 flex items-center justify-between bg-neutral-800 px-4 py-2 text-sm text-white print:hidden">
      <span>{title}</span>
      <button onClick={() => window.print()} className="flex items-center gap-2 rounded bg-white/15 px-3 py-1 hover:bg-white/25"><Printer className="size-4" />Yazdır / PDF olarak kaydet</button>
    </div>
  );
}
