"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Icon } from "@/components/shell/icon";

/** Liste üstü: "Göster: [25]" ve "Filtreleri Sıfırla" (orijinal düzen) */
export function ListToolbar() {
  const router = useRouter(), pathname = usePathname(), sp = useSearchParams();
  const per = sp.get("per") ?? "25";
  const keep = ["tab", "view"]; // sekme parametreleri sıfırlamada korunur
  return (
    <div className="flex items-center justify-between gap-3 px-6 py-4">
      <label className="flex items-center gap-2 text-sm">Göster:
        <select aria-label="Sayfa başına kayıt" className="rounded border border-[#8190a3] bg-white py-1.5 pl-3 pr-8 text-sm dark:border-border dark:bg-surface" value={per}
          onChange={(e) => { const n = new URLSearchParams(sp.toString()); n.set("per", e.target.value); n.delete("page"); router.replace(`${pathname}?${n}`); }}>
          {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
      <button type="button" className="inline-flex items-center gap-1.5 rounded bg-[#4b5563] px-4 py-2 text-sm text-white hover:bg-[#374151]"
        onClick={() => { const n = new URLSearchParams(); keep.forEach((k) => sp.get(k) && n.set(k, sp.get(k)!)); router.replace(`${pathname}${n.size ? `?${n}` : ""}`); }}>
        <Icon name="refresh" size={18} />Filtreleri Sıfırla
      </button>
    </div>
  );
}
